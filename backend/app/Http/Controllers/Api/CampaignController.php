<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessCampaignDialJob;
use App\Models\Agent;
use App\Models\Campaign;
use App\Models\CampaignContact;
use App\Services\AuditLogger;
use App\Services\CampaignContactImporter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CampaignController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Campaign::query()->with(['organization:id,name', 'agent:id,name']);

        if ($orgId = $request->input('organization_id')) {
            $query->where('organization_id', $orgId);
        }

        if ($agentId = $request->input('agent_id')) {
            $query->where('agent_id', $agentId);
        }

        if (in_array($request->input('status'), ['pending', 'running', 'paused', 'stopped', 'completed'], true)) {
            $query->where('status', $request->input('status'));
        }

        if ($from = $request->input('date_from')) {
            $query->whereDate('created_at', '>=', $from);
        }

        if ($to = $request->input('date_to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('outbound_number', 'like', "%{$search}%");
            });
        }

        $perPage = min(50, max(5, (int) $request->input('per_page', 15)));
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        $campaignIds = $paginator->getCollection()->pluck('id')->all();
        $statusCounts = [];
        if (! empty($campaignIds)) {
            $rows = CampaignContact::query()
                ->whereIn('campaign_id', $campaignIds)
                ->selectRaw('campaign_id, status, COUNT(*) as cnt')
                ->groupBy('campaign_id', 'status')
                ->get();

            foreach ($rows as $row) {
                $statusCounts[$row->campaign_id][$row->status] = (int) $row->cnt;
            }
        }

        $paginator->getCollection()->transform(function (Campaign $campaign) use ($statusCounts) {
            $campaign->setAttribute('status_counts', $statusCounts[$campaign->id] ?? (object) []);

            return $campaign;
        });

        return response()->json($paginator);
    }

    public function store(Request $request, CampaignContactImporter $importer): JsonResponse
    {
        $data = $request->validate([
            'organization_id' => ['required', 'exists:organizations,id'],
            'agent_id' => ['required', 'exists:agents,id'],
            'name' => ['required', 'string', 'max:255'],
            'outbound_number' => ['required', 'regex:'.CampaignContactImporter::E164_REGEX],
            'file' => ['required', 'file', 'mimes:csv,txt,xlsx,xls', 'max:5120'],
        ]);

        $agent = Agent::where('organization_id', $data['organization_id'])
            ->where('status', 'active')
            ->find($data['agent_id']);

        if (! $agent) {
            return response()->json(['message' => 'Selected agent must belong to the organization and be active.'], 422);
        }

        $hasActiveForAgent = Campaign::query()
            ->where('agent_id', $agent->id)
            ->whereIn('status', Campaign::ACTIVE_STATUSES)
            ->exists();

        if ($hasActiveForAgent) {
            return response()->json(['message' => 'This agent already has an active campaign. Pause/stop or complete it first.'], 422);
        }

        $parsed = $importer->parseAndValidate($request->file('file'), (int) $data['organization_id']);

        $campaign = DB::transaction(function () use ($data, $parsed) {
            $campaign = Campaign::create([
                'organization_id' => $data['organization_id'],
                'agent_id' => $data['agent_id'],
                'name' => $data['name'],
                'outbound_number' => $data['outbound_number'],
                'status' => Campaign::STATUS_RUNNING,
                'total_contacts' => count($parsed['contacts']),
                'started_at' => now(),
            ]);

            $now = now();
            $rows = array_map(fn ($c) => [
                'campaign_id' => $campaign->id,
                'organization_id' => $data['organization_id'],
                'phone' => $c['phone'],
                'name' => $c['name'],
                'context' => $c['context'],
                'custom_fields' => $c['custom_fields'] ? json_encode($c['custom_fields']) : null,
                'status' => CampaignContact::STATUS_PENDING,
                'attempts' => 0,
                'duration_seconds' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ], $parsed['contacts']);

            foreach (array_chunk($rows, 250) as $chunk) {
                CampaignContact::insert($chunk);
            }

            return $campaign;
        });

        ProcessCampaignDialJob::dispatch($campaign->id);
        AuditLogger::log($request, 'campaign.created', $campaign, $parsed['stats']);

        return response()->json([
            'campaign' => $campaign->fresh()->load(['organization:id,name', 'agent:id,name']),
            'import_stats' => $parsed['stats'],
        ], 201);
    }

    public function show(Request $request, Campaign $campaign): JsonResponse
    {
        $campaign->load(['organization:id,name,max_concurrent_calls', 'agent:id,name,phone_number']);

        $counts = CampaignContact::query()
            ->where('campaign_id', $campaign->id)
            ->selectRaw('status, COUNT(*) as cnt')
            ->groupBy('status')
            ->pluck('cnt', 'status');

        $contactsQuery = $campaign->contacts()->orderBy('id');
        if ($status = $request->input('contact_status')) {
            $contactsQuery->where('status', $status);
        }

        return response()->json([
            'campaign' => $campaign,
            'status_counts' => $counts,
            'contacts' => $contactsQuery->paginate(25),
        ]);
    }

    public function pause(Request $request, Campaign $campaign): JsonResponse
    {
        if ($campaign->status !== Campaign::STATUS_RUNNING) {
            return response()->json(['message' => 'Only running campaigns can be paused.'], 422);
        }

        $campaign->update(['status' => Campaign::STATUS_PAUSED]);
        AuditLogger::log($request, 'campaign.paused', $campaign);

        return response()->json(['campaign' => $campaign->fresh()]);
    }

    public function resume(Request $request, Campaign $campaign): JsonResponse
    {
        if ($campaign->status !== Campaign::STATUS_PAUSED) {
            return response()->json(['message' => 'Only paused campaigns can be resumed.'], 422);
        }

        $campaign->update(['status' => Campaign::STATUS_RUNNING]);
        ProcessCampaignDialJob::dispatch($campaign->id);
        AuditLogger::log($request, 'campaign.resumed', $campaign);

        return response()->json(['campaign' => $campaign->fresh()]);
    }

    public function stop(Request $request, Campaign $campaign): JsonResponse
    {
        if (! in_array($campaign->status, Campaign::ACTIVE_STATUSES, true)) {
            return response()->json(['message' => 'Campaign is already finished or stopped.'], 422);
        }

        DB::transaction(function () use ($campaign) {
            $campaign->update([
                'status' => Campaign::STATUS_STOPPED,
                'completed_at' => now(),
            ]);

            CampaignContact::query()
                ->where('campaign_id', $campaign->id)
                ->where('status', CampaignContact::STATUS_PENDING)
                ->update(['status' => CampaignContact::STATUS_CANCELLED]);
        });

        AuditLogger::log($request, 'campaign.stopped', $campaign);

        return response()->json(['campaign' => $campaign->fresh()]);
    }

    public function exportReport(Request $request, Campaign $campaign): StreamedResponse
    {
        $format = $request->input('format', 'csv') === 'xlsx' ? 'xlsx' : 'csv';
        AuditLogger::log($request, 'campaign.exported_report', $campaign, ['format' => $format]);

        $contacts = $campaign->contacts()->orderBy('id')->get();

        if ($format === 'xlsx') {
            $spreadsheet = new Spreadsheet();
            $sheet = $spreadsheet->getActiveSheet();
            $sheet->fromArray(['Phone', 'Name', 'Context', 'Status', 'Attempts', 'Duration (s)', 'Last Error', 'Dialed At'], null, 'A1');

            $row = 2;
            foreach ($contacts as $c) {
                $sheet->fromArray([
                    $c->phone,
                    $c->name,
                    $c->context,
                    $c->status,
                    $c->attempts,
                    $c->duration_seconds,
                    $c->last_error,
                    $c->dialed_at?->toDateTimeString(),
                ], null, "A{$row}");
                $row++;
            }

            return response()->streamDownload(function () use ($spreadsheet) {
                $writer = new Xlsx($spreadsheet);
                $writer->save('php://output');
            }, "campaign-{$campaign->id}-report.xlsx", [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            ]);
        }

        return response()->streamDownload(function () use ($contacts) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['Phone', 'Name', 'Context', 'Status', 'Attempts', 'Duration (s)', 'Last Error', 'Dialed At']);
            foreach ($contacts as $c) {
                fputcsv($handle, [
                    $c->phone,
                    $c->name,
                    $c->context,
                    $c->status,
                    $c->attempts,
                    $c->duration_seconds,
                    $c->last_error,
                    $c->dialed_at?->toDateTimeString(),
                ]);
            }
            fclose($handle);
        }, "campaign-{$campaign->id}-report.csv", [
            'Content-Type' => 'text/csv',
        ]);
    }
}
