<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BiometricAttendanceLog extends Model
{
    protected $table = 'biometric_attendance_logs';

    protected $fillable = [
        'device_id',
        'device_sn',
        'biometric_pin',
        'punch_time',
        'punch_state',
        'verify_mode',
        'person_type',
        'person_id',
        'sync_source',
        'processed',
        'process_note',
        'raw_payload',
    ];

    protected $casts = [
        'device_id' => 'integer',
        'punch_state' => 'integer',
        'verify_mode' => 'integer',
        'person_id' => 'integer',
        'processed' => 'boolean',
        'punch_time' => 'datetime',
    ];

    public function device()
    {
        return $this->belongsTo(BiometricDevice::class, 'device_id', 'id');
    }

    public static function verifyModeLabel(int $code): string
    {
        return match ($code) {
            0 => 'password',
            1 => 'fingerprint',
            2 => 'rfid',
            3 => 'password',
            4 => 'rfid',
            15 => 'face',
            25 => 'palm',
            default => 'biometric',
        };
    }

    public static function punchStateLabel(int $code): string
    {
        return match ($code) {
            0 => 'Check-In',
            1 => 'Check-Out',
            2 => 'Break-Out',
            3 => 'Break-In',
            4 => 'OT-In',
            5 => 'OT-Out',
            default => 'Punch',
        };
    }
}
