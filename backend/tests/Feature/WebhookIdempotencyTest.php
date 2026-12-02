<?php

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Package;
use App\Models\PackagePurchase;
use App\Models\PaymentGateway;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WebhookIdempotencyTest extends TestCase
{
    use RefreshDatabase;

    public function test_same_stripe_webhook_delivered_twice_credits_wallet_only_once(): void
    {
        $org = Organization::create([
            'name' => 'Idempotent Corp',
            'slug' => 'idempotent-corp',
            'email' => 'billing@idempotent.test',
            'status' => 'active',
            'wallet_balance' => 100.0000,
        ]);

        $package = Package::create([
            'name' => 'Starter 1K',
            'price_cents' => 4900,
            'credits' => 1000,
            'status' => 'active',
        ]);

        $purchase = PackagePurchase::create([
            'organization_id' => $org->id,
            'package_id' => $package->id,
            'amount_cents' => 4900,
            'credits_granted' => 1000,
            'status' => 'pending',
            'stripe_session_id' => 'cs_test_idemp_001',
        ]);

        $payload = [
            'id' => 'evt_test_unique_999',
            'type' => 'checkout.session.completed',
            'data' => [
                'object' => [
                    'id' => 'cs_test_idemp_001',
                    'payment_intent' => 'pi_test_001',
                    'metadata' => [
                        'purchase_id' => (string) $purchase->id,
                    ],
                ],
            ],
        ];

        $first = $this->postJson('/api/webhooks/stripe', $payload);
        $first->assertOk()->assertJson(['status' => 'credited']);

        $this->assertEquals(1100.0, (float) $org->fresh()->wallet_balance);
        $this->assertEquals('completed', $purchase->fresh()->status);

        // Deliver exact same webhook event a second time
        $second = $this->postJson('/api/webhooks/stripe', $payload);
        $second->assertOk()->assertJson(['status' => 'already_processed']);

        // Wallet must NOT be credited twice
        $this->assertEquals(1100.0, (float) $org->fresh()->wallet_balance);
        $this->assertDatabaseCount('stripe_events', 1);
    }

    public function test_gateway_keys_are_encrypted_at_rest_and_masked_in_api_response(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_SUPER_ADMIN, 'is_active' => true]);
        Sanctum::actingAs($admin);

        $secret = 'sk_test_51SuperSecretKeyValue9999';
        $this->putJson('/api/payments/gateway', [
            'mode' => 'test',
            'secret_key' => $secret,
        ])->assertOk()
            ->assertJsonMissing(['secret_key' => $secret]);

        $raw = DB::table('payment_gateways')->where('provider', 'stripe')->value('secret_key');
        $this->assertNotEquals($secret, $raw);
        $this->assertEquals($secret, PaymentGateway::where('provider', 'stripe')->first()->secret_key);
    }
}
