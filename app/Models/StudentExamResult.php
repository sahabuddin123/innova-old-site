<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudentExamResult extends Model
{
    protected $table = 'student_exam_results';

    protected $fillable = [
        'exam_id',
        'student_id',
        'marks_obtained',
        'grade',
        'remarks',
        'entered_by',
    ];

    protected $casts = [
        'exam_id' => 'integer',
        'student_id' => 'integer',
        'marks_obtained' => 'float',
        'entered_by' => 'integer',
    ];

    public function exam()
    {
        return $this->belongsTo(StudentExam::class, 'exam_id', 'id');
    }

    public function student()
    {
        return $this->belongsTo(Students::class, 'student_id', 'id');
    }
}
