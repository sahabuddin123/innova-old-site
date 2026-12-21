<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CampaignTarget extends Model
{
    protected $table = 'campaign_targets';

    protected $fillable = [
        'campaign_id',
        'course_id',
        'batch_id',
        'branch_id',
    ];

    protected $casts = [
        'campaign_id' => 'integer',
        'course_id' => 'integer',
        'batch_id' => 'integer',
        'branch_id' => 'integer',
    ];

    public function campaign(): BelongsTo
    {
        return $this->belongsTo(Campaign::class, 'campaign_id');
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Courses::class, 'course_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batchs::class, 'batch_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }
}
