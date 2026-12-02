<?php

namespace Database\Seeders;

use App\Models\Agent;
use App\Models\AuditLog;
use App\Models\CallTransaction;
use App\Models\Campaign;
use App\Models\CampaignContact;
use App\Models\Organization;
use App\Models\Package;
use App\Models\PackagePurchase;
use App\Models\PaymentGateway;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $password = Hash::make('Password123!');

        $superAdmin = User::updateOrCreate(['email' => 'superadmin@callforce.local'], [
            'name' => 'Alex Rivera',
            'password' => $password,
            'role' => User::ROLE_SUPER_ADMIN,
            'is_active' => true,
        ]);

        User::updateOrCreate(['email' => 'finance@callforce.local'], [
            'name' => 'Priya Nair',
            'password' => $password,
            'role' => User::ROLE_FINANCE,
            'is_active' => true,
        ]);

        User::updateOrCreate(['email' => 'support@callforce.local'], [
            'name' => 'Jordan Chen',
            'password' => $password,
            'role' => User::ROLE_SUPPORT,
            'is_active' => true,
        ]);

        PaymentGateway::updateOrCreate(['provider' => 'stripe'], [
            'is_active' => true,
            'mode' => 'test',
            'publishable_key' => 'pk_test_51CallForceDemoKey0000000000000000000000000000004242',
            'secret_key' => 'sk_test_51CallForceDemoSecret0000000000000000000000000009876',
            'webhook_secret' => 'whsec_CallForceDemoWebhookSecret00000000000000000000001a2b',
        ]);

        $packages = Package::count() > 0
            ? Package::all()
            : collect([
                ['name' => 'Starter 1K', 'description' => '1,000 voice AI credits for small teams', 'price_cents' => 4900, 'credits' => 1000, 'status' => 'active'],
                ['name' => 'Growth 5K', 'description' => '5,000 voice AI credits with priority routing', 'price_cents' => 19900, 'credits' => 5000, 'status' => 'active'],
                ['name' => 'Scale 20K', 'description' => '20,000 voice AI credits for outbound campaigns', 'price_cents' => 69900, 'credits' => 20000, 'status' => 'active'],
                ['name' => 'Enterprise 100K', 'description' => '100,000 voice AI credits with dedicated SIP trunks', 'price_cents' => 299900, 'credits' => 100000, 'status' => 'active'],
            ])->map(fn ($p) => Package::create($p));

        if (Organization::count() > 0) {
            return;
        }

        $companies = ['Northstar', 'Apex', 'Veridian', 'Cobalt', 'Vanguard', 'Summit', 'Horizon', 'Nexus', 'Pulse', 'Stratos', 'Meridian', 'Vector'];
        $suffixes = ['Labs', 'Logistics', 'Health', 'Retail', 'Systems', 'Cloud', 'Dynamics', 'Finance', 'Group', 'Solutions'];
        $firstNames = ['Maya', 'Liam', 'Sofia', 'Noah', 'Aria', 'Ethan', 'Zoe', 'Lucas', 'Chloe', 'Mateo', 'Nora', 'Caleb'];
        $lastNames = ['Lin', 'Patel', 'Gomez', 'Kim', 'Shah', 'Brooks', 'Reed', 'Hayes', 'Park', 'Diaz', 'Cole', 'Ross'];
        $orgRows = [];
        $now = now();

        for ($i = 1; $i <= 55; $i++) {
            $base = $companies[$i % count($companies)].' '.$suffixes[($i * 3) % count($suffixes)];
            $name = "{$base} {$i}";
            $createdAt = $now->copy()->subDays(random_int(1, 340));
            $orgRows[] = [
                'name' => $name,
                'slug' => Str::slug($name).'-'.Str::lower(Str::random(4)),
                'email' => "ops{$i}@".Str::slug($base).'.example.com',
                'status' => $i <= 44 ? 'active' : 'inactive',
                'wallet_balance' => round(random_int(100, 15000) + (random_int(0, 99) / 100), 4),
                'max_concurrent_calls' => random_int(2, 8),
                'sms_enabled' => $i % 2 === 0,
                'call_transfer_enabled' => $i % 3 !== 0,
                'caller_memory_enabled' => $i % 4 === 0,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ];
        }

        Organization::insert($orgRows);
        $orgIds = Organization::pluck('id')->all();

        $voices = ['aurora-en', 'atlas-deep', 'lyra-warm', 'orion-pro', 'nova-clear'];
        $langSets = [['en'], ['en', 'es'], ['en', 'fr'], ['en', 'de'], ['en', 'hi']];
        $agentRows = [];

        for ($i = 1; $i <= 220; $i++) {
            $orgId = $orgIds[($i - 1) % count($orgIds)];
            $direction = $i % 2 === 0 ? 'outbound' : 'inbound';
            $callType = $i % 3 === 0 ? 'sip' : 'web';
            $transferEnabled = $i % 3 !== 0;

            $agentRows[] = [
                'organization_id' => $orgId,
                'name' => $firstNames[$i % count($firstNames)].' AI '.($direction === 'outbound' ? 'Dialer' : 'Concierge')." #{$i}",
                'phone_number' => '+1415'.str_pad((string) (5500000 + $i), 7, '0', STR_PAD_LEFT),
                'voice' => $voices[array_rand($voices)],
                'languages' => json_encode($langSets[array_rand($langSets)]),
                'direction' => $direction,
                'call_type' => $callType,
                'status' => $i <= 190 ? 'active' : 'inactive',
                'call_transfer_settings' => json_encode([
                    'enabled' => $transferEnabled,
                    'target_number' => $transferEnabled ? '+14155550199' : null,
                    'condition' => $transferEnabled ? 'When caller requests human specialist' : null,
                    'timeout_seconds' => 25,
                ]),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        Agent::insert($agentRows);
        $agentsByOrg = Agent::all(['id', 'organization_id', 'direction', 'call_type'])->groupBy('organization_id');

        // 22,000 CallTransactions in chunks for fast seeding
        // Make orgs at index 0..5 loss-making on average so loss_only filter has clear data
        $lossOrgIds = array_slice($orgIds, 0, 6);
        $txChunk = [];
        $totalTx = 22000;

        for ($i = 1; $i <= $totalTx; $i++) {
            $orgId = $orgIds[array_rand($orgIds)];
            $orgAgents = $agentsByOrg->get($orgId);
            $agent = $orgAgents->random();
            $duration = random_int(12, 360);
            $minutes = $duration / 60;

            $isLossOrg = in_array($orgId, $lossOrgIds, true);
            $cost = round($minutes * (random_int(28, 45) / 1000), 4);
            $revenue = $isLossOrg
                ? round($cost * (random_int(60, 92) / 100), 4)
                : round($cost * (random_int(145, 290) / 100), 4);
            $profit = round($revenue - $cost, 4);

            $calledAt = $now->copy()->subDays(random_int(0, 355))->subMinutes(random_int(0, 1439));

            $txChunk[] = [
                'organization_id' => $orgId,
                'agent_id' => $agent->id,
                'campaign_id' => null,
                'call_sid' => 'CA'.str_pad((string) $i, 10, '0', STR_PAD_LEFT).Str::upper(Str::random(12)),
                'direction' => $agent->direction,
                'call_type' => $agent->call_type,
                'duration_seconds' => $duration,
                'cost' => $cost,
                'revenue' => $revenue,
                'profit' => $profit,
                'status' => $i % 25 === 0 ? 'failed' : 'completed',
                'called_at' => $calledAt,
                'created_at' => $calledAt,
                'updated_at' => $calledAt,
            ];

            if (count($txChunk) === 1000) {
                DB::table('call_transactions')->insert($txChunk);
                $txChunk = [];
            }
        }
        if (! empty($txChunk)) {
            DB::table('call_transactions')->insert($txChunk);
        }

        // Package purchases
        for ($i = 1; $i <= 35; $i++) {
            $pkg = $packages->random();
            $orgId = $orgIds[array_rand($orgIds)];
            $paidAt = $now->copy()->subDays(random_int(1, 180));
            PackagePurchase::create([
                'organization_id' => $orgId,
                'package_id' => $pkg->id,
                'amount_cents' => $pkg->price_cents,
                'credits_granted' => $pkg->credits,
                'status' => $i <= 30 ? 'completed' : 'pending',
                'stripe_session_id' => 'cs_test_seed_'.Str::random(20),
                'stripe_payment_intent_id' => $i <= 30 ? 'pi_test_seed_'.Str::random(16) : null,
                'paid_at' => $i <= 30 ? $paidAt : null,
            ]);
        }

        // Seed 4 sample campaigns with contacts
        $campaignSpecs = [
            ['name' => 'Q4 Renewal Outreach', 'status' => Campaign::STATUS_COMPLETED, 'contacts' => 25],
            ['name' => 'Enterprise Demo Follow-up', 'status' => Campaign::STATUS_PAUSED, 'contacts' => 20],
            ['name' => 'Billing Reminder Wave', 'status' => Campaign::STATUS_STOPPED, 'contacts' => 15],
            ['name' => 'Product Launch VIPs', 'status' => Campaign::STATUS_COMPLETED, 'contacts' => 18],
        ];

        foreach ($campaignSpecs as $idx => $spec) {
            $orgId = $orgIds[$idx + 6];
            $agent = $agentsByOrg->get($orgId)->first();
            $campaign = Campaign::create([
                'organization_id' => $orgId,
                'agent_id' => $agent->id,
                'name' => $spec['name'],
                'outbound_number' => $agent->phone_number ?? '+14155550100',
                'status' => $spec['status'],
                'total_contacts' => $spec['contacts'],
                'started_at' => $now->copy()->subDays(5 - $idx),
                'completed_at' => in_array($spec['status'], [Campaign::STATUS_COMPLETED, Campaign::STATUS_STOPPED], true)
                    ? $now->copy()->subDays(4 - $idx)
                    : null,
            ]);

            $contactRows = [];
            for ($c = 1; $c <= $spec['contacts']; $c++) {
                $status = match ($spec['status']) {
                    Campaign::STATUS_COMPLETED => collect(['ended', 'ended', 'unanswered', 'declined', 'failed'])->random(),
                    Campaign::STATUS_PAUSED => $c <= 8 ? 'ended' : 'pending',
                    Campaign::STATUS_STOPPED => $c <= 5 ? 'ended' : 'cancelled',
                    default => 'pending',
                };
                $contactRows[] = [
                    'campaign_id' => $campaign->id,
                    'organization_id' => $orgId,
                    'phone' => '+14156'.str_pad((string) ($idx * 1000 + $c), 6, '0', STR_PAD_LEFT),
                    'name' => $firstNames[$c % count($firstNames)].' '.$lastNames[($c + $idx) % count($lastNames)],
                    'context' => 'Interested in AI voice automation',
                    'custom_fields' => json_encode(['company' => $companies[$c % count($companies)].' '.$suffixes[$c % count($suffixes)], 'tier' => 'pro']),
                    'status' => $status,
                    'attempts' => $status === 'pending' || $status === 'cancelled' ? 0 : 1,
                    'duration_seconds' => $status === 'ended' ? random_int(25, 190) : 0,
                    'last_error' => $status === 'failed' ? 'Simulated carrier timeout' : null,
                    'dialed_at' => $status === 'pending' || $status === 'cancelled' ? null : $now->copy()->subDays(4 - $idx),
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
            CampaignContact::insert($contactRows);
        }

        AuditLog::create([
            'user_id' => $superAdmin->id,
            'action' => 'system.seeded',
            'auditable_type' => 'User',
            'auditable_id' => $superAdmin->id,
            'metadata' => ['organizations' => 55, 'agents' => 220, 'transactions' => $totalTx],
            'ip_address' => '127.0.0.1',
            'created_at' => $now,
        ]);
    }
}
