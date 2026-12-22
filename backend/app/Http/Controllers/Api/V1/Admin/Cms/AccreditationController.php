<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Accreditation;
use Closure;
use Illuminate\Http\UploadedFile;

class AccreditationController extends BaseAdminCrudController
{
    protected string $model = Accreditation::class;
    protected string $resourceName = 'Accreditation';
    protected bool $filterDeletedAt = false;
    protected string $defaultSortBy = 'sort_order';
    protected string $defaultSortDir = 'asc';
    protected array $searchColumns = ['name_en', 'name_bn', 'label_en', 'label_bn', 'identifier'];
    protected array $imageFields = ['logo' => 'accreditations'];

    protected function storeRules(): array
    {
        return [
            'name_en' => 'required|string|max:191',
            'name_bn' => 'required|string|max:191',
            'label_en' => 'required|string|max:120',
            'label_bn' => 'required|string|max:120',
            'description_bn' => 'nullable|string|max:500',
            'identifier' => 'nullable|string|max:120',
            'credential_type' => 'nullable|in:credential,membership',
            'recognized_by' => 'nullable|string|max:191',
            'icon' => 'nullable|string|max:80',
            'logo' => [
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
                            $fail('The logo must be a valid raster image (JPG, PNG, GIF, or WEBP). SVG and script files are not allowed.');
                        }
                    }
                },
            ],
            'external_url' => 'nullable|url|max:255',
            'sort_order' => 'nullable|integer|min:0|max:999',
            'is_active' => 'nullable|boolean',
        ];
    }
}
