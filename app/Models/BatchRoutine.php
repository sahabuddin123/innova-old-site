<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BatchRoutine extends Model
{
    protected $table = 'batch_routines';

    protected $fillable = [
        'batch_id',
        'day_of_week',
        'time_slot',
        'subject',
        'instructor_id',
        'room',
        'is_active',
    ];

    protected $casts = [
        'batch_id' => 'integer',
        'day_of_week' => 'integer',
        'instructor_id' => 'integer',
        'is_active' => 'boolean',
    ];

    public function batch()
    {
        return $this->belongsTo(Batchs::class, 'batch_id', 'id');
    }

    public function instructor()
    {
        return $this->belongsTo(Teachers::class, 'instructor_id', 'id');
    }
}
