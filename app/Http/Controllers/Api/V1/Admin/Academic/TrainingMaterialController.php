<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Controller;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class TrainingMaterialController extends Controller
{
    use ApiResponseTrait;

    public const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

    public const ALLOWED_EXTENSIONS = [
        'pdf', 'doc', 'docx', 'ppt', 'pptx', 'zip', 'jpg', 'jpeg', 'png', 'webp',
    ];

    public const ALLOWED_MIMES = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/zip',
        'application/x-zip-compressed',
        'application/octet-stream', // some Windows ZIP/Office files report octet-stream; extension + magic check still enforced
        'image/jpeg',
        'image/pjpeg',
        'image/png',
        'image/webp',
    ];

    /**
     * Validate and store an uploaded training material file privately.
     *
     * @return array{file_path: string, file_name: string, file_mime: string, file_size: int}
     */
    private function storeUploadedMaterial(UploadedFile $file): array
    {
        if (!$file->isValid()) {
            throw ValidationException::withMessages(['file' => ['Uploaded file is invalid.']]);
        }
        $size = (int) $file->getSize();
        if ($size <= 0 || $size > self::MAX_FILE_BYTES) {
            throw ValidationException::withMessages(['file' => ['File must be between 1 byte and 20 MB.']]);
        }

        $ext = strtolower((string) $file->getClientOriginalExtension());
        if (!in_array($ext, self::ALLOWED_EXTENSIONS, true)) {
            throw ValidationException::withMessages([
                'file' => ['Allowed file types: PDF, DOC, DOCX, PPT, PPTX, ZIP, JPG, PNG, WEBP (max 20 MB).'],
            ]);
        }

        $realPath = $file->getRealPath();
        $mime = $realPath ? (@mime_content_type($realPath) ?: $file->getMimeType()) : $file->getMimeType();
        if (!in_array(strtolower((string) $mime), self::ALLOWED_MIMES, true)) {
            throw ValidationException::withMessages([
                'file' => ['Unsupported file MIME type (' . $mime . '). Only PDF, Office, ZIP, and raster images are allowed.'],
            ]);
        }

        // Raster image verification via getimagesize
        if (in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
            $imgInfo = $realPath ? @getimagesize($realPath) : false;
            if ($imgInfo === false) {
                throw ValidationException::withMessages(['file' => ['Invalid or corrupted image file.']]);
            }
        } elseif ($ext === 'pdf') {
            $header = $realPath ? @file_get_contents($realPath, false, null, 0, 5) : '';
            if ($header !== '%PDF-') {
                throw ValidationException::withMessages(['file' => ['Invalid PDF file signature.']]);
            }
        } elseif (in_array($ext, ['zip', 'docx', 'pptx'], true)) {
            $header = $realPath ? @file_get_contents($realPath, false, null, 0, 2) : '';
            if ($header !== 'PK') {
                throw ValidationException::withMessages(['file' => ['Invalid ZIP / Office archive signature.']]);
            }
        }

        $dir = storage_path('app/private/training-materials');
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }

        $safeName = 'tm_' . now()->format('Ymd_His') . '_' . Str::random(10) . '.' . $ext;
        $file->move($dir, $safeName);

        $origName = preg_replace('/[^\w.\-\s()]/u', '_', (string) $file->getClientOriginalName());
        $origName = mb_substr(trim((string) $origName) ?: $safeName, 0, 190);

        return [
            'file_path' => 'training-materials/' . $safeName,
            'file_name' => $origName,
            'file_mime' => (string) $mime,
            'file_size' => $size,
        ];
    }

    private function deletePrivateFile(?string $relPath): void
    {
        if (!$relPath || str_contains($relPath, '..')) {
            return;
        }
        $abs = storage_path('app/private/' . ltrim($relPath, '/'));
        if (is_file($abs)) {
            @unlink($abs);
        }
    }

    public function index(Request $request): JsonResponse
    {
        $query = DB::table('course_training_classes as ctc')
            ->leftJoin('courses as c', 'c.id', '=', 'ctc.course_id')
            ->leftJoin('batchs as b', 'b.id', '=', 'ctc.batch_id')
            ->select([
                'ctc.*',
                'c.name as course_name',
                'b.batchnum as batch_name',
            ]);

        if ($request->filled('course_id') && ctype_digit((string) $request->get('course_id'))) {
            $query->where('ctc.course_id', (int) $request->get('course_id'));
        }
        if ($request->filled('batch_id') && ctype_digit((string) $request->get('batch_id'))) {
            $query->where('ctc.batch_id', (int) $request->get('batch_id'));
        }
        if ($request->filled('is_active') && in_array((string) $request->get('is_active'), ['0', '1'], true)) {
            $query->where('ctc.is_active', (int) $request->get('is_active'));
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $like = '%' . $search . '%';
            $query->where(function ($q) use ($like) {
                $q->where('ctc.title', 'LIKE', $like)
                    ->orWhere('ctc.title_en', 'LIKE', $like)
                    ->orWhere('ctc.module_name', 'LIKE', $like)
                    ->orWhere('ctc.file_name', 'LIKE', $like)
                    ->orWhere('c.name', 'LIKE', $like)
                    ->orWhere('b.batchnum', 'LIKE', $like);
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 25)));
        $paginator = $query->orderByDesc('ctc.id')->paginate($perPage);

        return $this->apiSuccess($paginator->items(), 'Training materials fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(int|string $id): JsonResponse
    {
        $row = DB::table('course_training_classes')->where('id', $id)->first();
        if (!$row) {
            return $this->apiError('Training material not found.', 404);
        }
        return $this->apiSuccess($row, 'Training material fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'course_id' => 'required|integer|exists:courses,id',
            'batch_id' => 'nullable|integer|exists:batchs,id',
            'batch_module_id' => 'nullable|integer|exists:batch_modules,id',
            'class_number' => 'required|integer|min:1|max:500',
            'module_name' => 'required|string|max:255',
            'module_name_en' => 'nullable|string|max:255',
            'title' => 'required|string|max:255',
            'title_en' => 'nullable|string|max:255',
            'class_type' => 'nullable|string|max:120',
            'class_date' => 'nullable|date',
            'learning_outcomes' => 'nullable|string',
            'theory_topics' => 'nullable|string',
            'practical_tasks' => 'nullable|string',
            'oral_questions' => 'nullable|string',
            'checklist' => 'nullable|string',
            'drive_file_url' => 'nullable|url|max:500',
            'is_active' => 'nullable',
        ]);

        $fileMeta = ['file_path' => null, 'file_name' => null, 'file_mime' => null, 'file_size' => null];
        if ($request->hasFile('file')) {
            $fileMeta = $this->storeUploadedMaterial($request->file('file'));
        }

        $isActive = array_key_exists('is_active', $validated)
            ? (filter_var($validated['is_active'], FILTER_VALIDATE_BOOLEAN) ? 1 : 0)
            : 1;

        $id = DB::table('course_training_classes')->insertGetId([
            'course_id' => (int) $validated['course_id'],
            'batch_id' => !empty($validated['batch_id']) ? (int) $validated['batch_id'] : null,
            'batch_module_id' => !empty($validated['batch_module_id']) ? (int) $validated['batch_module_id'] : null,
            'class_number' => (int) $validated['class_number'],
            'module_name' => trim(strip_tags($validated['module_name'])),
            'module_name_en' => isset($validated['module_name_en']) ? trim(strip_tags($validated['module_name_en'])) : null,
            'title' => trim(strip_tags($validated['title'])),
            'title_en' => isset($validated['title_en']) ? trim(strip_tags($validated['title_en'])) : null,
            'class_type' => isset($validated['class_type']) ? trim(strip_tags($validated['class_type'])) : 'তাত্ত্বিক + ব্যবহারিক',
            'class_date' => !empty($validated['class_date']) ? $validated['class_date'] : null,
            'learning_outcomes' => $validated['learning_outcomes'] ?? null,
            'theory_topics' => $validated['theory_topics'] ?? null,
            'practical_tasks' => $validated['practical_tasks'] ?? null,
            'oral_questions' => $validated['oral_questions'] ?? null,
            'checklist' => $validated['checklist'] ?? null,
            'drive_file_url' => $validated['drive_file_url'] ?? null,
            'file_path' => $fileMeta['file_path'],
            'file_name' => $fileMeta['file_name'],
            'file_mime' => $fileMeta['file_mime'],
            'file_size' => $fileMeta['file_size'],
            'is_active' => $isActive,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $this->apiSuccess(DB::table('course_training_classes')->where('id', $id)->first(), 'Training material created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $existing = DB::table('course_training_classes')->where('id', $id)->first();
        if (!$existing) {
            return $this->apiError('Training material not found.', 404);
        }

        $validated = $request->validate([
            'course_id' => 'sometimes|required|integer|exists:courses,id',
            'batch_id' => 'nullable|integer|exists:batchs,id',
            'batch_module_id' => 'nullable|integer|exists:batch_modules,id',
            'class_number' => 'sometimes|required|integer|min:1|max:500',
            'module_name' => 'sometimes|required|string|max:255',
            'module_name_en' => 'nullable|string|max:255',
            'title' => 'sometimes|required|string|max:255',
            'title_en' => 'nullable|string|max:255',
            'class_type' => 'nullable|string|max:120',
            'class_date' => 'nullable|date',
            'learning_outcomes' => 'nullable|string',
            'theory_topics' => 'nullable|string',
            'practical_tasks' => 'nullable|string',
            'oral_questions' => 'nullable|string',
            'checklist' => 'nullable|string',
            'drive_file_url' => 'nullable|url|max:500',
            'remove_file' => 'nullable',
            'is_active' => 'nullable',
        ]);

        $update = ['updated_at' => now()];
        foreach (['course_id', 'batch_id', 'batch_module_id', 'class_number', 'module_name', 'module_name_en', 'title', 'title_en', 'class_type', 'class_date', 'learning_outcomes', 'theory_topics', 'practical_tasks', 'oral_questions', 'checklist', 'drive_file_url'] as $col) {
            if (array_key_exists($col, $validated)) {
                $val = $validated[$col];
                if ($col === 'batch_id' || $col === 'batch_module_id' || $col === 'class_date') {
                    $update[$col] = ($val === '' || $val === null) ? null : $val;
                } else {
                    $update[$col] = is_string($val) && in_array($col, ['module_name', 'module_name_en', 'title', 'title_en', 'class_type'], true)
                        ? trim(strip_tags($val))
                        : $val;
                }
            }
        }
        if (array_key_exists('is_active', $validated)) {
            $update['is_active'] = filter_var($validated['is_active'], FILTER_VALIDATE_BOOLEAN) ? 1 : 0;
        }

        if ($request->hasFile('file')) {
            $meta = $this->storeUploadedMaterial($request->file('file'));
            $this->deletePrivateFile($existing->file_path ?? null);
            $update = array_merge($update, $meta);
        } elseif (filter_var($request->input('remove_file', false), FILTER_VALIDATE_BOOLEAN)) {
            $this->deletePrivateFile($existing->file_path ?? null);
            $update['file_path'] = null;
            $update['file_name'] = null;
            $update['file_mime'] = null;
            $update['file_size'] = null;
        }

        DB::table('course_training_classes')->where('id', $id)->update($update);

        return $this->apiSuccess(DB::table('course_training_classes')->where('id', $id)->first(), 'Training material updated successfully.');
    }

    public function download(int|string $id): BinaryFileResponse|JsonResponse
    {
        $row = DB::table('course_training_classes')->where('id', $id)->first();
        if (!$row || empty($row->file_path)) {
            return $this->apiError('File not found for this training material.', 404);
        }
        $abs = storage_path('app/private/' . ltrim((string) $row->file_path, '/'));
        if (!is_file($abs)) {
            return $this->apiError('Stored file missing on disk.', 404);
        }
        return response()->download($abs, $row->file_name ?: basename($abs), [
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function destroy(int|string $id): JsonResponse
    {
        $existing = DB::table('course_training_classes')->where('id', $id)->first();
        if (!$existing) {
            return $this->apiError('Training material not found.', 404);
        }
        $this->deletePrivateFile($existing->file_path ?? null);
        DB::table('batch_class_completions')->where('training_class_id', $id)->delete();
        DB::table('course_training_classes')->where('id', $id)->delete();
        return $this->apiSuccess(null, 'Training material deleted successfully.');
    }

    public function batchCompletions(Request $request, int|string $batchId): JsonResponse
    {
        $batch = DB::table('batchs')->where('id', $batchId)->whereNull('deleted_at')->first();
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }

        $courseId = (int) $request->get('course_id', 0);
        if ($courseId <= 0) {
            $courseId = (int) DB::table('students')
                ->where('batch_id', $batchId)
                ->whereNull('deleted_at')
                ->value('course_id');
        }

        $classes = DB::table('course_training_classes')
            ->where('course_id', $courseId)
            ->where('is_active', 1)
            ->where(function ($q) use ($batchId) {
                $q->whereNull('batch_id')->orWhere('batch_id', (int) $batchId);
            })
            ->orderBy('class_number')
            ->get();

        $doneMap = DB::table('batch_class_completions')
            ->where('batch_id', $batchId)
            ->where('course_id', $courseId)
            ->get()
            ->keyBy('training_class_id');

        $rows = $classes->map(function ($c) use ($doneMap) {
            $d = $doneMap->get($c->id);
            return [
                'id' => $c->id,
                'class_number' => $c->class_number,
                'module_name' => $c->module_name,
                'title' => $c->title,
                'is_completed' => $d ? (bool) $d->is_completed : false,
                'completed_date' => $d->completed_date ?? null,
                'remarks' => $d->remarks ?? null,
            ];
        })->values();

        return $this->apiSuccess([
            'batch' => $batch,
            'course_id' => $courseId,
            'classes' => $rows,
        ], 'Batch class completions fetched.');
    }

    public function toggleCompletion(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'batch_id' => 'required|integer|exists:batchs,id',
            'course_id' => 'required|integer|exists:courses,id',
            'training_class_id' => 'required|integer|exists:course_training_classes,id',
            'is_completed' => 'required|boolean',
            'completed_date' => 'nullable|date',
            'remarks' => 'nullable|string|max:500',
        ]);

        DB::table('batch_class_completions')->updateOrInsert(
            [
                'batch_id' => (int) $validated['batch_id'],
                'course_id' => (int) $validated['course_id'],
                'training_class_id' => (int) $validated['training_class_id'],
            ],
            [
                'is_completed' => (bool) $validated['is_completed'] ? 1 : 0,
                'completed_date' => (bool) $validated['is_completed']
                    ? ($validated['completed_date'] ?? now()->toDateString())
                    : null,
                'remarks' => $validated['remarks'] ?? null,
                'updated_at' => now(),
                'created_at' => now(),
            ]
        );

        return $this->apiSuccess(null, 'Batch class completion updated.');
    }
}
