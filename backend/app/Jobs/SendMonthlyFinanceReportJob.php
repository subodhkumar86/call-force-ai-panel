<?php

namespace App\Jobs;

use App\Mail\MonthlyFinanceSummaryMail;
use App\Models\CallTransaction;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Mail;

class SendMonthlyFinanceReportJob implements ShouldQueue
{
    use Queueable;

    public function __construct(public string $recipientEmail, public ?string $month = null)
    {
    }

    public function handle(): void
    {
        $target = $this->month ? now()->parse($this->month.'-01') : now()->subMonth();
        $start = $target->copy()->startOfMonth();
        $end = $target->copy()->endOfMonth();

        $agg = CallTransaction::query()
            ->whereBetween('called_at', [$start, $end])
            ->selectRaw('COUNT(*) as total_calls, COALESCE(SUM(revenue), 0) as total_revenue, COALESCE(SUM(cost), 0) as total_cost, COALESCE(SUM(profit), 0) as total_profit')
            ->first();

        $summary = [
            'period' => $target->format('Y-m'),
            'total_calls' => (int) $agg->total_calls,
            'total_revenue' => number_format((float) $agg->total_revenue, 2),
            'total_cost' => number_format((float) $agg->total_cost, 2),
            'total_profit' => number_format((float) $agg->total_profit, 2),
        ];

        Mail::to($this->recipientEmail)->send(new MonthlyFinanceSummaryMail($summary));
    }
}
