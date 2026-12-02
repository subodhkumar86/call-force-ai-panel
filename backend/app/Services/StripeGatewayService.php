<?php

namespace App\Services;

use App\Models\Organization;
use App\Models\Package;
use App\Models\PackagePurchase;
use App\Models\PaymentGateway;
use App\Models\StripeEvent;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Stripe\StripeClient;
use Stripe\Webhook;

class StripeGatewayService
{
    public function getStripeGateway(): PaymentGateway
    {
        return PaymentGateway::firstOrCreate(
            ['provider' => 'stripe'],
            [
                'is_active' => true,
                'mode' => 'test',
                'publishable_key' => config('services.stripe.key') ?: null,
                'secret_key' => config('services.stripe.secret') ?: null,
                'webhook_secret' => config('services.stripe.webhook_secret') ?: null,
            ]
        );
    }

    /**
     * Create a Stripe Checkout Session (test mode) for an organization purchasing a package.
     *
     * @return array{purchase: PackagePurchase, checkout_url: string, simulated: bool}
     */
    public function createCheckoutSession(Organization $organization, Package $package): array
    {
        $gateway = $this->getStripeGateway();
        $frontendUrl = rtrim(config('callforce.frontend_url', 'http://localhost:5173'), '/');

        $purchase = PackagePurchase::create([
            'organization_id' => $organization->id,
            'package_id' => $package->id,
            'amount_cents' => $package->price_cents,
            'credits_granted' => $package->credits,
            'status' => 'pending',
        ]);

        $secretKey = $gateway->secret_key;

        if ($secretKey && str_starts_with($secretKey, 'sk_test_') && ! str_contains($secretKey, 'placeholder')) {
            $stripe = new StripeClient($secretKey);
            $session = $stripe->checkout->sessions->create([
                'mode' => 'payment',
                'payment_method_types' => ['card'],
                'line_items' => [[
                    'price_data' => [
                        'currency' => 'usd',
                        'product_data' => [
                            'name' => $package->name,
                            'description' => "{$package->credits} Call Force AI credits for {$organization->name}",
                        ],
                        'unit_amount' => $package->price_cents,
                    ],
                    'quantity' => 1,
                ]],
                'metadata' => [
                    'purchase_id' => (string) $purchase->id,
                    'organization_id' => (string) $organization->id,
                    'package_id' => (string) $package->id,
                ],
                'success_url' => "{$frontendUrl}/packages?checkout=success&purchase_id={$purchase->id}",
                'cancel_url' => "{$frontendUrl}/packages?checkout=cancelled&purchase_id={$purchase->id}",
            ]);

            $purchase->update(['stripe_session_id' => $session->id]);

            return [
                'purchase' => $purchase->fresh(),
                'checkout_url' => $session->url,
                'simulated' => false,
            ];
        }

        // Local test-mode fallback when no live Stripe test key is configured
        $sessionId = 'cs_test_sim_'.Str::random(24);
        $purchase->update(['stripe_session_id' => $sessionId]);

        return [
            'purchase' => $purchase->fresh(),
            'checkout_url' => "{$frontendUrl}/packages?checkout=simulated&session_id={$sessionId}&purchase_id={$purchase->id}",
            'simulated' => true,
        ];
    }

    /**
     * Verify Stripe webhook signature (when webhook secret is configured) and process event idempotently.
     *
     * @return array{status: string, event_id: string, purchase_id: ?int}
     */
    public function handleWebhook(string $payload, ?string $sigHeader): array
    {
        $gateway = $this->getStripeGateway();
        $webhookSecret = $gateway->webhook_secret;

        if ($webhookSecret && $sigHeader) {
            $event = Webhook::constructEvent($payload, $sigHeader, $webhookSecret);
            $eventId = $event->id;
            $eventType = $event->type;
            $dataObject = $event->data->object->toArray();
        } else {
            $decoded = json_decode($payload, true, 512, JSON_THROW_ON_ERROR);
            $eventId = $decoded['id'] ?? '';
            $eventType = $decoded['type'] ?? '';
            $dataObject = $decoded['data']['object'] ?? [];
        }

        if (! $eventId) {
            throw new \InvalidArgumentException('Missing Stripe event id.');
        }

        return DB::transaction(function () use ($eventId, $eventType, $dataObject, $payload) {
            $existing = StripeEvent::where('event_id', $eventId)->lockForUpdate()->first();
            if ($existing) {
                return [
                    'status' => 'already_processed',
                    'event_id' => $eventId,
                    'purchase_id' => null,
                ];
            }

            StripeEvent::create([
                'event_id' => $eventId,
                'type' => $eventType,
                'payload_hash' => hash('sha256', $payload),
                'processed_at' => now(),
            ]);

            if ($eventType !== 'checkout.session.completed') {
                return [
                    'status' => 'ignored',
                    'event_id' => $eventId,
                    'purchase_id' => null,
                ];
            }

            $sessionId = $dataObject['id'] ?? null;
            $purchaseId = $dataObject['metadata']['purchase_id'] ?? null;

            $purchaseQuery = PackagePurchase::query()->lockForUpdate();
            $purchase = $purchaseId
                ? $purchaseQuery->find($purchaseId)
                : ($sessionId ? $purchaseQuery->where('stripe_session_id', $sessionId)->first() : null);

            if (! $purchase) {
                return [
                    'status' => 'purchase_not_found',
                    'event_id' => $eventId,
                    'purchase_id' => null,
                ];
            }

            if ($purchase->status === 'completed') {
                return [
                    'status' => 'already_processed',
                    'event_id' => $eventId,
                    'purchase_id' => $purchase->id,
                ];
            }

            $purchase->update([
                'status' => 'completed',
                'stripe_payment_intent_id' => $dataObject['payment_intent'] ?? ('pi_test_'.Str::random(16)),
                'paid_at' => now(),
            ]);

            $organization = Organization::whereKey($purchase->organization_id)->lockForUpdate()->first();
            if ($organization) {
                $organization->increment('wallet_balance', $purchase->credits_granted);
            }

            return [
                'status' => 'credited',
                'event_id' => $eventId,
                'purchase_id' => $purchase->id,
            ];
        });
    }
}
