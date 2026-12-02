<?php

namespace Tests\Feature;

use App\Models\Agent;
use App\Models\CallTransaction;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FinanceTotalsTest extends TestCase
{
    use RefreshDatabase;

    public function test_organization_totals_margin_and_profit_loss_filters(): void
    {
        $finance = User::factory()->create(['role' => User::ROLE_FINANCE, 'is_active' => true]);
        Sanctum::actingAs($finance);

        $profitOrg = Organization::create([
            'name' => 'Profitable Co',
            'slug' => 'profitable-co',
            'email' => 'p@test.com',
            'status' => 'active',
        ]);

        $lossOrg = Organization::create([
            'name' => 'LossMaker Co',
            'slug' => 'lossmaker-co',
            'email' => 'l@test.com',
            'status' => 'active',
        ]);

        $agentA = Agent::create([
            'organization_id' => $profitOrg->id,
            'name' => 'Agent A',
            'voice' => 'aurora-en',
            'languages' => ['en'],
            'direction' => 'inbound',
            'call_type' => 'web',
            'status' => 'active',
        ]);

        $agentB = Agent::create([
            'organization_id' => $lossOrg->id,
            'name' => 'Agent B',
            'voice' => 'atlas-deep',
            'languages' => ['en'],
            'direction' => 'outbound',
            'call_type' => 'sip',
            'status' => 'active',
        ]);

        CallTransaction::create([
            'organization_id' => $profitOrg->id,
            'agent_id' => $agentA->id,
            'call_sid' => 'CA_PROFIT_1',
            'direction' => 'inbound',
            'call_type' => 'web',
            'duration_seconds' => 120,
            'cost' => 2.0000,
            'revenue' => 10.0000,
            'profit' => 8.0000,
            'status' => 'completed',
            'called_at' => now(),
        ]);

        CallTransaction::create([
            'organization_id' => $lossOrg->id,
            'agent_id' => $agentB->id,
            'call_sid' => 'CA_LOSS_1',
            'direction' => 'outbound',
            'call_type' => 'sip',
            'duration_seconds' => 60,
            'cost' => 5.0000,
            'revenue' => 2.0000,
            'profit' => -3.0000,
            'status' => 'completed',
            'called_at' => now(),
        ]);

        // Profit-only filter
        $profitRes = $this->getJson('/api/finance/organizations?profit_filter=profit_only')->assertOk();
        $profitData = $profitRes->json('data');
        $this->assertCount(1, $profitData);
        $this->assertEquals('Profitable Co', $profitData[0]['name']);
        $this->assertEquals(80.0, $profitData[0]['margin_percent']);

        // Loss-only filter
        $lossRes = $this->getJson('/api/finance/organizations?profit_filter=loss_only')->assertOk();
        $lossData = $lossRes->json('data');
        $this->assertCount(1, $lossData);
        $this->assertEquals('LossMaker Co', $lossData[0]['name']);
        $this->assertEquals(-150.0, $lossData[0]['margin_percent']);
    }
}
