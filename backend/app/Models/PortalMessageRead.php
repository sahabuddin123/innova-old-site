<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PortalMessageRead extends Model
{
    protected $table = 'portal_message_reads';

    protected $fillable = [
        'message_id',
        'student_id',
        'read_at',
    ];

    protected $casts = [
        'message_id' => 'integer',
        'student_id' => 'integer',
        'read_at' => 'datetime',
    ];
}
