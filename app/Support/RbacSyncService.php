<?php

namespace App\Support;

use App\Models\Admin;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RbacSyncService
{
    /**
     * Idempotently seed all admin permissions, create Super Admin & Investor roles,
     * sync all permissions to Super Admin & Admin, and assign Super Admin to Admin #1.
     * Existing HR Accounts, Teacher, and Admins #2..#7 remain untouched.
     *
     * @return array<string, mixed>
     */
    public static function sync(): array
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $guard = AdminPermissionRegistry::GUARD;
        $allNames = AdminPermissionRegistry::allPermissionNames();
        $created = [];

        foreach ($allNames as $name) {
            $perm = Permission::firstOrCreate([
                'name' => $name,
                'guard_name' => $guard,
            ]);
            if ($perm->wasRecentlyCreated) {
                $created[] = $name;
            }
        }

        $allAdminPermissions = Permission::where('guard_name', $guard)->get();

        // Super Admin role (Gate::before full bypass + explicit full permissions)
        $superAdminRole = Role::firstOrCreate([
            'name' => AdminPermissionRegistry::SUPER_ADMIN_ROLE,
            'guard_name' => $guard,
        ]);
        $superAdminRole->syncPermissions($allAdminPermissions);

        // Existing Admin role (all permissions synced explicitly, no bypass)
        $adminRole = Role::firstOrCreate([
            'name' => AdminPermissionRegistry::ADMIN_ROLE,
            'guard_name' => $guard,
        ]);
        $adminRole->syncPermissions($allAdminPermissions);

        // Permanent Investor role (read-only investor + reports)
        $investorRole = Role::firstOrCreate([
            'name' => AdminPermissionRegistry::INVESTOR_ROLE,
            'guard_name' => $guard,
        ]);
        $investorPerms = Permission::where('guard_name', $guard)
            ->whereIn('name', AdminPermissionRegistry::investorPermissions())
            ->get();
        $investorRole->syncPermissions($investorPerms);

        // Assign Super Admin to Admin #1 (Sahab Uddin) IN ADDITION to his existing Admin role
        $owner = Admin::find(1);
        if ($owner && !$owner->hasRole($superAdminRole)) {
            $owner->assignRole($superAdminRole);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return [
            'permissions_total' => $allAdminPermissions->count(),
            'permissions_created' => count($created),
            'super_admin_role_id' => $superAdminRole->id,
            'admin_role_id' => $adminRole->id,
            'investor_role_id' => $investorRole->id,
            'owner_roles' => $owner ? $owner->roles()->where('guard_name', $guard)->pluck('name')->values()->all() : [],
        ];
    }
}
