<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Courses;

class CourseController extends BaseAdminCrudController
{
    protected string $model = Courses::class;
    protected string $resourceName = 'Course';
    protected array $searchColumns = ['name', 'shortTitle'];
    protected array $imageFields = ['image' => 'courses'];

    protected function storeRules(): array
    {
        return [
            'category_id' => 'nullable|integer',
            'shortTitle' => 'nullable|string|max:191',
            'name' => 'required|string|max:191',
            'coursefee' => 'required|numeric|min:0',
            'courseduration' => 'nullable|string|max:191',
            'lacture' => 'nullable|string|max:191',
            'totalmoduls' => 'nullable|string|max:191',
            'totalproject' => 'nullable|string|max:191',
            'description' => 'nullable|string',
            'overview' => 'nullable|string',
            'curriculum' => 'nullable|string',
            'software' => 'nullable|string',
            'trainee' => 'nullable|string',
            'jobPlacement' => 'nullable|string',
            'jobPosition' => 'nullable|string',
            'featured' => 'nullable|integer',
            'IsCourse' => 'nullable|integer',
            'video' => 'nullable|string|max:500',
            'IsActive' => 'nullable|integer',
            'image' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
        ];
    }
}
