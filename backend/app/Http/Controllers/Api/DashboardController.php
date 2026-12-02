<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\CallTransaction;
use App\Models\Campaign;
use App\Models\Organization;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $monthStart = now()->startOfMonth();
        $monthEnd = now()->endOfMonth();

        $orgCounts = Organization::query()
            ->selectRaw("SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_count, SUM(CASE WHEN status = 'inactive' THEN 1 ELSE 0 END) as inactive_count")
            ->first();

        $activeAgents = Agent::where('status', 'active')->count();
        $totalAgents = Agent::count();

        $monthStats = CallTransaction::query()
            ->whereBetween('called_at', [$monthStart, $monthEnd])
            ->selectRaw('COUNT(*) as calls_count, COALESCE(SUM(revenue), 0) as revenue, COALESCE(SUM(cost), 0) as cost, COALESCE(SUM(profit), 0) as profit')
            ->first();

        $allTimeStats = CallTransaction::query()
            ->selectRaw('COUNT(*) as calls_count, COALESCE(SUM(revenue), 0) as revenue, COALESCE(SUM(cost), 0) as cost, COALESCE(SUM(profit), 0) as profit')
            ->first();

        $twelveMonthsAgo = now()->subMonths(11)->startOfMonth();
        $driver = DB::connection()->getDriverName();
        $monthExpr = match ($driver) {
            'sqlite' => "strftime('%Y-%m', called_at)",
            'pgsql' => "to_char(called_at, 'YYYY-MM')",
            default => "DATE_FORMAT(called_at, '%Y-%m')",
        };

        $monthlyRows = CallTransaction::query()
            ->where('called_at', '>=', $twelveMonthsAgo)
            ->selectRaw("{$monthExpr} as month, COALESCE(SUM(revenue), 0) as revenue, COALESCE(SUM(cost), 0) as cost, COALESCE(SUM(profit), 0) as profit, COUNT(*) as calls")
            ->groupByRaw($monthExpr)
            ->orderBy('month')
            ->get()
            ->keyBy('month');

        $chart = [];
        for ($i = 11; $i >= 0; $i--) {
            $m = now()->subMonths($i)->format('Y-m');
            $row = $monthlyRows->get($m);
            $chart[] = [
                'month' => $m,
                'label' => now()->subMonths($i)->format('M Y'),
                'revenue' => round((float) ($row->revenue ?? 0), 2),
                'cost' => round((float) ($row->cost ?? 0), 2),
                'profit' => round((float) ($row->profit ?? 0), 2),
                'calls' => (int) ($row->calls ?? 0),
            ];
        }

        $activeCampaigns = Campaign::whereIn('status', Campaign::ACTIVE_STATUSES)->count();

        return response()->json([
            'organizations' => [
                'active' => (int) ($orgCounts->active_count ?? 0),
                'inactive' => (int) ($orgCounts->inactive_count ?? 0),
            ],
            'agents' => [
                'active' => $activeAgents,
                'total' => $totalAgents,
            ],
            'this_month' => [
                'calls' => (int) ($monthStats->calls_count ?? 0),
                'revenue' => round((float) ($monthStats->revenue ?? 0), 2),
                'cost' => round((float) ($monthStats->cost ?? 0), 2),
                'profit' => round((float) ($monthStats->profit ?? 0), 2),
            ],
            'all_time' => [
                'calls' => (int) ($allTimeStats->calls_count ?? 0),
                'revenue' => round((float) ($allTimeStats->revenue ?? 0), 2),
                'cost' => round((float) ($allTimeStats->cost ?? 0), 2),
                'profit' => round((float) ($allTimeStats->profit ?? 0), 2),
            ],
            'active_campaigns' => $activeCampaigns,
            'monthly_chart' => $chart,
        ]);
    }
}
