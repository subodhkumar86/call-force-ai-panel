<?php

namespace App\Jobs;

use App\Models\Campaign;
use App\Models\CampaignContact;
use App\Services\FakeDialerService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

class ProcessCampaignDialJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(public int $campaignId)
    {
    }

    public function handle(FakeDialerService $dialer): void
    {
        $campaign = Campaign::with(['organization', 'agent'])->find($this->campaignId);

        if (! $campaign || $campaign->status !== Campaign::STATUS_RUNNING) {
            return;
        }

        $maxConcurrent = max(1, (int) ($campaign->organization?->max_concurrent_calls ?? 3));

        $activeOrgCalls = CampaignContact::query()
            ->where('organization_id', $campaign->organization_id)
            ->whereIn('status', [CampaignContact::STATUS_DIALING, CampaignContact::STATUS_IN_PROGRESS])
            ->count();

        $slots = $maxConcurrent - $activeOrgCalls;
        if ($slots <= 0) {
            // Re-queue briefly if organization concurrency limit is saturated
            if (config('queue.default') !== 'sync') {
                self::dispatch($this->campaignId)->delay(now()->addSeconds(2));
            }
            return;
        }

        $contacts = DB::transaction(function () use ($campaign, $slots) {
            $batch = CampaignContact::query()
                ->where('campaign_id', $campaign->id)
                ->where('status', CampaignContact::STATUS_PENDING)
                ->orderBy('id')
                ->limit($slots)
                ->lockForUpdate()
                ->get();

            foreach ($batch as $contact) {
                $contact->update([
                    'status' => CampaignContact::STATUS_DIALING,
                    'attempts' => $contact->attempts + 1,
                    'dialed_at' => now(),
                ]);
            }

            return $batch;
        });

        foreach ($contacts as $contact) {
            $campaign->refresh();
            if ($campaign->status !== Campaign::STATUS_RUNNING) {
                $contact->update([
                    'status' => $campaign->status === Campaign::STATUS_STOPPED
                        ? CampaignContact::STATUS_CANCELLED
                        : CampaignContact::STATUS_PENDING,
                ]);
                continue;
            }

            $contact->update(['status' => CampaignContact::STATUS_IN_PROGRESS]);

            $result = $dialer->dial($campaign, $contact);

            $contact->update([
                'status' => $result['status'],
                'duration_seconds' => $result['duration_seconds'],
                'last_error' => $result['error'],
            ]);
        }

        $campaign->refresh();
        if ($campaign->status !== Campaign::STATUS_RUNNING) {
            return;
        }

        $remainingPending = CampaignContact::query()
            ->where('campaign_id', $campaign->id)
            ->where('status', CampaignContact::STATUS_PENDING)
            ->exists();

        if ($remainingPending) {
            self::dispatch($this->campaignId);
        } else {
            $campaign->update([
                'status' => Campaign::STATUS_COMPLETED,
                'completed_at' => now(),
            ]);
        }
    }
}
