<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Gallery;

class GalleryController extends BaseAdminCrudController
{
    protected string $model = Gallery::class;
    protected string $resourceName = 'Gallery';
    protected array $searchColumns = ['title', 'type'];
    protected array $imageFields = ['image' => 'Gallery'];

    protected function storeRules(): array
    {
        return [
            'title' => 'required|string|max:191',
            'type' => 'nullable|string|max:50',
            'IsActive' => 'nullable|integer',
            'image' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
        ];
    }
}
