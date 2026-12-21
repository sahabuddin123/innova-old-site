<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class Batchs extends Model
{
    protected $table = 'batchs';

    protected $fillable = [
        'course_id',
        'branch_id',
        'stuff_id',
        'batchnum',
        'totalseat',
        'capacity_override_reason',
        'startdate',
        'enddate',
        'day1', 'schedule1',
        'day2', 'schedule2',
        'day3', 'schedule3',
        'day4', 'schedule4',
        'day5', 'schedule5',
        'day6', 'schedule6',
        'day7', 'schedule7',
        'IsActive',
        'status',
    ];

    public function course(): BelongsTo
    {
        return $this->belongsTo(Courses::class, 'course_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function StudentInfo(): HasMany
    {
        return $this->hasMany(Students::class, 'batch_id');
    }

    public function capacityLogs(): HasMany
    {
        return $this->hasMany(\App\Models\BatchCapacityLog::class, 'batch_id')->orderByDesc('id');
    }

    /**
     * P11 Phase C active seat usage from student_enrollments (status = 'active').
     */
    public function activeSeatCount(): int
    {
        return (int) DB::table('student_enrollments as e')
            ->join('students as s', 's.id', '=', 'e.student_id')
            ->whereNull('e.deleted_at')
            ->whereNull('s.deleted_at')
            ->where('e.batch_id', $this->id)
            ->where('e.status', 'active')
            ->count();
    }

    public static function statusToLegacyIsActive(string $status): int
    {
        return match (strtolower($status)) {
            'upcoming' => 2,
            'completed' => 3,
            'cancelled' => 0,
            default => 1,
        };
    }

    public static function legacyIsActiveToStatus(mixed $isActive): string
    {
        return match ((int) $isActive) {
            2 => 'upcoming',
            3 => 'completed',
            0, 4 => 'cancelled',
            default => 'running',
        };
    }
}
