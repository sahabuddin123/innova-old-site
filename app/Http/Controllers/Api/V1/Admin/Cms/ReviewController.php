<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Review;

class ReviewController extends BaseAdminCrudController
{
    protected string $model = Review::class;
    protected string $resourceName = 'Review';
    protected array $searchColumns = ['stdName', 'course', 'msg'];
    protected array $imageFields = ['image' => 'Review'];

    protected function storeRules(): array
    {
        return [
            'student_id' => 'nullable|integer',
            'stdName' => 'required|string|max:150',
            'course' => 'nullable|string|max:150',
            'rating' => 'nullable|numeric|min:1|max:5',
            'msg' => 'required|string',
            'video' => 'nullable|string|max:255',
            'IsActive' => 'nullable|integer',
            'image' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
        ];
    }
}
