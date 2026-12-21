<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\IncomeCategoris;

class IncomeCategoryController extends BaseAdminCrudController
{
    protected string $model = IncomeCategoris::class;
    protected string $resourceName = 'Income Category';
    protected array $with = ['branches:id,bname'];
    protected array $searchColumns = ['categoris'];

    protected function storeRules(): array
    {
        return [
            'branch_id' => 'required|integer|exists:branches,id',
            'categoris' => 'required|string|max:191',
            'IsActive' => 'nullable|integer|in:0,1',
        ];
    }

    protected function updateRules(int|string $id): array
    {
        return [
            'branch_id' => 'required|integer|exists:branches,id',
            'categoris' => 'sometimes|required|string|max:191',
            'IsActive' => 'nullable|integer|in:0,1',
        ];
    }
}
