<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class StudentEnrollment extends Model
{
    use SoftDeletes;

    protected $table = 'student_enrollments';

    public const STATUS_ACTIVE = 'active';
    public const STATUS_COMPLETED = 'completed';
    public const STATUS_DROPPED = 'dropped';
    public const STATUS_TRANSFERRED = 'transferred';

    public const DISCOUNT_NONE = 'none';
    public const DISCOUNT_CAMPAIGN = 'campaign';
    public const DISCOUNT_COUPON = 'coupon';
    public const DISCOUNT_MANUAL_OVERRIDE = 'manual_override';

    protected $fillable = [
        'student_id',
        'batch_id',
        'course_id',
        'branch_id',
        'enrollment_date',
        'course_fee',
        'base_course_fee',
        'campaign_id',
        'coupon_id',
        'campaign_discount_amount',
        'coupon_discount_amount',
        'discount_source',
        'price_locked_at',
        'lead_id',
        'fee_override_reason',
        'discount',
        'status',
        'is_shared_class',
        'transferred_from_id',
        'completed_date',
        'notes',
    ];

    protected $casts = [
        'enrollment_date' => 'date:Y-m-d',
        'completed_date' => 'date:Y-m-d',
        'course_fee' => 'float',
        'base_course_fee' => 'float',
        'campaign_id' => 'integer',
        'coupon_id' => 'integer',
        'campaign_discount_amount' => 'float',
        'coupon_discount_amount' => 'float',
        'price_locked_at' => 'datetime',
        'lead_id' => 'integer',
        'discount' => 'float',
        'is_shared_class' => 'boolean',
    ];

    public function student(): BelongsTo
    {
        return $this->belongsTo(Students::class, 'student_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batchs::class, 'batch_id');
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Courses::class, 'course_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function campaign(): BelongsTo
    {
        return $this->belongsTo(Campaign::class, 'campaign_id');
    }

    public function coupon(): BelongsTo
    {
        return $this->belongsTo(Coupon::class, 'coupon_id');
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(Admission::class, 'lead_id');
    }

    public function transferredFrom(): BelongsTo
    {
        return $this->belongsTo(self::class, 'transferred_from_id');
    }

    public static function rowDiscountAmount(object $row): float
    {
        $source = (string) ($row->discount_source ?? 'none');
        if ($source === self::DISCOUNT_CAMPAIGN) {
            return max(0.0, round((float) ($row->campaign_discount_amount ?? 0), 2));
        }
        if ($source === self::DISCOUNT_COUPON) {
            return max(0.0, round((float) ($row->coupon_discount_amount ?? 0), 2));
        }
        $fee = max(0.0, (float) ($row->course_fee ?? 0));
        $discPct = max(0.0, min(100.0, (float) ($row->discount ?? 0)));
        return round($fee * ($discPct / 100), 2);
    }

    public static function rowPayableAmount(object $row): float
    {
        $fee = max(0.0, (float) ($row->course_fee ?? 0));
        return max(0.0, round($fee - self::rowDiscountAmount($row), 2));
    }

    public function discountAmount(): float
    {
        return self::rowDiscountAmount($this);
    }

    public function netPayable(): float
    {
        return self::rowPayableAmount($this);
    }

    /**
     * Resolve enrollment_id for newly created fee/registration/certificate rows.
     * Prefers explicit enrollment_id; otherwise matches (student_id, course_id/batch_id) or single enrollment.
     */
    public static function resolveForRecord(int $studentId, ?int $courseId = null, ?int $batchId = null, ?int $explicitId = null): ?int
    {
        if ($explicitId && self::where('id', $explicitId)->where('student_id', $studentId)->exists()) {
            return $explicitId;
        }
        $q = self::where('student_id', $studentId)->orderByDesc('id');
        if ($batchId) {
            $match = (clone $q)->where('batch_id', $batchId)->value('id');
            if ($match) {
                return (int) $match;
            }
        }
        if ($courseId) {
            $match = (clone $q)->where('course_id', $courseId)->value('id');
            if ($match) {
                return (int) $match;
            }
        }
        $all = (clone $q)->whereIn('status', ['active', 'completed'])->pluck('id');
        if ($all->count() === 1) {
            return (int) $all->first();
        }
        $any = $q->pluck('id');
        return $any->count() === 1 ? (int) $any->first() : null;
    }
}
