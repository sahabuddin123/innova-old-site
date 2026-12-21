<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    use HasFactory;

    protected $fillable = [
        'title',
        'description',
        'icon',
        'price',
        'discount_price',
        'image',
        'gallery',
        'features',
        'status',
    ];

    protected $casts = [
        'gallery' => 'array',
    ];
}
