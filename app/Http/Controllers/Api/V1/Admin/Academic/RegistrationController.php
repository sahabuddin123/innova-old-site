<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Certificates;
use App\Models\Registration;
use App\Models\Students;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class RegistrationController extends BaseAdminCrudController
{
    protected string $model = Registration::class;
    protected string $resourceName = 'Registration';
    protected array $with = [
        'StudentsInfo',
        'StudentsInfo.StudentsCourses:id,name',
        'StudentsInfo.StudentsBatchs:id,batchnum',
        'StudentsSessions',
    ];
    protected array $searchColumns = ['ExamRoll', 'ExamReg', 'ExamName'];

    public function index(Request $request): JsonResponse
    {
        $query = Registration::query()
            ->with($this->with)
            ->whereNull('deleted_at')
            ->where(function ($q) {
                $q->whereNull('ExamBoard')->orWhere('ExamBoard', '!=', 'NSDA');
            });

        foreach (['session_id', 'student_id', 'IsActive'] as $col) {
            if ($request->filled($col)) {
                $query->where($col, $request->get($col));
            }
        }

        // Unpaid reg-fee filter (?unpaid=1)
        if ($request->boolean('unpaid')) {
            $paidSub = \Illuminate\Support\Facades\DB::table('fees_transections')
                ->select('student_id', \Illuminate\Support\Facades\DB::raw('SUM(paidamount) as total_paid'))
                ->whereNull('deleted_at')
                ->where('paymentType', 2)
                ->where(function ($q) {
                    $q->where('status', 0)->orWhereNull('status');
                })
                ->groupBy('student_id');

            $query->leftJoinSub($paidSub, 'reg_fp', 'reg_fp.student_id', '=', 'registrations.student_id')
                ->whereRaw('COALESCE(registrations.balance, 0) > COALESCE(reg_fp.total_paid, 0)')
                ->select('registrations.*');
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $like = '%' . $search . '%';
                $q->where('ExamRoll', 'LIKE', $like)
                    ->orWhere('ExamReg', 'LIKE', $like)
                    ->orWhere('ExamName', 'LIKE', $like)
                    ->orWhereHas('StudentsInfo', function ($sq) use ($like, $search) {
                        $sq->where('sname', 'LIKE', $like)
                            ->orWhere('phone', 'LIKE', $like);
                        if (ctype_digit($search)) {
                            $sq->orWhere('id', (int) $search);
                        }
                    });
            });
        }

        $perPage = max(1, min(200, (int) $request->get('per_page', 25)));
        $paginator = $query->orderByDesc('id')->paginate($perPage);
        $items = collect($paginator->items());

        $studentIds = $items->pluck('student_id')->filter()->unique()->values()->all();
        $certMap = [];
        $regPaidMap = [];
        if (!empty($studentIds)) {
            $certs = Certificates::whereNull('deleted_at')
                ->whereIn('student_id', $studentIds)
                ->orderByDesc('id')
                ->get(['id', 'student_id', 'session_id', 'regNo', 'cno']);
            foreach ($certs as $c) {
                $key = $c->student_id . ':' . $c->session_id;
                if (!isset($certMap[$key])) {
                    $certMap[$key] = $c;
                }
            }
            $regPaidMap = \Illuminate\Support\Facades\DB::table('fees_transections')
                ->select('student_id', \Illuminate\Support\Facades\DB::raw('SUM(paidamount) as total_paid'))
                ->whereNull('deleted_at')
                ->whereIn('student_id', $studentIds)
                ->where('paymentType', 2)
                ->where(function ($q) {
                    $q->where('status', 0)->orWhereNull('status');
                })
                ->groupBy('student_id')
                ->pluck('total_paid', 'student_id')
                ->all();
        }

        $enriched = $items->map(function (Registration $reg) use ($certMap, $regPaidMap) {
            $arr = $reg->toArray();
            $key = $reg->student_id . ':' . $reg->session_id;
            $existing = $certMap[$key] ?? null;
            $regPaid = (float) ($regPaidMap[$reg->student_id] ?? 0);
            $regDue = max(0.0, round((float) ($reg->balance ?? 0) - $regPaid, 2));
            $arr['has_bteb_certificate'] = $existing !== null;
            $arr['bteb_certificate_id'] = $existing?->id;
            $arr['bteb_certificate_no'] = $existing?->cno ?: $existing?->regNo;
            $arr['reg_paid'] = $regPaid;
            $arr['reg_due'] = $regDue;
            $arr['unified_status'] = \App\Http\Controllers\Api\V1\UserPortalController::computeRegistrationUnifiedState($reg, $regDue);
            return $arr;
        })->values();

        return $this->apiSuccess($enriched, $this->resourceName . ' list fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    /**
     * Explicit approve endpoint enforcing the single P5 rule:
     * Block by default if reg fee is unpaid unless fee_override_reason (>=5 chars) is provided.
     */
    public function approve(Request $request, int|string $id): JsonResponse
    {
        $item = Registration::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $validated = $request->validate([
            'balance' => 'nullable|numeric|min:0|max:100000',
            'fee_override_reason' => 'nullable|string|max:255',
        ]);

        $overrideReason = trim(strip_tags((string) ($validated['fee_override_reason'] ?? '')));
        $defaultFee = (float) (\App\Models\Setting::where('key', 'bteb_reg_fee_default')->value('value') ?: 1500);
        $targetBalance = array_key_exists('balance', $validated) && $validated['balance'] !== null && $validated['balance'] !== ''
            ? round((float) $validated['balance'], 2)
            : (float) ($item->balance ?? $defaultFee);

        // If admin changes fee to a different amount or Free (0), require explicit reason
        $balanceChanged = abs($targetBalance - (float) ($item->balance ?? 0)) > 0.009;
        if (($balanceChanged || ($targetBalance <= 0 && array_key_exists('balance', $validated))) && mb_strlen($overrideReason) < 5) {
            return $this->apiError(
                'Provide an explicit reason (at least 5 characters) when overriding the BTEB registration fee (including Free / ৳0).',
                422,
                ['fee_override_reason' => ['Override reason (min 5 chars) is required when changing fee or setting Free.']]
            );
        }

        if ($err = $this->assertUnpaidFeeOverrideIfNeeded((int) $item->student_id, $targetBalance, 1, $overrideReason)) {
            return $err;
        }

        $item->balance = (string) $targetBalance;
        $item->IsActive = 1;
        if ($overrideReason !== '') {
            $item->fee_override_reason = $overrideReason;
        }
        $item->save();
        Cache::forget('home_page_data_v1');

        return $this->show($request, $item->id);
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $item = Registration::with($this->with)->whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $existingCert = Certificates::whereNull('deleted_at')
            ->where('student_id', $item->student_id)
            ->where('session_id', $item->session_id)
            ->orderByDesc('id')
            ->first(['id', 'student_id', 'session_id', 'regNo', 'cno', 'Result', 'IsActive']);

        $regPaid = (float) \Illuminate\Support\Facades\DB::table('fees_transections')
            ->whereNull('deleted_at')
            ->where('student_id', $item->student_id)
            ->where('paymentType', 2)
            ->where(function ($q) {
                $q->where('status', 0)->orWhereNull('status');
            })
            ->sum('paidamount');
        $regDue = max(0.0, round((float) ($item->balance ?? 0) - $regPaid, 2));

        $arr = $item->toArray();
        $arr['has_bteb_certificate'] = $existingCert !== null;
        $arr['bteb_certificate_id'] = $existingCert?->id;
        $arr['bteb_certificate'] = $existingCert;
        $arr['reg_paid'] = $regPaid;
        $arr['reg_due'] = $regDue;
        $arr['unified_status'] = \App\Http\Controllers\Api\V1\UserPortalController::computeRegistrationUnifiedState($item, $regDue);

        return $this->apiSuccess($arr, $this->resourceName . ' fetched.');
    }

    private function assertUnpaidFeeOverrideIfNeeded(int $studentId, float $balance, int $targetIsActive, ?string $overrideReason): ?JsonResponse
    {
        if ($targetIsActive !== 1 || $balance <= 0) {
            return null;
        }
        $regPaid = (float) \Illuminate\Support\Facades\DB::table('fees_transections')
            ->whereNull('deleted_at')
            ->where('student_id', $studentId)
            ->where('paymentType', 2)
            ->where(function ($q) {
                $q->where('status', 0)->orWhereNull('status');
            })
            ->sum('paidamount');
        $regDue = max(0.0, round($balance - $regPaid, 2));

        if ($regDue > 0 && mb_strlen(trim((string) $overrideReason)) < 5) {
            return $this->apiError(
                'Cannot approve registration while registration fee due (৳' . number_format($regDue, 0) . ') is unpaid. Provide an explicit fee_override_reason (at least 5 characters) to override.',
                422,
                [
                    'fee_override_reason' => ['Explicit override reason (min 5 chars) is required when approving an unpaid registration (Due: ৳' . number_format($regDue, 0) . ').'],
                ]
            );
        }
        return null;
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate($this->storeRules());

        $targetActive = (int) ($validated['IsActive'] ?? 2);
        $targetBalance = (float) ($validated['balance'] ?? 0);
        if ($err = $this->assertUnpaidFeeOverrideIfNeeded((int) $validated['student_id'], $targetBalance, $targetActive, $validated['fee_override_reason'] ?? null)) {
            return $err;
        }

        $item = new Registration();
        $validated['enrollment_id'] = \App\Models\StudentEnrollment::resolveForRecord(
            (int) $validated['student_id'],
            null,
            null,
            !empty($validated['enrollment_id']) ? (int) $validated['enrollment_id'] : null
        );
        $item->forceFill($validated);
        $item->save();

        if (!empty($item->student_id)) {
            Students::where('id', $item->student_id)->update(['IsRegister' => 2]);
        }

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($item->fresh($this->with), $this->resourceName . ' created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $item = Registration::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $validated = $request->validate($this->updateRules($id));

        $studentId = (int) ($validated['student_id'] ?? $item->student_id);
        $balance = array_key_exists('balance', $validated) ? (float) $validated['balance'] : (float) ($item->balance ?? 0);
        $targetActive = array_key_exists('IsActive', $validated) ? (int) $validated['IsActive'] : (int) ($item->IsActive ?? 2);
        $overrideReason = array_key_exists('fee_override_reason', $validated)
            ? $validated['fee_override_reason']
            : ($item->fee_override_reason ?? null);

        // Enforce explicit override reason whenever admin approves or sets IsActive=1 with unpaid reg fee
        if ($targetActive === 1 && ($request->filled('IsActive') || $request->filled('balance'))) {
            if ($err = $this->assertUnpaidFeeOverrideIfNeeded($studentId, $balance, $targetActive, $overrideReason)) {
                return $err;
            }
        }

        $item->forceFill($validated);
        $item->save();
        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($item->fresh($this->with), $this->resourceName . ' updated successfully.');
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $item = Registration::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        if (!empty($item->student_id)) {
            Students::where('id', $item->student_id)->update(['IsRegister' => 1]);
        }

        $item->deleted_at = now();
        $item->save();
        Cache::forget('home_page_data_v1');

        return $this->apiSuccess(null, $this->resourceName . ' deleted successfully.');
    }

    protected function storeRules(): array
    {
        return [
            'student_id' => 'required|integer',
            'enrollment_id' => 'nullable|integer|exists:student_enrollments,id',
            'session_id' => 'required|integer',
            'ExamName' => 'required|string|max:150',
            'ExamBoard' => 'required|string|max:150',
            'ExamSession' => 'required|string|max:100',
            'ExamRoll' => 'required|string|max:100',
            'ExamReg' => 'nullable|string|max:100',
            'PassYear' => 'required|string|max:20',
            'Result' => 'nullable|string|max:50',
            'balance' => 'nullable|numeric|min:0',
            'IsActive' => 'nullable|integer',
            'fee_override_reason' => 'nullable|string|max:255',
            'regDate' => 'nullable|string|max:50',
        ];
    }

    protected function updateRules(int|string $id): array
    {
        return [
            'student_id' => 'sometimes|required|integer',
            'session_id' => 'sometimes|required|integer',
            'ExamName' => 'sometimes|required|string|max:150',
            'ExamBoard' => 'sometimes|required|string|max:150',
            'ExamSession' => 'sometimes|required|string|max:100',
            'ExamRoll' => 'sometimes|required|string|max:100',
            'ExamReg' => 'nullable|string|max:100',
            'PassYear' => 'sometimes|required|string|max:20',
            'Result' => 'nullable|string|max:50',
            'balance' => 'nullable|numeric|min:0',
            'IsActive' => 'nullable|integer',
            'fee_override_reason' => 'nullable|string|max:255',
            'regDate' => 'nullable|string|max:50',
        ];
    }
}
