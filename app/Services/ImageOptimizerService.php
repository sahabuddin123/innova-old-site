<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Intervention\Image\ImageManager;

class ImageOptimizerService
{
    private const IMAGE_MIMES = [
        'image/jpeg' => 'jpg',
        'image/pjpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    private const ALLOWED_DOC_MIMES = [
        'application/pdf' => 'pdf',
        'image/x-icon' => 'ico',
        'image/vnd.microsoft.icon' => 'ico',
    ];

    /**
     * Validate, strip metadata/payloads, optimize, and store an uploaded file.
     */
    public function optimizeAndStoreUploadedFile(
        UploadedFile $file,
        ?string $folder = null,
        string $disk = 'public',
        ?string $filename = null,
        int $maxWidth = 1920,
        int $quality = 80
    ): string {
        if (!$file->isValid()) {
            abort(422, 'Invalid file upload.');
        }

        $raw = @file_get_contents($file->getRealPath());
        if ($raw === false || $raw === '') {
            abort(422, 'Empty or unreadable file.');
        }

        $baseName = $filename ? preg_replace('/[^A-Za-z0-9_\-]/', '', $filename) : Str::random(25);
        $dir = trim((string) $folder, '/');

        // Check if it is a valid raster image via magic bytes
        $optimized = $this->optimizeRawImageBytes($raw, $maxWidth, $quality);
        if ($optimized !== null) {
            $relativePath = ($dir !== '' ? $dir . '/' : '') . $baseName . '.' . $optimized['ext'];
            Storage::disk($disk)->put($relativePath, $optimized['bytes']);
            return $relativePath;
        }

        // Fallback only for safe non-script attachments (PDF / ICO)
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = strtolower((string) $finfo->buffer($raw));
        if (isset(self::ALLOWED_DOC_MIMES[$mime])) {
            $ext = self::ALLOWED_DOC_MIMES[$mime];
            $relativePath = ($dir !== '' ? $dir . '/' : '') . $baseName . '.' . $ext;
            Storage::disk($disk)->put($relativePath, $raw);
            return $relativePath;
        }

        abort(422, 'Unsupported or unsafe file type.');
    }

    /**
     * Verify magic bytes, resize if oversized, and re-encode via GD to strip EXIF/malware.
     *
     * @return array{bytes: string, ext: string, mime: string}|null
     */
    public function optimizeRawImageBytes(string $raw, int $maxWidth = 1920, int $quality = 80): ?array
    {
        $info = @getimagesizefromstring($raw);
        if (!$info || empty($info['mime']) || !isset(self::IMAGE_MIMES[$info['mime']])) {
            return null;
        }

        $mime = $info['mime'];
        $ext = self::IMAGE_MIMES[$mime];

        // Keep GIF bytes intact if animated/simple (still validated via getimagesizefromstring)
        if ($mime === 'image/gif') {
            return ['bytes' => $raw, 'ext' => 'gif', 'mime' => 'image/gif'];
        }

        $manager = new ImageManager(new \Intervention\Image\Drivers\Gd\Driver(), autoOrientation: (($info[0] * $info[1]) <= 25000000));
        $image = $manager->read($raw);
        $image->scaleDown($maxWidth, $maxWidth);

        if ($ext === 'jpg') {
            $encoded = (string) $image->toJpeg(quality: $quality, progressive: true);
        } elseif ($ext === 'webp') {
            $encoded = (string) $image->toWebp(quality: $quality);
        } else {
            // PNG: re-encode through GD to strip EXIF/payloads
            $encoded = (string) $image->toPng(interlaced: false, indexed: false);
        }
        unset($image);
        gc_collect_cycles();

        return [
            'bytes' => $encoded,
            'ext' => $ext,
            'mime' => $mime,
        ];
    }

    /**
     * Optimize an existing image file in-place (preserves filename/extension, only overwrites if smaller).
     *
     * @return array{saved: int, original: int, optimized: int}|null
     */
    public function optimizeFileInPlace(string $absolutePath, int $maxWidth = 1920, int $quality = 80): ?array
    {
        if (!is_file($absolutePath) || is_link($absolutePath)) {
            return null;
        }

        $raw = @file_get_contents($absolutePath);
        if ($raw === false || $raw === '') {
            return null;
        }

        $origSize = strlen($raw);
        $info = @getimagesizefromstring($raw);
        if (!$info || empty($info['mime']) || !isset(self::IMAGE_MIMES[$info['mime']])) {
            return null;
        }

        if ($info['mime'] === 'image/gif') {
            return ['saved' => 0, 'original' => $origSize, 'optimized' => $origSize];
        }

        $ext = strtolower(pathinfo($absolutePath, PATHINFO_EXTENSION));
        $manager = new ImageManager(new \Intervention\Image\Drivers\Gd\Driver(), autoOrientation: (($info[0] * $info[1]) <= 25000000));
        $image = $manager->read($raw);
        $image->scaleDown($maxWidth, $maxWidth);

        if (in_array($ext, ['jpg', 'jpeg'], true)) {
            $encoded = (string) $image->toJpeg(quality: $quality, progressive: true);
        } elseif ($ext === 'webp') {
            $encoded = (string) $image->toWebp(quality: $quality);
        } elseif ($ext === 'png') {
            $encoded = (string) $image->toPng(interlaced: false, indexed: false);
        } else {
            return null;
        }
        unset($image);
        gc_collect_cycles();

        $newSize = strlen($encoded);
        if ($newSize > 0 && $newSize < $origSize) {
            file_put_contents($absolutePath, $encoded);
            return ['saved' => $origSize - $newSize, 'original' => $origSize, 'optimized' => $newSize];
        }

        return ['saved' => 0, 'original' => $origSize, 'optimized' => $origSize];
    }
}
