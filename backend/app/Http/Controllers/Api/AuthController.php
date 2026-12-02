<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\TwoFactorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function login(Request $request, TwoFactorService $twoFactor): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'code' => ['nullable', 'string'],
        ]);

        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            return response()->json(['message' => 'Invalid credentials.'], 401);
        }

        if (! $user->is_active) {
            return response()->json(['message' => 'Your admin account is deactivated.'], 403);
        }

        if ($user->two_factor_enabled && $user->two_factor_secret) {
            if (empty($credentials['code'])) {
                $challengeToken = $user->createToken('2fa-challenge', ['2fa-pending'], now()->addMinutes(5))->plainTextToken;

                return response()->json([
                    'requires_2fa' => true,
                    'challenge_token' => $challengeToken,
                ]);
            }

            if (! $twoFactor->verifyCode($user->two_factor_secret, $credentials['code'])) {
                return response()->json(['message' => 'Invalid 2FA verification code.'], 422);
            }
        }

        $token = $user->createToken('admin-panel', ['*'])->plainTextToken;
        AuditLogger::log($request, 'auth.login', $user, ['role' => $user->role]);

        return response()->json([
            'token' => $token,
            'user' => $this->serializeUser($user),
        ]);
    }

    public function verifyTwoFactor(Request $request, TwoFactorService $twoFactor): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string'],
        ]);

        $user = $request->user();
        if (! $user || ! $user->two_factor_secret) {
            return response()->json(['message' => '2FA is not configured.'], 400);
        }

        if (! $twoFactor->verifyCode($user->two_factor_secret, $data['code'])) {
            return response()->json(['message' => 'Invalid 2FA verification code.'], 422);
        }

        $user->currentAccessToken()?->delete();
        $token = $user->createToken('admin-panel', ['*'])->plainTextToken;
        AuditLogger::log($request, 'auth.login_2fa', $user);

        return response()->json([
            'token' => $token,
            'user' => $this->serializeUser($user),
        ]);
    }

    public function setupTwoFactor(Request $request, TwoFactorService $twoFactor): JsonResponse
    {
        $user = $request->user();
        $secret = $twoFactor->generateSecret();
        $user->update(['two_factor_secret' => $secret, 'two_factor_enabled' => false]);

        return response()->json([
            'secret' => $secret,
            'otpauth_uri' => $twoFactor->getProvisioningUri($user->email, $secret),
        ]);
    }

    public function enableTwoFactor(Request $request, TwoFactorService $twoFactor): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'string']]);
        $user = $request->user();

        if (! $user->two_factor_secret || ! $twoFactor->verifyCode($user->two_factor_secret, $data['code'])) {
            return response()->json(['message' => 'Invalid 2FA code.'], 422);
        }

        $user->update(['two_factor_enabled' => true]);
        AuditLogger::log($request, 'auth.2fa_enabled', $user);

        return response()->json(['user' => $this->serializeUser($user)]);
    }

    public function disableTwoFactor(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->update(['two_factor_enabled' => false, 'two_factor_secret' => null]);
        AuditLogger::log($request, 'auth.2fa_disabled', $user);

        return response()->json(['user' => $this->serializeUser($user)]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->serializeUser($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json(['message' => 'Logged out.']);
    }

    private function serializeUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'is_active' => $user->is_active,
            'two_factor_enabled' => $user->two_factor_enabled,
        ];
    }
}
