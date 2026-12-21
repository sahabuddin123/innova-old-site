<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Concern;

class ConcernController extends BaseAdminCrudController
{
    protected string $model = Concern::class;
    protected string $resourceName = 'Concern';
    protected bool $filterDeletedAt = false;
    protected array $searchColumns = ['title', 'description', 'website_url', 'services'];

    protected function storeRules(): array
    {
        return [
            'title' => 'required|string|max:191',
            'description' => 'nullable|string',
            'icon' => 'nullable|string|max:191',
            'type' => 'nullable|string|in:value,company',
            'website_url' => 'nullable|url|max:255',
            'services' => 'nullable|string',
            'status' => 'nullable|boolean',
        ];
    }
}
