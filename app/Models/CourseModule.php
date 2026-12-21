<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class CourseModule extends Model
{
    use SoftDeletes;

    protected $table = 'course_modules';

    protected $fillable = [
        'course_id',
        'title',
        'code',
        'nominal_hours',
        'sessions',
        'type',
        'sequence',
    ];

    protected $casts = [
        'nominal_hours' => 'integer',
        'sessions' => 'integer',
        'sequence' => 'integer',
    ];

    public function course(): BelongsTo
    {
        return $this->belongsTo(Courses::class, 'course_id');
    }
}
