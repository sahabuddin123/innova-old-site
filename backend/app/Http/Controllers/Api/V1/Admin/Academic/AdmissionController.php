<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Admission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AdmissionController extends BaseAdminCrudController
{
    protected string $model = Admission::class;
    protected string $resourceName = 'Admission';
    protected array $with = ['course:id,name', 'campaign:id,name,discount_type,discount_value'];
    protected array $searchColumns = ['username', 'phone', 'email'];

    private function preparePhoneInput(Request $request): void
    {
        if ($request->has('phone')) {
            $request->merge(['phone' => Admission::normalizeBdPhone((string) $request->input('phone'))]);
        }
        if ($request->has('courseType')) {
            $request->merge(['courseType' => Admission::normalizeCourseType($request->input('courseType'))]);
        }
    }

    protected function storeRules(): array
    {
        $statuses = implode(',', array_keys(Admission::STATUS_LABELS));
        return [
            'username' => 'required|string|max:100',
            'phone' => [
                'required',
                'string',
                'regex:/^01\d{9}$/',
                Rule::unique('admissions', 'phone'),
            ],
            'email' => 'nullable|email|max:150',
            'message' => 'nullable|string|max:2000',
            'courseId' => 'required|integer|exists:courses,id',
            'courseType' => 'required|in:0,1',
            'status' => "nullable|in:{$statuses}",
            'isActive' => 'nullable|integer',
        ];
    }

    protected function updateRules(int|string $id): array
    {
        $statuses = implode(',', array_keys(Admission::STATUS_LABELS));
        return [
            'username' => 'required|string|max:100',
            'phone' => [
                'required',
                'string',
                'regex:/^01\d{9}$/',
                Rule::unique('admissions', 'phone')->ignore($id),
            ],
            'email' => 'nullable|email|max:150',
            'message' => 'nullable|string|max:2000',
            'courseId' => 'required|integer|exists:courses,id',
            'courseType' => 'required|in:0,1',
            'status' => "required|in:{$statuses}",
            'isActive' => 'nullable|integer',
        ];
    }

    private function validationMessages(): array
    {
        return [
            'phone.regex' => 'Phone number must be 11 digits starting with 01 (e.g. 01712345678).',
            'phone.unique' => 'এই ফোন নম্বর দিয়ে আগেই আবেদন করা হয়েছে (An application already exists with this phone number).',
        ];
    }

    private function decorateRow(Admission $row): array
    {
        $arr = $row->toArray();
        $status = array_key_exists((string) $row->status, Admission::STATUS_LABELS) ? (string) $row->status : 'waiting';
        $courseType = (int) ($row->courseType ?? 0) === 1 ? 1 : 0;
        $arr['status'] = $status;
        $arr['status_label'] = Admission::STATUS_LABELS[$status];
        $arr['courseType'] = $courseType;
        $arr['class_type_label'] = $courseType === 1 ? 'Online' : 'Offline';
        $arr['course_name'] = $row->course?->name ?? null;
        $arr['campaign_name'] = $row->campaign?->name ?? null;
        $now = \App\Services\PricingService::nowDhaka();
        $arr['price_locked_active'] = $row->price_locked_until
            ? $now->lte(\Carbon\Carbon::parse($row->price_locked_until, \App\Services\PricingService::TZ))
            : false;
        $arr['price_locked_until_iso'] = $row->price_locked_until
            ? \Carbon\Carbon::parse($row->price_locked_until, \App\Services\PricingService::TZ)->toIso8601String()
            : null;
        return $arr;
    }

    private function computeStatusCounts(): array
    {
        $rawCounts = Admission::whereNull('deleted_at')
            ->select('status', DB::raw('COUNT(*) as c'))
            ->groupBy('status')
            ->pluck('c', 'status')
            ->all();

        $counts = ['all' => 0];
        foreach (array_keys(Admission::STATUS_LABELS) as $key) {
            $cnt = (int) ($rawCounts[$key] ?? 0);
            $counts[$key] = $cnt;
            $counts['all'] += $cnt;
        }
        return $counts;
    }

    public function index(Request $request): JsonResponse
    {
        $query = Admission::query()->with($this->with)->whereNull('deleted_at');

        if ($request->filled('status') && array_key_exists((string) $request->get('status'), Admission::STATUS_LABELS)) {
            $query->where('status', (string) $request->get('status'));
        }
        if ($request->filled('courseId')) {
            $query->where('courseId', (int) $request->get('courseId'));
        }
        if ($request->filled('courseType') && in_array((string) $request->get('courseType'), ['0', '1'], true)) {
            $query->where('courseType', (int) $request->get('courseType'));
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('username', 'LIKE', "%{$search}%")
                    ->orWhere('phone', 'LIKE', "%{$search}%")
                    ->orWhere('email', 'LIKE', "%{$search}%")
                    ->orWhereHas('course', function ($cq) use ($search) {
                        $cq->where('name', 'LIKE', "%{$search}%");
                    });
                if (ctype_digit($search)) {
                    $q->orWhere('id', (int) $search);
                }
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 25)));
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        $items = collect($paginator->items())->map(fn (Admission $r) => $this->decorateRow($r))->values();

        return $this->apiSuccess($items, 'Admission list fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'status_counts' => $this->computeStatusCounts(),
        ]);
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $item = Admission::with($this->with)->whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError('Admission not found.', 404);
        }

        return $this->apiSuccess($this->decorateRow($item), 'Admission fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $this->preparePhoneInput($request);
        $validated = $request->validate($this->storeRules(), $this->validationMessages());

        $status = 'waiting';
        if (!empty($validated['status']) && array_key_exists($validated['status'], Admission::STATUS_LABELS)) {
            $status = $validated['status'];
        }

        $item = new Admission();
        $item->forceFill([
            'username' => trim(strip_tags((string) $validated['username'])),
            'phone' => $validated['phone'],
            'email' => isset($validated['email']) ? trim((string) $validated['email']) : null,
            'message' => isset($validated['message']) ? trim(strip_tags((string) $validated['message'])) : null,
            'courseId' => (int) $validated['courseId'],
            'courseType' => (int) $validated['courseType'],
            'status' => $status,
            'isActive' => Admission::legacyIsActiveForStatus($status),
        ]);
        $item->save();

        return $this->apiSuccess($this->decorateRow($item->fresh($this->with)), 'Admission created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $item = Admission::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError('Admission not found.', 404);
        }

        $this->preparePhoneInput($request);
        $validated = $request->validate($this->updateRules($id), $this->validationMessages());

        $status = $validated['status'];
        $item->forceFill([
            'username' => trim(strip_tags((string) $validated['username'])),
            'phone' => $validated['phone'],
            'email' => isset($validated['email']) ? trim((string) $validated['email']) : null,
            'message' => isset($validated['message']) ? trim(strip_tags((string) $validated['message'])) : null,
            'courseId' => (int) $validated['courseId'],
            'courseType' => (int) $validated['courseType'],
            'status' => $status,
            'isActive' => Admission::legacyIsActiveForStatus($status),
        ]);
        $item->save();

        return $this->apiSuccess($this->decorateRow($item->fresh($this->with)), 'Admission updated successfully.');
    }

    public function updateStatus(Request $request, int|string $id): JsonResponse
    {
        $item = Admission::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError('Admission not found.', 404);
        }

        $statuses = implode(',', array_keys(Admission::STATUS_LABELS));
        $validated = $request->validate([
            'status' => "required|in:{$statuses}",
        ]);

        $status = $validated['status'];
        $item->forceFill([
            'status' => $status,
            'isActive' => Admission::legacyIsActiveForStatus($status),
        ])->save();

        return $this->apiSuccess([
            'item' => $this->decorateRow($item->fresh($this->with)),
            'status_counts' => $this->computeStatusCounts(),
        ], 'Status updated to ' . Admission::STATUS_LABELS[$status] . '.');
    }
}
