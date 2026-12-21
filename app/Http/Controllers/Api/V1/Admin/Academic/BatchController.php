<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\BatchCapacityLog;
use App\Models\BatchRoutine;
use App\Models\Batchs;
use App\Models\Students;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class BatchController extends BaseAdminCrudController
{
    protected string $model = Batchs::class;
    protected string $resourceName = 'Batch';
    protected array $searchColumns = ['batchnum'];

    private const DAY_LABELS = [
        1 => 'Friday',
        2 => 'Saturday',
        3 => 'Sunday',
        4 => 'Monday',
        5 => 'Tuesday',
        6 => 'Wednesday',
        7 => 'Thursday',
    ];

    public function index(Request $request): JsonResponse
    {
        $query = Batchs::with(['course:id,name', 'branch:id,bname'])
            ->whereNull('deleted_at');

        foreach (['course_id', 'branch_id', 'IsActive'] as $col) {
            if ($request->filled($col)) {
                $query->where($col, (int) $request->get($col));
            }
        }
        if ($request->filled('status')) {
            $query->where('status', strtolower(trim((string) $request->get('status'))));
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $like = '%' . $search . '%';
            $query->where(function ($q) use ($like) {
                $q->where('batchnum', 'LIKE', $like)
                    ->orWhereHas('course', fn ($cq) => $cq->where('name', 'LIKE', $like));
            });
        }

        $perPage = max(1, min(200, (int) $request->get('per_page', 25)));
        $paginator = $query->orderByDesc('id')->paginate($perPage);
        $batchIds = collect($paginator->items())->pluck('id')->all();

        $totalByBatch = [];
        $activeByBatch = [];
        $coursesByBatch = [];
        if (!empty($batchIds)) {
            $rows = DB::table('student_enrollments as e')
                ->join('students as s', 's.id', '=', 'e.student_id')
                ->whereNull('e.deleted_at')
                ->whereNull('s.deleted_at')
                ->whereIn('e.batch_id', $batchIds)
                ->select('e.batch_id', 'e.course_id', 'e.status')
                ->get();
            foreach ($rows as $r) {
                $bid = (int) $r->batch_id;
                $totalByBatch[$bid] = ($totalByBatch[$bid] ?? 0) + 1;
                if ((string) $r->status === 'active') {
                    $activeByBatch[$bid] = ($activeByBatch[$bid] ?? 0) + 1;
                }
                if (!empty($r->course_id)) {
                    $coursesByBatch[$bid][(int) $r->course_id] = true;
                }
            }
        }

        $enriched = collect($paginator->items())->map(function (Batchs $b) use ($totalByBatch, $activeByBatch, $coursesByBatch) {
            $arr = $b->toArray();
            $cap = (int) ($b->totalseat ?? 0);
            $act = (int) ($activeByBatch[$b->id] ?? 0);
            $tot = (int) ($totalByBatch[$b->id] ?? 0);
            $arr['active_seats'] = $act;
            $arr['total_students'] = $tot;
            $arr['seat_capacity'] = $cap;
            $arr['seats_available'] = max(0, $cap - $act);
            $arr['is_full'] = $cap > 0 && $act >= $cap;
            $arr['is_over_capacity'] = $cap > 0 && $act > $cap;
            $arr['mixed_course_count'] = count($coursesByBatch[$b->id] ?? []);
            $arr['course_name'] = $b->course?->name;
            $arr['branch_name'] = $b->branch?->bname;
            return $arr;
        })->values();

        return $this->apiSuccess($enriched, 'Batch list fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate($this->storeRules());
        $status = strtolower(trim((string) ($validated['status'] ?? 'running')));
        if (!in_array($status, ['upcoming', 'running', 'completed', 'cancelled'], true)) {
            $status = Batchs::legacyIsActiveToStatus($validated['IsActive'] ?? 1);
        }
        $validated['status'] = $status;
        $validated['IsActive'] = Batchs::statusToLegacyIsActive($status);

        $batch = new Batchs();
        $batch->forceFill($validated);
        $batch->save();

        // P11 Phase B: auto-generate batch_modules snapshot from course_modules template
        if ($batch->course_id) {
            $templates = \App\Models\CourseModule::where('course_id', $batch->course_id)
                ->orderBy('sequence')
                ->get();
            foreach ($templates as $tpl) {
                \App\Models\BatchModule::create([
                    'batch_id' => $batch->id,
                    'course_module_id' => $tpl->id,
                    'title' => $tpl->title,
                    'code' => $tpl->code,
                    'nominal_hours' => $tpl->nominal_hours,
                    'sessions' => $tpl->sessions,
                    'type' => $tpl->type,
                    'sequence' => $tpl->sequence,
                    'status' => $status === 'completed' ? 'completed' : 'not_started',
                ]);
            }
        }

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($batch->fresh(['course:id,name', 'branch:id,bname']), 'Batch created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $batch = Batchs::whereNull('deleted_at')->find($id);
        if (!$batch) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $validated = $request->validate($this->updateRules($id));
        $oldCap = (int) ($batch->totalseat ?? 0);
        $newCap = array_key_exists('totalseat', $validated) ? (int) $validated['totalseat'] : $oldCap;
        $reason = trim(strip_tags((string) ($validated['capacity_override_reason'] ?? '')));

        if ($newCap !== $oldCap && $newCap > $oldCap && mb_strlen($reason) < 5) {
            return $this->apiError(
                'Provide a capacity override reason (min 5 characters) when increasing batch seat capacity.',
                422,
                ['capacity_override_reason' => ['Reason (min 5 chars) is required when increasing capacity.']]
            );
        }

        if (isset($validated['status'])) {
            $validated['IsActive'] = Batchs::statusToLegacyIsActive((string) $validated['status']);
        } elseif (isset($validated['IsActive'])) {
            $validated['status'] = Batchs::legacyIsActiveToStatus($validated['IsActive']);
        }

        $batch->forceFill($validated);
        $batch->save();

        if ($newCap !== $oldCap) {
            BatchCapacityLog::create([
                'batch_id' => $batch->id,
                'old_capacity' => $oldCap,
                'new_capacity' => $newCap,
                'reason' => $reason !== '' ? $reason : 'Capacity adjusted during batch edit',
                'changed_by' => $request->user()?->id,
            ]);
        }

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($batch->fresh(['course:id,name', 'branch:id,bname']), 'Batch updated successfully.');
    }

    public function updateCapacity(Request $request, int|string $id): JsonResponse
    {
        $batch = Batchs::whereNull('deleted_at')->find($id);
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }

        $validated = $request->validate([
            'new_capacity' => 'required|integer|min:1|max:500',
            'reason' => 'required|string|min:5|max:500',
        ]);

        $oldCap = (int) ($batch->totalseat ?? 0);
        $newCap = (int) $validated['new_capacity'];
        $reason = trim(strip_tags($validated['reason']));

        $batch->totalseat = $newCap;
        $batch->capacity_override_reason = $reason;
        $batch->save();

        $log = BatchCapacityLog::create([
            'batch_id' => $batch->id,
            'old_capacity' => $oldCap,
            'new_capacity' => $newCap,
            'reason' => $reason,
            'changed_by' => $request->user()?->id,
        ]);

        $active = $batch->activeSeatCount();

        return $this->apiSuccess([
            'id' => (int) $batch->id,
            'old_capacity' => $oldCap,
            'new_capacity' => $newCap,
            'active_seats' => $active,
            'is_full' => $active >= $newCap,
            'is_over_capacity' => $active > $newCap,
            'log' => $log->load('admin:id,name'),
        ], 'Batch capacity updated and logged.');
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $item = Batchs::with(['course:id,name', 'branch:id,bname', 'capacityLogs.admin:id,name'])
            ->whereNull('deleted_at')
            ->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $students = Students::with(['StudentsCourses:id,name'])
            ->whereNull('deleted_at')
            ->where('batch_id', $item->id)
            ->orderByDesc('id')
            ->get();

        $studentIds = $students->pluck('id')->all();
        $paidByStudent = [];
        if (!empty($studentIds)) {
            $paidByStudent = DB::table('fees_transections')
                ->select('student_id', DB::raw('SUM(paidamount) as total_paid'))
                ->whereNull('deleted_at')
                ->whereIn('student_id', $studentIds)
                ->where('paymentType', 1)
                ->where(function ($q) {
                    $q->where('status', 0)->orWhereNull('status');
                })
                ->groupBy('student_id')
                ->pluck('total_paid', 'student_id')
                ->all();
        }

        $routines = BatchRoutine::with('instructor:id,name,designation')
            ->where('batch_id', $item->id)
            ->orderBy('day_of_week')
            ->orderBy('id')
            ->get()
            ->map(function (BatchRoutine $r) {
                $arr = $r->toArray();
                $arr['day_label'] = self::DAY_LABELS[(int) $r->day_of_week] ?? 'Day ' . $r->day_of_week;
                return $arr;
            })->values();

        $data = $item->toArray();
        $actSeats = $item->activeSeatCount();
        $cap = (int) ($item->totalseat ?? 0);
        $data['course_name'] = $item->course?->name;
        $data['branch_name'] = $item->branch?->bname;
        $data['active_seats'] = $actSeats;
        $data['total_students'] = $students->count();
        $data['seat_capacity'] = $cap;
        $data['seats_available'] = max(0, $cap - $actSeats);
        $data['is_full'] = $cap > 0 && $actSeats >= $cap;
        $data['is_over_capacity'] = $cap > 0 && $actSeats > $cap;
        $data['capacity_logs'] = $item->capacityLogs->toArray();
        $data['routines'] = $routines;
        $data['students'] = $students->map(function ($stu) use ($paidByStudent) {
            $arr = $stu->toArray();
            $pay = (float) ($paidByStudent[$stu->id] ?? 0);
            $arr['total_pay'] = $pay;
            $arr['total_due'] = (float) ($stu->balance ?? 0) - $pay;
            return $arr;
        })->values();

        return $this->apiSuccess($data, $this->resourceName . ' fetched.');
    }

    public function routines(int|string $id): JsonResponse
    {
        $batch = Batchs::whereNull('deleted_at')->find($id);
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }
        $rows = BatchRoutine::with('instructor:id,name,designation')
            ->where('batch_id', $batch->id)
            ->orderBy('day_of_week')
            ->orderBy('id')
            ->get()
            ->map(function (BatchRoutine $r) {
                $arr = $r->toArray();
                $arr['day_label'] = self::DAY_LABELS[(int) $r->day_of_week] ?? 'Day ' . $r->day_of_week;
                return $arr;
            })->values();

        return $this->apiSuccess($rows, 'Batch routines fetched.');
    }

    public function storeRoutine(Request $request, int|string $id): JsonResponse
    {
        $batch = Batchs::whereNull('deleted_at')->find($id);
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }

        $validated = $request->validate([
            'day_of_week' => 'required|integer|min:1|max:7',
            'time_slot' => 'required|string|max:64',
            'subject' => 'required|string|max:191',
            'instructor_id' => 'nullable|integer|exists:teachers,id',
            'room' => 'nullable|string|max:64',
            'is_active' => 'nullable|boolean',
        ]);

        $slot = BatchRoutine::create([
            'batch_id' => $batch->id,
            'day_of_week' => (int) $validated['day_of_week'],
            'time_slot' => trim(strip_tags($validated['time_slot'])),
            'subject' => trim(strip_tags($validated['subject'])),
            'instructor_id' => !empty($validated['instructor_id']) ? (int) $validated['instructor_id'] : ($batch->stuff_id ?: null),
            'room' => isset($validated['room']) ? trim(strip_tags($validated['room'])) : null,
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : true,
        ]);

        $slot->load('instructor:id,name,designation');
        $arr = $slot->toArray();
        $arr['day_label'] = self::DAY_LABELS[(int) $slot->day_of_week] ?? '';

        return $this->apiSuccess($arr, 'Routine slot added successfully.', 201);
    }

    public function updateRoutine(Request $request, int|string $id, int|string $routineId): JsonResponse
    {
        $slot = BatchRoutine::where('batch_id', $id)->find($routineId);
        if (!$slot) {
            return $this->apiError('Routine slot not found.', 404);
        }

        $validated = $request->validate([
            'day_of_week' => 'sometimes|required|integer|min:1|max:7',
            'time_slot' => 'sometimes|required|string|max:64',
            'subject' => 'sometimes|required|string|max:191',
            'instructor_id' => 'nullable|integer|exists:teachers,id',
            'room' => 'nullable|string|max:64',
            'is_active' => 'nullable|boolean',
        ]);

        if (isset($validated['day_of_week'])) $slot->day_of_week = (int) $validated['day_of_week'];
        if (isset($validated['time_slot'])) $slot->time_slot = trim(strip_tags($validated['time_slot']));
        if (isset($validated['subject'])) $slot->subject = trim(strip_tags($validated['subject']));
        if (array_key_exists('instructor_id', $validated)) $slot->instructor_id = !empty($validated['instructor_id']) ? (int) $validated['instructor_id'] : null;
        if (array_key_exists('room', $validated)) $slot->room = isset($validated['room']) ? trim(strip_tags((string) $validated['room'])) : null;
        if (array_key_exists('is_active', $validated)) $slot->is_active = (bool) $validated['is_active'];
        $slot->save();

        $slot->load('instructor:id,name,designation');
        $arr = $slot->toArray();
        $arr['day_label'] = self::DAY_LABELS[(int) $slot->day_of_week] ?? '';

        return $this->apiSuccess($arr, 'Routine slot updated successfully.');
    }

    public function destroyRoutine(int|string $id, int|string $routineId): JsonResponse
    {
        $slot = BatchRoutine::where('batch_id', $id)->find($routineId);
        if (!$slot) {
            return $this->apiError('Routine slot not found.', 404);
        }
        $slot->delete();
        return $this->apiSuccess(null, 'Routine slot deleted successfully.');
    }

    protected function storeRules(): array
    {
        return [
            'course_id' => 'required|integer|exists:courses,id',
            'branch_id' => 'required|integer|exists:branches,id',
            'stuff_id' => 'nullable|integer',
            'batchnum' => 'required|string|max:191',
            'totalseat' => 'required|integer|min:1|max:500',
            'capacity_override_reason' => 'nullable|string|max:255',
            'startdate' => 'nullable|string|max:50',
            'enddate' => 'nullable|string|max:50',
            'day1' => 'nullable|integer|in:0,1',
            'schedule1' => 'nullable|string|max:100',
            'day2' => 'nullable|integer|in:0,1',
            'schedule2' => 'nullable|string|max:100',
            'day3' => 'nullable|integer|in:0,1',
            'schedule3' => 'nullable|string|max:100',
            'day4' => 'nullable|integer|in:0,1',
            'schedule4' => 'nullable|string|max:100',
            'day5' => 'nullable|integer|in:0,1',
            'schedule5' => 'nullable|string|max:100',
            'day6' => 'nullable|integer|in:0,1',
            'schedule6' => 'nullable|string|max:100',
            'day7' => 'nullable|integer|in:0,1',
            'schedule7' => 'nullable|string|max:100',
            'IsActive' => 'nullable|integer',
            'status' => 'nullable|in:upcoming,running,completed,cancelled',
        ];
    }

    protected function updateRules(int|string $id): array
    {
        $rules = $this->storeRules();
        $rules['course_id'] = 'sometimes|nullable|integer|exists:courses,id';
        $rules['branch_id'] = 'sometimes|required|integer|exists:branches,id';
        $rules['totalseat'] = 'sometimes|required|integer|min:1|max:500';
        return $rules;
    }
}
