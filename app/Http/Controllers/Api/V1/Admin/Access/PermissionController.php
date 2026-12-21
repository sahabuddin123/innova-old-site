<?php

namespace App\Http\Controllers\Api\V1\Admin\Access;

use App\Http\Controllers\Controller;
use App\Support\AdminPermissionRegistry;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\Permission\Models\Permission;

class PermissionController extends Controller
{
    use ApiResponseTrait;

    public function index(Request $request): JsonResponse
    {
        $guard = (string) $request->get('guard_name', AdminPermissionRegistry::GUARD);
        $query = Permission::query()->where('guard_name', $guard);

        if ($search = trim((string) $request->get('search', ''))) {
            $query->where('name', 'LIKE', "%{$search}%");
        }

        $permissions = $query->orderBy('name')->get(['id', 'name', 'guard_name']);
        $byName = $permissions->keyBy('name');

        $groups = [];
        $groupedNames = [];
        foreach (AdminPermissionRegistry::groups() as $group) {
            $items = [];
            foreach ($group['permissions'] as $permName) {
                if ($byName->has($permName)) {
                    $perm = $byName->get($permName);
                    $items[] = [
                        'id' => (int) $perm->id,
                        'name' => $perm->name,
                        'guard_name' => $perm->guard_name,
                    ];
                    $groupedNames[$permName] = true;
                }
            }
            if (!empty($items)) {
                $groups[] = [
                    'key' => $group['key'],
                    'label' => $group['label'],
                    'section' => $group['section'],
                    'permissions' => $items,
                ];
            }
        }

        // Include any uncategorized permissions under "Other" so nothing is ever hidden
        $otherItems = [];
        foreach ($permissions as $perm) {
            if (!isset($groupedNames[$perm->name])) {
                $otherItems[] = [
                    'id' => (int) $perm->id,
                    'name' => $perm->name,
                    'guard_name' => $perm->guard_name,
                ];
            }
        }
        if (!empty($otherItems)) {
            $groups[] = [
                'key' => 'other',
                'label' => 'Other Permissions',
                'section' => 'Other',
                'permissions' => $otherItems,
            ];
        }

        return $this->apiSuccess($permissions, 'Permissions fetched.', 200, [
            'groups' => $groups,
            'total' => $permissions->count(),
        ]);
    }
}
