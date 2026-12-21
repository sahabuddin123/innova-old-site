<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Service;

class ServiceController extends BaseAdminCrudController
{
    protected string $model = Service::class;
    protected string $resourceName = 'Service';
    protected bool $filterDeletedAt = false;
    protected array $searchColumns = ['title', 'description'];

    protected function storeRules(): array
    {
        return [
            'title' => 'required|string|max:191',
            'description' => 'nullable|string',
            'icon' => 'nullable|string|max:191',
            'status' => 'nullable|boolean',
        ];
    }
}
