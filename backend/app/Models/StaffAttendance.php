<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StaffAttendance extends Model
{
    protected $table = 'staff_attendances';

    protected $fillable = [
        'staff_id',
        'branch_id',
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
        'staff_id' => 'integer',
        'branch_id' => 'integer',
        'device_id' => 'integer',
        'marked_by' => 'integer',
    ];

    public function staff()
    {
        return $this->belongsTo(Teachers::class, 'staff_id', 'id');
    }

    public function branch()
    {
        return $this->belongsTo(Branch::class, 'branch_id', 'id');
    }

    public function device()
    {
        return $this->belongsTo(BiometricDevice::class, 'device_id', 'id');
    }
}
