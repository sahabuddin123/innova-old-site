<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class QrAttendanceSession extends Model
{
    protected $table = 'qr_attendance_sessions';

    protected $fillable = [
        'batch_id',
        'attendance_date',
        'token',
        'short_code',
        'late_after_time',
        'expires_at',
        'is_active',
        'created_by',
    ];

    protected $casts = [
        'batch_id' => 'integer',
        'is_active' => 'boolean',
        'expires_at' => 'datetime',
        'created_by' => 'integer',
    ];

    public function batch()
    {
        return $this->belongsTo(Batchs::class, 'batch_id', 'id');
    }

    public function isCurrentlyValid(): bool
    {
        return $this->is_active && $this->expires_at !== null && $this->expires_at->isFuture();
    }
}
