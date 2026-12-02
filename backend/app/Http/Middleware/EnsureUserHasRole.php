<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user || ! $user->is_active) {
            return response()->json(['message' => 'Unauthorized or inactive account.'], 401);
        }

        if (! empty($roles) && ! $user->hasRole(...$roles)) {
            return response()->json([
                'message' => 'Forbidden. Required role: '.implode(' or ', $roles).'.',
            ], 403);
        }

        return $next($request);
    }
}
