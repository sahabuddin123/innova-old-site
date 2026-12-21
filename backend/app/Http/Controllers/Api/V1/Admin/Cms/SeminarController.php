<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Seminor;

class SeminarController extends BaseAdminCrudController
{
    protected string $model = Seminor::class;
    protected string $resourceName = 'Seminar';
    protected array $searchColumns = ['title', 'address'];
    protected array $imageFields = ['image' => 'Seminor'];

    protected function storeRules(): array
    {
        return [
            'course_id' => 'nullable|integer',
            'title' => 'required|string|max:191',
            'address' => 'nullable|string|max:255',
            'time' => 'nullable|string|max:100',
            'date' => 'nullable|string|max:50',
            'type' => 'nullable|string|max:50',
            'IsActive' => 'nullable|integer',
            'image' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
        ];
    }
}
