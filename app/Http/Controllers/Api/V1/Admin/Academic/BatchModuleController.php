<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Controller;
use App\Models\BatchModule;
use App\Models\Batchs;
use App\Models\CourseModule;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BatchModuleController extends Controller
{
    use ApiResponseTrait;

    private const DAY_NAMES = [
        1 => 'Friday', 2 => 'Saturday', 3 => 'Sunday',
        4 => 'Monday', 5 => 'Tuesday', 6 => 'Wednesday', 7 => 'Thursday',
    ];

    /**
     * Detect trainer schedule conflicts across OTHER Running batches sharing overlapping day1-7 + schedule1-7 slots.
     */
    private function findTrainerConflicts(Batchs $batch, int $trainerId, ?int $excludeModuleId = null): array
    {
        $mySlots = [];
        for ($d = 1; $d <= 7; $d++) {
            $flag = (int) ($batch->{"day{$d}"} ?? 0);
            $sched = strtolower(trim((string) ($batch->{"schedule{$d}"} ?? '')));
            if ($flag === 1 && $sched !== '') {
                $mySlots[$d] = $sched;
            }
        }
        if (empty($mySlots)) {
            return [];
        }

        // Other Running batches where this trainer is assigned to at least one active (not completed) module
        $otherBatchIds = DB::table('batch_modules as bm')
            ->join('batchs as b', 'b.id', '=', 'bm.batch_id')
            ->whereNull('bm.deleted_at')
            ->whereNull('b.deleted_at')
            ->where('bm.trainer_id', $trainerId)
            ->where('bm.batch_id', '!=', $batch->id)
            ->where('bm.status', '!=', 'completed')
            ->where('b.status', 'running')
            ->when($excludeModuleId, fn ($q) => $q->where('bm.id', '!=', $excludeModuleId))
            ->distinct()
            ->pluck('bm.batch_id')
            ->all();

        if (empty($otherBatchIds)) {
            return [];
        }

        $conflicts = [];
        $others = Batchs::whereIn('id', $otherBatchIds)->get();
        foreach ($others as $other) {
            foreach ($mySlots as $d => $mySched) {
                if ((int) ($other->{"day{$d}"} ?? 0) === 1) {
                    $otherSched = strtolower(trim((string) ($other->{"schedule{$d}"} ?? '')));
                    if ($otherSched !== '' && $otherSched === $mySched) {
                        $conflicts[] = [
                            'batch_id' => (int) $other->id,
                            'batchnum' => $other->batchnum,
                            'day' => self::DAY_NAMES[$d] ?? "Day {$d}",
                            'schedule' => $other->{"schedule{$d}"},
                        ];
                    }
                }
            }
        }

        return $conflicts;
    }

    public function index(int|string $batchId): JsonResponse
    {
        $batch = Batchs::whereNull('deleted_at')->find($batchId);
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }

        $modules = BatchModule::with('trainer:id,name,designation')
            ->where('batch_id', $batch->id)
            ->orderBy('sequence')
            ->orderBy('id')
            ->get();

        $total = $modules->count();
        $completed = $modules->where('status', 'completed')->count();
        $running = $modules->where('status', 'running')->count();

        return $this->apiSuccess([
            'modules' => $modules,
            'progress' => [
                'total' => $total,
                'completed' => $completed,
                'running' => $running,
                'not_started' => max(0, $total - $completed - $running),
                'percent' => $total > 0 ? round(($completed / $total) * 100) : 0,
            ],
        ], 'Batch modules fetched.');
    }

    public function syncFromTemplate(int|string $batchId): JsonResponse
    {
        $batch = Batchs::whereNull('deleted_at')->find($batchId);
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }
        if (!$batch->course_id) {
            return $this->apiError('Assign a course to this batch before syncing modules.', 422);
        }

        $templates = CourseModule::where('course_id', $batch->course_id)->orderBy('sequence')->get();
        $existingTplIds = BatchModule::where('batch_id', $batch->id)
            ->whereNotNull('course_module_id')
            ->pluck('course_module_id')
            ->map(fn ($v) => (int) $v)
            ->all();

        $created = 0;
        foreach ($templates as $tpl) {
            if (!in_array((int) $tpl->id, $existingTplIds, true)) {
                BatchModule::create([
                    'batch_id' => $batch->id,
                    'course_module_id' => $tpl->id,
                    'title' => $tpl->title,
                    'code' => $tpl->code,
                    'nominal_hours' => $tpl->nominal_hours,
                    'sessions' => $tpl->sessions,
                    'type' => $tpl->type,
                    'sequence' => $tpl->sequence,
                    'status' => ((string) $batch->status === 'completed') ? 'completed' : 'not_started',
                ]);
                $created++;
            }
        }

        return $this->apiSuccess(['created' => $created], "{$created} module(s) synced from course template.");
    }

    public function store(Request $request, int|string $batchId): JsonResponse
    {
        $batch = Batchs::whereNull('deleted_at')->find($batchId);
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }

        $validated = $request->validate([
            'title' => 'required|string|max:200',
            'code' => 'nullable|string|max:60',
            'nominal_hours' => 'nullable|integer|min:0|max:2000',
            'sessions' => 'nullable|integer|min:0|max:1000',
            'type' => 'nullable|in:common,occupation,attachment',
            'sequence' => 'nullable|integer|min:1|max:500',
            'trainer_id' => 'nullable|integer|exists:teachers,id',
            'planned_start' => 'nullable|date',
            'planned_end' => 'nullable|date',
            'status' => 'nullable|in:not_started,running,completed',
            'conflict_override_reason' => 'nullable|string|max:255',
        ]);

        if (!empty($validated['trainer_id'])) {
            $conflicts = $this->findTrainerConflicts($batch, (int) $validated['trainer_id']);
            $reason = trim(strip_tags((string) ($validated['conflict_override_reason'] ?? '')));
            if (!empty($conflicts) && mb_strlen($reason) < 5) {
                return response()->json([
                    'success' => false,
                    'conflict_warning' => true,
                    'conflicts' => $conflicts,
                    'message' => 'Trainer schedule conflict detected with another Running batch. Provide an override reason (min 5 chars) to proceed.',
                ], 409);
            }
        }

        $nextSeq = (int) (BatchModule::where('batch_id', $batch->id)->max('sequence') ?? 0) + 1;
        $mod = BatchModule::create([
            'batch_id' => $batch->id,
            'title' => trim(strip_tags($validated['title'])),
            'code' => isset($validated['code']) ? (trim(strip_tags((string) $validated['code'])) ?: null) : null,
            'nominal_hours' => $validated['nominal_hours'] ?? null,
            'sessions' => $validated['sessions'] ?? null,
            'type' => $validated['type'] ?? 'occupation',
            'sequence' => (int) ($validated['sequence'] ?? $nextSeq),
            'trainer_id' => $validated['trainer_id'] ?? null,
            'planned_start' => $validated['planned_start'] ?? null,
            'planned_end' => $validated['planned_end'] ?? null,
            'status' => $validated['status'] ?? 'not_started',
            'conflict_override_reason' => !empty($validated['conflict_override_reason']) ? trim(strip_tags($validated['conflict_override_reason'])) : null,
        ]);

        return $this->apiSuccess($mod->load('trainer:id,name,designation'), 'Batch module added.', 201);
    }

    public function update(Request $request, int|string $batchId, int|string $moduleId): JsonResponse
    {
        $batch = Batchs::whereNull('deleted_at')->find($batchId);
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }
        $mod = BatchModule::where('batch_id', $batch->id)->find($moduleId);
        if (!$mod) {
            return $this->apiError('Batch module not found.', 404);
        }

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:200',
            'code' => 'nullable|string|max:60',
            'nominal_hours' => 'nullable|integer|min:0|max:2000',
            'sessions' => 'nullable|integer|min:0|max:1000',
            'type' => 'nullable|in:common,occupation,attachment',
            'sequence' => 'nullable|integer|min:1|max:500',
            'trainer_id' => 'nullable|integer|exists:teachers,id',
            'planned_start' => 'nullable|date',
            'planned_end' => 'nullable|date',
            'status' => 'nullable|in:not_started,running,completed',
            'conflict_override_reason' => 'nullable|string|max:255',
        ]);

        $targetTrainerId = array_key_exists('trainer_id', $validated)
            ? ($validated['trainer_id'] ? (int) $validated['trainer_id'] : null)
            : $mod->trainer_id;

        if ($targetTrainerId && array_key_exists('trainer_id', $validated)) {
            $conflicts = $this->findTrainerConflicts($batch, $targetTrainerId, (int) $mod->id);
            $reason = trim(strip_tags((string) ($validated['conflict_override_reason'] ?? '')));
            if (!empty($conflicts) && mb_strlen($reason) < 5) {
                return response()->json([
                    'success' => false,
                    'conflict_warning' => true,
                    'conflicts' => $conflicts,
                    'message' => 'Trainer schedule conflict detected with another Running batch. Provide an override reason (min 5 chars) to proceed.',
                ], 409);
            }
            if (!empty($conflicts) && $reason !== '') {
                $validated['conflict_override_reason'] = $reason;
            }
        }

        if (isset($validated['title'])) $validated['title'] = trim(strip_tags($validated['title']));
        $mod->fill($validated)->save();

        return $this->apiSuccess($mod->fresh('trainer:id,name,designation'), 'Batch module updated.');
    }

    public function destroy(int|string $batchId, int|string $moduleId): JsonResponse
    {
        $mod = BatchModule::where('batch_id', $batchId)->find($moduleId);
        if (!$mod) {
            return $this->apiError('Batch module not found.', 404);
        }
        $mod->delete();
        return $this->apiSuccess(null, 'Batch module deleted.');
    }
}
