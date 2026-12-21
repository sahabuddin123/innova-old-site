<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PricingAuditLog extends Model
{
    protected $table = 'pricing_audit_logs';

    protected $fillable = [
        'entity_type',
        'entity_id',
        'action',
        'admin_id',
        'student_id',
        'quoted_base_fee',
        'quoted_final_fee',
        'applied_final_fee',
        'discount_source',
        'reason',
        'payload',
    ];

    protected $casts = [
        'quoted_base_fee' => 'float',
        'quoted_final_fee' => 'float',
        'applied_final_fee' => 'float',
        'payload' => 'array',
    ];
}
