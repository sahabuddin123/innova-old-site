<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Team;

class TeamController extends BaseAdminCrudController
{
    protected string $model = Team::class;
    protected string $resourceName = 'Team';
    protected bool $filterDeletedAt = false;
    protected string $orderByColumn = 'order';
    protected string $orderByDirection = 'asc';
    protected array $searchColumns = ['name', 'designation'];
    protected array $imageFields = ['photo' => 'teams'];

    protected function storeRules(): array
    {
        return [
            'name' => 'required|string|max:255',
            'designation' => 'required|string|max:255',
            'photo' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
            'bio_bn' => 'nullable|string',
            'order' => 'nullable|integer',
        ];
    }
}
