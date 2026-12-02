<?php

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Package;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RolePermissionsTest extends TestCase
{
    use RefreshDatabase;

    public function test_support_cannot_access_finance_or_delete_organization_or_create_package(): void
    {
        $support = User::factory()->create(['role' => User::ROLE_SUPPORT, 'is_active' => true]);
        $org = Organization::create([
            'name' => 'Acme Voice',
            'slug' => 'acme-voice',
            'email' => 'ops@acme.test',
            'status' => 'active',
        ]);

        Sanctum::actingAs($support);

        $this->getJson('/api/finance/ledger')->assertForbidden();
        $this->getJson('/api/finance/organizations')->assertForbidden();
        $this->getJson('/api/payments/gateway')->assertForbidden();
        $this->deleteJson("/api/organizations/{$org->id}")->assertForbidden();
        $this->postJson('/api/packages', [
            'name' => 'Pro',
            'price_cents' => 5000,
            'credits' => 1000,
        ])->assertForbidden();

        // Support CAN access organizations list and campaigns
        $this->getJson('/api/organizations')->assertOk();
        $this->getJson('/api/campaigns')->assertOk();
    }

    public function test_finance_can_access_finance_and_packages_read_but_cannot_mutate_orgs_or_gateway(): void
    {
        $finance = User::factory()->create(['role' => User::ROLE_FINANCE, 'is_active' => true]);
        Sanctum::actingAs($finance);

        $this->getJson('/api/finance/ledger')->assertOk();
        $this->getJson('/api/finance/organizations')->assertOk();
        $this->getJson('/api/payments/gateway')->assertOk();

        $this->postJson('/api/organizations', [
            'name' => 'Blocked Org',
            'email' => 'blocked@test.com',
        ])->assertForbidden();

        $this->putJson('/api/payments/gateway', ['mode' => 'test'])->assertForbidden();
        $this->getJson('/api/campaigns')->assertForbidden();
    }

    public function test_super_admin_has_full_access(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_SUPER_ADMIN, 'is_active' => true]);
        Sanctum::actingAs($admin);

        $this->postJson('/api/packages', [
            'name' => 'Enterprise',
            'price_cents' => 9900,
            'credits' => 5000,
        ])->assertCreated();

        $this->putJson('/api/payments/gateway', [
            'mode' => 'test',
            'secret_key' => 'sk_test_1234567890abcdef',
        ])->assertOk();

        $this->assertDatabaseCount('packages', 1);
    }
}
