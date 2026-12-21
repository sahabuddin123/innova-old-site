<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\ImageOptimizerService;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MediaController extends Controller
{
    use ApiResponseTrait;

    /**
     * Upload and optimize an image for the rich-text editor.
     */
    public function upload(Request $request): JsonResponse
    {
        if (!$request->hasFile('image') && $request->hasFile('file')) {
            $request->files->set('image', $request->file('file'));
        }

        $validated = $request->validate([
            'image' => 'required|image|mimes:jpeg,jpg,png,gif,webp|max:5120',
        ]);

        $file = $validated['image'];
        $info = @getimagesize($file->getRealPath());
        if (!$info || empty($info['mime']) || !in_array($info['mime'], ['image/jpeg', 'image/pjpeg', 'image/png', 'image/webp', 'image/gif'], true)) {
            return $this->apiError('Only JPG, PNG, WebP, or GIF images are allowed.', 422);
        }

        $path = app(ImageOptimizerService::class)->optimizeAndStoreUploadedFile(
            $file,
            'editor',
            'public'
        );

        return $this->apiSuccess([
            'path' => $path,
            'url' => asset('storage/' . ltrim($path, '/')),
        ], 'Image uploaded successfully.', 201);
    }
}
