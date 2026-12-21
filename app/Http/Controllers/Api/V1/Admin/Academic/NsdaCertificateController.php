<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\NsdaCertificate;
use App\Models\NsdaRegistration;
use App\Services\StudentMediaService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class NsdaCertificateController extends BaseAdminCrudController
{
    public const STATUS_DELIVERED = NsdaCertificate::STATUS_DELIVERED;
    public const STATUS_WAITING = NsdaCertificate::STATUS_WAITING;
    public const STATUS_PRINTING_QUEUE = NsdaCertificate::STATUS_PRINTING_QUEUE;
    public const STATUS_CANCELLED = NsdaCertificate::STATUS_CANCELLED;

    protected string $model = NsdaCertificate::class;
    protected string $resourceName = 'NSDA Certificate';
    protected array $with = [
        'registration',
        'student:id,sname,phone,image',
        'course:id,name,courseduration',
        'batch:id,batchnum,startdate,enddate',
    ];

    protected function buildStatusCounts(): array
    {
        $rows = DB::table('nsda_certificates')
            ->whereNull('deleted_at')
            ->selectRaw('is_active, COUNT(*) as cnt')
            ->groupBy('is_active')
            ->pluck('cnt', 'is_active')
            ->all();

        $delivered = (int) ($rows[self::STATUS_DELIVERED] ?? 0);
        $waiting = (int) ($rows[self::STATUS_WAITING] ?? 0);
        $printingQueue = (int) ($rows[self::STATUS_PRINTING_QUEUE] ?? 0);
        $cancelled = (int) ($rows[self::STATUS_CANCELLED] ?? 0);

        return [
            'all' => $delivered + $waiting + $printingQueue + $cancelled,
            'printing_queue' => $printingQueue,
            'waiting' => $waiting,
            'delivered' => $delivered,
            'cancelled' => $cancelled,
        ];
    }

    protected function enrich(NsdaCertificate $cert): array
    {
        $arr = $cert->toArray();
        $arr['authority'] = 'NSDA';
        $arr['level'] = NsdaRegistration::extractLevel($cert->course?->name);
        $arr['certificate_image_url'] = StudentMediaService::signedNsdaCertImageUrl($cert->id, $cert->certificate_image);
        $arr['status_label'] = match ((int) $cert->is_active) {
            self::STATUS_DELIVERED => 'Delivered',
            self::STATUS_WAITING => 'Waiting',
            self::STATUS_CANCELLED => 'Cancelled',
            default => 'Printing Queue',
        };
        return $arr;
    }

    protected function normalizeStatus(mixed $raw): ?int
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        return match (strtolower(trim((string) $raw))) {
            '1', 'delivered' => self::STATUS_DELIVERED,
            '2', 'waiting' => self::STATUS_WAITING,
            '3', 'printing_queue', 'printing-queue', 'printing' => self::STATUS_PRINTING_QUEUE,
            '4', 'cancelled', 'canceled' => self::STATUS_CANCELLED,
            default => null,
        };
    }

    protected function validateDeliveredRequirements(int $status, ?string $certNo, ?string $receiver, ?string $deliveryDate): void
    {
        if ($status !== self::STATUS_DELIVERED) {
            return;
        }
        $errors = [];
        if (trim((string) $certNo) === '') {
            $errors['certificate_no'] = ['NSDA official Certificate No is required before marking as Delivered.'];
        }
        if (trim((string) $receiver) === '') {
            $errors['certificate_receiver'] = ['Receiver name is required when marking as Delivered.'];
        }
        if (trim((string) $deliveryDate) === '') {
            $errors['delivery_date'] = ['Delivery date is required when marking as Delivered.'];
        }
        if (!empty($errors)) {
            throw ValidationException::withMessages($errors);
        }
    }

    public function index(Request $request): JsonResponse
    {
        $query = NsdaCertificate::query()->with($this->with)->whereNull('deleted_at');

        $statusFilter = $this->normalizeStatus(
            $request->has('is_active') ? $request->get('is_active') : $request->get('status')
        );
        if ($statusFilter !== null) {
            $query->where('is_active', $statusFilter);
        }

        foreach (['course_id', 'batch_id', 'student_id', 'nsda_registration_id'] as $col) {
            if ($request->filled($col)) {
                $query->where($col, (int) $request->get($col));
            }
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $like = '%' . $search . '%';
                $q->where('certificate_no', 'LIKE', $like)
                    ->orWhere('certificate_receiver', 'LIKE', $like)
                    ->orWhere('assessor_name', 'LIKE', $like)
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
        $items = collect($paginator->items())->map(fn (NsdaCertificate $c) => $this->enrich($c))->values();

        return $this->apiSuccess($items, 'NSDA certificates fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'status_counts' => $this->buildStatusCounts(),
        ]);
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $cert = NsdaCertificate::with($this->with)->whereNull('deleted_at')->find($id);
        if (!$cert) {
            return $this->apiError('NSDA certificate not found.', 404);
        }
        return $this->apiSuccess($this->enrich($cert), 'NSDA certificate fetched.');
    }

    protected function storeRules(): array
    {
        return [
            'nsda_registration_id' => 'required|integer|exists:nsda_registrations,id',
            'certificate_no' => 'nullable|string|max:100',
            'issue_date' => 'nullable|date',
            'result' => 'nullable|string|max:50',
            'assessor_name' => 'nullable|string|max:150',
            'certificate_image' => 'nullable|file|mimes:jpg,jpeg,png,webp,pdf|max:5120',
            'certificate_receiver' => 'nullable|string|max:150',
            'delivery_date' => 'nullable|date',
            'is_active' => 'nullable|integer|in:1,2,3,4',
        ];
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nsda_registration_id' => 'required|integer|exists:nsda_registrations,id',
            'certificate_no' => [
                'nullable', 'string', 'max:100',
                Rule::unique('nsda_certificates', 'certificate_no')->whereNull('deleted_at'),
            ],
            'issue_date' => 'nullable|date',
            'result' => 'nullable|string|max:50',
            'assessor_name' => 'nullable|string|max:150',
            'certificate_image' => 'nullable|file|mimes:jpg,jpeg,png,webp,pdf|max:5120',
            'certificate_receiver' => 'nullable|string|max:150',
            'delivery_date' => 'nullable|date',
            'is_active' => 'nullable|integer|in:1,2,3,4',
        ]);

        $reg = NsdaRegistration::whereNull('deleted_at')->find((int) $validated['nsda_registration_id']);
        if (!$reg) {
            return $this->apiError('NSDA registration not found.', 404);
        }
        if ((int) $reg->status !== NsdaRegistration::STATUS_APPROVED) {
            return $this->apiError('Only Approved NSDA registrations can receive a certificate.', 422);
        }
        if (strtolower((string) $reg->assessment_result) !== 'competent') {
            return $this->apiError('Assessment result must be Competent before issuing an NSDA certificate.', 422);
        }

        $exists = NsdaCertificate::whereNull('deleted_at')
            ->where('nsda_registration_id', $reg->id)
            ->exists();
        if ($exists) {
            return $this->apiError('An NSDA certificate already exists for this registration.', 422);
        }

        $status = (int) ($validated['is_active'] ?? self::STATUS_PRINTING_QUEUE);
        $certNo = isset($validated['certificate_no']) && trim((string) $validated['certificate_no']) !== ''
            ? trim((string) $validated['certificate_no'])
            : null;
        $receiver = isset($validated['certificate_receiver']) && trim((string) $validated['certificate_receiver']) !== ''
            ? trim((string) $validated['certificate_receiver'])
            : null;
        $deliveryDate = !empty($validated['delivery_date']) ? Carbon::parse($validated['delivery_date'])->format('Y-m-d') : null;

        $this->validateDeliveredRequirements($status, $certNo, $receiver, $deliveryDate);

        $imagePath = null;
        if ($request->hasFile('certificate_image')) {
            $imagePath = StudentMediaService::storePrivateNsdaFile(
                $request->file('certificate_image'),
                'nsda-certificates',
                true,
                'nsda_cert',
                5242880,
                'certificate_image'
            );
        }

        $cert = new NsdaCertificate();
        $cert->forceFill([
            'nsda_registration_id' => $reg->id,
            'student_id' => $reg->student_id,
            'course_id' => $reg->course_id,
            'batch_id' => $reg->batch_id,
            'certificate_no' => $certNo,
            'issue_date' => !empty($validated['issue_date']) ? Carbon::parse($validated['issue_date'])->format('Y-m-d') : date('Y-m-d'),
            'result' => trim((string) ($validated['result'] ?? 'Competent')) ?: 'Competent',
            'assessor_name' => trim((string) ($validated['assessor_name'] ?? $reg->assessor_name ?? '')) ?: null,
            'certificate_image' => $imagePath,
            'certificate_receiver' => $receiver,
            'delivery_date' => $deliveryDate,
            'is_active' => $status,
        ]);
        $cert->save();

        return $this->show($request, $cert->id)->setStatusCode(201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $cert = NsdaCertificate::whereNull('deleted_at')->find($id);
        if (!$cert) {
            return $this->apiError('NSDA certificate not found.', 404);
        }

        $validated = $request->validate([
            'certificate_no' => [
                'nullable', 'string', 'max:100',
                Rule::unique('nsda_certificates', 'certificate_no')->ignore($cert->id)->whereNull('deleted_at'),
            ],
            'issue_date' => 'nullable|date',
            'result' => 'nullable|string|max:50',
            'assessor_name' => 'nullable|string|max:150',
            'certificate_image' => 'nullable|file|mimes:jpg,jpeg,png,webp,pdf|max:5120',
            'certificate_receiver' => 'nullable|string|max:150',
            'delivery_date' => 'nullable|date',
            'is_active' => 'nullable|integer|in:1,2,3,4',
        ]);

        $effectiveStatus = array_key_exists('is_active', $validated) && $validated['is_active'] !== null
            ? (int) $validated['is_active']
            : (int) $cert->is_active;
        $effectiveCertNo = $request->exists('certificate_no')
            ? (trim((string) ($validated['certificate_no'] ?? '')) ?: null)
            : $cert->certificate_no;
        $effectiveReceiver = $request->exists('certificate_receiver')
            ? (trim((string) ($validated['certificate_receiver'] ?? '')) ?: null)
            : $cert->certificate_receiver;
        $effectiveDeliveryDate = $request->exists('delivery_date')
            ? (!empty($validated['delivery_date']) ? Carbon::parse($validated['delivery_date'])->format('Y-m-d') : null)
            : ($cert->delivery_date ? Carbon::parse($cert->delivery_date)->format('Y-m-d') : null);

        $this->validateDeliveredRequirements($effectiveStatus, $effectiveCertNo, $effectiveReceiver, $effectiveDeliveryDate);

        $data = [
            'certificate_no' => $effectiveCertNo,
            'certificate_receiver' => $effectiveReceiver,
            'delivery_date' => $effectiveDeliveryDate,
            'is_active' => $effectiveStatus,
        ];
        if ($request->exists('issue_date')) {
            $data['issue_date'] = !empty($validated['issue_date']) ? Carbon::parse($validated['issue_date'])->format('Y-m-d') : null;
        }
        if ($request->exists('result')) {
            $data['result'] = trim((string) ($validated['result'] ?? '')) ?: null;
        }
        if ($request->exists('assessor_name')) {
            $data['assessor_name'] = trim((string) ($validated['assessor_name'] ?? '')) ?: null;
        }
        if ($request->hasFile('certificate_image')) {
            $data['certificate_image'] = StudentMediaService::storePrivateNsdaFile(
                $request->file('certificate_image'),
                'nsda-certificates',
                true,
                'nsda_cert',
                5242880,
                'certificate_image'
            );
        }

        $cert->forceFill($data);
        $cert->save();

        return $this->show($request, $cert->id);
    }

    public function updateStatus(Request $request, int|string $id): JsonResponse
    {
        $cert = NsdaCertificate::whereNull('deleted_at')->find($id);
        if (!$cert) {
            return $this->apiError('NSDA certificate not found.', 404);
        }

        $validated = $request->validate([
            'is_active' => 'required|integer|in:1,2,3,4',
            'certificate_no' => [
                'nullable', 'string', 'max:100',
                Rule::unique('nsda_certificates', 'certificate_no')->ignore($cert->id)->whereNull('deleted_at'),
            ],
            'certificate_receiver' => 'nullable|string|max:150',
            'delivery_date' => 'nullable|date',
        ]);

        $status = (int) $validated['is_active'];
        $certNo = $request->filled('certificate_no') ? trim((string) $validated['certificate_no']) : $cert->certificate_no;
        $receiver = $request->filled('certificate_receiver') ? trim((string) $validated['certificate_receiver']) : $cert->certificate_receiver;
        $deliveryDate = $request->filled('delivery_date')
            ? Carbon::parse($validated['delivery_date'])->format('Y-m-d')
            : ($cert->delivery_date ? Carbon::parse($cert->delivery_date)->format('Y-m-d') : null);

        $this->validateDeliveredRequirements($status, $certNo, $receiver, $deliveryDate);

        $wasStatus = (int) ($cert->is_active ?? 0);
        $cert->is_active = $status;
        $cert->certificate_no = $certNo;
        $cert->certificate_receiver = $receiver;
        $cert->delivery_date = $deliveryDate;
        $cert->save();

        $freshCert = $cert->fresh($this->with);
        if ($wasStatus !== self::STATUS_DELIVERED && $status === self::STATUS_DELIVERED) {
            app(\App\Services\SmsService::class)->sendAuto('certificate_delivered', $freshCert->student?->phone, [
                'name' => (string) ($freshCert->student?->sname ?? ''),
                'course' => (string) ($freshCert->course?->name ?? ''),
                'certificate_no' => (string) ($freshCert->certificate_no ?: ('NSDA-' . $freshCert->id)),
                'receiver' => (string) ($freshCert->certificate_receiver ?? ''),
            ]);
        }

        return $this->apiSuccess(
            $this->enrich($freshCert),
            'NSDA certificate status updated.',
            200,
            ['status_counts' => $this->buildStatusCounts()]
        );
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $cert = NsdaCertificate::whereNull('deleted_at')->find($id);
        if (!$cert) {
            return $this->apiError('NSDA certificate not found.', 404);
        }
        $cert->delete();

        return $this->apiSuccess(null, 'NSDA certificate deleted.', 200, [
            'status_counts' => $this->buildStatusCounts(),
        ]);
    }
}
