<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class StudentMediaService
{
    public const ALLOWED_RASTER_MIMES = [
        'image/jpeg',
        'image/pjpeg',
        'image/png',
        'image/webp',
        'image/gif',
    ];

    public const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

    /**
     * Resolve a student photo relative path to an absolute file path on disk,
     * checking private storage first, then legacy public storage.
     */
    public static function resolveStudentPhotoPath(?string $relPath): ?string
    {
        if ($relPath === null) {
            return null;
        }
        $clean = trim(str_replace('\\', '/', $relPath));
        if ($clean === '' || str_starts_with($clean, 'http://') || str_starts_with($clean, 'https://')) {
            return null;
        }
        $clean = ltrim($clean, '/');
        if (str_contains($clean, '..')) {
            return null;
        }

        // Normalize prefixed paths
        $withoutPrivatePrefix = preg_replace('#^private/#', '', $clean) ?? $clean;
        $withoutStoragePrefix = preg_replace('#^storage/#', '', $clean) ?? $clean;

        $candidates = [
            storage_path('app/private/' . $withoutPrivatePrefix),
            storage_path('app/private/' . $clean),
            storage_path('app/public/' . $withoutStoragePrefix),
            public_path('storage/' . $withoutStoragePrefix),
        ];

        $allowedRoots = array_filter([
            realpath(storage_path('app/private')),
            realpath(storage_path('app/public')),
            realpath(public_path('storage')),
        ]);

        foreach ($candidates as $candidate) {
            $real = @realpath($candidate);
            if (!$real || !is_file($real)) {
                continue;
            }
            foreach ($allowedRoots as $root) {
                if (str_starts_with(strtolower($real), strtolower($root))) {
                    return $real;
                }
            }
        }

        return null;
    }

    /**
     * Resolve a BTEB certificate scanned image relative path to an absolute disk path.
     */
    public static function resolveBtebCertImagePath(?string $relPath): ?string
    {
        if ($relPath === null) {
            return null;
        }
        $clean = trim(str_replace('\\', '/', $relPath));
        if ($clean === '' || str_contains($clean, '..')) {
            return null;
        }
        $clean = ltrim(preg_replace('#^storage/#', '', $clean) ?? $clean, '/');

        $candidates = [
            storage_path('app/private/' . $clean),
            storage_path('app/public/' . $clean),
            public_path('storage/' . $clean),
        ];

        $allowedRoots = array_filter([
            realpath(storage_path('app/private')),
            realpath(storage_path('app/public')),
            realpath(public_path('storage')),
        ]);

        foreach ($candidates as $candidate) {
            $real = @realpath($candidate);
            if (!$real || !is_file($real)) {
                continue;
            }
            foreach ($allowedRoots as $root) {
                if (str_starts_with(strtolower($real), strtolower($root))) {
                    return $real;
                }
            }
        }

        return null;
    }

    /**
     * Generate a temporary signed API URL for a student's photo.
     */
    public static function signedStudentPhotoUrl(?int $studentId, ?string $relPath, int $ttlHours = 6): ?string
    {
        if (!$studentId || !$relPath) {
            return null;
        }
        $trimmed = trim($relPath);
        if ($trimmed === '') {
            return null;
        }
        if (str_starts_with($trimmed, 'http://') || str_starts_with($trimmed, 'https://')) {
            return $trimmed;
        }
        if (!self::resolveStudentPhotoPath($trimmed)) {
            return null;
        }

        $ver = substr(md5($trimmed), 0, 8);
        return URL::temporarySignedRoute(
            'api.v1.media.student-photo',
            now()->addHours($ttlHours),
            ['student' => $studentId, 'v' => $ver]
        );
    }

    /**
     * Generate a temporary signed API URL for a BTEB certificate scanned image.
     */
    public static function signedBtebCertImageUrl(?int $certId, ?string $relPath, int $ttlHours = 6): ?string
    {
        if (!$certId || !$relPath) {
            return null;
        }
        $trimmed = trim($relPath);
        if ($trimmed === '') {
            return null;
        }
        if (!self::resolveBtebCertImagePath($trimmed)) {
            return null;
        }

        $ver = substr(md5($trimmed), 0, 8);
        return URL::temporarySignedRoute(
            'api.v1.media.bteb-cert-image',
            now()->addHours($ttlHours),
            ['certificate' => $certId, 'v' => $ver]
        );
    }

    /**
     * Validate and store an uploaded student photo into private storage (storage/app/private/students).
     */
    public static function storePrivateStudentPhoto(UploadedFile $file, ?string $oldRelPath = null, string $field = 'image'): string
    {
        if (!$file->isValid()) {
            throw ValidationException::withMessages([$field => ['Uploaded photo is invalid.']]);
        }
        if ((int) $file->getSize() > self::MAX_BYTES) {
            throw ValidationException::withMessages([$field => ['Photo must not exceed 5 MB.']]);
        }

        $ext = strtolower((string) $file->getClientOriginalExtension());
        if ($ext === 'svg' || $ext === 'svgz' || !in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)) {
            throw ValidationException::withMessages([$field => ['Photo must be a JPG, PNG, WebP, or GIF raster image.']]);
        }

        $realPath = $file->getRealPath();
        $mime = (string) ($file->getMimeType() ?? '');
        $info = $realPath ? @getimagesize($realPath) : false;
        if (
            !in_array($mime, self::ALLOWED_RASTER_MIMES, true)
            || !$info
            || empty($info['mime'])
            || !in_array($info['mime'], self::ALLOWED_RASTER_MIMES, true)
        ) {
            throw ValidationException::withMessages([$field => ['Uploaded file is not a valid raster image (JPG, PNG, WebP, or GIF).']]);
        }

        $rawBytes = file_get_contents($realPath);
        if ($rawBytes === false || strlen($rawBytes) === 0) {
            throw ValidationException::withMessages([$field => ['Unable to read uploaded photo.']]);
        }

        return self::storePrivateStudentPhotoBytes($rawBytes, $oldRelPath, $field);
    }

    /**
     * Validate, optimize, and store raw raster image bytes in private student storage.
     */
    public static function storePrivateStudentPhotoBytes(string $rawBytes, ?string $oldRelPath = null, string $field = 'image'): string
    {
        if (strlen($rawBytes) === 0 || strlen($rawBytes) > self::MAX_BYTES) {
            throw ValidationException::withMessages([$field => ['Photo is empty or exceeds the 5 MB limit.']]);
        }

        $info = @getimagesizefromstring($rawBytes);
        if (!$info || empty($info['mime']) || !in_array($info['mime'], self::ALLOWED_RASTER_MIMES, true)) {
            throw ValidationException::withMessages([$field => ['Photo is not a valid raster image (JPG, PNG, WebP, or GIF).']]);
        }

        $optimizer = app(ImageOptimizerService::class);
        $optimized = $optimizer->optimizeRawImageBytes($rawBytes, 1200, 82);
        if ($optimized === null) {
            throw ValidationException::withMessages([$field => ['Unable to process image file.']]);
        }

        $dir = storage_path('app/private/students');
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        $filename = Str::random(25) . '.' . $optimized['ext'];
        $fullPath = $dir . DIRECTORY_SEPARATOR . $filename;
        file_put_contents($fullPath, $optimized['bytes']);

        if ($oldRelPath) {
            self::deleteStudentPhoto($oldRelPath);
        }

        return 'private/students/' . $filename;
    }

    public static function deleteStudentPhoto(?string $relPath): void
    {
        $abs = self::resolveStudentPhotoPath($relPath);
        if ($abs && is_file($abs)) {
            @unlink($abs);
        }
    }

    /**
     * Resolve a private NSDA file (photo, NID/PDF, signature, or certificate scan) strictly under storage/app/private.
     */
    public static function resolvePrivateNsdaPath(?string $relPath): ?string
    {
        if ($relPath === null) {
            return null;
        }
        $clean = trim(str_replace('\\', '/', $relPath));
        if ($clean === '' || str_contains($clean, '..')) {
            return null;
        }
        $clean = ltrim($clean, '/');
        $withoutPrivate = preg_replace('#^private/#', '', $clean) ?? $clean;

        $privateRoot = realpath(storage_path('app/private'));
        if (!$privateRoot) {
            return null;
        }
        foreach ([storage_path('app/private/' . $withoutPrivate), storage_path('app/private/' . $clean)] as $candidate) {
            $real = @realpath($candidate);
            if ($real && is_file($real) && str_starts_with(strtolower($real), strtolower($privateRoot))) {
                return $real;
            }
        }
        return null;
    }

    /**
     * Store a private NSDA file (image or optional PDF for NID/cert scan) securely under storage/app/private/nsda or nsda-certificates.
     */
    public static function storePrivateNsdaFile(UploadedFile $file, string $subdir = 'nsda', bool $allowPdf = false, string $prefix = 'file', int $maxBytes = 5242880, string $field = 'file'): string
    {
        if (!$file->isValid()) {
            throw ValidationException::withMessages([$field => ['Uploaded file is invalid.']]);
        }
        if ((int) $file->getSize() > $maxBytes) {
            throw ValidationException::withMessages([$field => ['File must not exceed ' . round($maxBytes / 1048576, 1) . ' MB.']]);
        }

        $ext = strtolower((string) $file->getClientOriginalExtension());
        $allowedExt = $allowPdf ? ['jpg', 'jpeg', 'png', 'webp', 'pdf'] : ['jpg', 'jpeg', 'png', 'webp'];
        if (!in_array($ext, $allowedExt, true)) {
            throw ValidationException::withMessages([$field => ['Allowed formats: ' . strtoupper(implode(', ', $allowedExt)) . '.']]);
        }

        $realPath = $file->getRealPath();
        $mime = strtolower((string) ($file->getMimeType() ?? ''));
        if ($ext === 'pdf') {
            $header = $realPath ? @file_get_contents($realPath, false, null, 0, 5) : '';
            if ($mime !== 'application/pdf' || $header !== '%PDF-') {
                throw ValidationException::withMessages([$field => ['Uploaded PDF file is invalid.']]);
            }
        } else {
            $info = $realPath ? @getimagesize($realPath) : false;
            if (!$info || empty($info['mime']) || !in_array(strtolower((string) $info['mime']), self::ALLOWED_RASTER_MIMES, true)) {
                throw ValidationException::withMessages([$field => ['Uploaded file must be a valid JPG, PNG, or WebP raster image.']]);
            }
        }

        $safeDir = trim($subdir, '/\\');
        $dir = storage_path('app/private/' . $safeDir);
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
        $filename = $prefix . '_' . time() . '_' . Str::random(10) . '.' . $ext;
        $file->move($dir, $filename);

        return 'private/' . $safeDir . '/' . $filename;
    }

    public static function signedNsdaRegFileUrl(?int $regId, string $field, ?string $relPath, int $ttlHours = 6): ?string
    {
        if (!$regId || !$relPath || !in_array($field, ['photo', 'nid', 'signature'], true)) {
            return null;
        }
        if (!self::resolvePrivateNsdaPath($relPath)) {
            return null;
        }
        $ver = substr(md5($relPath), 0, 8);
        return URL::temporarySignedRoute(
            'api.v1.media.nsda-reg-file',
            now()->addHours($ttlHours),
            ['registration' => $regId, 'field' => $field, 'v' => $ver]
        );
    }

    public static function signedNsdaCertImageUrl(?int $certId, ?string $relPath, int $ttlHours = 6): ?string
    {
        if (!$certId || !$relPath) {
            return null;
        }
        if (!self::resolvePrivateNsdaPath($relPath)) {
            return null;
        }
        $ver = substr(md5($relPath), 0, 8);
        return URL::temporarySignedRoute(
            'api.v1.media.nsda-cert-image',
            now()->addHours($ttlHours),
            ['certificate' => $certId, 'v' => $ver]
        );
    }
}
