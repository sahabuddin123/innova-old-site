<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Controller;
use App\Models\Batchs;
use App\Models\Courses;
use App\Models\StudentEnrollment;
use App\Models\Students;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class StudentEnrollmentController extends Controller
{
    use ApiResponseTrait;

    private function activeSeatsForBatch(int $batchId): int
    {
        return (int) DB::table('student_enrollments as e')
            ->join('students as s', 's.id', '=', 'e.student_id')
            ->whereNull('e.deleted_at')
            ->whereNull('s.deleted_at')
            ->where('e.batch_id', $batchId)
            ->where('e.status', StudentEnrollment::STATUS_ACTIVE)
            ->count();
    }

    private function normalizePhone(string $raw): string
    {
        $digits = preg_replace('/\D+/', '', $raw) ?? '';
        if (strlen($digits) >= 11 && str_starts_with($digits, '880')) {
            return '0' . substr($digits, 3);
        }
        return $digits;
    }

    public function lookup(Request $request): JsonResponse
    {
        $q = trim((string) $request->get('q', ''));
        if (mb_strlen($q) < 3) {
            return $this->apiSuccess([], 'Enter at least 3 characters (phone, NID, name, or ID).');
        }

        $digits = $this->normalizePhone($q);
        $like = '%' . $q . '%';
        $students = Students::with(['StudentsCourses:id,name', 'StudentsBatchs:id,batchnum'])
            ->whereNull('deleted_at')
            ->where(function ($query) use ($like, $q, $digits) {
                $query->where('phone', 'LIKE', $like)
                    ->orWhere('nid', 'LIKE', $like)
                    ->orWhere('sname', 'LIKE', $like);
                if (ctype_digit($q)) {
                    $query->orWhere('id', (int) $q);
                }
                if (strlen($digits) >= 6) {
                    $tail = substr($digits, -8);
                    $query->orWhere('phone', 'LIKE', '%' . $tail . '%');
                }
            })
            ->orderBy('id')
            ->limit(15)
            ->get();

        $ids = $students->pluck('id')->all();
        $enrollCounts = empty($ids)
            ? []
            : DB::table('student_enrollments')
                ->whereNull('deleted_at')
                ->whereIn('student_id', $ids)
                ->selectRaw('student_id, COUNT(*) as cnt')
                ->groupBy('student_id')
                ->pluck('cnt', 'student_id')
                ->all();

        $results = $students->map(fn ($s) => [
            'id' => (int) $s->id,
            'sname' => $s->sname,
            'phone' => $s->phone,
            'nid' => $s->nid,
            'f_name' => $s->f_name,
            'enrollment_count' => (int) ($enrollCounts[$s->id] ?? 0),
            'legacy_course' => $s->StudentsCourses?->name,
            'legacy_batch' => $s->StudentsBatchs?->batchnum,
        ])->values();

        return $this->apiSuccess($results, 'Student lookup completed.');
    }

    public function availableBatches(Request $request): JsonResponse
    {
        $query = Batchs::with(['course:id,name,coursefee,Discount,courseduration', 'branch:id,bname'])
            ->whereNull('deleted_at')
            ->whereIn('status', ['running', 'upcoming']);

        if ($request->filled('course_id')) {
            $query->where('course_id', (int) $request->get('course_id'));
        }
        if ($request->filled('branch_id')) {
            $query->where('branch_id', (int) $request->get('branch_id'));
        }

        $batches = $query->orderByDesc('id')->get();
        $batchIds = $batches->pluck('id')->all();
        $activeCounts = empty($batchIds)
            ? []
            : DB::table('student_enrollments as e')
                ->join('students as s', 's.id', '=', 'e.student_id')
                ->whereNull('e.deleted_at')
                ->whereNull('s.deleted_at')
                ->where('e.status', 'active')
                ->whereIn('e.batch_id', $batchIds)
                ->selectRaw('e.batch_id, COUNT(*) as cnt')
                ->groupBy('e.batch_id')
                ->pluck('cnt', 'batch_id')
                ->all();

        $items = $batches->map(function (Batchs $b) use ($activeCounts) {
            $cap = (int) ($b->totalseat ?? 0);
            $act = (int) ($activeCounts[$b->id] ?? 0);
            return [
                'id' => (int) $b->id,
                'batchnum' => $b->batchnum,
                'course_id' => $b->course_id ? (int) $b->course_id : null,
                'course_name' => $b->course?->name,
                'course_fee' => $b->course ? (float) $b->course->coursefee : 0.0,
                'course_discount' => $b->course ? (float) ($b->course->Discount ?? 0) : 0.0,
                'branch_id' => $b->branch_id ? (int) $b->branch_id : 1,
                'branch_name' => $b->branch?->bname ?: 'হেড অফিস',
                'status' => $b->status,
                'active_seats' => $act,
                'seat_capacity' => $cap,
                'seats_available' => max(0, $cap - $act),
                'is_full' => $cap > 0 && $act >= $cap,
                'is_over_capacity' => $cap > 0 && $act > $cap,
            ];
        })->values();

        return $this->apiSuccess($items, 'Available batches fetched.');
    }

    public function index(Request $request): JsonResponse
    {
        $query = StudentEnrollment::with([
            'student:id,sname,phone',
            'batch:id,batchnum,totalseat,status',
            'course:id,name',
            'branch:id,bname',
            'campaign:id,name,discount_type,discount_value',
            'coupon:id,code,discount_type,discount_value',
            'transferredFrom.batch:id,batchnum',
        ]);

        foreach (['student_id', 'batch_id', 'course_id', 'branch_id'] as $col) {
            if ($request->filled($col)) {
                $query->where($col, (int) $request->get($col));
            }
        }
        if ($request->filled('status')) {
            $query->where('status', strtolower(trim((string) $request->get('status'))));
        }

        $perPage = max(1, min(200, (int) $request->get('per_page', 50)));
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        return $this->apiSuccess($paginator->items(), 'Enrollments fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => 'required|integer|exists:students,id',
            'batch_id' => 'required|integer|exists:batchs,id',
            'enrollment_date' => 'nullable|date',
            'course_fee' => 'nullable|numeric|min:0|max:500000',
            'fee_override_reason' => 'nullable|string|max:255',
            'discount' => 'nullable|numeric|min:0|max:100',
            'coupon_code' => 'nullable|string|max:64',
            'lead_id' => 'nullable|integer|exists:admissions,id',
            'notes' => 'nullable|string|max:1000',
        ]);

        $student = Students::whereNull('deleted_at')->find((int) $validated['student_id']);
        if (!$student) {
            return $this->apiError('Student not found.', 404);
        }

        $batch = Batchs::with('course:id,name,coursefee')->whereNull('deleted_at')->find((int) $validated['batch_id']);
        if (!$batch) {
            return $this->apiError('Selected batch not found.', 404);
        }
        if (!$batch->course_id) {
            return $this->apiError('Batch has no course assigned. Assign a course to the batch first.', 422, [
                'batch_id' => ['Batch has no course assigned. Assign a course to the batch first.'],
            ]);
        }

        $cap = (int) ($batch->totalseat ?? 0);
        $activeCount = $this->activeSeatsForBatch((int) $batch->id);
        if ($cap > 0 && $activeCount >= $cap) {
            $msg = "Batch full ({$activeCount}/{$cap}) — {$batch->batchnum}. Choose another batch or increase capacity with a reason.";
            return $this->apiError($msg, 422, ['batch_id' => [$msg]]);
        }

        $pricing = app(\App\Services\PricingService::class);
        $manualFee = array_key_exists('course_fee', $validated) && $validated['course_fee'] !== null
            ? round((float) $validated['course_fee'], 2)
            : null;
        $manualDisc = array_key_exists('discount', $validated) && $validated['discount'] !== null
            ? max(0.0, min(100.0, (float) $validated['discount']))
            : null;
        $reason = trim(strip_tags((string) ($validated['fee_override_reason'] ?? '')));
        $couponCode = !empty($validated['coupon_code']) ? strtoupper(trim((string) $validated['coupon_code'])) : null;
        $leadId = !empty($validated['lead_id']) ? (int) $validated['lead_id'] : null;

        try {
            $result = DB::transaction(function () use ($student, $batch, $validated, $pricing, $manualFee, $manualDisc, $reason, $couponCode, $leadId, $request) {
                $enrollment = StudentEnrollment::create([
                    'student_id' => (int) $student->id,
                    'batch_id' => (int) $batch->id,
                    'course_id' => (int) $batch->course_id,
                    'branch_id' => (int) ($batch->branch_id ?: 1),
                    'enrollment_date' => $validated['enrollment_date'] ?? date('Y-m-d'),
                    'course_fee' => (float) ($batch->course?->coursefee ?? 0),
                    'base_course_fee' => (float) ($batch->course?->coursefee ?? 0),
                    'discount' => 0.0,
                    'status' => StudentEnrollment::STATUS_ACTIVE,
                    'is_shared_class' => 0,
                    'notes' => isset($validated['notes']) ? trim(strip_tags($validated['notes'])) : null,
                ]);

                $applied = $pricing->applyAndLockForEnrollment(
                    $enrollment,
                    $couponCode,
                    (string) ($student->phone ?? ''),
                    $leadId,
                    $manualFee,
                    $manualDisc,
                    $reason !== '' ? $reason : null,
                    $request->user()?->id
                );

                return ['enrollment' => $enrollment->fresh(['batch:id,batchnum', 'course:id,name', 'branch:id,bname', 'campaign:id,name,discount_type,discount_value', 'coupon:id,code,discount_type,discount_value']), 'pricing' => $applied];
            });
        } catch (\InvalidArgumentException $e) {
            return $this->apiError($e->getMessage(), 422, ['fee_override_reason' => [$e->getMessage()]]);
        } catch (\RuntimeException $e) {
            return $this->apiError($e->getMessage(), 422, ['coupon_code' => [$e->getMessage()]]);
        }

        \App\Services\PricingService::bumpCacheVersion();

        $enrModel = $result['enrollment'];
        $courseForSms = Courses::find($enrModel->course_id);
        app(\App\Services\SmsService::class)->sendAuto('student_enrolled', $student->phone, [
            'name' => (string) $student->sname,
            'course' => (string) ($courseForSms?->name ?? $batch->course?->name ?? ''),
            'modules' => (string) ($courseForSms?->totalmoduls ?? '0'),
            'student_id' => (string) $student->id,
            'batch' => (string) ($batch->batchnum ?? ''),
            'schedule' => \App\Services\SmsService::buildScheduleText($batch) ?: 'শীঘ্রই জানানো হবে',
            'due' => number_format((float) $enrModel->netPayable(), 2),
        ]);

        return $this->apiSuccess(
            array_merge($result['enrollment']->toArray(), ['pricing' => $result['pricing']]),
            'Student enrolled successfully.',
            201
        );
    }

    public function transfer(Request $request, int|string $id): JsonResponse
    {
        $old = StudentEnrollment::find($id);
        if (!$old) {
            return $this->apiError('Enrollment not found.', 404);
        }
        if ($old->status !== StudentEnrollment::STATUS_ACTIVE) {
            return $this->apiError('Only Active enrollments can be transferred.', 422);
        }

        $validated = $request->validate([
            'target_batch_id' => 'required|integer|exists:batchs,id',
            'notes' => 'nullable|string|max:1000',
        ]);

        $targetBatch = Batchs::whereNull('deleted_at')->find((int) $validated['target_batch_id']);
        if (!$targetBatch) {
            return $this->apiError('Target batch not found.', 404);
        }
        if ((int) $targetBatch->id === (int) $old->batch_id) {
            return $this->apiError('Target batch must be different from the current batch.', 422);
        }
        if (!$targetBatch->course_id) {
            return $this->apiError('Batch has no course assigned. Assign a course to the target batch first.', 422, [
                'target_batch_id' => ['Batch has no course assigned. Assign a course to the target batch first.'],
            ]);
        }

        $cap = (int) ($targetBatch->totalseat ?? 0);
        $activeCount = $this->activeSeatsForBatch((int) $targetBatch->id);
        if ($cap > 0 && $activeCount >= $cap) {
            $msg = "Target batch full ({$activeCount}/{$cap}) — {$targetBatch->batchnum}.";
            return $this->apiError($msg, 422, ['target_batch_id' => [$msg]]);
        }

        $newEnrollment = DB::transaction(function () use ($old, $targetBatch, $validated) {
            $old->status = StudentEnrollment::STATUS_TRANSFERRED;
            $noteAppend = 'Transferred to batch ' . $targetBatch->batchnum . ' on ' . date('Y-m-d');
            $old->notes = trim(($old->notes ? $old->notes . ' | ' : '') . $noteAppend);
            $old->save();

            return StudentEnrollment::create([
                'student_id' => $old->student_id,
                'batch_id' => (int) $targetBatch->id,
                'course_id' => (int) ($targetBatch->course_id ?: $old->course_id),
                'branch_id' => (int) ($targetBatch->branch_id ?: $old->branch_id),
                'enrollment_date' => date('Y-m-d'),
                'course_fee' => $old->course_fee,
                'fee_override_reason' => $old->fee_override_reason,
                'discount' => $old->discount,
                'status' => StudentEnrollment::STATUS_ACTIVE,
                'is_shared_class' => ($targetBatch->course_id && (int) $targetBatch->course_id !== (int) $old->course_id) ? 1 : 0,
                'transferred_from_id' => $old->id,
                'notes' => isset($validated['notes']) && trim($validated['notes']) !== ''
                    ? trim(strip_tags($validated['notes']))
                    : ('Transferred from enrollment #' . $old->id),
            ]);
        });

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess([
            'old_enrollment' => $old->fresh(),
            'new_enrollment' => $newEnrollment->load(['batch:id,batchnum', 'course:id,name', 'branch:id,bname']),
        ], 'Enrollment transferred successfully (history preserved).');
    }

    public function drop(Request $request, int|string $id): JsonResponse
    {
        $enrollment = StudentEnrollment::find($id);
        if (!$enrollment) {
            return $this->apiError('Enrollment not found.', 404);
        }
        if ($enrollment->status !== StudentEnrollment::STATUS_ACTIVE) {
            return $this->apiError('Only Active enrollments can be dropped.', 422);
        }

        $reason = trim(strip_tags((string) $request->input('reason', '')));
        $enrollment->status = StudentEnrollment::STATUS_DROPPED;
        if ($reason !== '') {
            $enrollment->notes = trim(($enrollment->notes ? $enrollment->notes . ' | ' : '') . 'Dropped: ' . $reason);
        }
        $enrollment->save();

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($enrollment->fresh(), 'Enrollment dropped and seat freed.');
    }

    public function complete(Request $request, int|string $id): JsonResponse
    {
        $enrollment = StudentEnrollment::find($id);
        if (!$enrollment) {
            return $this->apiError('Enrollment not found.', 404);
        }
        if ($enrollment->status !== StudentEnrollment::STATUS_ACTIVE) {
            return $this->apiError('Only Active enrollments can be marked Completed.', 422);
        }

        $validated = $request->validate([
            'completed_date' => 'nullable|date',
        ]);

        $enrollment->status = StudentEnrollment::STATUS_COMPLETED;
        $enrollment->completed_date = $validated['completed_date'] ?? date('Y-m-d');
        $enrollment->save();

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($enrollment->fresh(), 'Enrollment marked Completed.');
    }
}
