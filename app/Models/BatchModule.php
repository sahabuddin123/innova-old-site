<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class BatchModule extends Model
{
    use SoftDeletes;

    protected $table = 'batch_modules';

    protected $fillable = [
        'batch_id',
        'course_module_id',
        'title',
        'code',
        'nominal_hours',
        'sessions',
        'type',
        'sequence',
        'trainer_id',
        'planned_start',
        'planned_end',
        'status',
        'conflict_override_reason',
    ];

    protected $casts = [
        'nominal_hours' => 'integer',
        'sessions' => 'integer',
        'sequence' => 'integer',
        'planned_start' => 'date:Y-m-d',
        'planned_end' => 'date:Y-m-d',
    ];

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batchs::class, 'batch_id');
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(CourseModule::class, 'course_module_id');
    }

    public function trainer(): BelongsTo
    {
        return $this->belongsTo(Teachers::class, 'trainer_id');
    }
}
