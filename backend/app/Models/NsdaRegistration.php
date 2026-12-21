<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class NsdaRegistration extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'nsda_registrations';

    // Status values: 1=Approved, 2=Pending, 3=Rejected
    public const STATUS_APPROVED = 1;
    public const STATUS_PENDING = 2;
    public const STATUS_REJECTED = 3;

    // All 10 Level/Occupation courses approved for NSDA
    public const LEVEL_COURSE_IDS = [23, 24, 26, 27, 28, 29, 30, 31, 32, 33];

    protected $guarded = ['id'];

    protected $casts = [
        'enrollment_date' => 'date:Y-m-d',
        'dob' => 'date:Y-m-d',
        'assessment_date' => 'date:Y-m-d',
        'approved_at' => 'datetime',
        'reg_fee' => 'float',
        'monthly_household_income' => 'float',
        'income_per_person_day' => 'float',
        'monthly_cash_income' => 'float',
        'status' => 'integer',
    ];

    public function student(): BelongsTo
    {
        return $this->belongsTo(Students::class, 'student_id');
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Courses::class, 'course_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batchs::class, 'batch_id');
    }

    public function certificate(): HasOne
    {
        return $this->hasOne(NsdaCertificate::class, 'nsda_registration_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'approved_by');
    }

    public static function extractLevel(?string $courseName): ?string
    {
        if (!$courseName) {
            return null;
        }
        if (preg_match('/(Level-\d+)/i', $courseName, $m)) {
            return ucfirst(strtolower($m[1]));
        }
        return null;
    }

    public static function defaultFee(): float
    {
        $raw = Setting::where('key', 'nsda_reg_fee_default')->value('value');
        return is_numeric($raw) ? max(0.0, (float) $raw) : 3500.0;
    }
}
