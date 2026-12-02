<?php

use App\Http\Controllers\Api\AgentController;
use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CampaignController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\FinanceController;
use App\Http\Controllers\Api\OrganizationController;
use App\Http\Controllers\Api\PackageController;
use App\Http\Controllers\Api\PaymentController;
use Illuminate\Support\Facades\Route;

// Public auth & webhook routes
Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/webhooks/stripe', [PaymentController::class, 'webhook']);

// 2FA challenge completion (requires 2fa-pending token)
Route::middleware(['auth:sanctum', 'abilities:2fa-pending'])->post('/auth/2fa/verify', [AuthController::class, 'verifyTwoFactor']);

// Authenticated admin routes
Route::middleware(['auth:sanctum', 'role:super_admin,finance,support'])->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/auth/2fa/setup', [AuthController::class, 'setupTwoFactor']);
    Route::post('/auth/2fa/enable', [AuthController::class, 'enableTwoFactor']);
    Route::post('/auth/2fa/disable', [AuthController::class, 'disableTwoFactor']);

    Route::get('/dashboard', [DashboardController::class, 'index']);

    // Shared read-only endpoints
    Route::get('/organizations', [OrganizationController::class, 'index']);
    Route::get('/organizations/export', [OrganizationController::class, 'exportCsv'])->middleware('role:super_admin,support,finance');
    Route::get('/organizations/{id}', [OrganizationController::class, 'show'])->whereNumber('id');

    Route::get('/agents', [AgentController::class, 'index']);
    Route::get('/agents/{agent}', [AgentController::class, 'show']);

    Route::get('/packages', [PackageController::class, 'index']);
    Route::get('/packages/purchases', [PackageController::class, 'purchases']);

    // Super Admin + Support
    Route::middleware('role:super_admin,support')->group(function () {
        Route::post('/organizations', [OrganizationController::class, 'store']);
        Route::put('/organizations/{organization}', [OrganizationController::class, 'update']);
        Route::patch('/organizations/{organization}/toggle-status', [OrganizationController::class, 'toggleStatus']);
        Route::post('/organizations/bulk-action', [OrganizationController::class, 'bulkAction']);

        Route::post('/agents', [AgentController::class, 'store']);
        Route::put('/agents/{agent}', [AgentController::class, 'update']);
        Route::delete('/agents/{agent}', [AgentController::class, 'destroy']);

        Route::get('/campaigns', [CampaignController::class, 'index']);
        Route::post('/campaigns', [CampaignController::class, 'store']);
        Route::get('/campaigns/{campaign}', [CampaignController::class, 'show']);
        Route::post('/campaigns/{campaign}/pause', [CampaignController::class, 'pause']);
        Route::post('/campaigns/{campaign}/resume', [CampaignController::class, 'resume']);
        Route::post('/campaigns/{campaign}/stop', [CampaignController::class, 'stop']);
        Route::get('/campaigns/{campaign}/report', [CampaignController::class, 'exportReport']);
    });

    // Super Admin + Finance
    Route::middleware('role:super_admin,finance')->group(function () {
        Route::get('/finance/ledger', [FinanceController::class, 'ledger']);
        Route::get('/finance/ledger/export', [FinanceController::class, 'exportLedgerCsv']);
        Route::get('/finance/organizations', [FinanceController::class, 'organizationTotals']);
        Route::post('/finance/monthly-report', [FinanceController::class, 'dispatchMonthlyReport']);

        Route::post('/payments/checkout', [PaymentController::class, 'checkout']);
        Route::post('/payments/purchases/{purchase}/simulate-webhook', [PaymentController::class, 'simulateWebhookForPurchase']);
        Route::get('/payments/gateway', [PaymentController::class, 'getGateway']);

        Route::get('/audit-logs', [AuditLogController::class, 'index']);
    });

    // Super Admin only
    Route::middleware('role:super_admin')->group(function () {
        Route::delete('/organizations/{organization}', [OrganizationController::class, 'destroy']);
        Route::post('/organizations/{id}/restore', [OrganizationController::class, 'restore'])->whereNumber('id');

        Route::post('/packages', [PackageController::class, 'store']);
        Route::put('/packages/{package}', [PackageController::class, 'update']);
        Route::delete('/packages/{package}', [PackageController::class, 'destroy']);

        Route::put('/payments/gateway', [PaymentController::class, 'updateGateway']);
    });
});
