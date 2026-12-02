<?php

namespace Tests\Feature;

use App\Models\Agent;
use App\Models\Campaign;
use App\Models\CampaignContact;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CampaignLifecycleTest extends TestCase
{
    use RefreshDatabase;

    public function test_campaign_upload_deduplicates_blocks_active_conflicts_and_supports_pause_resume_stop(): void
    {
        Queue::fake();

        $support = User::factory()->create(['role' => User::ROLE_SUPPORT, 'is_active' => true]);
        Sanctum::actingAs($support);

        $org = Organization::create([
            'name' => 'Outreach Inc',
            'slug' => 'outreach-inc',
            'email' => 'ops@outreach.test',
            'status' => 'active',
            'max_concurrent_calls' => 2,
        ]);

        $agent1 = Agent::create([
            'organization_id' => $org->id,
            'name' => 'Outbound Bot 1',
            'phone_number' => '+14155550101',
            'voice' => 'aurora-en',
            'languages' => ['en'],
            'direction' => 'outbound',
            'call_type' => 'sip',
            'status' => 'active',
        ]);

        $agent2 = Agent::create([
            'organization_id' => $org->id,
            'name' => 'Outbound Bot 2',
            'phone_number' => '+14155550102',
            'voice' => 'atlas-deep',
            'languages' => ['en'],
            'direction' => 'outbound',
            'call_type' => 'sip',
            'status' => 'active',
        ]);

        // CSV with 1 duplicate phone number
        $csv = "phone,name,context,company\n+14155551111,Alice,Demo,Acme\n+14155551111,Alice Dup,Demo,Acme\n+14155552222,Bob,Renewal,Beta\n";
        $file = UploadedFile::fake()->createWithContent('contacts.csv', $csv);

        $res = $this->post('/api/campaigns', [
            'organization_id' => $org->id,
            'agent_id' => $agent1->id,
            'name' => 'Wave 1',
            'outbound_number' => '+14155550101',
            'file' => $file,
        ], ['Accept' => 'application/json']);

        $res->assertCreated()
            ->assertJsonPath('import_stats.valid', 2)
            ->assertJsonPath('import_stats.duplicates_removed', 1);

        $campaignId = $res->json('campaign.id');

        // Cannot create another active campaign for agent1
        $file2 = UploadedFile::fake()->createWithContent('contacts2.csv', "phone,name\n+14155553333,Charlie\n");
        $this->post('/api/campaigns', [
            'organization_id' => $org->id,
            'agent_id' => $agent1->id,
            'name' => 'Wave 2 Same Agent',
            'outbound_number' => '+14155550101',
            'file' => $file2,
        ], ['Accept' => 'application/json'])->assertUnprocessable();

        // Cannot upload phone already in another active campaign of the same org (even on agent2)
        $file3 = UploadedFile::fake()->createWithContent('contacts3.csv', "phone,name\n+14155551111,Alice Conflict\n");
        $this->post('/api/campaigns', [
            'organization_id' => $org->id,
            'agent_id' => $agent2->id,
            'name' => 'Wave 3 Conflicting Number',
            'outbound_number' => '+14155550102',
            'file' => $file3,
        ], ['Accept' => 'application/json'])->assertUnprocessable();

        // Pause -> Resume -> Stop
        $this->postJson("/api/campaigns/{$campaignId}/pause")
            ->assertOk()
            ->assertJsonPath('campaign.status', Campaign::STATUS_PAUSED);

        $this->postJson("/api/campaigns/{$campaignId}/resume")
            ->assertOk()
            ->assertJsonPath('campaign.status', Campaign::STATUS_RUNNING);

        $this->postJson("/api/campaigns/{$campaignId}/stop")
            ->assertOk()
            ->assertJsonPath('campaign.status', Campaign::STATUS_STOPPED);

        $this->assertEquals(
            2,
            CampaignContact::where('campaign_id', $campaignId)
                ->where('status', CampaignContact::STATUS_CANCELLED)
                ->count()
        );
    }
}
