<?php

namespace App\Traits;

use App\Services\ImageOptimizerService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Trait UploadAble
 * @package App\Traits
 */
trait UploadAble
{
    /**
     * Validate, optimize, and store an uploaded file safely.
     *
     * @param UploadedFile $file
     * @param string|null $folder
     * @param string $disk
     * @param string|null $filename
     * @return false|string
     */
    public function uploadOne(UploadedFile $file, $folder = null, $disk = 'public', $filename = null)
    {
        return app(ImageOptimizerService::class)->optimizeAndStoreUploadedFile(
            $file,
            $folder,
            $disk,
            $filename
        );
    }

    /**
     * @param null $path
     * @param string $disk
     */
    public function deleteOne($path = null, $disk = 'public')
    {
        if ($path) {
            Storage::disk($disk)->delete($path);
        }
    }
}
