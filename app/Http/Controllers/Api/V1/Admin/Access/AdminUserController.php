<?php

namespace App\Http\Controllers\Api\V1\Admin\Access;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Support\AdminPermissionRegistry;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class AdminUserController extends Controller
{
    use ApiResponseTrait;

    private function countSuperAdmins(): int
    {
        $role = Role::where('name', AdminPermissionRegistry::SUPER_ADMIN_ROLE)
            ->where('guard_name', AdminPermissionRegistry::GUARD)
            ->first();

        if (!$role) {
            return 0;
        }

        return (int) DB::table('model_has_roles as mhr')
            ->join('admins as a', 'a.id', '=', 'mhr.model_id')
            ->where('mhr.role_id', $role->id)
            ->where('mhr.model_type', Admin::class)
            ->count();
    }

    private function adminIsSuperAdmin(Admin $admin): bool
    {
        return $admin->roles()
            ->where('guard_name', AdminPermissionRegistry::GUARD)
            ->where('name', AdminPermissionRegistry::SUPER_ADMIN_ROLE)
            ->exists();
    }

    private function callerIsSuperAdmin(Request $request): bool
    {
        $actor = $request->user();
        return $actor instanceof Admin && $this->adminIsSuperAdmin($actor);
    }

    /**
     * Prevent non-Super-Admin callers from assigning the Super Admin role
     * or any role that carries permissions the caller does not hold.
     *
     * @param string[] $roleNames
     */
    private function assertCanAssignRoles(Request $request, array $roleNames): ?JsonResponse
    {
        if ($this->callerIsSuperAdmin($request)) {
            return null;
        }

        if (in_array(AdminPermissionRegistry::SUPER_ADMIN_ROLE, $roleNames, true)) {
            return $this->apiError('Forbidden: Only a Super Admin can assign the Super Admin role.', 403);
        }

        /** @var Admin|null $actor */
        $actor = $request->user();
        if (!$actor instanceof Admin) {
            return $this->apiError('Forbidden.', 403);
        }

        $actorPerms = $actor->getAllPermissions()
            ->where('guard_name', AdminPermissionRegistry::GUARD)
            ->pluck('name')
            ->all();

        $roles = Role::with('permissions:id,name,guard_name')
            ->where('guard_name', AdminPermissionRegistry::GUARD)
            ->whereIn('name', $roleNames)
            ->get();

        foreach ($roles as $role) {
            $rolePerms = $role->permissions->pluck('name')->all();
            $missing = array_diff($rolePerms, $actorPerms);
            if (!empty($missing)) {
                return $this->apiError(
                    "Forbidden: Only a Super Admin can assign role '{$role->name}' because it grants permissions you do not possess.",
                    403
                );
            }
        }

        return null;
    }

    public function index(Request $request): JsonResponse
    {
        $query = Admin::with('roles:id,name,guard_name');

        if ($search = trim((string) $request->get('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'LIKE', "%{$search}%")
                  ->orWhere('email', 'LIKE', "%{$search}%");
            });
        }

        $allowedSorts = ['id', 'name', 'email', 'created_at'];
        $sortBy = strtolower(trim((string) $request->get('sort_by', 'id')));
        if (!in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'id';
        }
        $sortDir = strtolower(trim((string) $request->get('sort_dir', 'desc')));
        if (!in_array($sortDir, ['asc', 'desc'], true)) {
            $sortDir = 'desc';
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 10)));
        $paginator = $query->orderBy($sortBy, $sortDir)->orderBy('id', $sortDir)->paginate($perPage);

        return $this->apiSuccess($paginator->items(), 'Admin users fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'sort_by' => $sortBy,
            'sort_dir' => $sortDir,
            'super_admin_count' => $this->countSuperAdmins(),
        ]);
    }

    public function show(int|string $id): JsonResponse
    {
        $admin = Admin::with('roles:id,name,guard_name')->find($id);
        if (!$admin) {
            return $this->apiError('Admin user not found.', 404);
        }

        return $this->apiSuccess($admin, 'Admin user fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $guard = AdminPermissionRegistry::GUARD;
        $validated = $request->validate([
            'name' => 'required|string|max:191',
            'email' => 'required|email|max:191|unique:admins,email',
            'password' => 'required|string|min:6',
            'roles' => 'nullable|array',
            'roles.*' => [
                'string',
                Rule::exists('roles', 'name')->where('guard_name', $guard),
            ],
        ]);

        $requestedRoles = array_values(array_unique($validated['roles'] ?? []));
        if (!empty($requestedRoles)) {
            if ($err = $this->assertCanAssignRoles($request, $requestedRoles)) {
                return $err;
            }
        }

        $admin = Admin::create([
            'name' => trim($validated['name']),
            'email' => trim($validated['email']),
            'password' => Hash::make($validated['password']),
        ]);

        if (!empty($validated['roles'])) {
            $roles = Role::where('guard_name', $guard)
                ->whereIn('name', $validated['roles'])
                ->get();
            $admin->syncRoles($roles);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return $this->apiSuccess($admin->fresh('roles:id,name,guard_name'), 'Admin user created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $guard = AdminPermissionRegistry::GUARD;
        $admin = Admin::find($id);
        if (!$admin) {
            return $this->apiError('Admin user not found.', 404);
        }

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:191',
            'email' => 'sometimes|required|email|max:191|unique:admins,email,' . $admin->id,
            'password' => 'nullable|string|min:6',
            'roles' => 'nullable|array',
            'roles.*' => [
                'string',
                Rule::exists('roles', 'name')->where('guard_name', $guard),
            ],
        ]);

        if ($this->adminIsSuperAdmin($admin) && !$this->callerIsSuperAdmin($request)) {
            return $this->apiError('Forbidden: Only a Super Admin can modify a Super Admin account.', 403);
        }

        if (array_key_exists('roles', $validated)) {
            $nextRoles = array_values(array_unique($validated['roles'] ?? []));
            if ($err = $this->assertCanAssignRoles($request, $nextRoles)) {
                return $err;
            }
            $removingSuperAdmin = $this->adminIsSuperAdmin($admin)
                && !in_array(AdminPermissionRegistry::SUPER_ADMIN_ROLE, $nextRoles, true);

            if ($removingSuperAdmin && $this->countSuperAdmins() <= 1) {
                return $this->apiError('Cannot remove the Super Admin role from the last Super Admin account.', 422);
            }
        }

        $data = [];
        if (array_key_exists('name', $validated)) {
            $data['name'] = trim($validated['name']);
        }
        if (array_key_exists('email', $validated)) {
            $data['email'] = trim($validated['email']);
        }
        if (!empty($validated['password'])) {
            $data['password'] = Hash::make($validated['password']);
        }

        if (!empty($data)) {
            $admin->forceFill($data)->save();
        }

        if (array_key_exists('roles', $validated)) {
            $roles = Role::where('guard_name', $guard)
                ->whereIn('name', $validated['roles'] ?? [])
                ->get();
            $admin->syncRoles($roles);
            app(PermissionRegistrar::class)->forgetCachedPermissions();
        }

        return $this->apiSuccess($admin->fresh('roles:id,name,guard_name'), 'Admin user updated successfully.');
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $admin = Admin::find($id);
        if (!$admin) {
            return $this->apiError('Admin user not found.', 404);
        }

        if ($request->user() && (int) $request->user()->id === (int) $admin->id) {
            return $this->apiError('You cannot delete your own admin account.', 422);
        }

        if ($this->adminIsSuperAdmin($admin) && !$this->callerIsSuperAdmin($request)) {
            return $this->apiError('Forbidden: Only a Super Admin can delete a Super Admin account.', 403);
        }

        if ($this->adminIsSuperAdmin($admin) && $this->countSuperAdmins() <= 1) {
            return $this->apiError('Cannot delete the last Super Admin account.', 422);
        }

        $admin->tokens()->delete();
        $admin->syncRoles([]);
        $admin->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return $this->apiSuccess(null, 'Admin user deleted successfully.');
    }
}
