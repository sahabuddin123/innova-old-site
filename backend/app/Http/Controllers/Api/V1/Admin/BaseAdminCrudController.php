<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\ImageOptimizerService;
use App\Traits\ApiResponseTrait;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

abstract class BaseAdminCrudController extends Controller
{
    use ApiResponseTrait;

    /** @var class-string<Model> */
    protected string $model;

    protected string $resourceName = 'Item';

    protected array $with = [];

    protected array $searchColumns = [];

    /** @var array<string, string> field => storage folder */
    protected array $imageFields = [];

    protected bool $filterDeletedAt = true;

    protected string $orderByColumn = 'id';

    protected string $orderByDirection = 'desc';

    abstract protected function storeRules(): array;

    protected function updateRules(int|string $id): array
    {
        return $this->storeRules();
    }

    public function index(Request $request): JsonResponse
    {
        $modelClass = $this->model;
        $query = $modelClass::query();

        if (!empty($this->with)) {
            $query->with($this->with);
        }

        if ($this->filterDeletedAt) {
            $query->whereNull('deleted_at');
        }

        $table = (new $modelClass())->getTable();
        $filterable = [
            'status', 'IsActive', 'isActive', 'branch_id', 'course_id',
            'batch_id', 'student_id', 'bank_loan_id', 'shareholder_id',
            'categoris_id', 'stuff_id', 'IsRegister',
        ];
        foreach ($filterable as $col) {
            if ($request->filled($col) && Schema::hasColumn($table, $col)) {
                $query->where($col, $request->get($col));
            }
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '' && !empty($this->searchColumns)) {
            $query->where(function ($q) use ($search) {
                foreach ($this->searchColumns as $col) {
                    $q->orWhere($col, 'LIKE', '%' . $search . '%');
                }
            });
        }

        $perPage = max(1, min(500, (int) $request->get('per_page', 20)));
        $paginator = $query->orderBy($this->orderByColumn, $this->orderByDirection)->paginate($perPage);

        return $this->apiSuccess($paginator->items(), $this->resourceName . ' list fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(Request $request, int|string $id): JsonResponse
    {
        $modelClass = $this->model;
        $query = $modelClass::query();
        if (!empty($this->with)) {
            $query->with($this->with);
        }
        if ($this->filterDeletedAt) {
            $query->whereNull('deleted_at');
        }

        $item = $query->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        return $this->apiSuccess($item, $this->resourceName . ' fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate($this->storeRules());
        $data = $this->handleImageUploads($request, $validated);

        $modelClass = $this->model;
        $item = new $modelClass();
        $item->forceFill($data);
        $item->save();
        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($item, $this->resourceName . ' created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $modelClass = $this->model;
        $query = $modelClass::query();
        if ($this->filterDeletedAt) {
            $query->whereNull('deleted_at');
        }

        $item = $query->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $validated = $request->validate($this->updateRules($id));
        $data = $this->handleImageUploads($request, $validated, $item);

        $item->forceFill($data);
        $item->save();
        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($item->fresh($this->with), $this->resourceName . ' updated successfully.');
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $modelClass = $this->model;
        $query = $modelClass::query();
        if ($this->filterDeletedAt) {
            $query->whereNull('deleted_at');
        }

        $item = $query->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        if ($this->filterDeletedAt) {
            $item->deleted_at = now();
            $item->save();
        } else {
            foreach ($this->imageFields as $field => $folder) {
                if (!empty($item->{$field})) {
                    Storage::disk('public')->delete($item->{$field});
                }
            }
            $item->delete();
        }
        Cache::forget('home_page_data_v1');

        return $this->apiSuccess(null, $this->resourceName . ' deleted successfully.');
    }

    protected function handleImageUploads(Request $request, array $data, ?Model $existing = null): array
    {
        $optimizer = app(ImageOptimizerService::class);

        foreach ($this->imageFields as $field => $folder) {
            if ($request->hasFile($field) && $request->file($field) instanceof UploadedFile) {
                if ($existing && !empty($existing->{$field})) {
                    Storage::disk('public')->delete($existing->{$field});
                }
                $data[$field] = $optimizer->optimizeAndStoreUploadedFile($request->file($field), $folder, 'public');
            } else {
                unset($data[$field]);
            }
        }

        return $data;
    }
}
