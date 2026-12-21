<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Certificate_icbd;
use App\Models\Students;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CertificateIcbdController extends BaseAdminCrudController
{
    public const STATUS_DELIVERED = 1;
    public const STATUS_WAITING = 2;
    public const STATUS_PRINTING_QUEUE = 3;
    public const STATUS_CANCELLED = 4;

    protected string $model = Certificate_icbd::class;
    protected string $resourceName = 'ICBD Certificate';
    protected array $with = ['student', 'batch', 'course'];
    protected array $searchColumns = ['certificate_no', 'certificate_receiver', 'result'];
    protected array $imageFields = [];

    protected function buildStatusCounts(): array
    {
        $rows = DB::table('certificates_icbd')
            ->whereNull('deleted_at')
            ->selectRaw('is_active, COUNT(*) as cnt')
            ->groupBy('is_active')
            ->pluck('cnt', 'is_active')
            ->all();

        $delivered = (int) ($rows[self::STATUS_DELIVERED] ?? 0);
        $waiting = (int) ($rows[self::STATUS_WAITING] ?? 0);
        $printingQueue = (int) ($rows[self::STATUS_PRINTING_QUEUE] ?? 0);
        $cancelled = (int) ($rows[self::STATUS_CANCELLED] ?? 0);
        $all = (int) array_sum(array_map('intval', $rows));

        return [
            'all' => $all,
            'printing_queue' => $printingQueue,
            'waiting' => $waiting,
            'delivered' => $delivered,
            'cancelled' => $cancelled,
        ];
    }

    protected function normalizeStatusFilter(mixed $raw): ?int
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        $str = strtolower(trim((string) $raw));
        return match ($str) {
            '1', 'delivered' => self::STATUS_DELIVERED,
            '2', 'waiting' => self::STATUS_WAITING,
            '3', 'printing_queue', 'printing-queue', 'printing' => self::STATUS_PRINTING_QUEUE,
            '4', 'cancelled', 'canceled' => self::STATUS_CANCELLED,
            default => null,
        };
    }

    protected function formatDateOrNull(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        if ($value instanceof \DateTimeInterface) {
            return $value->format('Y-m-d');
        }
        $str = trim((string) $value);
        if ($str === '' || $str === '0000-00-00') {
            return null;
        }
        try {
            return Carbon::parse($str)->format('Y-m-d');
        } catch (\Throwable $e) {
            return null;
        }
    }

    protected function validateDeliveryRequirements(int $status, ?string $receiver, ?string $deliveryDate): void
    {
        if ($status !== self::STATUS_DELIVERED) {
            return;
        }

        $errors = [];
        if (trim((string) $receiver) === '') {
            $errors['certificate_receiver'] = ['Receiver name is required when marking a certificate as Delivered.'];
        }
        if (trim((string) $deliveryDate) === '') {
            $errors['delivery_date'] = ['Delivery date is required when marking a certificate as Delivered.'];
        }

        if (!empty($errors)) {
            throw ValidationException::withMessages($errors);
        }
    }

    public function index(Request $request): JsonResponse
    {
        $query = Certificate_icbd::query()
            ->with([
                'student:id,sname,phone,image,course_id,batch_id',
                'batch:id,batchnum,startdate,enddate',
                'course:id,name,courseduration,totalmoduls',
            ])
            ->whereNull('deleted_at');

        $statusFilter = $this->normalizeStatusFilter(
            $request->has('is_active') ? $request->get('is_active') : $request->get('status')
        );
        if ($statusFilter !== null) {
            $query->where('is_active', $statusFilter);
        }

        foreach (['course_id', 'batch_id', 'student_id'] as $col) {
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
                    ->orWhere('result', 'LIKE', $like)
                    ->orWhereHas('student', function ($sq) use ($like, $search) {
                        $sq->where('sname', 'LIKE', $like)
                            ->orWhere('phone', 'LIKE', $like);
                        if (ctype_digit($search)) {
                            $sq->orWhere('id', (int) $search);
                        }
                    })
                    ->orWhereHas('batch', function ($bq) use ($like) {
                        $bq->where('batchnum', 'LIKE', $like);
                    })
                    ->orWhereHas('course', function ($cq) use ($like) {
                        $cq->where('name', 'LIKE', $like);
                    });
            });
        }

        $allowedSortBy = ['id', 'certificate_no', 'issue_date', 'delivery_date', 'updated_at'];
        $sortBy = (string) $request->get('sort_by', 'id');
        if (!in_array($sortBy, $allowedSortBy, true)) {
            $sortBy = 'id';
        }
        $sortDir = strtolower((string) $request->get('sort_dir', 'desc')) === 'asc' ? 'asc' : 'desc';

        $perPage = max(1, min(200, (int) $request->get('per_page', 20)));
        $paginator = $query->orderBy($sortBy, $sortDir)->paginate($perPage);

        return $this->apiSuccess($paginator->items(), $this->resourceName . ' list fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'sort_by' => $sortBy,
            'sort_dir' => $sortDir,
            'status_counts' => $this->buildStatusCounts(),
        ]);
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $item = Certificate_icbd::with($this->with)
            ->whereNull('deleted_at')
            ->find($id);

        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        return $this->apiSuccess($item, $this->resourceName . ' fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate($this->storeRules());

        $status = isset($validated['is_active']) && $validated['is_active'] !== ''
            ? (int) $validated['is_active']
            : self::STATUS_PRINTING_QUEUE;

        $receiver = isset($validated['certificate_receiver']) && trim((string) $validated['certificate_receiver']) !== ''
            ? trim((string) $validated['certificate_receiver'])
            : null;
        $deliveryDate = $this->formatDateOrNull($validated['delivery_date'] ?? null);
        $issueDate = $this->formatDateOrNull($validated['issue_date'] ?? null);
        $certNo = isset($validated['certificate_no']) && trim((string) $validated['certificate_no']) !== ''
            ? trim((string) $validated['certificate_no'])
            : null;

        $this->validateDeliveryRequirements($status, $receiver, $deliveryDate);

        $item = new Certificate_icbd();
        $resolvedEnrollmentId = \App\Models\StudentEnrollment::resolveForRecord(
            (int) $validated['student_id'],
            (int) $validated['course_id'],
            (int) $validated['batch_id'],
            !empty($validated['enrollment_id']) ? (int) $validated['enrollment_id'] : null
        );
        $item->forceFill([
            'student_id' => (int) $validated['student_id'],
            'enrollment_id' => $resolvedEnrollmentId,
            'batch_id' => (int) $validated['batch_id'],
            'course_id' => (int) $validated['course_id'],
            'certificate_no' => $certNo,
            'theory_hours' => (int) ($validated['theory_hours'] ?? 0),
            'practical_hours' => (int) ($validated['practical_hours'] ?? 0),
            'intern_hours' => (int) ($validated['intern_hours'] ?? 0),
            'result' => isset($validated['result']) && trim((string) $validated['result']) !== '' ? trim((string) $validated['result']) : null,
            'issue_date' => $issueDate,
            'certificate_receiver' => $receiver,
            'delivery_date' => $deliveryDate,
            'is_active' => $status,
        ]);
        $item->save();

        if (!empty($item->student_id)) {
            Students::where('id', $item->student_id)->update(['IsRegister' => 2]);
        }

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess(
            $item->fresh($this->with),
            $this->resourceName . ' created successfully.',
            201,
            ['status_counts' => $this->buildStatusCounts()]
        );
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $item = Certificate_icbd::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $validated = $request->validate($this->updateRules($item->id));

        $effectiveStatus = array_key_exists('is_active', $validated) && $validated['is_active'] !== null && $validated['is_active'] !== ''
            ? (int) $validated['is_active']
            : (int) ($item->is_active ?? self::STATUS_PRINTING_QUEUE);

        $effectiveReceiver = $request->exists('certificate_receiver')
            ? (trim((string) ($validated['certificate_receiver'] ?? '')) !== '' ? trim((string) $validated['certificate_receiver']) : null)
            : ($item->certificate_receiver !== null ? trim((string) $item->certificate_receiver) : null);

        $effectiveDeliveryDate = $request->exists('delivery_date')
            ? $this->formatDateOrNull($validated['delivery_date'] ?? null)
            : $this->formatDateOrNull($item->delivery_date);

        $this->validateDeliveryRequirements($effectiveStatus, $effectiveReceiver, $effectiveDeliveryDate);

        $updates = [
            'is_active' => $effectiveStatus,
        ];

        foreach (['student_id', 'batch_id', 'course_id'] as $intField) {
            if (array_key_exists($intField, $validated) && $validated[$intField] !== null) {
                $updates[$intField] = (int) $validated[$intField];
            }
        }
        foreach (['theory_hours', 'practical_hours', 'intern_hours'] as $hrField) {
            if (array_key_exists($hrField, $validated)) {
                $updates[$hrField] = (int) ($validated[$hrField] ?? 0);
            }
        }
        if ($request->exists('certificate_no') && trim((string) ($validated['certificate_no'] ?? '')) !== '') {
            $updates['certificate_no'] = trim((string) $validated['certificate_no']);
        }
        if ($request->exists('result')) {
            $updates['result'] = trim((string) ($validated['result'] ?? '')) !== '' ? trim((string) $validated['result']) : null;
        }
        if ($request->exists('issue_date')) {
            $updates['issue_date'] = $this->formatDateOrNull($validated['issue_date'] ?? null);
        }
        if ($request->exists('certificate_receiver')) {
            $updates['certificate_receiver'] = $effectiveReceiver;
        }
        if ($request->exists('delivery_date')) {
            $updates['delivery_date'] = $effectiveDeliveryDate;
        }

        $item->forceFill($updates);
        $item->save();

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess(
            $item->fresh($this->with),
            $this->resourceName . ' updated successfully.',
            200,
            ['status_counts' => $this->buildStatusCounts()]
        );
    }

    public function updateStatus(Request $request, int|string $id): JsonResponse
    {
        $item = Certificate_icbd::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $validated = $request->validate([
            'is_active' => ['required', 'integer', Rule::in([
                self::STATUS_DELIVERED,
                self::STATUS_WAITING,
                self::STATUS_PRINTING_QUEUE,
                self::STATUS_CANCELLED,
            ])],
            'certificate_receiver' => 'nullable|string|max:150',
            'delivery_date' => 'nullable|date',
        ]);

        $newStatus = (int) $validated['is_active'];

        $effectiveReceiver = $request->exists('certificate_receiver')
            ? (trim((string) ($validated['certificate_receiver'] ?? '')) !== '' ? trim((string) $validated['certificate_receiver']) : null)
            : ($item->certificate_receiver !== null ? trim((string) $item->certificate_receiver) : null);

        $effectiveDeliveryDate = $request->exists('delivery_date')
            ? $this->formatDateOrNull($validated['delivery_date'] ?? null)
            : $this->formatDateOrNull($item->delivery_date);

        $this->validateDeliveryRequirements($newStatus, $effectiveReceiver, $effectiveDeliveryDate);

        $wasStatus = (int) ($item->is_active ?? 0);
        $item->is_active = $newStatus;
        if ($request->exists('certificate_receiver')) {
            $item->certificate_receiver = $effectiveReceiver;
        }
        if ($request->exists('delivery_date')) {
            $item->delivery_date = $effectiveDeliveryDate;
        }
        $item->save();

        Cache::forget('home_page_data_v1');

        $freshCert = $item->fresh($this->with);
        if ($wasStatus !== self::STATUS_DELIVERED && $newStatus === self::STATUS_DELIVERED) {
            app(\App\Services\SmsService::class)->sendAuto('certificate_delivered', $freshCert->student?->phone, [
                'name' => (string) ($freshCert->student?->sname ?? ''),
                'course' => (string) ($freshCert->course?->name ?? ''),
                'certificate_no' => (string) ($freshCert->certificate_no ?: ('ICBD-' . $freshCert->id)),
                'receiver' => (string) ($freshCert->certificate_receiver ?? ''),
            ]);
        }

        $labels = [
            self::STATUS_DELIVERED => 'Delivered',
            self::STATUS_WAITING => 'Waiting',
            self::STATUS_PRINTING_QUEUE => 'Printing Queue',
            self::STATUS_CANCELLED => 'Cancelled',
        ];

        return $this->apiSuccess(
            $freshCert,
            'Certificate status updated to ' . ($labels[$newStatus] ?? (string) $newStatus) . '.',
            200,
            ['status_counts' => $this->buildStatusCounts()]
        );
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $item = Certificate_icbd::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $studentId = $item->student_id;
        $item->delete();

        if (!empty($studentId)) {
            $hasRemaining = Certificate_icbd::whereNull('deleted_at')
                ->where('student_id', $studentId)
                ->exists();
            if (!$hasRemaining) {
                Students::where('id', $studentId)->update(['IsRegister' => 1]);
            }
        }

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess(
            null,
            $this->resourceName . ' deleted successfully.',
            200,
            ['status_counts' => $this->buildStatusCounts()]
        );
    }

    protected function storeRules(): array
    {
        return [
            'student_id' => 'required|integer|exists:students,id',
            'batch_id' => 'required|integer|exists:batchs,id',
            'course_id' => 'required|integer|exists:courses,id',
            'certificate_no' => 'nullable|string|max:100|unique:certificates_icbd,certificate_no',
            'theory_hours' => 'nullable|integer|min:0',
            'practical_hours' => 'nullable|integer|min:0',
            'intern_hours' => 'nullable|integer|min:0',
            'result' => 'nullable|string|max:50',
            'issue_date' => 'nullable|date',
            'certificate_receiver' => 'nullable|string|max:150',
            'delivery_date' => 'nullable|date',
            'is_active' => ['nullable', 'integer', Rule::in([
                self::STATUS_DELIVERED,
                self::STATUS_WAITING,
                self::STATUS_PRINTING_QUEUE,
                self::STATUS_CANCELLED,
            ])],
        ];
    }

    protected function updateRules(int|string $id): array
    {
        return [
            'student_id' => 'sometimes|required|integer|exists:students,id',
            'batch_id' => 'sometimes|required|integer|exists:batchs,id',
            'course_id' => 'sometimes|required|integer|exists:courses,id',
            'certificate_no' => [
                'nullable',
                'string',
                'max:100',
                Rule::unique('certificates_icbd', 'certificate_no')->ignore($id),
            ],
            'theory_hours' => 'nullable|integer|min:0',
            'practical_hours' => 'nullable|integer|min:0',
            'intern_hours' => 'nullable|integer|min:0',
            'result' => 'nullable|string|max:50',
            'issue_date' => 'nullable|date',
            'certificate_receiver' => 'nullable|string|max:150',
            'delivery_date' => 'nullable|date',
            'is_active' => ['nullable', 'integer', Rule::in([
                self::STATUS_DELIVERED,
                self::STATUS_WAITING,
                self::STATUS_PRINTING_QUEUE,
                self::STATUS_CANCELLED,
            ])],
        ];
    }
}
