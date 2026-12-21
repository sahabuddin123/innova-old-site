<?php

namespace App\Http\Controllers\Api\V1\Admin\Hr;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Branch;

class BranchController extends BaseAdminCrudController
{
    protected string $model = Branch::class;
    protected string $resourceName = 'Branch';
    protected array $searchColumns = ['bname', 'baddress', 'btype'];

    protected function storeRules(): array
    {
        return [
            'bname' => 'required|string|max:191',
            'baddress' => 'required|string|max:255',
            'startdate' => 'nullable|string|max:50',
            'btype' => 'nullable|string|max:100',
            'IsActive' => 'nullable|boolean',
        ];
    }

    protected function updateRules(int|string $id): array
    {
        return [
            'bname' => 'sometimes|required|string|max:191',
            'baddress' => 'sometimes|required|string|max:255',
            'startdate' => 'nullable|string|max:50',
            'btype' => 'nullable|string|max:100',
            'IsActive' => 'nullable|boolean',
        ];
    }
}
