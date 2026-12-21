<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Support\AdminPermissionRegistry;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Permission;

class AdminAuthController extends Controller
{
    use ApiResponseTrait;

    /**
     * Build consistent RBAC payload for an authenticated admin.
     *
     * @return array<string, mixed>
     */
    private function buildAdminAuthPayload(Admin $admin): array
    {
        $roles = $admin->roles()
            ->where('guard_name', AdminPermissionRegistry::GUARD)
            ->pluck('name')
            ->values();

        $isSuperAdmin = $roles->contains(AdminPermissionRegistry::SUPER_ADMIN_ROLE);

        $permissions = $isSuperAdmin
            ? Permission::where('guard_name', AdminPermissionRegistry::GUARD)->orderBy('name')->pluck('name')->values()
            : $admin->getAllPermissions()
                ->where('guard_name', AdminPermissionRegistry::GUARD)
                ->pluck('name')
                ->unique()
                ->values();

        return [
            'admin' => $admin,
            'roles' => $roles,
            'permissions' => $permissions,
            'is_super_admin' => $isSuperAdmin,
        ];
    }

    public function login(Request $request): JsonResponse
    {
        if ($tsErr = \App\Services\TurnstileService::verifyError($request, 'admin_login')) {
            return $this->apiError($tsErr, 422, ['cf_turnstile_response' => [$tsErr]]);
        }

        $validated = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
            'remember' => 'nullable|boolean',
        ]);

        // Strict per-(IP + email) brute-force protection: 5 failed attempts / 5 minutes.
        $normalizedEmail = Str::lower(trim($validated['email']));
        $throttleKey = 'admin_login:' . hash('sha256', $normalizedEmail . '|' . $request->ip());
        $maxAttempts = 5;
        $decaySeconds = 300;

        if (RateLimiter::tooManyAttempts($throttleKey, $maxAttempts)) {
            $retryAfter = RateLimiter::availableIn($throttleKey);
            $minutes = intdiv($retryAfter, 60);
            $seconds = $retryAfter % 60;
            $waitLabel = $minutes > 0
                ? ($seconds > 0 ? "{$minutes}m {$seconds}s" : "{$minutes}m")
                : "{$seconds}s";

            return $this->apiError(
                "Too many failed login attempts. Please try again in {$waitLabel}.",
                429,
                ['retry_after' => [$retryAfter]]
            )->withHeaders([
                'Retry-After' => $retryAfter,
                'X-RateLimit-Limit' => $maxAttempts,
                'X-RateLimit-Remaining' => 0,
            ]);
        }

        $admin = Admin::where('email', $normalizedEmail)->first();
        if (!$admin || !Hash::check($validated['password'], $admin->password)) {
            RateLimiter::hit($throttleKey, $decaySeconds);
            return $this->apiError('Invalid admin credentials.', 401);
        }

        if (isset($admin->is_active) && !$admin->is_active) {
            return $this->apiError('Admin account is inactive.', 403);
        }

        RateLimiter::clear($throttleKey);

        // Per-token expiration: 24h (1440m) by default, 7d (10080m) when remember=true.
        // Leaves existing NULL-expiry sessions intact (no forced mid-verification logout).
        $remember = (bool) ($validated['remember'] ?? false);
        $expiresAt = $remember ? now()->addMinutes(10080) : now()->addMinutes(1440);
        $tokenResult = $admin->createToken('admin-api', ['*'], $expiresAt);

        return $this->apiSuccess(array_merge([
            'token' => $tokenResult->plainTextToken,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
        ], $this->buildAdminAuthPayload($admin)), 'Admin login successful.');
    }

    public function me(Request $request): JsonResponse
    {
        /** @var Admin $admin */
        $admin = $request->user();

        return $this->apiSuccess($this->buildAdminAuthPayload($admin), 'Authenticated admin fetched.');
    }

    public function changePassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'current_password' => 'required|string',
            'new_password' => 'required|string|min:8|confirmed',
        ]);

        /** @var Admin $admin */
        $admin = $request->user();

        if (!Hash::check($validated['current_password'], $admin->password)) {
            return $this->apiError('Your current password does not match.', 422);
        }

        $admin->password = Hash::make($validated['new_password']);
        $admin->save();

        return $this->apiSuccess(null, 'Password changed successfully.');
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();
        return $this->apiSuccess(null, 'Admin logged out successfully.');
    }
}
