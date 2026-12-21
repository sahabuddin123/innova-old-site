<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Students;
use App\Services\ImageOptimizerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class StudentController extends BaseAdminCrudController
{
    protected string $model = Students::class;
    protected string $resourceName = 'Student';
    protected array $with = [
        'StudentsCourses:id,name,courseduration,totalmoduls,totalproject,coursefee',
        'StudentsBatchs:id,batchnum,startdate,enddate,day1,schedule1,day2,schedule2,day3,schedule3,day4,schedule4,day5,schedule5,day6,schedule6,day7,schedule7',
    ];
    protected array $searchColumns = ['sname', 'phone', 'nid'];
    protected array $imageFields = [];

    private const ALLOWED_RASTER_MIMES = [
        'image/jpeg',
        'image/pjpeg',
        'image/png',
        'image/webp',
        'image/gif',
    ];

    public function index(Request $request): JsonResponse
    {
        $query = Students::query()->with($this->with)->whereNull('deleted_at');

        $table = (new Students())->getTable();
        $filterable = ['IsActive', 'branch_id', 'course_id', 'batch_id', 'IsRegister'];
        foreach ($filterable as $col) {
            if ($request->filled($col) && Schema::hasColumn($table, $col)) {
                $query->where($col, $request->get($col));
            }
        }

        $search = trim((string) $request->get('search', $request->get('q', '')));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('sname', 'LIKE', '%' . $search . '%')
                    ->orWhere('phone', 'LIKE', '%' . $search . '%')
                    ->orWhere('nid', 'LIKE', '%' . $search . '%');
                if (ctype_digit($search)) {
                    $q->orWhere('id', (int) $search);
                }
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 15)));
        $paginator = $query->orderBy('id', 'desc')->paginate($perPage);
        $items = collect($paginator->items());

        $studentIds = $items->pluck('id')->all();
        $paidByStudent = [];
        $enrollPayableByStudent = [];
        if (!empty($studentIds)) {
            $paidByStudent = DB::table('fees_transections')
                ->select('student_id', DB::raw('SUM(paidamount) as total_paid'))
                ->whereNull('deleted_at')
                ->where(function ($q) {
                    $q->where('status', 0)->orWhereNull('status');
                })
                ->whereIn('student_id', $studentIds)
                ->where('paymentType', 1)
                ->groupBy('student_id')
                ->pluck('total_paid', 'student_id')
                ->all();

            // D3: compute payable strictly from active+completed enrollment snapshots
            $enrollRows = DB::table('student_enrollments')
                ->whereNull('deleted_at')
                ->whereIn('student_id', $studentIds)
                ->whereIn('status', ['active', 'completed'])
                ->get(['student_id', 'course_fee', 'discount', 'discount_source', 'campaign_discount_amount', 'coupon_discount_amount']);
            foreach ($enrollRows as $er) {
                $sid = (int) $er->student_id;
                $enrollPayableByStudent[$sid] = ($enrollPayableByStudent[$sid] ?? 0.0) + \App\Models\StudentEnrollment::rowPayableAmount($er);
            }
        }

        $enriched = $items->map(function ($stu) use ($paidByStudent, $enrollPayableByStudent) {
            $arr = $stu->toArray();
            $pay = (float) ($paidByStudent[$stu->id] ?? 0);
            $payable = array_key_exists((int) $stu->id, $enrollPayableByStudent)
                ? round((float) $enrollPayableByStudent[(int) $stu->id], 2)
                : (float) ($stu->balance ?? 0);
            $arr['balance'] = $payable;
            $arr['payable_amount'] = $payable;
            $arr['total_pay'] = $pay;
            $arr['total_due'] = round($payable - $pay, 2);
            return $arr;
        })->values();

        return $this->apiSuccess($enriched, $this->resourceName . ' list fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $student = Students::with($this->with)->whereNull('deleted_at')->find($id);
        if (!$student) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $pay = (float) DB::table('fees_transections')
            ->whereNull('deleted_at')
            ->where(function ($q) {
                $q->where('status', 0)->orWhereNull('status');
            })
            ->where('student_id', $student->id)
            ->where('paymentType', 1)
            ->sum('paidamount');

        $lastPaymentDate = DB::table('fees_transections')
            ->whereNull('deleted_at')
            ->where(function ($q) {
                $q->where('status', 0)->orWhereNull('status');
            })
            ->where('student_id', $student->id)
            ->where('paymentType', 1)
            ->orderByDesc('id')
            ->value('paiddate');

        $activeIcbdCerts = \App\Models\Certificate_icbd::with('course:id,name')
            ->whereNull('deleted_at')
            ->where('student_id', $student->id)
            ->where(function ($q) {
                $q->whereNull('is_active')->orWhere('is_active', '!=', 4);
            })
            ->orderByDesc('id')
            ->get(['id', 'student_id', 'course_id', 'batch_id', 'certificate_no', 'issue_date', 'is_active'])
            ->map(fn ($c) => [
                'id' => $c->id,
                'certificate_no' => $c->certificate_no ?: ('ICBD-' . $c->id),
                'course_id' => $c->course_id,
                'course_name' => optional($c->course)->name,
                'batch_id' => $c->batch_id,
                'issue_date' => $c->issue_date,
                'is_active' => (int) ($c->is_active ?? 3),
            ])
            ->values()
            ->all();

        $docRequests = \App\Models\StudentDocumentRequest::with('reviewer:id,name')
            ->where('student_id', $student->id)
            ->orderByDesc('id')
            ->get();

        $portalUser = $student->user_id
            ? \App\Models\User::find($student->user_id, ['id', 'name', 'email', 'must_change_password', 'is_locked', 'locked_reason'])
            : null;

        $enrollments = \App\Models\StudentEnrollment::with([
            'batch:id,batchnum,totalseat,status',
            'course:id,name',
            'branch:id,bname',
            'campaign:id,name,discount_type,discount_value',
            'coupon:id,code,discount_type,discount_value',
            'transferredFrom.batch:id,batchnum',
        ])
            ->where('student_id', $student->id)
            ->orderByDesc('id')
            ->get()
            ->map(function ($e) {
                $arr = $e->toArray();
                $arr['discount_amount'] = $e->discountAmount();
                $arr['net_payable'] = $e->netPayable();
                return $arr;
            })
            ->values();

        $activeEnrollments = $enrollments->whereIn('status', ['active', 'completed']);
        $totalEnrollmentCourseFee = round((float) $activeEnrollments->sum(fn ($e) => (float) ($e['course_fee'] ?? 0)), 2);
        $totalEnrollmentDiscount = round((float) $activeEnrollments->sum(fn ($e) => (float) ($e['discount_amount'] ?? 0)), 2);
        $totalEnrollmentPayable = round((float) $activeEnrollments->sum('net_payable'), 2);
        $effectiveDiscountPct = $totalEnrollmentCourseFee > 0
            ? round(($totalEnrollmentDiscount / $totalEnrollmentCourseFee) * 100, 2)
            : (float) ($student->discount ?? 0);

        $arr = $student->toArray();
        $arr['enrollments'] = $enrollments;
        $arr['enrollment_course_fee_total'] = $totalEnrollmentCourseFee;
        $arr['enrollment_discount_total'] = $totalEnrollmentDiscount;
        $arr['effective_discount_pct'] = $effectiveDiscountPct;
        $arr['enrollment_payable_total'] = $totalEnrollmentPayable;
        $payableFinal = $activeEnrollments->isNotEmpty() ? $totalEnrollmentPayable : (float) ($student->balance ?? 0);
        $arr['balance'] = $payableFinal;
        $arr['total_pay'] = $pay;
        $arr['total_due'] = round($payableFinal - $pay, 2);
        $arr['last_payment_date'] = $lastPaymentDate;
        $arr['icbd_certificates'] = $activeIcbdCerts;
        $arr['active_icbd_certificate_count'] = count($activeIcbdCerts);
        $arr['id_card_approved'] = (bool) ($student->id_card_approved ?? false);
        $arr['certificate_approved'] = (bool) ($student->certificate_approved ?? false);
        $arr['document_requests'] = $docRequests;
        $arr['portal_user'] = $portalUser ? [
            'id' => (int) $portalUser->id,
            'name' => $portalUser->name,
            'email' => $portalUser->email,
            'must_change_password' => (bool) ($portalUser->must_change_password ?? false),
            'is_locked' => (bool) ($portalUser->is_locked ?? false),
            'locked_reason' => $portalUser->locked_reason,
        ] : null;

        return $this->apiSuccess($arr, $this->resourceName . ' fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $this->assertRasterImageUpload($request);
        $validated = $request->validate($this->storeRules());
        $data = $this->handleImageUploads($request, $validated);
        $data = $this->handleWebcamAndBalance($request, $data, null);

        // Ensure NOT NULL DB columns never fail with 500 when optional in form
        $data['f_name'] = (string) ($data['f_name'] ?? '');
        $data['m_name'] = (string) ($data['m_name'] ?? '');

        if (!isset($data['IsRegister']) || $data['IsRegister'] === null || $data['IsRegister'] === '') {
            $data['IsRegister'] = 1;
        }
        if (!isset($data['IsActive']) || $data['IsActive'] === null || $data['IsActive'] === '') {
            $data['IsActive'] = 1;
        }

        if ($err = $this->assertBatchSeatAvailable((int) ($data['batch_id'] ?? 0), (int) $data['IsActive'], null)) {
            return $err;
        }

        // D2: enforce fee_override_reason >= 5 chars whenever manual discount/fee override is submitted on student create
        if (!empty($data['batch_id']) && !empty($data['course_id'])) {
            $pricingCheck = app(\App\Services\PricingService::class);
            $courseObj = \App\Models\Courses::find((int) $data['course_id']);
            $defaultFee = (float) ($courseObj?->coursefee ?? 0);
            $manualFeeIn = $request->filled('course_fee') ? round((float) $request->input('course_fee'), 2) : null;
            $manualDiscIn = $request->filled('discount') ? (float) $request->input('discount') : 0.0;
            $leadIdIn = $request->filled('lead_id') ? (int) $request->input('lead_id') : null;
            $couponIn = $request->filled('coupon_code') ? strtoupper(trim((string) $request->input('coupon_code'))) : null;
            $overrideReasonIn = trim(strip_tags((string) $request->input('fee_override_reason', '')));

            $qCheck = $pricingCheck->quote(
                (int) $data['course_id'],
                (int) $data['batch_id'],
                !empty($data['branch_id']) ? (int) $data['branch_id'] : null,
                \App\Services\PricingService::nowDhaka(),
                $couponIn,
                (string) ($data['phone'] ?? ''),
                $leadIdIn,
                false
            );
            if ($couponIn !== null && !$qCheck['coupon_valid']) {
                $errMsg = $qCheck['errors']['coupon'] ?? 'Invalid or inapplicable coupon code.';
                return $this->apiError($errMsg, 422, ['coupon_code' => [$errMsg]]);
            }
            $feeDiff = $manualFeeIn !== null
                && abs($manualFeeIn - $defaultFee) > 0.009
                && abs($manualFeeIn - (float) $qCheck['final_fee']) > 0.009;
            if (($manualDiscIn > 0.009 || $feeDiff) && mb_strlen($overrideReasonIn) < 5) {
                $msg = 'Manual fee/discount override requires a reason (minimum 5 characters).';
                return $this->apiError($msg, 422, ['fee_override_reason' => [$msg]]);
            }
        }

        $item = new Students();
        $item->forceFill($data);
        $item->save();

        // P11 Phase C + P18: auto-create matching student_enrollments row using PricingService snapshot
        if (!empty($item->batch_id) && !empty($item->course_id)) {
            $batchObj = \App\Models\Batchs::find($item->batch_id);
            $enrollStatus = match ((int) ($item->IsActive ?? 1)) {
                3 => 'completed',
                4, 5 => 'dropped',
                default => 'active',
            };
            $enrollment = \App\Models\StudentEnrollment::create([
                'student_id' => $item->id,
                'batch_id' => (int) $item->batch_id,
                'course_id' => (int) $item->course_id,
                'branch_id' => (int) ($item->branch_id ?: ($batchObj?->branch_id ?: 1)),
                'enrollment_date' => $item->admission_date ?: date('Y-m-d'),
                'course_fee' => (float) ($item->course_fee ?? $item->balance ?? 0),
                'base_course_fee' => (float) ($item->course_fee ?? $item->balance ?? 0),
                'discount' => (float) ($item->discount ?? 0),
                'status' => $enrollStatus,
                'is_shared_class' => ($batchObj && $batchObj->course_id && (int) $batchObj->course_id !== (int) $item->course_id) ? 1 : 0,
            ]);

            $pricing = app(\App\Services\PricingService::class);
            $couponCode = $request->filled('coupon_code') ? strtoupper(trim((string) $request->input('coupon_code'))) : null;
            $leadId = $request->filled('lead_id') ? (int) $request->input('lead_id') : null;
            $overrideReason = trim(strip_tags((string) $request->input('fee_override_reason', '')));
            $manualFee = $request->filled('course_fee') ? (float) $request->input('course_fee') : null;
            $manualDisc = $request->filled('discount') ? (float) $request->input('discount') : null;

            try {
                \Illuminate\Support\Facades\DB::transaction(function () use ($pricing, $enrollment, $couponCode, $item, $leadId, $manualFee, $manualDisc, $overrideReason, $request) {
                    $pricing->applyAndLockForEnrollment(
                        $enrollment,
                        $couponCode,
                        (string) ($item->phone ?? ''),
                        $leadId,
                        $manualFee,
                        $manualDisc,
                        $overrideReason !== '' ? $overrideReason : null,
                        $request->user()?->id
                    );
                });
                // Sync legacy student.balance with exact enrollment snapshot payable
                $item->balance = $enrollment->fresh()->netPayable();
                $item->save();
            } catch (\Throwable $e) {
                $enrollment->forceDelete();
                $item->forceDelete();
                return $this->apiError($e->getMessage(), 422);
            }
        }

        \App\Services\PricingService::bumpCacheVersion();

        $freshStudent = $item->fresh($this->with);
        $batchForSms = !empty($item->batch_id) ? \App\Models\Batchs::find($item->batch_id) : null;
        $courseForSms = !empty($item->course_id) ? \App\Models\Courses::find($item->course_id) : null;
        app(\App\Services\SmsService::class)->sendAuto('student_enrolled', $item->phone, [
            'name' => (string) $item->sname,
            'course' => (string) ($courseForSms?->name ?? ''),
            'modules' => (string) ($courseForSms?->totalmoduls ?? '0'),
            'student_id' => (string) $item->id,
            'batch' => (string) ($batchForSms?->batchnum ?? ''),
            'schedule' => \App\Services\SmsService::buildScheduleText($batchForSms) ?: 'শীঘ্রই জানানো হবে',
            'due' => number_format((float) ($item->balance ?? 0), 2),
        ]);

        return $this->apiSuccess($freshStudent, $this->resourceName . ' created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $item = Students::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $this->assertRasterImageUpload($request);
        $validated = $request->validate($this->updateRules($id));
        $data = $this->handleImageUploads($request, $validated, $item);
        $data = $this->handleWebcamAndBalance($request, $data, $item);

        if (array_key_exists('f_name', $data) && $data['f_name'] === null) {
            $data['f_name'] = '';
        }
        if (array_key_exists('m_name', $data) && $data['m_name'] === null) {
            $data['m_name'] = '';
        }

        $targetBatchId = array_key_exists('batch_id', $data) ? (int) $data['batch_id'] : (int) $item->batch_id;
        $targetActive = array_key_exists('IsActive', $data) ? (int) $data['IsActive'] : (int) ($item->IsActive ?? 1);
        $wasActiveInSameBatch = ((int) $item->batch_id === $targetBatchId) && in_array((int) ($item->IsActive ?? 1), [1, 2], true);
        if (!$wasActiveInSameBatch) {
            if ($err = $this->assertBatchSeatAvailable($targetBatchId, $targetActive, (int) $item->id)) {
                return $err;
            }
        }

        $item->forceFill($data);
        $item->save();
        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($item->fresh($this->with), $this->resourceName . ' updated successfully.');
    }

    /**
     * P19-V2: Soft-deleting a student must also soft-delete its student_enrollments
     * so batch seat counts never include orphaned enrollments of deleted students.
     */
    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $item = Students::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        \Illuminate\Support\Facades\DB::transaction(function () use ($item) {
            $now = now();
            \Illuminate\Support\Facades\DB::table('student_enrollments')
                ->where('student_id', $item->id)
                ->whereNull('deleted_at')
                ->update(['deleted_at' => $now, 'updated_at' => $now]);

            $item->deleted_at = $now;
            $item->save();
        });

        Cache::forget('home_page_data_v1');
        \App\Services\PricingService::bumpCacheVersion();

        return $this->apiSuccess(null, $this->resourceName . ' deleted successfully.');
    }

    /**
     * P11 Phase A: Enforce Active seat count < batch.totalseat on new assignments.
     * Legacy over-capacity batches are grandfathered (no new seats until under capacity or increased with reason).
     */
    private function assertBatchSeatAvailable(int $batchId, int $targetIsActive, ?int $excludeStudentId): ?JsonResponse
    {
        if ($batchId <= 0 || !in_array($targetIsActive, [1, 2], true)) {
            return null;
        }
        $batch = \App\Models\Batchs::whereNull('deleted_at')->find($batchId);
        if (!$batch) {
            return null;
        }
        $cap = (int) ($batch->totalseat ?? 0);
        if ($cap <= 0) {
            return null;
        }
        $activeCount = \Illuminate\Support\Facades\DB::table('student_enrollments as e')
            ->join('students as s', 's.id', '=', 'e.student_id')
            ->whereNull('e.deleted_at')
            ->whereNull('s.deleted_at')
            ->where('e.batch_id', $batchId)
            ->when($excludeStudentId, fn ($q) => $q->where('e.student_id', '!=', $excludeStudentId))
            ->where('e.status', 'active')
            ->count();

        if ($activeCount >= $cap) {
            $msg = "Batch full ({$activeCount}/{$cap}) — {$batch->batchnum}. Increase batch capacity with a reason first, or choose another batch.";
            return $this->apiError($msg, 422, ['batch_id' => [$msg]]);
        }
        return null;
    }

    /**
     * Enforce P1-4 raster image whitelist + getimagesize verification (max 5 MB, rejects SVG/scripts).
     */
    private function assertRasterImageUpload(Request $request): void
    {
        if (!$request->hasFile('image')) {
            return;
        }
        $file = $request->file('image');
        if (!$file instanceof UploadedFile || !$file->isValid()) {
            throw ValidationException::withMessages(['image' => ['Student Photo upload failed or is invalid.']]);
        }
        $ext = strtolower($file->getClientOriginalExtension());
        if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)) {
            throw ValidationException::withMessages(['image' => ['Student Photo must be a JPG, PNG, WebP, or GIF image (SVG and scripts are not allowed).']]);
        }
        $info = @getimagesize($file->getRealPath());
        if (!$info || empty($info['mime']) || !in_array($info['mime'], self::ALLOWED_RASTER_MIMES, true)) {
            throw ValidationException::withMessages(['image' => ['Student Photo must be a valid JPG, PNG, WebP, or GIF raster image.']]);
        }
    }

    protected function handleImageUploads(Request $request, array $data, ?\Illuminate\Database\Eloquent\Model $existing = null): array
    {
        unset($data['image']);
        if ($request->hasFile('image')) {
            $file = $request->file('image');
            if ($file instanceof UploadedFile) {
                $oldRaw = $existing ? (string) $existing->getRawOriginal('image') : null;
                $data['image'] = \App\Services\StudentMediaService::storePrivateStudentPhoto($file, $oldRaw, 'image');
            }
        }
        return $data;
    }

    protected function handleWebcamAndBalance(Request $request, array $data, ?Students $existing): array
    {
        unset($data['image2']);
        $base64 = $request->input('image2');
        if (is_string($base64) && trim($base64) !== '') {
            if (!preg_match('/^data:image\/(jpeg|jpg|png|webp|gif);base64,(.+)$/i', $base64, $matches)) {
                throw ValidationException::withMessages(['image2' => ['Webcam photo must be a valid JPG, PNG, WebP, or GIF image.']]);
            }
            $binary = base64_decode($matches[2], true);
            if ($binary === false || strlen($binary) === 0 || strlen($binary) > 5 * 1024 * 1024) {
                throw ValidationException::withMessages(['image2' => ['Webcam photo is invalid or exceeds 5 MB limit.']]);
            }
            $oldRaw = $existing ? (string) $existing->getRawOriginal('image') : null;
            $data['image'] = \App\Services\StudentMediaService::storePrivateStudentPhotoBytes($binary, $oldRaw, 'image2');
        }

        $courseFee = array_key_exists('course_fee', $data)
            ? (float) $data['course_fee']
            : (float) ($existing?->course_fee ?? 0);
        $discount = array_key_exists('discount', $data)
            ? (float) $data['discount']
            : (float) ($existing?->discount ?? 0);

        if (array_key_exists('course_fee', $data) || array_key_exists('discount', $data)) {
            $data['course_fee'] = $courseFee;
            $data['discount'] = $discount;
            $data['balance'] = max(0, $courseFee - ($courseFee * ($discount / 100)));
        }

        return $data;
    }

    protected function storeRules(): array
    {
        return [
            'course_id' => 'required|integer|exists:courses,id',
            'branch_id' => 'required|integer',
            'batch_id' => 'required|integer|exists:batchs,id',
            'sname' => 'required|string|max:191',
            'gender' => 'required|string|in:1,2,3',
            'dob' => 'nullable|date',
            'bloodgroup' => 'nullable|string|in:1,2,3,4,5,6,7,8',
            'religion' => 'required|string|in:1,2,3,4',
            'height' => 'nullable|string|max:30',
            'weight' => 'nullable|string|max:30',
            'phone' => 'required|string|max:30',
            'nid' => 'nullable|string|max:50',
            'last_school' => 'nullable|string|max:191',
            'f_name' => 'nullable|string|max:191',
            'f_phone' => 'nullable|string|max:30',
            'm_name' => 'nullable|string|max:191',
            'm_phone' => 'nullable|string|max:30',
            'g_name' => 'required|string|max:191',
            'g_phone' => 'required|string|max:30',
            'rel_g' => 'required|string|max:100',
            'ref' => 'nullable|string|max:191',
            'admission_date' => 'required|date',
            'course_fee' => 'required|numeric|min:0',
            'discount' => 'nullable|numeric|min:0|max:100',
            'balance' => 'nullable|numeric',
            'IsActive' => 'required|integer|in:1,2,3,4,5',
            'IsRegister' => 'nullable|integer',
            'image' => 'nullable|file|mimes:jpeg,jpg,png,gif,webp|max:5120',
            'image2' => 'nullable|string',
        ];
    }

    protected function updateRules(int|string $id): array
    {
        $rules = $this->storeRules();
        $requiredOnCreate = [
            'course_id', 'branch_id', 'batch_id', 'sname', 'gender',
            'religion', 'phone', 'g_name', 'g_phone', 'rel_g',
            'admission_date', 'course_fee', 'IsActive',
        ];
        foreach ($requiredOnCreate as $field) {
            $rules[$field] = 'sometimes|' . $rules[$field];
        }
        return $rules;
    }
}
