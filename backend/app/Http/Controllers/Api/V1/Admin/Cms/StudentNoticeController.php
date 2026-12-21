<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Controller;
use App\Models\StudentNotice;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StudentNoticeController extends Controller
{
    use ApiResponseTrait;

    public function index(Request $request): JsonResponse
    {
        $query = StudentNotice::query()->whereNull('deleted_at');

        if ($request->filled('target_type') && in_array($request->get('target_type'), ['all', 'course', 'batch'], true)) {
            $query->where('target_type', $request->get('target_type'));
        }
        if ($request->filled('priority') && in_array($request->get('priority'), ['normal', 'important', 'urgent'], true)) {
            $query->where('priority', $request->get('priority'));
        }
        if ($request->filled('is_active') && in_array((string) $request->get('is_active'), ['0', '1'], true)) {
            $query->where('is_active', (int) $request->get('is_active'));
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'LIKE', '%' . $search . '%')
                    ->orWhere('body', 'LIKE', '%' . $search . '%');
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 25)));
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        $coursesMap = DB::table('courses')->whereNull('deleted_at')->pluck('name', 'id')->all();
        $batchesMap = DB::table('batchs')->whereNull('deleted_at')->pluck('batchnum', 'id')->all();

        $items = collect($paginator->items())->map(function (StudentNotice $n) use ($coursesMap, $batchesMap) {
            $arr = $n->toArray();
            $arr['target_label'] = match ($n->target_type) {
                'course' => 'Course: ' . ($coursesMap[$n->target_id] ?? ('#' . $n->target_id)),
                'batch' => 'Batch: ' . ($batchesMap[$n->target_id] ?? ('#' . $n->target_id)),
                default => 'All Students',
            };
            return $arr;
        })->values();

        return $this->apiSuccess($items, 'Student notices fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(int|string $id): JsonResponse
    {
        $notice = StudentNotice::whereNull('deleted_at')->find($id);
        if (!$notice) {
            return $this->apiError('Student notice not found.', 404);
        }
        return $this->apiSuccess($notice, 'Student notice fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'body' => 'required|string|max:5000',
            'target_type' => 'required|in:all,course,batch',
            'target_id' => 'nullable|integer|required_unless:target_type,all',
            'priority' => 'nullable|in:normal,important,urgent',
            'is_active' => 'nullable|boolean',
            'published_at' => 'nullable|date',
            'expires_at' => 'nullable|date|after_or_equal:published_at',
        ]);

        $notice = StudentNotice::create([
            'title' => trim(strip_tags($validated['title'])),
            'body' => trim(strip_tags($validated['body'])),
            'target_type' => $validated['target_type'],
            'target_id' => $validated['target_type'] === 'all' ? null : (int) $validated['target_id'],
            'priority' => $validated['priority'] ?? 'normal',
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : true,
            'published_at' => !empty($validated['published_at']) ? $validated['published_at'] : now(),
            'expires_at' => !empty($validated['expires_at']) ? $validated['expires_at'] : null,
            'created_by' => $request->user()?->id,
        ]);

        return $this->apiSuccess($notice, 'Student notice created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $notice = StudentNotice::whereNull('deleted_at')->find($id);
        if (!$notice) {
            return $this->apiError('Student notice not found.', 404);
        }

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:255',
            'body' => 'sometimes|required|string|max:5000',
            'target_type' => 'sometimes|required|in:all,course,batch',
            'target_id' => 'nullable|integer',
            'priority' => 'nullable|in:normal,important,urgent',
            'is_active' => 'nullable|boolean',
            'published_at' => 'nullable|date',
            'expires_at' => 'nullable|date',
        ]);

        $targetType = $validated['target_type'] ?? $notice->target_type;
        if ($targetType !== 'all' && empty($validated['target_id'] ?? $notice->target_id)) {
            return $this->apiError('Target ID is required for course/batch notices.', 422, [
                'target_id' => ['Please select a target course or batch.'],
            ]);
        }

        if (isset($validated['title'])) {
            $notice->title = trim(strip_tags($validated['title']));
        }
        if (isset($validated['body'])) {
            $notice->body = trim(strip_tags($validated['body']));
        }
        $notice->target_type = $targetType;
        $notice->target_id = $targetType === 'all' ? null : (int) ($validated['target_id'] ?? $notice->target_id);
        if (isset($validated['priority'])) {
            $notice->priority = $validated['priority'];
        }
        if (array_key_exists('is_active', $validated)) {
            $notice->is_active = (bool) $validated['is_active'];
        }
        if (array_key_exists('published_at', $validated)) {
            $notice->published_at = $validated['published_at'] ?: null;
        }
        if (array_key_exists('expires_at', $validated)) {
            $notice->expires_at = $validated['expires_at'] ?: null;
        }
        $notice->save();

        return $this->apiSuccess($notice->fresh(), 'Student notice updated successfully.');
    }

    public function destroy(int|string $id): JsonResponse
    {
        $notice = StudentNotice::whereNull('deleted_at')->find($id);
        if (!$notice) {
            return $this->apiError('Student notice not found.', 404);
        }
        $notice->delete();
        return $this->apiSuccess(null, 'Student notice deleted successfully.');
    }
}
