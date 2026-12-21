<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\ExpanseCategoris;

class ExpenseCategoryController extends BaseAdminCrudController
{
    protected string $model = ExpanseCategoris::class;
    protected string $resourceName = 'Expense Category';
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
