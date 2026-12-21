<?php

namespace App\Models;

use App\Services\StudentMediaService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Review extends Model
{
    use SoftDeletes;
    /**
     * @var string
     */
    protected $table = 'reviews';

    /**
     * @var array
     */
    protected $fillable = [
        'student_id','stdName','course','rating','msg','video','IsActive','image'
    ];
    /**
     * @var string
     */
    protected $dates = ['deleted_at'];

     /**
     * Get the comments for the blog post.
     */
    public function student()
    {
        return $this->belongsTo(Students::class, 'student_id','id');
    }

    public function toArray()
    {
        $array = parent::toArray();
        $rawImage = (string) ($this->getRawOriginal('image') ?? '');
        if ($rawImage !== '' && preg_match('#^(private/|storage/)?students/#i', ltrim($rawImage, '/')) && !empty($this->student_id)) {
            $signed = StudentMediaService::signedStudentPhotoUrl((int) $this->student_id, $rawImage);
            $array['image'] = $signed;
        }
        return $array;
    }
}
