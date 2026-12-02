<?php

namespace App\Services;

use App\Models\CallTransaction;
use App\Models\Campaign;
use App\Models\CampaignContact;
use Illuminate\Support\Str;

class FakeDialerService
{
    /**
     * Simulate an outbound call attempt and record a CallTransaction on completion.
     *
     * @return array{status: string, duration_seconds: int, error: ?string}
     */
    public function dial(Campaign $campaign, CampaignContact $contact): array
    {
        $roll = random_int(1, 100);

        if ($roll <= 55) {
            $duration = random_int(18, 240);
            $minutes = $duration / 60;
            $cost = round($minutes * 0.032, 4);
            $revenue = round($minutes * 0.085, 4);

            CallTransaction::create([
                'organization_id' => $campaign->organization_id,
                'agent_id' => $campaign->agent_id,
                'campaign_id' => $campaign->id,
                'call_sid' => 'CA'.Str::upper(Str::random(24)),
                'direction' => 'outbound',
                'call_type' => $campaign->agent?->call_type ?? 'sip',
                'duration_seconds' => $duration,
                'cost' => $cost,
                'revenue' => $revenue,
                'profit' => round($revenue - $cost, 4),
                'status' => 'completed',
                'called_at' => now(),
            ]);

            return [
                'status' => CampaignContact::STATUS_ENDED,
                'duration_seconds' => $duration,
                'error' => null,
            ];
        }

        if ($roll <= 75) {
            return [
                'status' => CampaignContact::STATUS_UNANSWERED,
                'duration_seconds' => 0,
                'error' => 'No answer before ring timeout',
            ];
        }

        if ($roll <= 90) {
            return [
                'status' => CampaignContact::STATUS_DECLINED,
                'duration_seconds' => 0,
                'error' => 'Recipient declined call',
            ];
        }

        return [
            'status' => CampaignContact::STATUS_FAILED,
            'duration_seconds' => 0,
            'error' => 'Simulated SIP carrier congestion (503)',
        ];
    }
}
