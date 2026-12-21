<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Certificate_icbd extends Model
{
    use SoftDeletes;

    protected $table = 'certificates_icbd';

    protected $fillable = [
        'student_id',
        'batch_id',
        'course_id',
        'certificate_no',
        'theory_hours',
        'practical_hours',
        'intern_hours',
        'result',
        'issue_date',
        'certificate_receiver',
        'delivery_date',
        'is_active',
    ];

    protected $dates = [
        'issue_date',
        'delivery_date',
        'deleted_at',
        'created_at',
        'updated_at',
    ];

    // -------------------
    // Relationships
    // -------------------
    public function student()
    {
        return $this->belongsTo(Students::class, 'student_id');
    }

    public function batch()
    {
        return $this->belongsTo(Batchs::class, 'batch_id');
    }

    public function course()
    {
        return $this->belongsTo(Courses::class, 'course_id');
    }

    

    // -------------------
    // Auto Certificate No.
    // -------------------
    protected static function boot()
    {
        parent::boot();

        static::creating(function ($model) {
            if (!empty($model->certificate_no)) {
                return;
            }

            // Compute max numeric suffix across ALL rows (including soft-deleted) to avoid UNIQUE collisions
            $existingNos = Certificate_icbd::withTrashed()
                ->whereNotNull('certificate_no')
                ->pluck('certificate_no');

            $maxNumber = 0;
            foreach ($existingNos as $no) {
                $num = (int) preg_replace('/[^0-9]/', '', (string) $no);
                if ($num > $maxNumber) {
                    $maxNumber = $num;
                }
            }

            $nextNumber = $maxNumber + 1;
            $model->certificate_no = 'ICBD' . str_pad((string) $nextNumber, 4, '0', STR_PAD_LEFT);
        });
    }
}
