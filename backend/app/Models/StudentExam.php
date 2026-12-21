<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class StudentExam extends Model
{
    use SoftDeletes;

    protected $table = 'student_exams';

    protected $fillable = [
        'course_id',
        'batch_id',
        'title',
        'exam_date',
        'total_marks',
        'pass_marks',
        'is_published',
        'created_by',
    ];

    protected $casts = [
        'course_id' => 'integer',
        'batch_id' => 'integer',
        'total_marks' => 'float',
        'pass_marks' => 'float',
        'is_published' => 'boolean',
        'created_by' => 'integer',
    ];

    public function course()
    {
        return $this->belongsTo(Courses::class, 'course_id', 'id');
    }

    public function batch()
    {
        return $this->belongsTo(Batchs::class, 'batch_id', 'id');
    }

    public function results()
    {
        return $this->hasMany(StudentExamResult::class, 'exam_id', 'id');
    }
}
