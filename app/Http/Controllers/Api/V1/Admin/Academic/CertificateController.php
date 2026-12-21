<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Certificates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CertificateController extends BaseAdminCrudController
{
    protected string $model = Certificates::class;
    protected string $resourceName = 'Certificate';
    protected array $with = [
        'StudentsInfo',
        'StudentsInfo.StudentsCourses:id,name',
        'StudentsInfo.StudentsBatchs:id,batchnum',
        'StudentsSessions',
    ];
    protected array $searchColumns = ['regNo', 'cno', 'recevier'];
    protected array $imageFields = ['cimage' => 'Certificate', 'dimage' => 'Certificate'];

    public function index(Request $request): JsonResponse
    {
        $query = Certificates::query()->with($this->with)->whereNull('deleted_at');

        foreach (['student_id', 'session_id', 'IsActive'] as $col) {
            if ($request->filled($col)) {
                $query->where($col, $request->get($col));
            }
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $like = '%' . $search . '%';
                $q->where('regNo', 'LIKE', $like)
                    ->orWhere('cno', 'LIKE', $like)
                    ->orWhere('recevier', 'LIKE', $like)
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

        return $this->apiSuccess($paginator->items(), $this->resourceName . ' list fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate($this->storeRules());
        $data = $this->handleImageUploads($request, $validated);
        $data['enrollment_id'] = \App\Models\StudentEnrollment::resolveForRecord(
            (int) $data['student_id'],
            null,
            null,
            !empty($data['enrollment_id']) ? (int) $data['enrollment_id'] : null
        );
        $item = new Certificates();
        $item->forceFill($data);
        $item->save();
        return $this->apiSuccess($item->fresh($this->with), $this->resourceName . ' created successfully.', 201);
    }

    protected function storeRules(): array
    {
        return [
            'student_id' => 'required|integer',
            'enrollment_id' => 'nullable|integer|exists:student_enrollments,id',
            'session_id' => 'required|integer',
            'regNo' => 'required|string|max:100',
            'cno' => 'nullable|string|max:100',
            'pDate' => 'nullable|string|max:50',
            'recevier' => 'nullable|string|max:150',
            'Result' => 'nullable|string|max:50',
            'dDate' => 'nullable|string|max:50',
            'IsActive' => 'nullable|integer',
            'cimage' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
            'dimage' => 'nullable|image|mimes:jpeg,jpg,png,gif,webp|max:4096',
        ];
    }
}
