<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PageSeo extends Model
{
    protected $table = 'page_seos';

    protected $fillable = [
        'path',
        'page_label',
        'focus_keyword',
        'meta_title',
        'meta_description',
        'meta_keywords',
        'canonical_url',
        'robots',
        'og_title',
        'og_description',
        'og_image',
        'og_type',
        'twitter_card',
        'schema_json',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    public static function normalizePath(string $raw): string
    {
        $path = trim($raw);
        if ($path === '') {
            return '/';
        }
        // Strip domain if user pasted full URL
        if (preg_match('#^https?://[^/]+(.*)$#i', $path, $m)) {
            $path = $m[1] !== '' ? $m[1] : '/';
        }
        // Strip query string and hash
        $path = preg_split('/[?#]/', $path)[0] ?? '/';
        $path = '/' . ltrim($path, '/');
        if (strlen($path) > 1) {
            $path = rtrim($path, '/');
        }
        return strtolower($path);
    }
}
