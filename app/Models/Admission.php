<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Admission extends Model
{
    public const STATUS_LABELS = [
        'waiting' => 'Waiting for Contact',
        'contacted' => 'Contacted',
        'interested' => 'Interested',
        'follow_up' => 'Follow-up',
        'admitted' => 'Admitted',
        'not_interested' => 'Not Interested',
    ];

    /**
     * @var string
     */
    protected $table = 'admissions';

    /**
     * @var array
     */
    protected $fillable = [
        'username',
        'phone',
        'email',
        'message',
        'courseId',
        'courseType',
        'campaign_id',
        'coupon_code',
        'quoted_base_fee',
        'quoted_discount_amount',
        'quoted_final_fee',
        'price_locked_until',
        'converted_enrollment_id',
        'utm_source',
        'utm_medium',
        'utm_campaign',
        'fbclid',
        'isActive',
        'status',
    ];

    protected $casts = [
        'campaign_id' => 'integer',
        'quoted_base_fee' => 'float',
        'quoted_discount_amount' => 'float',
        'quoted_final_fee' => 'float',
        'price_locked_until' => 'datetime',
        'converted_enrollment_id' => 'integer',
    ];

    public function campaign()
    {
        return $this->belongsTo(Campaign::class, 'campaign_id');
    }

    public static function normalizeBdPhone(?string $raw): string
    {
        $digits = preg_replace('/[^0-9]/', '', trim((string) $raw)) ?? '';
        if (str_starts_with($digits, '8801') && strlen($digits) === 13) {
            return '0' . substr($digits, 3);
        }
        return $digits;
    }

    public static function normalizeCourseType(mixed $raw): int
    {
        $s = mb_strtolower(trim((string) $raw));
        if ($s === '1' || $s === 'online' || str_contains($s, 'অনলাইন')) {
            return 1;
        }
        return 0;
    }

    public static function legacyIsActiveForStatus(string $status): int
    {
        return match ($status) {
            'contacted' => 1,
            'interested', 'follow_up' => 2,
            'admitted' => 3,
            'not_interested' => 5,
            default => 0,
        };
    }

    public function course()
    {
        return $this->belongsTo(Courses::class, 'courseId', 'id');
    }

    /**
     * @return \Illuminate\Database\Eloquent\Relations\HasMany
     */
    public function CourseInfo()
    {
        return $this->hasMany(Courses::class, 'id', 'courseId');
    }
}
