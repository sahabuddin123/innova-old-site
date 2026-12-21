<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BiometricDevice extends Model
{
    protected $table = 'biometric_devices';

    protected $fillable = [
        'name',
        'serial_number',
        'branch_id',
        'connection_mode',
        'ip_address',
        'port',
        'comm_key',
        'push_secret',
        'late_threshold_time',
        'default_target',
        'auto_match_id',
        'is_active',
        'last_sync_at',
        'last_heartbeat_at',
        'last_status',
        'last_error',
        'device_info',
    ];

    protected $hidden = [
        'comm_key',
        'push_secret',
    ];

    protected $casts = [
        'branch_id' => 'integer',
        'port' => 'integer',
        'comm_key' => 'encrypted',
        'push_secret' => 'encrypted',
        'auto_match_id' => 'boolean',
        'is_active' => 'boolean',
        'last_sync_at' => 'datetime',
        'last_heartbeat_at' => 'datetime',
        'device_info' => 'array',
    ];

    public function branch()
    {
        return $this->belongsTo(Branch::class, 'branch_id', 'id');
    }

    public function mappings()
    {
        return $this->hasMany(BiometricUserMapping::class, 'device_id', 'id');
    }

    public function logs()
    {
        return $this->hasMany(BiometricAttendanceLog::class, 'device_id', 'id');
    }

    public function isOnline(): bool
    {
        if ($this->connection_mode === 'adms_push') {
            return $this->last_heartbeat_at !== null && $this->last_heartbeat_at->gt(now()->subMinutes(5));
        }
        return $this->last_status === 'online'
            && $this->last_heartbeat_at !== null
            && $this->last_heartbeat_at->gt(now()->subMinutes(15));
    }

    public function toSafeArray(?string $admsBaseUrl = null): array
    {
        $base = $admsBaseUrl ? rtrim($admsBaseUrl, '/') : rtrim((string) (config('attendance.adms_base_url') ?: url('/')), '/');
        $commKeyRaw = $this->getRawOriginal('comm_key');
        $pushSecretRaw = $this->getRawOriginal('push_secret');
        $commKeyDecrypted = null;
        try {
            $commKeyDecrypted = $this->comm_key;
        } catch (\Throwable) {
            $commKeyDecrypted = null;
        }
        $pushSecretDecrypted = null;
        try {
            $pushSecretDecrypted = $this->push_secret;
        } catch (\Throwable) {
            $pushSecretDecrypted = null;
        }

        return [
            'id' => (int) $this->id,
            'name' => $this->name,
            'serial_number' => $this->serial_number,
            'branch_id' => $this->branch_id ? (int) $this->branch_id : null,
            'branch_name' => $this->relationLoaded('branch') ? ($this->branch?->bname ?: null) : null,
            'connection_mode' => $this->connection_mode,
            'ip_address' => $this->ip_address,
            'port' => (int) ($this->port ?: 4370),
            'has_comm_key' => !empty($commKeyRaw) && (string) $commKeyDecrypted !== '' && (string) $commKeyDecrypted !== '0',
            'has_push_secret' => !empty($pushSecretRaw) && (string) $pushSecretDecrypted !== '',
            'late_threshold_time' => $this->late_threshold_time ? substr((string) $this->late_threshold_time, 0, 5) : '09:15',
            'default_target' => $this->default_target ?: 'auto',
            'auto_match_id' => (bool) $this->auto_match_id,
            'is_active' => (bool) $this->is_active,
            'is_online' => $this->isOnline(),
            'last_sync_at' => $this->last_sync_at?->setTimezone('Asia/Dhaka')->toDateTimeString(),
            'last_heartbeat_at' => $this->last_heartbeat_at?->setTimezone('Asia/Dhaka')->toDateTimeString(),
            'last_status' => $this->last_status,
            'last_error' => $this->last_error,
            'device_info' => $this->device_info,
            'adms_endpoint' => $base . '/iclock/cdata',
            'adms_api_endpoint' => url('/api/v1/iclock/cdata'),
            'created_at' => $this->created_at?->setTimezone('Asia/Dhaka')->toDateTimeString(),
        ];
    }
}
