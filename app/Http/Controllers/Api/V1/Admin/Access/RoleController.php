<?php

namespace App\Http\Controllers\Api\V1\Admin\Access;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Support\AdminPermissionRegistry;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RoleController extends Controller
{
    use ApiResponseTrait;

    private function callerIsSuperAdmin(Request $request): bool
    {
        $actor = $request->user();
        return $actor instanceof Admin
            && $actor->roles()
                ->where('guard_name', AdminPermissionRegistry::GUARD)
                ->where('name', AdminPermissionRegistry::SUPER_ADMIN_ROLE)
                ->exists();
    }

    /**
     * Prevent non-Super-Admin callers from granting permissions they do not possess.
     *
     * @param string[] $permNames
     */
    private function assertCanGrantPermissions(Request $request, array $permNames): ?JsonResponse
    {
        if ($this->callerIsSuperAdmin($request) || empty($permNames)) {
            return null;
        }
        $actor = $request->user();
        if (!$actor instanceof Admin) {
            return $this->apiError('Forbidden.', 403);
        }
        $actorPerms = $actor->getAllPermissions()
            ->where('guard_name', AdminPermissionRegistry::GUARD)
            ->pluck('name')
            ->all();
        $unowned = array_diff(array_values(array_unique($permNames)), $actorPerms);
        if (!empty($unowned)) {
            return $this->apiError(
                'Forbidden: Only a Super Admin can grant permissions you do not possess.',
                403
            );
        }
        return null;
    }

    public function index(Request $request): JsonResponse
    {
        $query = Role::where('guard_name', AdminPermissionRegistry::GUARD)
            ->withCount('permissions')
            ->with('permissions:id,name,guard_name');

        if ($search = trim((string) $request->get('search', ''))) {
            $query->where('name', 'LIKE', "%{$search}%");
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 50)));
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        return $this->apiSuccess($paginator->items(), 'Roles fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ])->header('Cache-Control', 'no-store, no-cache, must-revalidate');
    }

    public function show(int|string $id): JsonResponse
    {
        $role = Role::where('guard_name', AdminPermissionRegistry::GUARD)
            ->withCount('permissions')
            ->with('permissions:id,name,guard_name')
            ->find($id);
        if (!$role) {
            return $this->apiError('Role not found.', 404);
        }

        return $this->apiSuccess($role, 'Role fetched.')
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate');
    }

    public function store(Request $request): JsonResponse
    {
        $guard = AdminPermissionRegistry::GUARD;
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:191',
                Rule::unique('roles', 'name')->where('guard_name', $guard),
            ],
            'permissions' => 'nullable|array',
            'permissions.*' => [
                'string',
                Rule::exists('permissions', 'name')->where('guard_name', $guard),
            ],
        ]);

        $requestedPerms = array_values(array_unique($validated['permissions'] ?? []));
        if ($err = $this->assertCanGrantPermissions($request, $requestedPerms)) {
            return $err;
        }

        if (trim($validated['name']) === AdminPermissionRegistry::SUPER_ADMIN_ROLE && !$this->callerIsSuperAdmin($request)) {
            return $this->apiError('Forbidden: Only a Super Admin can create the Super Admin role.', 403);
        }

        $role = Role::create([
            'name' => trim($validated['name']),
            'guard_name' => $guard,
        ]);

        if (!empty($validated['permissions'])) {
            $perms = Permission::where('guard_name', $guard)
                ->whereIn('name', $validated['permissions'])
                ->get();
            $role->syncPermissions($perms);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return $this->apiSuccess($role->fresh('permissions:id,name,guard_name'), 'Role created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $guard = AdminPermissionRegistry::GUARD;
        $role = Role::where('guard_name', $guard)->find($id);
        if (!$role) {
            return $this->apiError('Role not found.', 404);
        }

        $validated = $request->validate([
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:191',
                Rule::unique('roles', 'name')->where('guard_name', $guard)->ignore($role->id),
            ],
            'permissions' => 'nullable|array',
            'permissions.*' => [
                'string',
                Rule::exists('permissions', 'name')->where('guard_name', $guard),
            ],
        ]);

        $isSuperAdmin = $role->name === AdminPermissionRegistry::SUPER_ADMIN_ROLE;

        if ($isSuperAdmin && !$this->callerIsSuperAdmin($request)) {
            return $this->apiError('Forbidden: Only a Super Admin can modify the Super Admin role.', 403);
        }

        if (array_key_exists('permissions', $validated) && !$isSuperAdmin) {
            if ($err = $this->assertCanGrantPermissions($request, array_values(array_unique($validated['permissions'] ?? [])))) {
                return $err;
            }
        }

        if (array_key_exists('name', $validated)) {
            $nextName = trim($validated['name']);
            if ($isSuperAdmin && $nextName !== AdminPermissionRegistry::SUPER_ADMIN_ROLE) {
                return $this->apiError('The Super Admin role cannot be renamed.', 422);
            }
            $role->forceFill(['name' => $nextName])->save();
        }

        if (array_key_exists('permissions', $validated)) {
            if ($isSuperAdmin) {
                // Super Admin always retains full permissions via Gate::before + explicit sync
                $role->syncPermissions(Permission::where('guard_name', $guard)->get());
            } else {
                $perms = Permission::where('guard_name', $guard)
                    ->whereIn('name', $validated['permissions'] ?? [])
                    ->get();
                $role->syncPermissions($perms);
            }
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return $this->apiSuccess($role->fresh('permissions:id,name,guard_name'), 'Role updated successfully.');
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $role = Role::where('guard_name', AdminPermissionRegistry::GUARD)->find($id);
        if (!$role) {
            return $this->apiError('Role not found.', 404);
        }

        if ($role->name === AdminPermissionRegistry::SUPER_ADMIN_ROLE) {
            return $this->apiError('The Super Admin role cannot be deleted.', 422);
        }

        if (!$this->callerIsSuperAdmin($request)) {
            $rolePerms = $role->permissions()->where('guard_name', AdminPermissionRegistry::GUARD)->pluck('name')->all();
            if ($err = $this->assertCanGrantPermissions($request, $rolePerms)) {
                return $err;
            }
        }

        $role->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return $this->apiSuccess(null, 'Role deleted successfully.');
    }
}
