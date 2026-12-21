<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\CourseCategory;

class CourseCategoryController extends BaseAdminCrudController
{
    protected string $model = CourseCategory::class;
    protected string $resourceName = 'Course Category';
    protected array $searchColumns = ['CourseCategoris'];
    protected array $imageFields = ['icon' => 'course'];

    protected function storeRules(): array
    {
        return [
            'CourseCategoris' => 'required|string|max:191',
            'icon' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:2048',
            'fontawesome' => 'nullable|string|max:191',
            'isFeature' => 'nullable|integer',
            'IsActive' => 'nullable|integer',
        ];
    }
}
