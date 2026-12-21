<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\cmsAbout;

class CmsAboutController extends BaseAdminCrudController
{
    protected string $model = cmsAbout::class;
    protected string $resourceName = 'CMS About';
    protected array $searchColumns = ['shortTitle', 'LongTitle'];
    protected array $imageFields = ['bgimg1' => 'cmsAbout', 'bgimg2' => 'cmsAbout'];

    protected function storeRules(): array
    {
        return [
            'shortTitle' => 'nullable|string|max:191',
            'LongTitle' => 'required|string|max:255',
            'shortdetail' => 'nullable|string',
            'info1' => 'nullable|string',
            'info2' => 'nullable|string',
            'info3' => 'nullable|string',
            'btnTxt' => 'nullable|string|max:100',
            'btnLink' => 'nullable|string|max:255',
            'Reviews' => 'nullable|string|max:100',
            'Rating' => 'nullable|string|max:50',
            'stdId' => 'nullable|string|max:100',
            'video' => 'nullable|string|max:255',
            'successTraing' => 'nullable|string|max:100',
            'completeCourse' => 'nullable|string|max:100',
            'satisfaction' => 'nullable|string|max:100',
            'stdComunity' => 'nullable|string|max:100',
            'IsActive' => 'nullable|integer',
            'bgimg1' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
            'bgimg2' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
        ];
    }
}
