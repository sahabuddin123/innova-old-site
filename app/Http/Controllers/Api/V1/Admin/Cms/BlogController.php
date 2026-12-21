<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Blog;

class BlogController extends BaseAdminCrudController
{
    protected string $model = Blog::class;
    protected string $resourceName = 'Blog';
    protected array $searchColumns = ['heading', 'writerName'];
    protected array $imageFields = ['image' => 'blog'];

    protected function storeRules(): array
    {
        return [
            'category_id' => 'required|integer',
            'heading' => 'required|string|max:191',
            'summary' => 'required|string',
            'details' => 'nullable|string',
            'writerName' => 'nullable|string|max:150',
            'postDate' => 'nullable|string|max:50',
            'IsActive' => 'nullable|integer',
            'featured' => 'nullable|integer',
            'image' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
        ];
    }
}
