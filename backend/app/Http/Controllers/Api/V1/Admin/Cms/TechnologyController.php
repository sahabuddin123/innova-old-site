<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Technology;
use Closure;
use Illuminate\Http\UploadedFile;

class TechnologyController extends BaseAdminCrudController
{
    protected string $model = Technology::class;
    protected string $resourceName = 'Technology';
    protected bool $filterDeletedAt = false;
    protected array $searchColumns = ['name'];
    protected array $imageFields = ['icon' => 'technologies'];

    protected function storeRules(): array
    {
        return [
            'name' => 'required|string|max:255',
            'icon' => [
                'nullable',
                'file',
                'image',
                'mimes:jpeg,jpg,png,gif,webp',
                'max:5120',
                function (string $attribute, mixed $value, Closure $fail): void {
                    if ($value instanceof UploadedFile) {
                        $info = @getimagesize($value->getRealPath());
                        $allowed = [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_GIF, IMAGETYPE_WEBP];
                        if ($info === false || !in_array($info[2] ?? 0, $allowed, true)) {
                            $fail('The icon must be a valid raster image (JPG, PNG, GIF, or WEBP). SVG and script files are not allowed.');
                        }
                    }
                },
            ],
            'is_active' => 'nullable|boolean',
        ];
    }
}
