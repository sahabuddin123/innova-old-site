<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Controller;
use App\Models\Batchs;
use App\Models\StudentAttendance;
use App\Models\Students;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AttendanceController extends Controller
{
    use ApiResponseTrait;

    /**
     * Get attendance sheet for a specific batch + date (all students in batch with marked status).
     */
    public function sheet(Request $request): JsonResponse
    {
        $batchId = (int) $request->get('batch_id', 0);
        $date = trim((string) $request->get('date', now('Asia/Dhaka')->toDateString()));

        if ($batchId <= 0) {
            return $this->apiError('Please select a batch.', 422, ['batch_id' => ['Batch is required.']]);
        }

        $batch = Batchs::whereNull('deleted_at')->find($batchId);
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }

        $students = Students::whereNull('deleted_at')
            ->where('batch_id', $batch->id)
            ->orderBy('id')
            ->get(['id', 'sname', 'phone', 'IsActive']);

        $existing = StudentAttendance::where('batch_id', $batch->id)
            ->where('attendance_date', $date)
            ->get()
            ->keyBy('student_id');

        $present = 0;
        $absent = 0;
        $late = 0;
        $unmarked = 0;

        $rows = $students->map(function (Students $stu) use ($existing, &$present, &$absent, &$late, &$unmarked) {
            $rec = $existing->get($stu->id);
            $status = $rec?->status;
            if ($status === 'present') $present++;
            elseif ($status === 'absent') $absent++;
            elseif ($status === 'late') $late++;
            else $unmarked++;

            return [
                'student_id' => (int) $stu->id,
                'sname' => $stu->sname,
                'phone' => $stu->phone,
                'student_status' => (int) ($stu->IsActive ?? 0),
                'status' => $status,
                'check_in_time' => $rec?->check_in_time ? substr((string) $rec->check_in_time, 0, 5) : null,
                'check_out_time' => $rec?->check_out_time ? substr((string) $rec->check_out_time, 0, 5) : null,
                'source' => $rec?->source ?: null,
                'verify_mode' => $rec?->verify_mode ?: null,
                'remarks' => $rec?->remarks ?? '',
                'attendance_id' => $rec?->id,
                'batch_module_id' => $rec?->batch_module_id ? (int) $rec->batch_module_id : null,
            ];
        })->values();

        return $this->apiSuccess([
            'batch' => [
                'id' => (int) $batch->id,
                'batchnum' => $batch->batchnum,
                'startdate' => $batch->startdate,
                'enddate' => $batch->enddate,
            ],
            'date' => $date,
            'summary' => [
                'total' => $students->count(),
                'present' => $present,
                'absent' => $absent,
                'late' => $late,
                'unmarked' => $unmarked,
            ],
            'students' => $rows,
        ], 'Attendance sheet fetched.');
    }

    /**
     * Paginated attendance history grouped by (batch_id, attendance_date).
     */
    public function index(Request $request): JsonResponse
    {
        $query = DB::table('student_attendances as sa')
            ->leftJoin('batchs as b', 'b.id', '=', 'sa.batch_id')
            ->leftJoin('batch_modules as bm', 'bm.id', '=', 'sa.batch_module_id')
            ->select([
                'sa.batch_id',
                'b.batchnum as batch_name',
                'sa.attendance_date',
                DB::raw('MAX(sa.batch_module_id) as batch_module_id'),
                DB::raw('MAX(bm.title) as module_title'),
                DB::raw('COUNT(*) as total_marked'),
                DB::raw("SUM(CASE WHEN sa.status = 'present' THEN 1 ELSE 0 END) as present_count"),
                DB::raw("SUM(CASE WHEN sa.status = 'absent' THEN 1 ELSE 0 END) as absent_count"),
                DB::raw("SUM(CASE WHEN sa.status = 'late' THEN 1 ELSE 0 END) as late_count"),
            ])
            ->groupBy('sa.batch_id', 'b.batchnum', 'sa.attendance_date');

        if ($request->filled('batch_id') && ctype_digit((string) $request->get('batch_id'))) {
            $query->where('sa.batch_id', (int) $request->get('batch_id'));
        }
        if ($request->filled('date_from')) {
            $query->where('sa.attendance_date', '>=', (string) $request->get('date_from'));
        }
        if ($request->filled('date_to')) {
            $query->where('sa.attendance_date', '<=', (string) $request->get('date_to'));
        }
        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where('b.batchnum', 'LIKE', '%' . $search . '%');
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 20)));
        $paginator = $query->orderByDesc('sa.attendance_date')->orderByDesc('sa.batch_id')->paginate($perPage);

        return $this->apiSuccess($paginator->items(), 'Attendance history fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    /**
     * Save attendance records for a batch on a given date.
     */
    public function save(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'batch_id' => 'required|integer|exists:batchs,id',
            'batch_module_id' => 'nullable|integer|exists:batch_modules,id',
            'attendance_date' => 'required|date',
            'records' => 'required|array|min:1',
            'records.*.student_id' => 'required|integer|exists:students,id',
            'records.*.status' => 'required|in:present,absent,late',
            'records.*.remarks' => 'nullable|string|max:255',
        ]);

        $batchId = (int) $validated['batch_id'];
        $batchModuleId = !empty($validated['batch_module_id']) ? (int) $validated['batch_module_id'] : null;
        $date = (string) $validated['attendance_date'];
        $adminId = $request->user()?->id;

        $validStudentIds = DB::table('student_enrollments')
            ->whereNull('deleted_at')
            ->where('batch_id', $batchId)
            ->pluck('student_id')
            ->map(fn ($v) => (int) $v)
            ->merge(Students::whereNull('deleted_at')->where('batch_id', $batchId)->pluck('id')->map(fn ($v) => (int) $v))
            ->unique()
            ->flip()
            ->all();

        $saved = 0;
        DB::transaction(function () use ($validated, $batchId, $batchModuleId, $date, $adminId, $validStudentIds, &$saved) {
            foreach ($validated['records'] as $rec) {
                $sid = (int) $rec['student_id'];
                if (!isset($validStudentIds[$sid])) {
                    continue;
                }
                $attrs = [
                    'status' => $rec['status'],
                    'remarks' => isset($rec['remarks']) ? trim(strip_tags((string) $rec['remarks'])) ?: null : null,
                    'marked_by' => $adminId,
                ];
                if ($batchModuleId !== null) {
                    $attrs['batch_module_id'] = $batchModuleId;
                }
                StudentAttendance::updateOrCreate(
                    [
                        'batch_id' => $batchId,
                        'student_id' => $sid,
                        'attendance_date' => $date,
                    ],
                    $attrs
                );
                $saved++;
            }
        });

        return $this->apiSuccess(['saved' => $saved, 'batch_id' => $batchId, 'batch_module_id' => $batchModuleId, 'attendance_date' => $date], "Attendance saved for {$saved} student(s).");
    }

    /**
     * Bulk mark all students in a batch as present for a given date.
     */
    public function bulkPresent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'batch_id' => 'required|integer|exists:batchs,id',
            'attendance_date' => 'required|date',
        ]);

        $batchId = (int) $validated['batch_id'];
        $date = (string) $validated['attendance_date'];
        $adminId = $request->user()?->id;

        $studentIds = Students::whereNull('deleted_at')
            ->where('batch_id', $batchId)
            ->pluck('id')
            ->all();

        if (empty($studentIds)) {
            return $this->apiError('No students found in this batch.', 422);
        }

        DB::transaction(function () use ($batchId, $date, $adminId, $studentIds) {
            foreach ($studentIds as $sid) {
                StudentAttendance::updateOrCreate(
                    [
                        'batch_id' => $batchId,
                        'student_id' => (int) $sid,
                        'attendance_date' => $date,
                    ],
                    [
                        'status' => 'present',
                        'marked_by' => $adminId,
                    ]
                );
            }
        });

        $count = count($studentIds);
        return $this->apiSuccess(
            ['marked' => $count, 'batch_id' => $batchId, 'attendance_date' => $date],
            "Marked all {$count} student(s) present for {$date}."
        );
    }

    /**
     * Clear (delete) all attendance records for a specific batch + date session.
     * Gated strictly by attendance-edit.
     */
    public function clearSession(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'batch_id' => 'required|integer|exists:batchs,id',
            'attendance_date' => 'required|date',
        ]);

        $batchId = (int) $validated['batch_id'];
        $date = (string) $validated['attendance_date'];

        $deleted = StudentAttendance::where('batch_id', $batchId)
            ->where('attendance_date', $date)
            ->delete();

        return $this->apiSuccess([
            'batch_id' => $batchId,
            'attendance_date' => $date,
            'deleted' => (int) $deleted,
        ], $deleted > 0
            ? "Cleared attendance session for {$date} ({$deleted} record(s) removed)."
            : "No attendance records existed for {$date}.");
    }
}
