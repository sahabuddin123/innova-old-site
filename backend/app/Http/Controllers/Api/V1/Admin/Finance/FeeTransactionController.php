<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Branch;
use App\Models\FeesTransections;
use App\Models\Students;
use App\Services\FeeIncomeSyncService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class FeeTransactionController extends BaseAdminCrudController
{
    protected string $model = FeesTransections::class;
    protected string $resourceName = 'Fee Transaction';
    protected array $with = ['student:id,sname,phone'];
    protected array $searchColumns = ['student_id', 'paymentType', 'channel', 'trxID', 'paymentID', 'paidremark'];

    protected function storeRules(): array
    {
        $allowed = app(FeeIncomeSyncService::class)->allowedCollectionBranches();
        return [
            'user_id' => 'nullable|integer',
            'student_id' => 'required|integer|exists:students,id',
            'enrollment_id' => 'nullable|integer|exists:student_enrollments,id',
            'branch_id' => ['nullable', 'integer', Rule::in($allowed)],
            'paidamount' => 'required|numeric|gt:0',
            'paymentType' => 'required|in:1,2,3',
            'paiddate' => 'required|date',
            'paidremark' => 'nullable|string|max:255',
            'channel' => 'nullable|string|max:100',
            'trxID' => 'nullable|string|max:191',
            'paymentID' => 'nullable|string|max:191',
            'status' => 'nullable|string|max:50',
        ];
    }

    protected function updateRules(int|string $id): array
    {
        $allowed = app(FeeIncomeSyncService::class)->allowedCollectionBranches();
        return [
            'user_id' => 'nullable|integer',
            'student_id' => 'sometimes|required|integer|exists:students,id',
            'branch_id' => ['sometimes', 'nullable', 'integer', Rule::in($allowed)],
            'paidamount' => 'sometimes|required|numeric|gt:0',
            'paymentType' => 'sometimes|required|in:1,2,3',
            'paiddate' => 'sometimes|required|date',
            'paidremark' => 'nullable|string|max:255',
            'channel' => 'nullable|string|max:100',
            'trxID' => 'nullable|string|max:191',
            'paymentID' => 'nullable|string|max:191',
            'status' => 'nullable|string|max:50',
        ];
    }

    public function collectionBranches(Request $request, FeeIncomeSyncService $sync): JsonResponse
    {
        $allowed = $sync->allowedCollectionBranches();
        $branches = Branch::whereNull('deleted_at')
            ->whereIn('id', $allowed)
            ->orderBy('id')
            ->get(['id', 'bname', 'baddress']);

        $defaultBranchId = $allowed[0] ?? 1;
        if ($request->filled('student_id')) {
            $defaultBranchId = $sync->defaultBranchForStudent(
                (int) $request->get('student_id'),
                $request->filled('enrollment_id') ? (int) $request->get('enrollment_id') : null
            );
        }

        return $this->apiSuccess([
            'branches' => $branches,
            'default_branch_id' => $defaultBranchId,
            'auto_income_enabled' => $sync->isEnabled(),
            'effective_date' => $sync->effectiveDate(),
        ], 'Fee collection branches fetched.');
    }

    private function normalizeStatusValue(mixed $val): int
    {
        $s = strtolower(trim((string) $val));
        if ($s === '1' || $s === 'pending' || $s === 'unpaid') {
            return 1;
        }
        return 0;
    }

    private function normalizeChannelValue(mixed $val): int
    {
        $s = strtolower(trim((string) $val));
        if ($s === '4' || str_contains($s, 'nagad')) {
            return 4;
        }
        if ($s === '2' || str_contains($s, 'bkash') || str_contains($s, 'mobile') || str_contains($s, 'rocket')) {
            return 2;
        }
        if ($s === '3' || str_contains($s, 'bank')) {
            return 3;
        }
        return 1;
    }

    public static function methodLabel(mixed $channel): string
    {
        $c = (int) $channel;
        if ($c === 4) {
            return 'Mobile Banking (Nagad)';
        }
        if ($c === 2) {
            return 'Mobile Banking (bKash)';
        }
        if ($c === 3) {
            return 'Bank Transfer';
        }
        return 'Cash';
    }

    public static function typeLabel(mixed $paymentType): string
    {
        return match ((string) $paymentType) {
            '2' => 'BTEB Registration Fee',
            '3' => 'NSDA Registration Fee',
            default => 'Course Fee',
        };
    }

    public static function statusText(mixed $status): string
    {
        return (int) $status === 1 ? 'Pending' : 'Approved';
    }

    private function decorateRow(FeesTransections $row): array
    {
        $arr = $row->toArray();
        $arr['status'] = (int) ($row->status ?? 0);
        $arr['channel'] = (int) ($row->channel ?? 1);
        $arr['method_label'] = self::methodLabel($row->channel);
        $arr['type_label'] = self::typeLabel($row->paymentType);
        $arr['status_label'] = self::statusText($row->status);
        $arr['branch_id'] = $row->branch_id ? (int) $row->branch_id : null;
        $arr['branch_name'] = $row->relationLoaded('branch') ? ($row->branch?->bname ?? null) : null;
        $linked = $row->relationLoaded('linkedIncome') ? $row->linkedIncome : null;
        $arr['linked_income_id'] = $linked && empty($linked->deleted_at) ? (int) $linked->id : null;
        $arr['linked_income_branch_id'] = $linked && empty($linked->deleted_at) ? (int) $linked->branch_id : null;
        $arr['linked_income_category_id'] = $linked && empty($linked->deleted_at) ? (int) $linked->categoris_id : null;
        return $arr;
    }

    private function computeStudentTotals(int $studentId): array
    {
        $student = Students::whereNull('deleted_at')->find($studentId);
        if (!$student) {
            return ['payable_amount' => 0.0, 'total_paid' => 0.0, 'total_due' => 0.0];
        }

        // Match PrintDataController::buildStudentFeeContext (per active/completed enrollment, exact campaign/coupon discount aware)
        $enrollRows = DB::table('student_enrollments')
            ->where('student_id', $studentId)
            ->whereNull('deleted_at')
            ->whereIn('status', ['active', 'completed'])
            ->get(['course_fee', 'discount', 'discount_source', 'campaign_discount_amount', 'coupon_discount_amount']);

        if ($enrollRows->isNotEmpty()) {
            $totalCourseFee = (float) $enrollRows->sum(fn ($r) => (float) ($r->course_fee ?? 0));
            $discountAmount = (float) $enrollRows->sum(fn ($r) => \App\Models\StudentEnrollment::rowDiscountAmount($r));
            $payableAmount = round($totalCourseFee - $discountAmount, 2);
        } else {
            $totalCourseFee = (float) ($student->course_fee ?? 0);
            $discountPct = (float) ($student->discount ?? 0);
            $discountAmount = round($totalCourseFee * ($discountPct / 100), 2);
            $payableAmount = round($totalCourseFee - $discountAmount, 2);
        }

        $totalPaid = (float) FeesTransections::whereNull('deleted_at')
            ->where('student_id', $studentId)
            ->where(function ($q) {
                $q->where('status', 0)->orWhereNull('status');
            })
            ->sum('paidamount');

        return [
            'payable_amount' => $payableAmount,
            'total_paid' => round($totalPaid, 2),
            'total_due' => round($payableAmount - $totalPaid, 2),
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $query = FeesTransections::query()
            ->with([
                'student:id,sname,phone,image',
                'branch:id,bname',
                'linkedIncome:id,linked_fee_id,branch_id,categoris_id,amount,invoiceDate,deleted_at',
            ])
            ->whereNull('deleted_at');

        if ($request->filled('student_id')) {
            $query->where('student_id', (int) $request->get('student_id'));
        }
        if ($request->filled('branch_id')) {
            $query->where('branch_id', (int) $request->get('branch_id'));
        }
        if ($request->filled('paymentType')) {
            $query->where('paymentType', $request->get('paymentType'));
        }
        if ($request->filled('channel')) {
            $query->where('channel', $this->normalizeChannelValue($request->get('channel')));
        }
        if ($request->filled('status')) {
            $query->where('status', $this->normalizeStatusValue($request->get('status')));
        }
        if ($request->filled('from')) {
            $query->whereDate('paiddate', '>=', (string) $request->get('from'));
        }
        if ($request->filled('to')) {
            $query->whereDate('paiddate', '<=', (string) $request->get('to'));
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $strippedInvoice = preg_replace('/^icbd/i', '', $search);
            $query->where(function ($q) use ($search, $strippedInvoice) {
                $q->where('trxID', 'LIKE', '%' . $search . '%')
                    ->orWhere('paymentID', 'LIKE', '%' . $search . '%')
                    ->orWhere('paidremark', 'LIKE', '%' . $search . '%')
                    ->orWhereHas('student', function ($sq) use ($search) {
                        $sq->where('sname', 'LIKE', '%' . $search . '%')
                            ->orWhere('phone', 'LIKE', '%' . $search . '%');
                    });
                if (ctype_digit((string) $strippedInvoice)) {
                    $q->orWhere('id', (int) $strippedInvoice)
                        ->orWhere('student_id', (int) $strippedInvoice);
                }
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 25)));
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        $items = collect($paginator->items())->map(fn (FeesTransections $row) => $this->decorateRow($row))->values();

        return $this->apiSuccess($items, 'Fee Transaction list fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $item = FeesTransections::with([
            'student:id,sname,phone,image',
            'branch:id,bname',
            'linkedIncome:id,linked_fee_id,branch_id,categoris_id,amount,invoiceDate,deleted_at',
        ])->whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError('Fee Transaction not found.', 404);
        }

        $payload = $this->decorateRow($item);
        if (empty($payload['suggested_branch_id'])) {
            $payload['suggested_branch_id'] = app(FeeIncomeSyncService::class)->effectiveBranchForFee($item);
        }

        return $this->apiSuccess($payload, 'Fee Transaction fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate($this->storeRules(), [
            'branch_id.in' => 'Fees can only be collected at Head Office (#1) or Khaserhat Office (#3).',
        ]);

        $sync = app(FeeIncomeSyncService::class);
        $resolvedEnrollmentId = \App\Models\StudentEnrollment::resolveForRecord(
            (int) $validated['student_id'],
            null,
            null,
            !empty($validated['enrollment_id']) ? (int) $validated['enrollment_id'] : null
        );
        $branchId = !empty($validated['branch_id'])
            ? (int) $validated['branch_id']
            : $sync->defaultBranchForStudent((int) $validated['student_id'], $resolvedEnrollmentId);

        $item = new FeesTransections();
        $item->forceFill([
            'user_id' => $validated['user_id'] ?? $request->user()?->id,
            'student_id' => (int) $validated['student_id'],
            'enrollment_id' => $resolvedEnrollmentId,
            'branch_id' => $branchId,
            'paidamount' => (string) ((float) $validated['paidamount']),
            'paymentType' => (string) $validated['paymentType'],
            'paiddate' => (string) $validated['paiddate'],
            'paidremark' => trim((string) ($validated['paidremark'] ?? '')),
            'channel' => $this->normalizeChannelValue($validated['channel'] ?? 1),
            'trxID' => $validated['trxID'] ?? null,
            'paymentID' => $validated['paymentID'] ?? null,
            'status' => $this->normalizeStatusValue($validated['status'] ?? 0),
        ]);
        $item->save();

        $linkedIncome = $sync->syncFee($item, $request->user()?->id);

        $payload = $this->decorateRow($item->fresh(['student:id,sname,phone,image', 'branch:id,bname', 'linkedIncome:id,linked_fee_id,branch_id,categoris_id,amount,invoiceDate,deleted_at']));
        $studentTotals = $this->computeStudentTotals((int) $item->student_id);
        $payload['student_totals'] = $studentTotals;
        $payload['auto_posted_income_id'] = $linkedIncome?->id;

        if ((int) $item->status === 0) {
            $studentForSms = Students::find($item->student_id);
            $pType = (string) $item->paymentType;
            $typeLabel = match ($pType) {
                '2' => 'BTEB রেজিস্ট্রেশন ফি',
                '3' => 'NSDA রেজিস্ট্রেশন ফি',
                default => 'কোর্স ফি',
            };
            $triggerKey = $pType === '1' ? 'fee_collected' : 'reg_fee_collected';
            app(\App\Services\SmsService::class)->sendAuto($triggerKey, $studentForSms?->phone, [
                'name' => (string) ($studentForSms?->sname ?? ''),
                'paid' => number_format((float) $item->paidamount, 2),
                'due' => number_format(max(0, (float) ($studentTotals['total_due'] ?? 0)), 2),
                'invoice' => 'icbd' . $item->id,
                'payment_type' => $typeLabel,
            ]);
        }

        return $this->apiSuccess($payload, 'Fee Transaction created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $item = FeesTransections::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError('Fee Transaction not found.', 404);
        }

        $validated = $request->validate($this->updateRules($id), [
            'branch_id.in' => 'Fees can only be collected at Head Office (#1) or Khaserhat Office (#3).',
        ]);

        $update = [];
        foreach (['user_id', 'student_id', 'paymentType', 'paiddate', 'trxID', 'paymentID'] as $col) {
            if (array_key_exists($col, $validated)) {
                $update[$col] = $validated[$col];
            }
        }
        if (array_key_exists('branch_id', $validated) && !empty($validated['branch_id'])) {
            $update['branch_id'] = (int) $validated['branch_id'];
        }
        if (array_key_exists('paidamount', $validated)) {
            $update['paidamount'] = (string) ((float) $validated['paidamount']);
        }
        if (array_key_exists('paidremark', $validated)) {
            $update['paidremark'] = trim((string) ($validated['paidremark'] ?? ''));
        }
        if (array_key_exists('channel', $validated)) {
            $update['channel'] = $this->normalizeChannelValue($validated['channel']);
        }
        if (array_key_exists('status', $validated)) {
            $update['status'] = $this->normalizeStatusValue($validated['status']);
        }

        $item->forceFill($update)->save();
        $linkedIncome = app(FeeIncomeSyncService::class)->syncFee($item->fresh(), $request->user()?->id);

        $payload = $this->decorateRow($item->fresh(['student:id,sname,phone,image', 'branch:id,bname', 'linkedIncome:id,linked_fee_id,branch_id,categoris_id,amount,invoiceDate,deleted_at']));
        $payload['student_totals'] = $this->computeStudentTotals((int) $item->student_id);
        $payload['auto_posted_income_id'] = $linkedIncome?->id;

        return $this->apiSuccess($payload, 'Fee Transaction updated successfully.');
    }

    public function updateStatus(Request $request, int|string $id): JsonResponse
    {
        $item = FeesTransections::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError('Fee Transaction not found.', 404);
        }

        $sync = app(FeeIncomeSyncService::class);
        $allowed = $sync->allowedCollectionBranches();

        $validated = $request->validate([
            'status' => 'required|max:50',
            'branch_id' => ['nullable', 'integer', Rule::in($allowed)],
        ], [
            'branch_id.in' => 'Fees can only be collected at Head Office (#1) or Khaserhat Office (#3).',
        ]);

        $wasStatus = (int) ($item->status ?? 0);
        $newStatus = $this->normalizeStatusValue($validated['status']);
        $updates = ['status' => $newStatus];
        if (!empty($validated['branch_id'])) {
            $updates['branch_id'] = (int) $validated['branch_id'];
        } elseif ($newStatus === 0 && empty($item->branch_id)) {
            $updates['branch_id'] = $sync->defaultBranchForStudent((int) $item->student_id, $item->enrollment_id ? (int) $item->enrollment_id : null);
        }
        $item->forceFill($updates)->save();

        $linkedIncome = $sync->syncFee($item->fresh(), $request->user()?->id);

        $payload = $this->decorateRow($item->fresh(['student:id,sname,phone,image', 'branch:id,bname', 'linkedIncome:id,linked_fee_id,branch_id,categoris_id,amount,invoiceDate,deleted_at']));
        $studentTotals = $this->computeStudentTotals((int) $item->student_id);
        $payload['student_totals'] = $studentTotals;
        $payload['auto_posted_income_id'] = $linkedIncome?->id;

        if ($wasStatus !== 0 && $newStatus === 0) {
            $studentForSms = Students::find($item->student_id);
            $typeLabel = match ((string) $item->paymentType) {
                '2' => 'BTEB রেজিস্ট্রেশন ফি',
                '3' => 'NSDA রেজিস্ট্রেশন ফি',
                default => 'কোর্স ফি',
            };
            app(\App\Services\SmsService::class)->sendAuto('fee_approved', $studentForSms?->phone, [
                'name' => (string) ($studentForSms?->sname ?? ''),
                'paid' => number_format((float) $item->paidamount, 2),
                'due' => number_format(max(0, (float) ($studentTotals['total_due'] ?? 0)), 2),
                'invoice' => 'icbd' . $item->id,
                'payment_type' => $typeLabel,
            ]);
        }

        return $this->apiSuccess(
            $payload,
            $newStatus === 0 ? 'Fee Transaction approved successfully.' : 'Fee Transaction marked as pending.'
        );
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $item = FeesTransections::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError('Fee Transaction not found.', 404);
        }

        $studentId = (int) $item->student_id;
        $enrollmentId = $item->enrollment_id ? (int) $item->enrollment_id : null;

        $item->deleted_at = now();
        $item->save();

        $removedIncome = app(FeeIncomeSyncService::class)->removeLinkedIncome((int) $item->id);
        $studentTotals = $this->computeStudentTotals($studentId);

        $enrollmentTotals = null;
        if ($enrollmentId) {
            $enr = DB::table('student_enrollments')->where('id', $enrollmentId)->whereNull('deleted_at')->first(['course_fee', 'discount']);
            if ($enr) {
                $f = max(0.0, (float) ($enr->course_fee ?? 0));
                $d = max(0.0, min(100.0, (float) ($enr->discount ?? 0)));
                $enrPayable = round($f - round($f * ($d / 100), 2), 2);
                $enrPaid = (float) FeesTransections::whereNull('deleted_at')
                    ->where('enrollment_id', $enrollmentId)
                    ->where(function ($q) {
                        $q->where('status', 0)->orWhereNull('status');
                    })
                    ->sum('paidamount');
                $enrollmentTotals = [
                    'enrollment_id' => $enrollmentId,
                    'payable_amount' => $enrPayable,
                    'total_paid' => round($enrPaid, 2),
                    'total_due' => round($enrPayable - $enrPaid, 2),
                ];
            }
        }

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess([
            'deleted_fee_id' => (int) $item->id,
            'removed_linked_income' => $removedIncome,
            'student_totals' => $studentTotals,
            'enrollment_totals' => $enrollmentTotals,
        ], 'Fee Transaction deleted successfully.');
    }

    public function studentSummary(Request $request): JsonResponse
    {
        $paidSub = FeesTransections::select('student_id', DB::raw('SUM(paidamount) as total_paid'))
            ->whereNull('deleted_at')
            ->where(function ($q) {
                $q->where('status', 0)->orWhereNull('status');
            })
            ->groupBy('student_id');

        // D3: compute payable strictly from active+completed enrollment snapshots (campaign/coupon exact taka aware)
        $enrollPaySub = DB::table('student_enrollments')
            ->select('student_id', DB::raw("ROUND(SUM(CASE
                WHEN discount_source = 'campaign' THEN GREATEST(0, COALESCE(course_fee,0) - COALESCE(campaign_discount_amount,0))
                WHEN discount_source = 'coupon' THEN GREATEST(0, COALESCE(course_fee,0) - COALESCE(coupon_discount_amount,0))
                ELSE GREATEST(0, COALESCE(course_fee,0) - (COALESCE(course_fee,0) * (COALESCE(discount,0) / 100)))
            END), 2) as enroll_payable"))
            ->whereNull('deleted_at')
            ->whereIn('status', ['active', 'completed'])
            ->groupBy('student_id');

        $payableExpr = 'COALESCE(ep.enroll_payable, ROUND(COALESCE(students.course_fee, 0) - (COALESCE(students.course_fee, 0) * (COALESCE(students.discount, 0) / 100)), 2))';

        $query = Students::query()
            ->leftJoinSub($paidSub, 'fp', 'fp.student_id', '=', 'students.id')
            ->leftJoinSub($enrollPaySub, 'ep', 'ep.student_id', '=', 'students.id')
            ->leftJoin('courses', 'courses.id', '=', 'students.course_id')
            ->leftJoin('batchs', 'batchs.id', '=', 'students.batch_id')
            ->whereNull('students.deleted_at')
            ->select(
                'students.id',
                'students.image',
                'students.sname',
                'students.phone',
                'students.branch_id',
                'students.course_id',
                'students.batch_id',
                'students.course_fee',
                'students.discount',
                DB::raw("{$payableExpr} as balance"),
                DB::raw("{$payableExpr} as payable_amount"),
                'students.IsActive',
                'courses.name as course_name',
                'batchs.batchnum as batch_name',
                DB::raw('COALESCE(fp.total_paid, 0) as total_paid'),
                DB::raw("ROUND(({$payableExpr}) - COALESCE(fp.total_paid, 0), 2) as due_amount")
            );

        if ($search = trim((string) $request->get('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('students.sname', 'LIKE', "%{$search}%")
                    ->orWhere('students.phone', 'LIKE', "%{$search}%")
                    ->orWhere('courses.name', 'LIKE', "%{$search}%")
                    ->orWhere('batchs.batchnum', 'LIKE', "%{$search}%");
                if (ctype_digit($search)) {
                    $q->orWhere('students.id', (int) $search);
                }
            });
        }

        if ($request->filled('branch_id')) {
            $query->where('students.branch_id', $request->get('branch_id'));
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 20)));
        $paginator = $query->orderByDesc('students.id')->paginate($perPage);

        return $this->apiSuccess($paginator->items(), 'Student fee summary fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }
}
