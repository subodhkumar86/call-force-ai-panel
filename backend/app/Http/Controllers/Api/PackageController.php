<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Package;
use App\Models\PackagePurchase;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PackageController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Package::query()->withCount('purchases');

        if (in_array($request->input('status'), ['active', 'inactive'], true)) {
            $query->where('status', $request->input('status'));
        }

        return response()->json(['packages' => $query->orderBy('price_cents')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'price_cents' => ['required', 'integer', 'min:100'],
            'credits' => ['required', 'integer', 'min:1'],
            'status' => ['sometimes', 'in:active,inactive'],
        ]);

        $package = Package::create($data);
        AuditLogger::log($request, 'package.created', $package, ['name' => $package->name]);

        return response()->json(['package' => $package], 201);
    }

    public function update(Request $request, Package $package): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'price_cents' => ['sometimes', 'integer', 'min:100'],
            'credits' => ['sometimes', 'integer', 'min:1'],
            'status' => ['sometimes', 'in:active,inactive'],
        ]);

        $package->update($data);
        AuditLogger::log($request, 'package.updated', $package, $data);

        return response()->json(['package' => $package]);
    }

    public function destroy(Request $request, Package $package): JsonResponse
    {
        if ($package->purchases()->exists()) {
            $package->update(['status' => 'inactive']);
            AuditLogger::log($request, 'package.deactivated', $package);

            return response()->json(['message' => 'Package has purchases; marked inactive instead of deleting.']);
        }

        $package->delete();
        AuditLogger::log($request, 'package.deleted', $package);

        return response()->json(['message' => 'Package deleted.']);
    }

    public function purchases(Request $request): JsonResponse
    {
        $query = PackagePurchase::query()
            ->with(['organization:id,name', 'package:id,name']);

        if ($orgId = $request->input('organization_id')) {
            $query->where('organization_id', $orgId);
        }

        if (in_array($request->input('status'), ['pending', 'completed', 'failed'], true)) {
            $query->where('status', $request->input('status'));
        }

        $perPage = min(100, max(5, (int) $request->input('per_page', 15)));

        return response()->json($query->orderByDesc('id')->paginate($perPage));
    }
}
