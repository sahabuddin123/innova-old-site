<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Accreditation extends Model
{
    protected $table = 'accreditations';

    protected $fillable = [
        'name_en',
        'name_bn',
        'label_en',
        'label_bn',
        'description_bn',
        'identifier',
        'credential_type',
        'recognized_by',
        'icon',
        'logo',
        'external_url',
        'sort_order',
        'is_active',
    ];

    protected $casts = [
        'sort_order' => 'integer',
        'is_active' => 'boolean',
    ];

    protected static function booted(): void
    {
        $flush = static function (): void {
            try {
                Cache::forget('home_page_data_v1_' . \App\Services\PricingService::cacheVersion());
                Cache::forget('public_accreditations_v1');
                Cache::forget('public_seo_manifest_v1');
            } catch (\Throwable) {
                // ignore cache errors
            }
        };
        static::saved($flush);
        static::deleted($flush);
    }
}
