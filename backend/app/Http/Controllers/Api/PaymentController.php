<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\Package;
use App\Models\PackagePurchase;
use App\Models\PaymentGateway;
use App\Services\AuditLogger;
use App\Services\StripeGatewayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PaymentController extends Controller
{
    public function checkout(Request $request, StripeGatewayService $stripe): JsonResponse
    {
        $data = $request->validate([
            'organization_id' => ['required', 'exists:organizations,id'],
            'package_id' => ['required', 'exists:packages,id'],
        ]);

        $organization = Organization::findOrFail($data['organization_id']);
        $package = Package::where('status', 'active')->findOrFail($data['package_id']);

        $result = $stripe->createCheckoutSession($organization, $package);
        AuditLogger::log($request, 'payment.checkout_created', $result['purchase'], [
            'organization_id' => $organization->id,
            'package_id' => $package->id,
            'simulated' => $result['simulated'],
        ]);

        return response()->json($result, 201);
    }

    public function simulateWebhookForPurchase(Request $request, PackagePurchase $purchase, StripeGatewayService $stripe): JsonResponse
    {
        $eventId = 'evt_test_sim_'.Str::random(18);
        $payload = json_encode([
            'id' => $eventId,
            'type' => 'checkout.session.completed',
            'data' => [
                'object' => [
                    'id' => $purchase->stripe_session_id,
                    'payment_intent' => 'pi_test_sim_'.Str::random(16),
                    'metadata' => [
                        'purchase_id' => (string) $purchase->id,
                        'organization_id' => (string) $purchase->organization_id,
                        'package_id' => (string) $purchase->package_id,
                    ],
                ],
            ],
        ], JSON_THROW_ON_ERROR);

        $result = $stripe->handleWebhook($payload, null);
        AuditLogger::log($request, 'payment.simulated_webhook', $purchase, $result);

        return response()->json($result);
    }

    public function webhook(Request $request, StripeGatewayService $stripe): JsonResponse
    {
        try {
            $result = $stripe->handleWebhook(
                $request->getContent(),
                $request->header('Stripe-Signature')
            );

            return response()->json($result);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 400);
        }
    }

    public function getGateway(StripeGatewayService $stripe): JsonResponse
    {
        $gateway = $stripe->getStripeGateway();

        return response()->json([
            'gateway' => [
                'id' => $gateway->id,
                'provider' => $gateway->provider,
                'is_active' => $gateway->is_active,
                'mode' => $gateway->mode,
                'publishable_key_masked' => PaymentGateway::maskKey($gateway->publishable_key),
                'secret_key_masked' => PaymentGateway::maskKey($gateway->secret_key),
                'webhook_secret_masked' => PaymentGateway::maskKey($gateway->webhook_secret),
                'has_secret_key' => ! empty($gateway->secret_key),
                'has_webhook_secret' => ! empty($gateway->webhook_secret),
                'updated_at' => $gateway->updated_at,
            ],
        ]);
    }

    public function updateGateway(Request $request, StripeGatewayService $stripe): JsonResponse
    {
        $data = $request->validate([
            'is_active' => ['sometimes', 'boolean'],
            'mode' => ['sometimes', 'in:test,live'],
            'publishable_key' => ['nullable', 'string', 'max:255'],
            'secret_key' => ['nullable', 'string', 'max:255'],
            'webhook_secret' => ['nullable', 'string', 'max:255'],
        ]);

        $gateway = $stripe->getStripeGateway();
        $updates = [];
        foreach (['is_active', 'mode'] as $field) {
            if (array_key_exists($field, $data)) {
                $updates[$field] = $data[$field];
            }
        }
        foreach (['publishable_key', 'secret_key', 'webhook_secret'] as $secretField) {
            if (! empty($data[$secretField])) {
                $updates[$secretField] = $data[$secretField];
            }
        }

        $gateway->update($updates);
        AuditLogger::log($request, 'payment_gateway.updated', $gateway, ['fields' => array_keys($updates)]);

        return $this->getGateway($stripe);
    }
}
