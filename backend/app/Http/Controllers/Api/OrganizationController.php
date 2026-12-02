<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Services\AuditLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OrganizationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = $this->filteredQuery($request)
            ->withCount('agents')
            ->withCount('campaigns');

        $sortBy = in_array($request->input('sort_by'), ['id', 'name', 'status', 'wallet_balance', 'created_at'], true)
            ? $request->input('sort_by')
            : 'created_at';
        $sortDir = $request->input('sort_dir') === 'asc' ? 'asc' : 'desc';

        $perPage = min(100, max(5, (int) $request->input('per_page', 15)));

        return response()->json($query->orderBy($sortBy, $sortDir)->paginate($perPage));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'status' => ['sometimes', 'in:active,inactive'],
            'wallet_balance' => ['sometimes', 'numeric', 'min:0'],
            'max_concurrent_calls' => ['sometimes', 'integer', 'min:1', 'max:50'],
            'sms_enabled' => ['sometimes', 'boolean'],
            'call_transfer_enabled' => ['sometimes', 'boolean'],
            'caller_memory_enabled' => ['sometimes', 'boolean'],
        ]);

        $data['slug'] = Str::slug($data['name']).'-'.Str::lower(Str::random(5));

        $org = Organization::create($data);
        AuditLogger::log($request, 'organization.created', $org, ['name' => $org->name]);

        return response()->json(['organization' => $org], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $org = Organization::withTrashed()
            ->withCount(['agents', 'campaigns'])
            ->findOrFail($id);

        $agents = $org->agents()->orderBy('name')->get();

        $transactions = $org->callTransactions()
            ->with('agent:id,name')
            ->orderByDesc('called_at')
            ->paginate(15, ['*'], 'tx_page');

        $purchases = $org->packagePurchases()
            ->with('package:id,name')
            ->orderByDesc('created_at')
            ->limit(20)
            ->get();

        return response()->json([
            'organization' => $org,
            'agents' => $agents,
            'transactions' => $transactions,
            'purchases' => $purchases,
        ]);
    }

    public function update(Request $request, Organization $organization): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'email', 'max:255'],
            'status' => ['sometimes', 'in:active,inactive'],
            'max_concurrent_calls' => ['sometimes', 'integer', 'min:1', 'max:50'],
            'sms_enabled' => ['sometimes', 'boolean'],
            'call_transfer_enabled' => ['sometimes', 'boolean'],
            'caller_memory_enabled' => ['sometimes', 'boolean'],
        ]);

        $organization->update($data);
        AuditLogger::log($request, 'organization.updated', $organization, $data);

        return response()->json(['organization' => $organization->fresh()]);
    }

    public function toggleStatus(Request $request, Organization $organization): JsonResponse
    {
        $next = $organization->status === 'active' ? 'inactive' : 'active';
        $organization->update(['status' => $next]);
        AuditLogger::log($request, 'organization.status_toggled', $organization, ['status' => $next]);

        return response()->json(['organization' => $organization]);
    }

    public function destroy(Request $request, Organization $organization): JsonResponse
    {
        $organization->delete();
        AuditLogger::log($request, 'organization.soft_deleted', $organization);

        return response()->json(['message' => 'Organization soft-deleted.']);
    }

    public function restore(Request $request, int $id): JsonResponse
    {
        $org = Organization::onlyTrashed()->findOrFail($id);
        $org->restore();
        AuditLogger::log($request, 'organization.restored', $org);

        return response()->json(['organization' => $org]);
    }

    public function bulkAction(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
            'action' => ['required', 'in:activate,deactivate,delete'],
        ]);

        $user = $request->user();
        if ($data['action'] === 'delete' && ! $user->hasRole('super_admin')) {
            return response()->json(['message' => 'Only Super Admin can bulk delete organizations.'], 403);
        }

        $query = Organization::whereIn('id', $data['ids']);

        $affected = match ($data['action']) {
            'activate' => $query->update(['status' => 'active']),
            'deactivate' => $query->update(['status' => 'inactive']),
            'delete' => $query->delete(),
        };

        AuditLogger::log($request, "organization.bulk_{$data['action']}", null, ['ids' => $data['ids'], 'affected' => $affected]);

        return response()->json(['affected' => $affected]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $query = $this->filteredQuery($request)->withCount('agents')->orderBy('id');

        AuditLogger::log($request, 'organization.exported_csv');

        return response()->streamDownload(function () use ($query) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['ID', 'Name', 'Email', 'Status', 'Wallet Balance', 'Agents', 'SMS', 'Call Transfer', 'Caller Memory', 'Created At']);

            $query->chunk(200, function ($orgs) use ($handle) {
                foreach ($orgs as $org) {
                    fputcsv($handle, [
                        $org->id,
                        $org->name,
                        $org->email,
                        $org->status,
                        $org->wallet_balance,
                        $org->agents_count,
                        $org->sms_enabled ? 'Yes' : 'No',
                        $org->call_transfer_enabled ? 'Yes' : 'No',
                        $org->caller_memory_enabled ? 'Yes' : 'No',
                        $org->created_at?->toDateTimeString(),
                    ]);
                }
            });

            fclose($handle);
        }, 'organizations-export-'.now()->format('Y-m-d').'.csv', [
            'Content-Type' => 'text/csv',
        ]);
    }

    private function filteredQuery(Request $request): Builder
    {
        $query = Organization::query();

        if ($request->boolean('include_trashed')) {
            $query->withTrashed();
        } elseif ($request->input('status') === 'trashed') {
            $query->onlyTrashed();
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%");
            });
        }

        if (in_array($request->input('status'), ['active', 'inactive'], true)) {
            $query->where('status', $request->input('status'));
        }

        if ($from = $request->input('created_from')) {
            $query->whereDate('created_at', '>=', $from);
        }

        if ($to = $request->input('created_to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        foreach (['sms_enabled', 'call_transfer_enabled', 'caller_memory_enabled'] as $flag) {
            if ($request->has($flag) && $request->input($flag) !== '' && $request->input($flag) !== null) {
                $query->where($flag, filter_var($request->input($flag), FILTER_VALIDATE_BOOLEAN));
            }
        }

        return $query;
    }
}
