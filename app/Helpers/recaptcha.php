<?php

if (!function_exists('htmlScriptTagJsApi')) {
    function htmlScriptTagJsApi(): string
    {
        return '<script src="https://www.google.com/recaptcha/api.js" async defer></script>';
    }
}

if (!function_exists('htmlFormSnippet')) {
    function htmlFormSnippet(): string
    {
        $siteKey = config('recaptcha.api_site_key', env('RECAPTCHA_SITE_KEY', ''));
        if (empty($siteKey)) {
            return '';
        }
        return '<div class="g-recaptcha" data-sitekey="' . e($siteKey) . '"></div>';
    }
}

if (!function_exists('storage_asset')) {
    function storage_asset(?string $path, string $fallback = 'frontend/v2/assets/images/thumbs/about-img1.png'): string
    {
        $clean = ltrim((string) $path, '/');
        if ($clean !== '' && file_exists(public_path('storage/' . $clean))) {
            return asset('storage/' . $clean);
        }
        return asset($fallback);
    }
}

if (!function_exists('save_base64_image')) {
    /**
     * Validate magic bytes and save a base64-encoded image to the public disk.
     */
    function save_base64_image(string $base64Data, string $folder): ?string
    {
        if (!preg_match('/^data:image\/(png|jpeg|jpg|gif|webp);base64,([A-Za-z0-9+\/=]+)$/i', trim($base64Data), $matches)) {
            return null;
        }

        $decoded = base64_decode($matches[2], true);
        if ($decoded === false || strlen($decoded) > 5 * 1024 * 1024) {
            return null;
        }

        $info = @getimagesizefromstring($decoded);
        $allowedMimes = [
            'image/png' => 'png',
            'image/jpeg' => 'jpg',
            'image/gif' => 'gif',
            'image/webp' => 'webp',
        ];

        if (!$info || empty($info['mime']) || !isset($allowedMimes[$info['mime']])) {
            return null;
        }

        $ext = $allowedMimes[$info['mime']];
        $relativePath = trim($folder, '/') . '/' . \Illuminate\Support\Str::random(25) . '.' . $ext;
        \Illuminate\Support\Facades\Storage::disk('public')->put($relativePath, $decoded);

        return $relativePath;
    }
}
