<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use App\Support\AdminPermissionRegistry;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnforceAdminPermission
{
    /**
     * Require the authenticated Admin to have at least one of the pipe-separated permissions
     * (Super Admin always bypasses via role check / Gate::before).
     */
    public function handle(Request $request, Closure $next, string $permissions): Response
    {
        $user = $request->user();

        if (!$user instanceof Admin) {
            return response()->json([
                'success' => false,
                'message' => 'Forbidden: admin token required.',
            ], 403);
        }

        if ($user->hasRole(AdminPermissionRegistry::SUPER_ADMIN_ROLE, AdminPermissionRegistry::GUARD)) {
            return $next($request);
        }

        $required = array_values(array_filter(array_map('trim', explode('|', $permissions))));
        if (empty($required)) {
            return $next($request);
        }

        foreach ($required as $perm) {
            if ($user->checkPermissionTo($perm, AdminPermissionRegistry::GUARD)) {
                return $next($request);
            }
        }

        return response()->json([
            'success' => false,
            'message' => 'Forbidden: you do not have permission to perform this action.',
            'required_permissions' => $required,
        ], 403);
    }
}
