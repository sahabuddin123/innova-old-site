<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Invesments;
use App\Models\Shareholder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

class ShareholderController extends BaseAdminCrudController
{
    protected string $model = Shareholder::class;
    protected string $resourceName = 'Shareholder';
    protected array $searchColumns = [
        'name',
        'designation',
        'email',
        'phone',
        'shareType',
        'bank_name',
        'nominee_name',
    ];
    protected array $imageFields = [
        'image' => 'ShareHolder',
        'nid' => 'ShareHolder',
        'nid_back' => 'ShareHolder',
        'nominee_photo' => 'ShareHolder',
    ];

    private const ALLOWED_RASTER_MIMES = [
        'image/jpeg',
        'image/pjpeg',
        'image/png',
        'image/webp',
        'image/gif',
    ];

    public function show(Request $request, int|string $id): JsonResponse
    {
        $item = Shareholder::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $data = $item->toArray();
        $data['investments'] = Invesments::where('shareholder_id', $item->id)
            ->whereNull('deleted_at')
            ->orderByDesc('id')
            ->get();

        return $this->apiSuccess($data, $this->resourceName . ' fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $this->assertRasterUploads($request);
        return parent::store($request);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $this->assertRasterUploads($request);
        return parent::update($request, $id);
    }

    /**
     * Enforce P1-4 raster image whitelist (JPG/PNG/WebP/GIF + getimagesize verification, max 5 MB; rejects SVG/scripts).
     */
    private function assertRasterUploads(Request $request): void
    {
        $labels = [
            'image' => 'Photo',
            'nid' => 'NID Front',
            'nid_back' => 'NID Back',
            'nominee_photo' => 'Nominee Photo',
        ];

        $errors = [];
        foreach (array_keys($this->imageFields) as $field) {
            if (!$request->hasFile($field)) {
                continue;
            }
            $file = $request->file($field);
            if (!$file instanceof UploadedFile || !$file->isValid()) {
                $errors[$field] = [$labels[$field] . ' upload failed or is invalid.'];
                continue;
            }
            $ext = strtolower($file->getClientOriginalExtension());
            if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)) {
                $errors[$field] = [$labels[$field] . ' must be a JPG, PNG, WebP, or GIF image (SVG and scripts are not allowed).'];
                continue;
            }
            $info = @getimagesize($file->getRealPath());
            if (!$info || empty($info['mime']) || !in_array($info['mime'], self::ALLOWED_RASTER_MIMES, true)) {
                $errors[$field] = [$labels[$field] . ' must be a valid JPG, PNG, WebP, or GIF raster image.'];
            }
        }

        if (!empty($errors)) {
            throw ValidationException::withMessages($errors);
        }
    }

    protected function storeRules(): array
    {
        return [
            // Section 1: Personal Information
            'name' => 'required|string|max:191',
            'designation' => 'required|string|max:191',
            'email' => 'nullable|email|max:150',
            'phone' => 'required|string|max:50',
            'address' => 'required|string|max:191',
            'dob' => 'nullable|date',
            'gender' => 'nullable|string|in:male,female,other',
            'shareType' => 'required|integer|in:1,2,3',
            'isActive' => 'required|integer|in:0,1,2,3',
            'image' => 'nullable|file|mimes:jpeg,jpg,png,gif,webp|max:5120',

            // Section 2: Bank Information
            'bank_name' => 'nullable|string|max:191',
            'bank_account_name' => 'nullable|string|max:191',
            'bank_account_number' => 'nullable|string|max:100',
            'bank_branch' => 'nullable|string|max:191',
            'bank_routing_number' => 'nullable|string|max:50',

            // Section 3: Nominee Information
            'nominee_name' => 'nullable|string|max:191',
            'nominee_relation' => 'nullable|string|max:100',
            'nominee_phone' => 'nullable|string|max:50',
            'nominee_photo' => 'nullable|file|mimes:jpeg,jpg,png,gif,webp|max:5120',

            // Section 4: Documents (NID Front -> nid, NID Back -> nid_back)
            'nid' => 'nullable|file|mimes:jpeg,jpg,png,gif,webp|max:5120',
            'nid_back' => 'nullable|file|mimes:jpeg,jpg,png,gif,webp|max:5120',
        ];
    }

    protected function updateRules(int|string $id): array
    {
        $rules = $this->storeRules();
        foreach (['name', 'designation', 'phone', 'address', 'shareType', 'isActive'] as $field) {
            $rules[$field] = 'sometimes|' . $rules[$field];
        }
        return $rules;
    }
}
