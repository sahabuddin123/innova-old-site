<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Product;
use App\Services\ImageOptimizerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class ProductController extends BaseAdminCrudController
{
    protected string $model = Product::class;
    protected string $resourceName = 'Product';
    protected bool $filterDeletedAt = false;
    protected array $searchColumns = ['title', 'description', 'features'];
    protected array $imageFields = ['image' => 'products'];

    private const ALLOWED_RASTER_MIMES = [
        'image/jpeg',
        'image/pjpeg',
        'image/png',
        'image/webp',
        'image/gif',
    ];

    protected function storeRules(): array
    {
        return [
            'title' => 'required|string|max:191',
            'description' => 'nullable|string',
            'icon' => 'nullable|string|max:191',
            'price' => 'nullable|numeric|min:0',
            'discount_price' => 'nullable|numeric|min:0',
            'features' => 'nullable|string',
            'status' => 'nullable|boolean',
            'image' => 'nullable|file|mimes:jpeg,jpg,png,webp,gif|max:5120',
            'gallery_files' => 'nullable|array',
            'gallery_files.*' => 'file|mimes:jpeg,jpg,png,webp,gif|max:5120',
            'keep_gallery' => 'nullable|string',
            'remove_image' => 'nullable|boolean',
        ];
    }

    private function validateProduct(Request $request, array $rules): array
    {
        $validator = Validator::make($request->all(), $rules);
        $validator->after(function ($v) use ($request) {
            $price = $request->input('price');
            $discount = $request->input('discount_price');
            if ($discount !== null && $discount !== '') {
                if ($price === null || $price === '') {
                    $v->errors()->add('discount_price', 'Regular price is required when setting a discount price.');
                } elseif ((float) $discount >= (float) $price) {
                    $v->errors()->add('discount_price', 'Discount price must be lower than regular price.');
                }
            }

            if ($request->hasFile('image')) {
                $this->assertValidRaster($request->file('image'), 'image', $v);
            }

            $galleryFiles = $request->file('gallery_files', []);
            if (is_array($galleryFiles)) {
                foreach ($galleryFiles as $idx => $gf) {
                    if ($gf instanceof UploadedFile) {
                        $this->assertValidRaster($gf, "gallery_files.$idx", $v);
                    }
                }
            }
        });

        if ($validator->fails()) {
            throw new ValidationException($validator);
        }

        return $validator->validated();
    }

    private function assertValidRaster(UploadedFile $file, string $key, $validator): void
    {
        if (!$file->isValid()) {
            $validator->errors()->add($key, 'Invalid image upload.');
            return;
        }
        $info = @getimagesize($file->getRealPath());
        $mime = strtolower((string) ($info['mime'] ?? ''));
        if (!$info || !in_array($mime, self::ALLOWED_RASTER_MIMES, true)) {
            $validator->errors()->add($key, 'Only JPG, PNG, WebP, or GIF raster images are allowed.');
        }
    }

    private function syncProductData(Request $request, array $validated, ?Product $existing = null): array
    {
        $optimizer = app(ImageOptimizerService::class);
        $data = $validated;

        foreach (['price', 'discount_price'] as $numField) {
            if (array_key_exists($numField, $data) && ($data[$numField] === '' || $data[$numField] === null)) {
                $data[$numField] = null;
            }
        }

        if ($request->boolean('remove_image') && $existing && !empty($existing->image)) {
            Storage::disk('public')->delete($existing->image);
            $data['image'] = null;
        }

        $data = $this->handleImageUploads($request, $data, $existing);

        // Merge kept gallery paths + newly uploaded gallery_files
        $existingGallery = is_array($existing?->gallery) ? $existing->gallery : [];
        if ($request->has('keep_gallery')) {
            $decoded = json_decode((string) $request->input('keep_gallery'), true);
            $kept = is_array($decoded) ? array_values(array_filter($decoded, 'is_string')) : [];
            foreach (array_diff($existingGallery, $kept) as $removedPath) {
                Storage::disk('public')->delete($removedPath);
            }
        } else {
            $kept = $existingGallery;
        }

        $newFiles = $request->file('gallery_files', []);
        if (is_array($newFiles)) {
            foreach ($newFiles as $gf) {
                if ($gf instanceof UploadedFile) {
                    $kept[] = $optimizer->optimizeAndStoreUploadedFile($gf, 'products/gallery', 'public');
                }
            }
        }

        if ($request->has('keep_gallery') || !empty($newFiles)) {
            $data['gallery'] = !empty($kept) ? array_values($kept) : null;
        }

        unset($data['gallery_files'], $data['keep_gallery'], $data['remove_image']);
        return $data;
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $this->validateProduct($request, $this->storeRules());
        $data = $this->syncProductData($request, $validated);

        $item = new Product();
        $item->forceFill($data);
        $item->save();
        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($item, 'Product created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $item = Product::find($id);
        if (!$item) {
            return $this->apiError('Product not found.', 404);
        }

        $validated = $this->validateProduct($request, $this->updateRules($id));
        $data = $this->syncProductData($request, $validated, $item);

        $item->forceFill($data);
        $item->save();
        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($item->fresh(), 'Product updated successfully.');
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $item = Product::find($id);
        if (!$item) {
            return $this->apiError('Product not found.', 404);
        }
        if (!empty($item->image)) {
            Storage::disk('public')->delete($item->image);
        }
        if (is_array($item->gallery)) {
            foreach ($item->gallery as $gp) {
                Storage::disk('public')->delete($gp);
            }
        }
        $item->delete();
        Cache::forget('home_page_data_v1');

        return $this->apiSuccess(null, 'Product deleted successfully.');
    }
}
