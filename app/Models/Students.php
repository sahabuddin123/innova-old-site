<?php

namespace App\Models;

use Illuminate\Support\Str;
use Illuminate\Database\Eloquent\Model;

class Students extends Model 
{
  /**
     * @var string
     */
    protected $table = 'students';

    /**
     * @var array
     */
    protected $fillable = [ 
        'course_id',
        'branch_id',
        'batch_id', 
        'sname', 
        'gender',
        'dob',
        'bloodgroup', 
        'religion',
        'height',
        'weight',
        'phone',
        'nid',
        'last_school',
        'f_name',
        'f_phone',
        'm_name',
        'm_phone',
        'g_name',
        'g_phone',
        'rel_g',
        'discount',
        'course_fee',
        'balance',
        'ref',
        'image',
        'admission_date',
        'IsRegister',
        'IsActive'
    ];
    /**
     * @return \Illuminate\Database\Eloquent\Relations\BelongsTo
     */
    public function StudentsCourses()
    {
        return $this->belongsTo(Courses::class, 'course_id');
    }
    /**
     * @return \Illuminate\Database\Eloquent\Relations\BelongsTo
     */
    public function StudentsBatchs()
    {
        return $this->belongsTo(Batchs::class, 'batch_id');
    }
    /**
     * @return \Illuminate\Database\Eloquent\Relations\BelongsTo
     */
    public function FeesTransaction()
    {
        return $this->belongsTo(FeesTransections::class, 'student_id');
    }
    
    /**
     * Get the user that owns the Students
     *
     * @return \Illuminate\Database\Eloquent\Relations\BelongsTo
     */
    // public function user(): BelongsTo
    // {
    //     return $this->belongsTo(User::class, 'foreign_key', 'other_key');
    // }

}
