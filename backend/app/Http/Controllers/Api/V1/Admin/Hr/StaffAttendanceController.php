<?php

namespace App\Http\Controllers\Api\V1\Admin\Hr;

use App\Http\Controllers\Controller;
use App\Models\StaffAttendance;
use App\Models\Teachers;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StaffAttendanceController extends Controller
{
    use ApiResponseTrait;

    /**
     * Daily attendance sheet for all active staff.
     */
    public function sheet(Request $request): JsonResponse
    {
        $date = trim((string) $request->get('date', now('Asia/Dhaka')->toDateString()));
        $includeInactive = $request->boolean('include_inactive', false);

        $staffQuery = Teachers::whereNull('deleted_at')->orderBy('id');
        if (!$includeInactive) {
            $staffQuery->where('IsActive', 1);
        }

        $staffList = $staffQuery->get(['id', 'stuffid', 'name', 'designation', 'department', 'phone', 'shift', 'IsActive']);
        $existing = StaffAttendance::where('attendance_date', $date)
            ->get()
            ->keyBy('staff_id');

        $counts = ['total' => $staffList->count(), 'present' => 0, 'late' => 0, 'half_day' => 0, 'leave' => 0, 'absent' => 0, 'unmarked' => 0];

        $rows = $staffList->map(function (Teachers $st) use ($existing, &$counts) {
            $rec = $existing->get($st->id);
            $status = $rec?->status;
            if ($status && array_key_exists($status, $counts)) {
                $counts[$status]++;
            } else {
                $counts['unmarked']++;
            }

            return [
                'staff_id' => (int) $st->id,
                'stuffid' => $st->stuffid ?: ('STF-' . $st->id),
                'name' => $st->name,
                'designation' => $st->designation ?: 'Staff',
                'department' => $st->department ?: '',
                'phone' => $st->phone,
                'shift' => $st->shift ?: 'DAY',
                'status' => $status,
                'check_in_time' => $rec?->check_in_time ? substr((string) $rec->check_in_time, 0, 5) : '',
                'check_out_time' => $rec?->check_out_time ? substr((string) $rec->check_out_time, 0, 5) : '',
                'source' => $rec?->source ?: null,
                'verify_mode' => $rec?->verify_mode ?: null,
                'remarks' => $rec?->remarks ?? '',
                'attendance_id' => $rec?->id,
            ];
        })->values();

        return $this->apiSuccess([
            'date' => $date,
            'summary' => $counts,
            'staff' => $rows,
        ], 'Staff attendance sheet fetched.');
    }

    /**
     * Paginated daily history OR monthly per-staff attendance summary.
     */
    public function index(Request $request): JsonResponse
    {
        if ($request->get('view') === 'monthly') {
            $month = trim((string) $request->get('month', now('Asia/Dhaka')->format('Y-m')));
            if (!preg_match('/^\d{4}-\d{2}$/', $month)) {
                $month = now('Asia/Dhaka')->format('Y-m');
            }
            $start = $month . '-01';
            $end = date('Y-m-t', strtotime($start));

            $staffList = Teachers::whereNull('deleted_at')
                ->where('IsActive', 1)
                ->orderBy('id')
                ->get(['id', 'stuffid', 'name', 'designation', 'phone']);

            $stats = DB::table('staff_attendances')
                ->whereBetween('attendance_date', [$start, $end])
                ->select([
                    'staff_id',
                    DB::raw('COUNT(*) as total_days'),
                    DB::raw("SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_days"),
                    DB::raw("SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late_days"),
                    DB::raw("SUM(CASE WHEN status = 'half_day' THEN 1 ELSE 0 END) as half_days"),
                    DB::raw("SUM(CASE WHEN status = 'leave' THEN 1 ELSE 0 END) as leave_days"),
                    DB::raw("SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_days"),
                ])
                ->groupBy('staff_id')
                ->get()
                ->keyBy('staff_id');

            $rows = $staffList->map(function (Teachers $st) use ($stats) {
                $s = $stats->get($st->id);
                $total = (int) ($s->total_days ?? 0);
                $present = (int) ($s->present_days ?? 0);
                $late = (int) ($s->late_days ?? 0);
                $half = (int) ($s->half_days ?? 0);
                $leave = (int) ($s->leave_days ?? 0);
                $absent = (int) ($s->absent_days ?? 0);
                $pct = $total > 0 ? round((($present + $late + ($half * 0.5)) / $total) * 100, 1) : 0.0;

                return [
                    'staff_id' => (int) $st->id,
                    'stuffid' => $st->stuffid ?: ('STF-' . $st->id),
                    'name' => $st->name,
                    'designation' => $st->designation ?: 'Staff',
                    'total_days' => $total,
                    'present_days' => $present,
                    'late_days' => $late,
                    'half_days' => $half,
                    'leave_days' => $leave,
                    'absent_days' => $absent,
                    'attendance_pct' => $pct,
                ];
            })->values();

            return $this->apiSuccess([
                'month' => $month,
                'rows' => $rows,
            ], 'Monthly staff attendance summary fetched.');
        }

        // Daily session history
        $query = DB::table('staff_attendances')
            ->select([
                'attendance_date',
                DB::raw('COUNT(*) as total_marked'),
                DB::raw("SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count"),
                DB::raw("SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late_count"),
                DB::raw("SUM(CASE WHEN status = 'half_day' THEN 1 ELSE 0 END) as half_day_count"),
                DB::raw("SUM(CASE WHEN status = 'leave' THEN 1 ELSE 0 END) as leave_count"),
                DB::raw("SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_count"),
            ])
            ->groupBy('attendance_date');

        if ($request->filled('date_from')) {
            $query->where('attendance_date', '>=', (string) $request->get('date_from'));
        }
        if ($request->filled('date_to')) {
            $query->where('attendance_date', '<=', (string) $request->get('date_to'));
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 20)));
        $paginator = $query->orderByDesc('attendance_date')->paginate($perPage);

        return $this->apiSuccess($paginator->items(), 'Staff attendance history fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    /**
     * Save staff attendance sheet for a date.
     */
    public function save(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'attendance_date' => 'required|date',
            'records' => 'required|array|min:1',
            'records.*.staff_id' => 'required|integer|exists:teachers,id',
            'records.*.status' => 'required|in:present,late,absent,half_day,leave',
            'records.*.check_in_time' => 'nullable|date_format:H:i',
            'records.*.check_out_time' => 'nullable|date_format:H:i',
            'records.*.remarks' => 'nullable|string|max:255',
        ]);

        $date = (string) $validated['attendance_date'];
        $adminId = $request->user()?->id;
        $saved = 0;

        DB::transaction(function () use ($validated, $date, $adminId, &$saved) {
            foreach ($validated['records'] as $rec) {
                $existing = StaffAttendance::where('staff_id', (int) $rec['staff_id'])
                    ->where('attendance_date', $date)
                    ->first();

                $attrs = [
                    'status' => $rec['status'],
                    'remarks' => isset($rec['remarks']) ? (trim(strip_tags((string) $rec['remarks'])) ?: null) : null,
                    'marked_by' => $adminId,
                ];
                if (!empty($rec['check_in_time'])) {
                    $attrs['check_in_time'] = $rec['check_in_time'] . ':00';
                } elseif (array_key_exists('check_in_time', $rec) && $rec['check_in_time'] === '') {
                    $attrs['check_in_time'] = null;
                }
                if (!empty($rec['check_out_time'])) {
                    $attrs['check_out_time'] = $rec['check_out_time'] . ':00';
                } elseif (array_key_exists('check_out_time', $rec) && $rec['check_out_time'] === '') {
                    $attrs['check_out_time'] = null;
                }

                if ($existing) {
                    $existing->update($attrs);
                } else {
                    $attrs['staff_id'] = (int) $rec['staff_id'];
                    $attrs['attendance_date'] = $date;
                    $attrs['source'] = 'manual';
                    $attrs['verify_mode'] = 'manual';
                    StaffAttendance::create($attrs);
                }
                $saved++;
            }
        });

        return $this->apiSuccess(['saved' => $saved, 'attendance_date' => $date], "Staff attendance saved for {$saved} staff member(s).");
    }

    /**
     * Bulk mark all active staff present for a date.
     */
    public function bulkPresent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'attendance_date' => 'required|date',
        ]);

        $date = (string) $validated['attendance_date'];
        $adminId = $request->user()?->id;
        $staffIds = Teachers::whereNull('deleted_at')->where('IsActive', 1)->pluck('id')->all();

        if (empty($staffIds)) {
            return $this->apiError('No active staff found.', 422);
        }

        DB::transaction(function () use ($staffIds, $date, $adminId) {
            foreach ($staffIds as $sid) {
                $existing = StaffAttendance::where('staff_id', (int) $sid)
                    ->where('attendance_date', $date)
                    ->first();
                if ($existing) {
                    $existing->update(['status' => 'present', 'marked_by' => $adminId]);
                } else {
                    StaffAttendance::create([
                        'staff_id' => (int) $sid,
                        'attendance_date' => $date,
                        'status' => 'present',
                        'source' => 'manual',
                        'verify_mode' => 'manual',
                        'marked_by' => $adminId,
                    ]);
                }
            }
        });

        $count = count($staffIds);
        return $this->apiSuccess(['marked' => $count, 'attendance_date' => $date], "Marked all {$count} active staff present for {$date}.");
    }

    /**
     * Clear (delete) all staff attendance records for a date.
     */
    public function clearSession(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'attendance_date' => 'required|date',
        ]);

        $date = (string) $validated['attendance_date'];
        $deleted = StaffAttendance::where('attendance_date', $date)->delete();

        return $this->apiSuccess([
            'attendance_date' => $date,
            'deleted' => (int) $deleted,
        ], $deleted > 0
            ? "Cleared staff attendance for {$date} ({$deleted} record(s) removed)."
            : "No staff attendance records existed for {$date}.");
    }
}
