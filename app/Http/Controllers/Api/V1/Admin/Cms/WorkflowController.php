<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Workflow;

class WorkflowController extends BaseAdminCrudController
{
    protected string $model = Workflow::class;
    protected string $resourceName = 'Workflow';
    protected bool $filterDeletedAt = false;
    protected string $orderByColumn = 'step';
    protected string $orderByDirection = 'asc';
    protected array $searchColumns = ['title', 'description'];

    protected function storeRules(): array
    {
        return [
            'title' => 'required|string|max:191',
            'description' => 'nullable|string',
            'step' => 'required|integer|min:1',
            'icon' => 'nullable|string|max:191',
            'status' => 'nullable|boolean',
        ];
    }
}
