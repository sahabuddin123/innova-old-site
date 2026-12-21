<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class StudentNotice extends Model
{
    use SoftDeletes;

    protected $table = 'student_notices';

    protected $fillable = [
        'title',
        'body',
        'target_type',
        'target_id',
        'priority',
        'is_active',
        'published_at',
        'expires_at',
        'created_by',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'published_at' => 'datetime',
        'expires_at' => 'datetime',
    ];
}
