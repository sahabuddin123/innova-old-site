<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Controller;
use App\Models\CourseModule;
use App\Models\Courses;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CourseModuleController extends Controller
{
    use ApiResponseTrait;

    public function index(int|string $courseId): JsonResponse
    {
        $course = Courses::whereNull('deleted_at')->find($courseId);
        if (!$course) {
            return $this->apiError('Course not found.', 404);
        }

        $modules = CourseModule::where('course_id', $course->id)
            ->orderBy('sequence')
            ->orderBy('id')
            ->get();

        return $this->apiSuccess($modules, 'Course modules fetched.');
    }

    public function store(Request $request, int|string $courseId): JsonResponse
    {
        $course = Courses::whereNull('deleted_at')->find($courseId);
        if (!$course) {
            return $this->apiError('Course not found.', 404);
        }

        $validated = $request->validate([
            'title' => 'required|string|max:200',
            'code' => 'nullable|string|max:60',
            'nominal_hours' => 'nullable|integer|min:0|max:2000',
            'sessions' => 'nullable|integer|min:0|max:1000',
            'type' => 'nullable|in:common,occupation,attachment',
            'sequence' => 'nullable|integer|min:1|max:500',
        ]);

        $nextSeq = (int) (CourseModule::where('course_id', $course->id)->max('sequence') ?? 0) + 1;

        $mod = CourseModule::create([
            'course_id' => $course->id,
            'title' => trim(strip_tags($validated['title'])),
            'code' => isset($validated['code']) && trim((string) $validated['code']) !== '' ? trim(strip_tags($validated['code'])) : null,
            'nominal_hours' => $validated['nominal_hours'] ?? null,
            'sessions' => $validated['sessions'] ?? null,
            'type' => $validated['type'] ?? 'occupation',
            'sequence' => (int) ($validated['sequence'] ?? $nextSeq),
        ]);

        return $this->apiSuccess($mod, 'Course module created.', 201);
    }

    public function update(Request $request, int|string $courseId, int|string $moduleId): JsonResponse
    {
        $mod = CourseModule::where('course_id', $courseId)->find($moduleId);
        if (!$mod) {
            return $this->apiError('Course module not found.', 404);
        }

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:200',
            'code' => 'nullable|string|max:60',
            'nominal_hours' => 'nullable|integer|min:0|max:2000',
            'sessions' => 'nullable|integer|min:0|max:1000',
            'type' => 'nullable|in:common,occupation,attachment',
            'sequence' => 'nullable|integer|min:1|max:500',
        ]);

        if (isset($validated['title'])) $validated['title'] = trim(strip_tags($validated['title']));
        if (array_key_exists('code', $validated)) {
            $validated['code'] = trim(strip_tags((string) ($validated['code'] ?? ''))) ?: null;
        }

        $mod->fill($validated)->save();

        return $this->apiSuccess($mod, 'Course module updated.');
    }

    public function destroy(int|string $courseId, int|string $moduleId): JsonResponse
    {
        $mod = CourseModule::where('course_id', $courseId)->find($moduleId);
        if (!$mod) {
            return $this->apiError('Course module not found.', 404);
        }
        $mod->delete();
        return $this->apiSuccess(null, 'Course module deleted.');
    }
}
