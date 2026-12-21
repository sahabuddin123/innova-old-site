<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Slider;

class SliderController extends BaseAdminCrudController
{
    protected string $model = Slider::class;
    protected string $resourceName = 'Slider';
    protected array $searchColumns = ['title', 'subTitle'];
    protected array $imageFields = ['image' => 'slider'];

    protected function storeRules(): array
    {
        return [
            'subTitle' => 'nullable|string|max:191',
            'title' => 'required|string|max:191',
            'details' => 'nullable|string',
            'btnTxt' => 'nullable|string|max:100',
            'btnLink' => 'nullable|string|max:255',
            'btnTxtTwo' => 'nullable|string|max:100',
            'btnLinkwo' => 'nullable|string|max:255',
            'enrolStdTxt' => 'nullable|string|max:191',
            'sucesStdId' => 'nullable|string|max:100',
            'offerTxt' => 'nullable|string|max:191',
            'oferTxtContent' => 'nullable|string|max:255',
            'suprtText' => 'nullable|string|max:191',
            'suprtTextContent' => 'nullable|string|max:255',
            'IsActive' => 'nullable|integer',
            'image' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
        ];
    }
}
