<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BiometricUserMapping extends Model
{
    protected $table = 'biometric_user_mappings';

    protected $fillable = [
        'device_id',
        'device_scope_key',
        'biometric_pin',
        'person_type',
        'person_id',
        'card_no',
        'is_active',
    ];

    protected $casts = [
        'device_id' => 'integer',
        'person_id' => 'integer',
        'is_active' => 'boolean',
    ];

    public function device()
    {
        return $this->belongsTo(BiometricDevice::class, 'device_id', 'id');
    }

    public static function makeScopeKey(?int $deviceId): string
    {
        return ($deviceId && $deviceId > 0) ? (string) $deviceId : 'global';
    }
}
