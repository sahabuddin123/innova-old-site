<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\blogCategoris;

class BlogCategoryController extends BaseAdminCrudController
{
    protected string $model = blogCategoris::class;
    protected string $resourceName = 'Blog Category';
    protected array $searchColumns = ['categoryName'];
    protected array $imageFields = ['icon' => 'blogctg'];

    protected function storeRules(): array
    {
        return [
            'categoryName' => 'required|string|max:191',
            'IsActive' => 'nullable|integer',
            'icon' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:2048',
        ];
    }
}
