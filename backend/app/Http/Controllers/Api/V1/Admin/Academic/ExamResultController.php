<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Controller;
use App\Models\StudentExam;
use App\Models\StudentExamResult;
use App\Models\Students;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ExamResultController extends Controller
{
    use ApiResponseTrait;

    private function autoGrade(?float $marks, float $totalMarks, float $passMarks): ?string
    {
        if ($marks === null || $totalMarks <= 0) {
            return null;
        }
        if ($marks < $passMarks) {
            return 'F';
        }
        $pct = ($marks / $totalMarks) * 100;
        if ($pct >= 80) return 'A+';
        if ($pct >= 70) return 'A';
        if ($pct >= 60) return 'A-';
        if ($pct >= 50) return 'B';
        if ($pct >= 40) return 'C';
        return 'D';
    }

    public function index(Request $request): JsonResponse
    {
        $query = StudentExam::with(['course:id,name', 'batch:id,batchnum'])
            ->withCount('results')
            ->whereNull('deleted_at');

        if ($request->filled('course_id') && ctype_digit((string) $request->get('course_id'))) {
            $query->where('course_id', (int) $request->get('course_id'));
        }
        if ($request->filled('batch_id') && ctype_digit((string) $request->get('batch_id'))) {
            $query->where('batch_id', (int) $request->get('batch_id'));
        }
        if ($request->filled('is_published') && in_array((string) $request->get('is_published'), ['0', '1'], true)) {
            $query->where('is_published', (int) $request->get('is_published'));
        }
        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $like = '%' . $search . '%';
            $query->where(function ($q) use ($like) {
                $q->where('title', 'LIKE', $like)
                    ->orWhereHas('course', fn ($cq) => $cq->where('name', 'LIKE', $like))
                    ->orWhereHas('batch', fn ($bq) => $bq->where('batchnum', 'LIKE', $like));
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 20)));
        $paginator = $query->orderByDesc('exam_date')->orderByDesc('id')->paginate($perPage);

        return $this->apiSuccess($paginator->items(), 'Exams fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(int|string $id): JsonResponse
    {
        $exam = StudentExam::with(['course:id,name', 'batch:id,batchnum'])->whereNull('deleted_at')->find($id);
        if (!$exam) {
            return $this->apiError('Exam not found.', 404);
        }

        $stuQuery = Students::whereNull('deleted_at');
        if ($exam->batch_id) {
            $stuQuery->where('batch_id', $exam->batch_id);
        } else {
            $stuQuery->where('course_id', $exam->course_id);
        }
        $students = $stuQuery->orderBy('id')->get(['id', 'sname', 'phone', 'batch_id', 'course_id']);

        $existing = StudentExamResult::where('exam_id', $exam->id)->get()->keyBy('student_id');

        $roster = $students->map(function (Students $s) use ($existing) {
            $r = $existing->get($s->id);
            return [
                'student_id' => (int) $s->id,
                'sname' => $s->sname,
                'phone' => $s->phone,
                'marks_obtained' => $r?->marks_obtained,
                'grade' => $r?->grade ?? '',
                'remarks' => $r?->remarks ?? '',
                'result_id' => $r?->id,
            ];
        })->values();

        return $this->apiSuccess([
            'exam' => $exam,
            'students' => $roster,
        ], 'Exam details fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'course_id' => 'required|integer|exists:courses,id',
            'batch_id' => 'nullable|integer|exists:batchs,id',
            'title' => 'required|string|max:191',
            'exam_date' => 'required|date',
            'total_marks' => 'nullable|numeric|min:1|max:1000',
            'pass_marks' => 'nullable|numeric|min:0|max:1000',
            'is_published' => 'nullable|boolean',
        ]);

        $totalMarks = (float) ($validated['total_marks'] ?? 100);
        $passMarks = (float) ($validated['pass_marks'] ?? 40);
        if ($passMarks > $totalMarks) {
            return $this->apiError('Pass marks cannot exceed total marks.', 422, [
                'pass_marks' => ['Pass marks must be less than or equal to total marks.'],
            ]);
        }

        $exam = StudentExam::create([
            'course_id' => (int) $validated['course_id'],
            'batch_id' => !empty($validated['batch_id']) ? (int) $validated['batch_id'] : null,
            'title' => trim(strip_tags($validated['title'])),
            'exam_date' => $validated['exam_date'],
            'total_marks' => $totalMarks,
            'pass_marks' => $passMarks,
            'is_published' => (bool) ($validated['is_published'] ?? false),
            'created_by' => $request->user()?->id,
        ]);

        return $this->apiSuccess($exam->fresh(['course:id,name', 'batch:id,batchnum']), 'Exam created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $exam = StudentExam::whereNull('deleted_at')->find($id);
        if (!$exam) {
            return $this->apiError('Exam not found.', 404);
        }

        $validated = $request->validate([
            'course_id' => 'sometimes|required|integer|exists:courses,id',
            'batch_id' => 'nullable|integer|exists:batchs,id',
            'title' => 'sometimes|required|string|max:191',
            'exam_date' => 'sometimes|required|date',
            'total_marks' => 'nullable|numeric|min:1|max:1000',
            'pass_marks' => 'nullable|numeric|min:0|max:1000',
            'is_published' => 'nullable|boolean',
        ]);

        $totalMarks = array_key_exists('total_marks', $validated) ? (float) $validated['total_marks'] : (float) $exam->total_marks;
        $passMarks = array_key_exists('pass_marks', $validated) ? (float) $validated['pass_marks'] : (float) $exam->pass_marks;
        if ($passMarks > $totalMarks) {
            return $this->apiError('Pass marks cannot exceed total marks.', 422, [
                'pass_marks' => ['Pass marks must be less than or equal to total marks.'],
            ]);
        }

        if (isset($validated['course_id'])) $exam->course_id = (int) $validated['course_id'];
        if (array_key_exists('batch_id', $validated)) $exam->batch_id = !empty($validated['batch_id']) ? (int) $validated['batch_id'] : null;
        if (isset($validated['title'])) $exam->title = trim(strip_tags($validated['title']));
        if (isset($validated['exam_date'])) $exam->exam_date = $validated['exam_date'];
        $exam->total_marks = $totalMarks;
        $exam->pass_marks = $passMarks;
        if (array_key_exists('is_published', $validated)) $exam->is_published = (bool) $validated['is_published'];
        $exam->save();

        return $this->apiSuccess($exam->fresh(['course:id,name', 'batch:id,batchnum']), 'Exam updated successfully.');
    }

    public function togglePublish(Request $request, int|string $id): JsonResponse
    {
        $exam = StudentExam::whereNull('deleted_at')->find($id);
        if (!$exam) {
            return $this->apiError('Exam not found.', 404);
        }

        $next = $request->has('is_published') ? (bool) $request->boolean('is_published') : !$exam->is_published;
        $exam->is_published = $next;
        $exam->save();

        return $this->apiSuccess($exam->fresh(['course:id,name', 'batch:id,batchnum']), $next ? 'Exam results published to students.' : 'Exam results unpublished.');
    }

    public function saveMarks(Request $request, int|string $id): JsonResponse
    {
        $exam = StudentExam::whereNull('deleted_at')->find($id);
        if (!$exam) {
            return $this->apiError('Exam not found.', 404);
        }

        $validated = $request->validate([
            'entries' => 'required|array|min:1',
            'entries.*.student_id' => 'required|integer|exists:students,id',
            'entries.*.marks_obtained' => 'nullable|numeric|min:0|max:' . max(1, (float) $exam->total_marks),
            'entries.*.grade' => 'nullable|string|max:16',
            'entries.*.remarks' => 'nullable|string|max:255',
        ]);

        $adminId = $request->user()?->id;
        $saved = 0;

        DB::transaction(function () use ($validated, $exam, $adminId, &$saved) {
            foreach ($validated['entries'] as $entry) {
                $marks = array_key_exists('marks_obtained', $entry) && $entry['marks_obtained'] !== null && $entry['marks_obtained'] !== ''
                    ? (float) $entry['marks_obtained']
                    : null;
                $grade = trim(strip_tags((string) ($entry['grade'] ?? '')));
                if ($grade === '' && $marks !== null) {
                    $grade = (string) $this->autoGrade($marks, (float) $exam->total_marks, (float) $exam->pass_marks);
                }
                if ($marks === null && $grade === '' && empty(trim((string) ($entry['remarks'] ?? '')))) {
                    continue;
                }

                StudentExamResult::updateOrCreate(
                    [
                        'exam_id' => $exam->id,
                        'student_id' => (int) $entry['student_id'],
                    ],
                    [
                        'marks_obtained' => $marks,
                        'grade' => $grade !== '' ? $grade : null,
                        'remarks' => isset($entry['remarks']) ? (trim(strip_tags((string) $entry['remarks'])) ?: null) : null,
                        'entered_by' => $adminId,
                    ]
                );
                $saved++;
            }
        });

        return $this->apiSuccess(['exam_id' => $exam->id, 'saved' => $saved], "Saved results for {$saved} student(s).");
    }

    public function destroy(int|string $id): JsonResponse
    {
        $exam = StudentExam::whereNull('deleted_at')->find($id);
        if (!$exam) {
            return $this->apiError('Exam not found.', 404);
        }
        $exam->delete();
        return $this->apiSuccess(null, 'Exam deleted successfully.');
    }
}
