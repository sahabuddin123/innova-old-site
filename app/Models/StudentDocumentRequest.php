<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudentDocumentRequest extends Model
{
    protected $table = 'student_document_requests';

    protected $fillable = [
        'student_id',
        'doc_type',
        'status',
        'note',
        'admin_note',
        'requested_at',
        'reviewed_at',
        'reviewed_by',
    ];

    protected $casts = [
        'requested_at' => 'datetime',
        'reviewed_at' => 'datetime',
    ];

    public function student()
    {
        return $this->belongsTo(Students::class, 'student_id', 'id');
    }

    public function reviewer()
    {
        return $this->belongsTo(Admin::class, 'reviewed_by', 'id');
    }
}
