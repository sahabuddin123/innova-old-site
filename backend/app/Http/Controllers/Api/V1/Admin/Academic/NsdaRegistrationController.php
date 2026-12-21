<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Batchs;
use App\Models\Courses;
use App\Models\NsdaCertificate;
use App\Models\NsdaRegistration;
use App\Models\Setting;
use App\Models\Students;
use App\Services\StudentMediaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class NsdaRegistrationController extends BaseAdminCrudController
{
    protected string $model = NsdaRegistration::class;
    protected string $resourceName = 'NSDA Registration';
    protected array $with = [
        'student:id,sname,phone,image,course_id,batch_id',
        'course:id,name,courseduration,coursefee',
        'batch:id,batchnum,startdate,enddate,IsActive',
        'certificate:id,nsda_registration_id,certificate_no,issue_date,result,assessor_name,certificate_image,certificate_receiver,delivery_date,is_active',
        'approver:id,name',
    ];

    protected function buildStatusCounts(): array
    {
        $rows = DB::table('nsda_registrations')
            ->whereNull('deleted_at')
            ->selectRaw('status, COUNT(*) as cnt')
            ->groupBy('status')
            ->pluck('cnt', 'status')
            ->all();

        $approved = (int) ($rows[NsdaRegistration::STATUS_APPROVED] ?? 0);
        $pending = (int) ($rows[NsdaRegistration::STATUS_PENDING] ?? 0);
        $rejected = (int) ($rows[NsdaRegistration::STATUS_REJECTED] ?? 0);

        return [
            'all' => $approved + $pending + $rejected,
            'pending' => $pending,
            'approved' => $approved,
            'rejected' => $rejected,
        ];
    }

    protected function enrichRow(NsdaRegistration $reg, array $paidMap): array
    {
        $arr = $reg->toArray();
        $defaultFee = NsdaRegistration::defaultFee();
        $assignedFee = $reg->reg_fee !== null ? (float) $reg->reg_fee : null;
        $paid = (float) ($paidMap[$reg->student_id] ?? 0);
        $effectiveFee = $assignedFee ?? 0.0;
        $due = $assignedFee !== null ? max(0.0, round($effectiveFee - $paid, 2)) : 0.0;

        $arr['authority'] = 'NSDA';
        $arr['level'] = NsdaRegistration::extractLevel($reg->course?->name);
        $arr['default_fee'] = $defaultFee;
        $arr['reg_paid'] = $paid;
        $arr['reg_due'] = $due;
        $arr['is_free'] = $assignedFee !== null && $assignedFee <= 0;
        $arr['photo_url'] = StudentMediaService::signedNsdaRegFileUrl($reg->id, 'photo', $reg->photo_path);
        $arr['nid_file_url'] = StudentMediaService::signedNsdaRegFileUrl($reg->id, 'nid', $reg->nid_file_path);
        $arr['signature_url'] = StudentMediaService::signedNsdaRegFileUrl($reg->id, 'signature', $reg->signature_path);
        $arr['can_make_certificate'] = (int) $reg->status === NsdaRegistration::STATUS_APPROVED
            && strtolower((string) $reg->assessment_result) === 'competent'
            && !$reg->certificate;
        $arr['status_label'] = match ((int) $reg->status) {
            NsdaRegistration::STATUS_APPROVED => 'Approved',
            NsdaRegistration::STATUS_REJECTED => 'Rejected',
            default => 'Pending',
        };
        if ($reg->certificate) {
            $arr['certificate']['certificate_image_url'] = StudentMediaService::signedNsdaCertImageUrl(
                $reg->certificate->id,
                $reg->certificate->certificate_image
            );
        }

        return $arr;
    }

    public function meta(): JsonResponse
    {
        $courses = Courses::whereNull('deleted_at')
            ->whereIn('id', NsdaRegistration::LEVEL_COURSE_IDS)
            ->orderBy('id')
            ->get(['id', 'name', 'courseduration', 'coursefee', 'Discount'])
            ->map(function ($c) {
                $arr = $c->toArray();
                $arr['level'] = NsdaRegistration::extractLevel($c->name);
                return $arr;
            })
            ->values();

        $batches = Batchs::whereNull('deleted_at')
            ->whereIn('IsActive', [1, 2])
            ->orderByDesc('id')
            ->get(['id', 'batchnum', 'startdate', 'enddate', 'IsActive'])
            ->unique(fn ($b) => strtoupper(trim((string) ($b->batchnum ?? ''))))
            ->values();

        return $this->apiSuccess([
            'courses' => $courses,
            'batches' => $batches,
            'nsda_reg_fee_default' => NsdaRegistration::defaultFee(),
            'bteb_reg_fee_default' => (float) (Setting::where('key', 'bteb_reg_fee_default')->value('value') ?: 1500),
            'assessors' => $this->distinctAssessors(),
        ], 'NSDA metadata fetched.');
    }

    protected function distinctAssessors(): array
    {
        $a = DB::table('nsda_registrations')
            ->whereNull('deleted_at')
            ->whereNotNull('assessor_name')
            ->where('assessor_name', '!=', '')
            ->distinct()
            ->pluck('assessor_name');
        $b = DB::table('nsda_certificates')
            ->whereNull('deleted_at')
            ->whereNotNull('assessor_name')
            ->where('assessor_name', '!=', '')
            ->distinct()
            ->pluck('assessor_name');

        return $a->merge($b)
            ->map(fn ($v) => trim((string) $v))
            ->filter()
            ->unique(fn ($v) => strtolower($v))
            ->sort()
            ->values()
            ->all();
    }

    public function assessors(): JsonResponse
    {
        return $this->apiSuccess($this->distinctAssessors(), 'Assessor autocomplete list fetched.');
    }

    public function index(Request $request): JsonResponse
    {
        $query = NsdaRegistration::query()->with($this->with)->whereNull('deleted_at');

        if ($request->filled('status')) {
            $s = strtolower(trim((string) $request->get('status')));
            $statusCode = match ($s) {
                '1', 'approved' => NsdaRegistration::STATUS_APPROVED,
                '2', 'pending' => NsdaRegistration::STATUS_PENDING,
                '3', 'rejected' => NsdaRegistration::STATUS_REJECTED,
                default => null,
            };
            if ($statusCode !== null) {
                $query->where('status', $statusCode);
            }
        }

        foreach (['course_id', 'batch_id', 'student_id'] as $col) {
            if ($request->filled($col)) {
                $query->where($col, (int) $request->get($col));
            }
        }

        if ($request->filled('assessment_result')) {
            $query->where('assessment_result', strtolower(trim((string) $request->get('assessment_result'))));
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $like = '%' . $search . '%';
                $q->where('trainee_name_en', 'LIKE', $like)
                    ->orWhere('trainee_name_bn', 'LIKE', $like)
                    ->orWhere('contact_number', 'LIKE', $like)
                    ->orWhere('identification_no', 'LIKE', $like)
                    ->orWhereHas('student', function ($sq) use ($like, $search) {
                        $sq->where('sname', 'LIKE', $like)->orWhere('phone', 'LIKE', $like);
                        if (ctype_digit($search)) {
                            $sq->orWhere('id', (int) $search);
                        }
                    })
                    ->orWhereHas('course', fn ($cq) => $cq->where('name', 'LIKE', $like))
                    ->orWhereHas('batch', fn ($bq) => $bq->where('batchnum', 'LIKE', $like));
            });
        }

        $perPage = max(1, min(200, (int) $request->get('per_page', 25)));
        $paginator = $query->orderByDesc('id')->paginate($perPage);
        $items = collect($paginator->items());

        $studentIds = $items->pluck('student_id')->filter()->unique()->values()->all();
        $paidMap = [];
        if (!empty($studentIds)) {
            $paidMap = DB::table('fees_transections')
                ->select('student_id', DB::raw('SUM(paidamount) as total_paid'))
                ->whereNull('deleted_at')
                ->whereIn('student_id', $studentIds)
                ->where('paymentType', 3)
                ->where(fn ($q) => $q->where('status', 0)->orWhereNull('status'))
                ->groupBy('student_id')
                ->pluck('total_paid', 'student_id')
                ->all();
        }

        $enriched = $items->map(fn (NsdaRegistration $r) => $this->enrichRow($r, $paidMap))->values();

        return $this->apiSuccess($enriched, 'NSDA registrations fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'status_counts' => $this->buildStatusCounts(),
            'nsda_reg_fee_default' => NsdaRegistration::defaultFee(),
        ]);
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $reg = NsdaRegistration::with($this->with)->whereNull('deleted_at')->find($id);
        if (!$reg) {
            return $this->apiError('NSDA registration not found.', 404);
        }

        $paid = (float) DB::table('fees_transections')
            ->whereNull('deleted_at')
            ->where('student_id', $reg->student_id)
            ->where('paymentType', 3)
            ->where(fn ($q) => $q->where('status', 0)->orWhereNull('status'))
            ->sum('paidamount');

        $data = $this->enrichRow($reg, [$reg->student_id => $paid]);
        $data['assessors'] = $this->distinctAssessors();

        return $this->apiSuccess($data, 'NSDA registration fetched.');
    }

    protected function storeRules(): array
    {
        return $this->validationRules(true);
    }

    protected function validationRules(bool $isCreate = true): array
    {
        return [
            'student_id' => ($isCreate ? 'required' : 'sometimes|required') . '|integer|exists:students,id',
            'course_id' => ['required', 'integer', Rule::in(NsdaRegistration::LEVEL_COURSE_IDS)],
            'batch_id' => 'nullable|integer|exists:batchs,id',
            'enrollment_date' => 'required|date',
            'trainee_name_en' => 'required|string|max:150',
            'trainee_name_bn' => 'required|string|max:150',
            'dob' => 'required|date',
            'identification_type' => 'required|string|max:50',
            'identification_no' => 'nullable|string|max:100',
            'sex' => 'required|string|max:20',
            'pwd' => 'required|string|max:10',
            'contact_number' => 'required|string|max:30',
            'email' => 'nullable|email|max:150',
            'photo_file' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:3072',
            'nid_file' => 'nullable|file|mimes:jpg,jpeg,png,webp,pdf|max:3072',
            'signature_file' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:3072',
            'perm_division' => 'required|string|max:100',
            'perm_district' => 'required|string|max:100',
            'perm_upazila' => 'required|string|max:100',
            'perm_address' => 'required|string|max:500',
            'area_type' => 'required|string|max:30',
            'pres_division' => 'required|string|max:100',
            'pres_district' => 'required|string|max:100',
            'pres_upazila' => 'required|string|max:100',
            'pres_address' => 'required|string|max:500',
            'religion' => 'required|string|max:50',
            'ethnicity' => 'required|string|max:50',
            'education' => 'required|string|max:100',
            'marital_status' => 'required|string|max:50',
            'father_name_en' => 'required|string|max:150',
            'father_name_bn' => 'required|string|max:150',
            'mother_name_en' => 'required|string|max:150',
            'mother_name_bn' => 'required|string|max:150',
            'emergency_contact' => 'nullable|string|max:30',
            'household_members' => 'nullable|integer|min:1',
            'income_source' => 'nullable|string|max:150',
            'monthly_household_income' => 'nullable|numeric|min:0',
            'income_per_person_day' => 'nullable|numeric|min:0',
            'has_bank_account' => 'nullable|string|max:10',
            'past_skills_training' => 'required|string|max:10',
            'employment_status_before' => 'required|string|max:80',
            'monthly_cash_income' => 'required|numeric|min:0',
            'referral_source' => 'nullable|string|max:100',
            'reg_fee' => 'nullable|numeric|min:0|max:100000',
            'fee_override_reason' => 'nullable|string|max:255',
        ];
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate($this->validationRules(true));

        $data = collect($validated)->except(['photo_file', 'nid_file', 'signature_file'])->toArray();
        if ($request->hasFile('photo_file')) {
            $data['photo_path'] = StudentMediaService::storePrivateNsdaFile($request->file('photo_file'), 'nsda', false, 'photo', 3145728, 'photo_file');
        }
        if ($request->hasFile('nid_file')) {
            $data['nid_file_path'] = StudentMediaService::storePrivateNsdaFile($request->file('nid_file'), 'nsda', true, 'nid', 3145728, 'nid_file');
        }
        if ($request->hasFile('signature_file')) {
            $data['signature_path'] = StudentMediaService::storePrivateNsdaFile($request->file('signature_file'), 'nsda', false, 'sig', 3145728, 'signature_file');
        }

        $data['status'] = NsdaRegistration::STATUS_PENDING;
        foreach (['trainee_name_en', 'trainee_name_bn', 'perm_division', 'perm_district', 'perm_upazila', 'perm_address', 'pres_division', 'pres_district', 'pres_upazila', 'pres_address', 'father_name_en', 'father_name_bn', 'mother_name_en', 'mother_name_bn'] as $k) {
            if (isset($data[$k])) {
                $data[$k] = trim(strip_tags((string) $data[$k]));
            }
        }
        if (empty($data['income_per_person_day']) && !empty($data['monthly_household_income']) && !empty($data['household_members'])) {
            $data['income_per_person_day'] = round((float) $data['monthly_household_income'] / (int) $data['household_members'] / 30, 2);
        }

        $reg = new NsdaRegistration();
        $data['enrollment_id'] = \App\Models\StudentEnrollment::resolveForRecord(
            (int) $data['student_id'],
            !empty($data['course_id']) ? (int) $data['course_id'] : null,
            !empty($data['batch_id']) ? (int) $data['batch_id'] : null,
            !empty($data['enrollment_id']) ? (int) $data['enrollment_id'] : null
        );
        $reg->forceFill($data);
        $reg->save();

        Students::where('id', $reg->student_id)->update(['IsRegister' => 2]);
        Cache::forget('home_page_data_v1');

        return $this->show($request, $reg->id)->setStatusCode(201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $reg = NsdaRegistration::whereNull('deleted_at')->find($id);
        if (!$reg) {
            return $this->apiError('NSDA registration not found.', 404);
        }

        $validated = $request->validate($this->validationRules(false));
        $data = collect($validated)->except(['photo_file', 'nid_file', 'signature_file'])->toArray();

        $defaultFee = NsdaRegistration::defaultFee();
        if (array_key_exists('reg_fee', $data) && $data['reg_fee'] !== null && $data['reg_fee'] !== '') {
            $newFee = round((float) $data['reg_fee'], 2);
            $reason = trim(strip_tags((string) ($data['fee_override_reason'] ?? $reg->fee_override_reason ?? '')));
            if (abs($newFee - $defaultFee) > 0.009 && mb_strlen($reason) < 5) {
                return $this->apiError(
                    'Provide an explicit reason (min 5 characters) when setting a fee different from default (৳' . number_format($defaultFee, 0) . ') or Free.',
                    422,
                    ['fee_override_reason' => ['Override reason (min 5 chars) is required when fee differs from default or is Free.']]
                );
            }
            $data['fee_override_reason'] = $reason !== '' ? $reason : null;
        }

        if ($request->hasFile('photo_file')) {
            $data['photo_path'] = StudentMediaService::storePrivateNsdaFile($request->file('photo_file'), 'nsda', false, 'photo', 3145728, 'photo_file');
        }
        if ($request->hasFile('nid_file')) {
            $data['nid_file_path'] = StudentMediaService::storePrivateNsdaFile($request->file('nid_file'), 'nsda', true, 'nid', 3145728, 'nid_file');
        }
        if ($request->hasFile('signature_file')) {
            $data['signature_path'] = StudentMediaService::storePrivateNsdaFile($request->file('signature_file'), 'nsda', false, 'sig', 3145728, 'signature_file');
        }

        $reg->forceFill($data);
        $reg->save();

        return $this->show($request, $reg->id);
    }

    public function approve(Request $request, int|string $id): JsonResponse
    {
        $reg = NsdaRegistration::whereNull('deleted_at')->find($id);
        if (!$reg) {
            return $this->apiError('NSDA registration not found.', 404);
        }

        $defaultFee = NsdaRegistration::defaultFee();
        $validated = $request->validate([
            'reg_fee' => 'nullable|numeric|min:0|max:100000',
            'fee_override_reason' => 'nullable|string|max:255',
        ]);

        $assignedFee = array_key_exists('reg_fee', $validated) && $validated['reg_fee'] !== null && $validated['reg_fee'] !== ''
            ? round((float) $validated['reg_fee'], 2)
            : $defaultFee;
        $reason = trim(strip_tags((string) ($validated['fee_override_reason'] ?? '')));

        if (abs($assignedFee - $defaultFee) > 0.009 && mb_strlen($reason) < 5) {
            return $this->apiError(
                'Provide a reason (min 5 characters) when setting an NSDA fee other than default (৳' . number_format($defaultFee, 0) . ') or Free.',
                422,
                ['fee_override_reason' => ['Override reason (min 5 chars) is required when fee differs from default or is Free (৳0).']]
            );
        }

        $reg->status = NsdaRegistration::STATUS_APPROVED;
        $reg->reg_fee = $assignedFee;
        $reg->fee_override_reason = $reason !== '' ? $reason : null;
        $reg->rejection_reason = null;
        $reg->approved_by = $request->user()?->id;
        $reg->approved_at = now();
        $reg->save();

        return $this->show($request, $reg->id);
    }

    public function reject(Request $request, int|string $id): JsonResponse
    {
        $reg = NsdaRegistration::whereNull('deleted_at')->find($id);
        if (!$reg) {
            return $this->apiError('NSDA registration not found.', 404);
        }

        $validated = $request->validate([
            'rejection_reason' => 'required|string|min:5|max:1000',
        ]);

        $reg->status = NsdaRegistration::STATUS_REJECTED;
        $reg->rejection_reason = trim(strip_tags($validated['rejection_reason']));
        $reg->save();

        return $this->show($request, $reg->id);
    }

    public function saveResult(Request $request, int|string $id): JsonResponse
    {
        $reg = NsdaRegistration::whereNull('deleted_at')->find($id);
        if (!$reg) {
            return $this->apiError('NSDA registration not found.', 404);
        }
        if ((int) $reg->status !== NsdaRegistration::STATUS_APPROVED) {
            return $this->apiError('Assessment result can only be recorded for an Approved NSDA registration.', 422);
        }

        $validated = $request->validate([
            'assessment_result' => 'required|in:competent,not_yet_competent',
            'assessor_name' => 'required|string|max:150',
            'assessment_date' => 'required|date',
        ]);

        $reg->assessment_result = $validated['assessment_result'];
        $reg->assessor_name = trim(strip_tags($validated['assessor_name']));
        $reg->assessment_date = $validated['assessment_date'];
        $reg->save();

        return $this->show($request, $reg->id);
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $reg = NsdaRegistration::whereNull('deleted_at')->find($id);
        if (!$reg) {
            return $this->apiError('NSDA registration not found.', 404);
        }
        $reg->delete();

        return $this->apiSuccess(null, 'NSDA registration deleted.', 200, [
            'status_counts' => $this->buildStatusCounts(),
        ]);
    }
}
