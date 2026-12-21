<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudentAttendance extends Model
{
    protected $table = 'student_attendances';

    protected $fillable = [
        'batch_id',
        'batch_module_id',
        'student_id',
        'attendance_date',
        'check_in_time',
        'check_out_time',
        'status',
        'source',
        'device_id',
        'verify_mode',
        'remarks',
        'marked_by',
    ];

    protected $casts = [
        'batch_id' => 'integer',
        'student_id' => 'integer',
        'device_id' => 'integer',
        'marked_by' => 'integer',
    ];

    public function student()
    {
        return $this->belongsTo(Students::class, 'student_id', 'id');
    }

    public function batch()
    {
        return $this->belongsTo(Batchs::class, 'batch_id', 'id');
    }

    public function device()
    {
        return $this->belongsTo(BiometricDevice::class, 'device_id', 'id');
    }
}
