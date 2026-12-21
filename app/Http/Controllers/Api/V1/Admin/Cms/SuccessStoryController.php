<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\SuccessStory;

class SuccessStoryController extends BaseAdminCrudController
{
    protected string $model = SuccessStory::class;
    protected string $resourceName = 'Success Story';
    protected array $searchColumns = ['msg'];
    protected array $imageFields = ['image' => 'SuccessStory'];

    protected function storeRules(): array
    {
        return [
            'student_id' => 'nullable|integer',
            'msg' => 'required|string',
            'video' => 'nullable|string|max:255',
            'IsActive' => 'nullable|integer',
            'image' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
        ];
    }
}
