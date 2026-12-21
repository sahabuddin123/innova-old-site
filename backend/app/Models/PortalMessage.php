<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class PortalMessage extends Model
{
    use SoftDeletes;

    protected $table = 'portal_messages';

    protected $fillable = [
        'parent_id',
        'sender_type',
        'sender_id',
        'target_type',
        'target_id',
        'subject',
        'body',
        'admin_read_at',
    ];

    protected $casts = [
        'parent_id' => 'integer',
        'sender_id' => 'integer',
        'target_id' => 'integer',
        'admin_read_at' => 'datetime',
    ];

    public function parent()
    {
        return $this->belongsTo(self::class, 'parent_id', 'id');
    }

    public function replies()
    {
        return $this->hasMany(self::class, 'parent_id', 'id')->orderBy('id');
    }

    public function reads()
    {
        return $this->hasMany(PortalMessageRead::class, 'message_id', 'id');
    }
}
