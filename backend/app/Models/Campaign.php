<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Campaign extends Model
{
    use SoftDeletes;

    protected $table = 'campaigns';

    protected $fillable = [
        'name',
        'slug',
        'headline',
        'subtext',
        'banner_image',
        'discount_type',
        'discount_value',
        'max_discount_amount',
        'starts_at',
        'ends_at',
        'status',
        'usage_limit',
        'priority',
        'is_public',
        'applies_to',
        'created_by',
    ];

    protected $casts = [
        'discount_value' => 'float',
        'max_discount_amount' => 'float',
        'starts_at' => 'datetime',
        'ends_at' => 'datetime',
        'usage_limit' => 'integer',
        'priority' => 'integer',
        'is_public' => 'boolean',
    ];

    public function targets(): HasMany
    {
        return $this->hasMany(CampaignTarget::class, 'campaign_id');
    }

    public function coupons(): HasMany
    {
        return $this->hasMany(Coupon::class, 'campaign_id');
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(StudentEnrollment::class, 'campaign_id');
    }

    public function admissions(): HasMany
    {
        return $this->hasMany(Admission::class, 'campaign_id');
    }

    public function usedCount(): int
    {
        return (int) StudentEnrollment::whereNull('deleted_at')
            ->where('campaign_id', $this->id)
            ->where('discount_source', 'campaign')
            ->count();
    }
}
