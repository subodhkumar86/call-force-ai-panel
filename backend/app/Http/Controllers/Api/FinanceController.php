<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\SendMonthlyFinanceReportJob;
use App\Models\CallTransaction;
use App\Models\Organization;
use App\Services\AuditLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class FinanceController extends Controller
{
    public function ledger(Request $request): JsonResponse
    {
        $query = $this->ledgerQuery($request)
            ->with(['organization:id,name', 'agent:id,name']);

        $summary = $this->ledgerQuery($request)
            ->selectRaw('COUNT(*) as total_calls, COALESCE(SUM(cost), 0) as total_cost, COALESCE(SUM(revenue), 0) as total_revenue, COALESCE(SUM(profit), 0) as total_profit')
            ->first();

        $perPage = min(100, max(10, (int) $request->input('per_page', 20)));

        return response()->json([
            'summary' => [
                'total_calls' => (int) ($summary->total_calls ?? 0),
                'total_cost' => round((float) ($summary->total_cost ?? 0), 4),
                'total_revenue' => round((float) ($summary->total_revenue ?? 0), 4),
                'total_profit' => round((float) ($summary->total_profit ?? 0), 4),
            ],
            'transactions' => $query->orderByDesc('called_at')->paginate($perPage),
        ]);
    }

    public function exportLedgerCsv(Request $request): StreamedResponse
    {
        $query = $this->ledgerQuery($request)
            ->with(['organization:id,name', 'agent:id,name'])
            ->orderByDesc('called_at');

        AuditLogger::log($request, 'finance.ledger_exported');

        return response()->streamDownload(function () use ($query) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['Call SID', 'Organization', 'Agent', 'Direction', 'Call Type', 'Duration (s)', 'Cost', 'Revenue', 'Profit/Loss', 'Status', 'Called At']);

            $query->chunk(500, function ($rows) use ($handle) {
                foreach ($rows as $tx) {
                    fputcsv($handle, [
                        $tx->call_sid,
                        $tx->organization?->name ?? 'N/A',
                        $tx->agent?->name ?? 'N/A',
                        $tx->direction,
                        $tx->call_type,
                        $tx->duration_seconds,
                        $tx->cost,
                        $tx->revenue,
                        $tx->profit,
                        $tx->status,
                        $tx->called_at?->toDateTimeString(),
                    ]);
                }
            });

            fclose($handle);
        }, 'call-ledger-'.now()->format('Y-m-d').'.csv', [
            'Content-Type' => 'text/csv',
        ]);
    }

    public function organizationTotals(Request $request): JsonResponse
    {
        $query = Organization::query()
            ->leftJoin('call_transactions', 'organizations.id', '=', 'call_transactions.organization_id')
            ->selectRaw('
                organizations.id,
                organizations.name,
                organizations.status,
                COUNT(call_transactions.id) as total_calls,
                COALESCE(SUM(call_transactions.cost), 0) as total_cost,
                COALESCE(SUM(call_transactions.revenue), 0) as total_revenue,
                COALESCE(SUM(call_transactions.profit), 0) as total_profit
            ')
            ->groupBy('organizations.id', 'organizations.name', 'organizations.status');

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where('organizations.name', 'like', "%{$search}%");
        }

        $filter = $request->input('profit_filter'); // profit_only | loss_only
        if ($filter === 'profit_only') {
            $query->havingRaw('COALESCE(SUM(call_transactions.profit), 0) > 0');
        } elseif ($filter === 'loss_only') {
            $query->havingRaw('COALESCE(SUM(call_transactions.profit), 0) < 0');
        }

        $perPage = min(100, max(10, (int) $request->input('per_page', 20)));
        $paginator = $query->orderByDesc('total_revenue')->paginate($perPage);

        $paginator->getCollection()->transform(function ($row) {
            $revenue = (float) $row->total_revenue;
            $profit = (float) $row->total_profit;
            $row->total_cost = round((float) $row->total_cost, 4);
            $row->total_revenue = round($revenue, 4);
            $row->total_profit = round($profit, 4);
            $row->margin_percent = $revenue > 0 ? round(($profit / $revenue) * 100, 2) : 0.0;

            return $row;
        });

        return response()->json($paginator);
    }

    public function dispatchMonthlyReport(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'month' => ['nullable', 'date_format:Y-m'],
        ]);

        SendMonthlyFinanceReportJob::dispatch($data['email'], $data['month'] ?? null);
        AuditLogger::log($request, 'finance.monthly_report_queued', null, $data);

        return response()->json(['message' => 'Monthly finance summary email queued for '.$data['email'].'.']);
    }

    private function ledgerQuery(Request $request): Builder
    {
        $query = CallTransaction::query();

        if ($orgId = $request->input('organization_id')) {
            $query->where('organization_id', $orgId);
        }

        if ($agentId = $request->input('agent_id')) {
            $query->where('agent_id', $agentId);
        }

        if ($from = $request->input('date_from')) {
            $query->whereDate('called_at', '>=', $from);
        }

        if ($to = $request->input('date_to')) {
            $query->whereDate('called_at', '<=', $to);
        }

        if (in_array($request->input('direction'), ['inbound', 'outbound'], true)) {
            $query->where('direction', $request->input('direction'));
        }

        if (in_array($request->input('call_type'), ['sip', 'web'], true)) {
            $query->where('call_type', $request->input('call_type'));
        }

        if ($request->input('profit_filter') === 'profit') {
            $query->where('profit', '>', 0);
        } elseif ($request->input('profit_filter') === 'loss') {
            $query->where('profit', '<', 0);
        }

        return $query;
    }
}
