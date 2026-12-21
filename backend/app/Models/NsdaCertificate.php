<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class NsdaCertificate extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'nsda_certificates';

    // Mirrors ICBD delivery workflow
    public const STATUS_DELIVERED = 1;
    public const STATUS_WAITING = 2;
    public const STATUS_PRINTING_QUEUE = 3;
    public const STATUS_CANCELLED = 4;

    protected $guarded = ['id'];

    protected $casts = [
        'issue_date' => 'date:Y-m-d',
        'delivery_date' => 'date:Y-m-d',
        'is_active' => 'integer',
    ];

    public function registration(): BelongsTo
    {
        return $this->belongsTo(NsdaRegistration::class, 'nsda_registration_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Students::class, 'student_id');
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Courses::class, 'course_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batchs::class, 'batch_id');
    }
}
