<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BatchCapacityLog extends Model
{
    protected $table = 'batch_capacity_logs';

    protected $fillable = [
        'batch_id',
        'old_capacity',
        'new_capacity',
        'reason',
        'changed_by',
    ];

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batchs::class, 'batch_id');
    }

    public function admin(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'changed_by');
    }
}
