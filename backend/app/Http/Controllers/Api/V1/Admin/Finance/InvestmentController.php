<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Invesments;

class InvestmentController extends BaseAdminCrudController
{
    protected string $model = Invesments::class;
    protected string $resourceName = 'Investment';
    protected array $with = ['ShareHolderInfo:id,name,phone,email,image'];
    protected array $searchColumns = ['shareholder_id', 'recevedBy', 'paidremark'];
    protected array $imageFields = ['image' => 'uploads/investments'];

    protected function storeRules(): array
    {
        return [
            'shareholder_id' => 'required|integer',
            'amount' => 'required|numeric|min:0',
            'recevedBy' => 'nullable|string|max:191',
            'recevedDate' => 'nullable|string|max:50',
            'paidremark' => 'nullable|string',
            'image' => 'nullable|image|max:5120',
            'isActive' => 'nullable|integer|in:0,1,2,3',
        ];
    }

    protected function updateRules(int|string $id): array
    {
        return [
            'shareholder_id' => 'sometimes|required|integer',
            'amount' => 'sometimes|required|numeric|min:0',
            'recevedBy' => 'nullable|string|max:191',
            'recevedDate' => 'nullable|string|max:50',
            'paidremark' => 'nullable|string',
            'image' => 'nullable|image|max:5120',
            'isActive' => 'nullable|integer|in:0,1,2,3',
        ];
    }
}
