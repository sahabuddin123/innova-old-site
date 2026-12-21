<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Controller;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class QuestionBankController extends Controller
{
    use ApiResponseTrait;

    public function index(Request $request): JsonResponse
    {
        $query = DB::table('course_questions as cq')
            ->leftJoin('courses as c', 'c.id', '=', 'cq.course_id')
            ->select(['cq.*', 'c.name as course_name']);

        if ($request->filled('course_id') && ctype_digit((string) $request->get('course_id'))) {
            $query->where('cq.course_id', (int) $request->get('course_id'));
        }
        if ($request->filled('type') && in_array($request->get('type'), ['mcq', 'sq'], true)) {
            $query->where('cq.type', $request->get('type'));
        }
        if ($request->filled('difficulty') && in_array($request->get('difficulty'), ['easy', 'medium', 'hard'], true)) {
            $query->where('cq.difficulty', $request->get('difficulty'));
        }
        if ($request->filled('category')) {
            $query->where('cq.category', trim((string) $request->get('category')));
        }
        if ($request->filled('is_active') && in_array((string) $request->get('is_active'), ['0', '1'], true)) {
            $query->where('cq.is_active', (int) $request->get('is_active'));
        }

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $like = '%' . $search . '%';
            $query->where(function ($q) use ($like) {
                $q->where('cq.question', 'LIKE', $like)
                    ->orWhere('cq.question_bn', 'LIKE', $like)
                    ->orWhere('cq.category', 'LIKE', $like)
                    ->orWhere('c.name', 'LIKE', $like);
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 25)));
        $paginator = $query->orderByDesc('cq.id')->paginate($perPage);

        $categories = DB::table('course_questions')
            ->whereNotNull('category')
            ->where('category', '!=', '')
            ->distinct()
            ->orderBy('category')
            ->pluck('category')
            ->values()
            ->all();

        return $this->apiSuccess($paginator->items(), 'Questions fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'categories' => $categories,
        ]);
    }

    public function show(int|string $id): JsonResponse
    {
        $row = DB::table('course_questions')->where('id', $id)->first();
        if (!$row) {
            return $this->apiError('Question not found.', 404);
        }
        return $this->apiSuccess($row, 'Question fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'course_id' => 'required|integer|exists:courses,id',
            'type' => 'required|in:mcq,sq',
            'question' => 'required|string|max:2000',
            'question_bn' => 'nullable|string|max:2000',
            'option_a' => 'nullable|string|max:500|required_if:type,mcq',
            'option_b' => 'nullable|string|max:500|required_if:type,mcq',
            'option_c' => 'nullable|string|max:500',
            'option_d' => 'nullable|string|max:500',
            'option_a_bn' => 'nullable|string|max:500',
            'option_b_bn' => 'nullable|string|max:500',
            'option_c_bn' => 'nullable|string|max:500',
            'option_d_bn' => 'nullable|string|max:500',
            'correct_option' => 'nullable|in:A,B,C,D|required_if:type,mcq',
            'answer_text' => 'nullable|string|max:5000|required_if:type,sq',
            'answer_text_bn' => 'nullable|string|max:5000',
            'marks' => 'nullable|integer|min:1|max:100',
            'difficulty' => 'nullable|in:easy,medium,hard',
            'category' => 'nullable|string|max:120',
            'is_active' => 'nullable|boolean',
        ]);

        $cat = isset($validated['category']) ? trim(strip_tags((string) $validated['category'])) : '';
        $id = DB::table('course_questions')->insertGetId([
            'course_id' => (int) $validated['course_id'],
            'type' => $validated['type'],
            'question' => trim(strip_tags($validated['question'])),
            'question_bn' => isset($validated['question_bn']) ? trim(strip_tags($validated['question_bn'])) : null,
            'option_a' => $validated['option_a'] ?? null,
            'option_b' => $validated['option_b'] ?? null,
            'option_c' => $validated['option_c'] ?? null,
            'option_d' => $validated['option_d'] ?? null,
            'option_a_bn' => $validated['option_a_bn'] ?? null,
            'option_b_bn' => $validated['option_b_bn'] ?? null,
            'option_c_bn' => $validated['option_c_bn'] ?? null,
            'option_d_bn' => $validated['option_d_bn'] ?? null,
            'correct_option' => $validated['type'] === 'mcq' ? ($validated['correct_option'] ?? 'A') : null,
            'answer_text' => $validated['answer_text'] ?? null,
            'answer_text_bn' => $validated['answer_text_bn'] ?? null,
            'marks' => (int) ($validated['marks'] ?? 1),
            'difficulty' => $validated['difficulty'] ?? 'medium',
            'category' => $cat !== '' ? $cat : null,
            'is_active' => array_key_exists('is_active', $validated) ? ((bool) $validated['is_active'] ? 1 : 0) : 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $this->apiSuccess(DB::table('course_questions')->where('id', $id)->first(), 'Question created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $existing = DB::table('course_questions')->where('id', $id)->first();
        if (!$existing) {
            return $this->apiError('Question not found.', 404);
        }

        $validated = $request->validate([
            'course_id' => 'sometimes|required|integer|exists:courses,id',
            'type' => 'sometimes|required|in:mcq,sq',
            'question' => 'sometimes|required|string|max:2000',
            'question_bn' => 'nullable|string|max:2000',
            'option_a' => 'nullable|string|max:500',
            'option_b' => 'nullable|string|max:500',
            'option_c' => 'nullable|string|max:500',
            'option_d' => 'nullable|string|max:500',
            'option_a_bn' => 'nullable|string|max:500',
            'option_b_bn' => 'nullable|string|max:500',
            'option_c_bn' => 'nullable|string|max:500',
            'option_d_bn' => 'nullable|string|max:500',
            'correct_option' => 'nullable|in:A,B,C,D',
            'answer_text' => 'nullable|string|max:5000',
            'answer_text_bn' => 'nullable|string|max:5000',
            'marks' => 'nullable|integer|min:1|max:100',
            'difficulty' => 'nullable|in:easy,medium,hard',
            'category' => 'nullable|string|max:120',
            'is_active' => 'nullable|boolean',
        ]);

        $update = ['updated_at' => now()];
        foreach (['course_id', 'type', 'question', 'question_bn', 'option_a', 'option_b', 'option_c', 'option_d', 'option_a_bn', 'option_b_bn', 'option_c_bn', 'option_d_bn', 'correct_option', 'answer_text', 'answer_text_bn', 'marks', 'difficulty', 'category'] as $col) {
            if (array_key_exists($col, $validated)) {
                $val = $validated[$col];
                if ($col === 'category') {
                    $c = trim(strip_tags((string) $val));
                    $update[$col] = $c !== '' ? $c : null;
                } else {
                    $update[$col] = is_string($val) && in_array($col, ['question', 'question_bn'], true)
                        ? trim(strip_tags($val))
                        : $val;
                }
            }
        }
        if (array_key_exists('is_active', $validated)) {
            $update['is_active'] = (bool) $validated['is_active'] ? 1 : 0;
        }

        DB::table('course_questions')->where('id', $id)->update($update);

        return $this->apiSuccess(DB::table('course_questions')->where('id', $id)->first(), 'Question updated successfully.');
    }

    public function destroy(int|string $id): JsonResponse
    {
        $existing = DB::table('course_questions')->where('id', $id)->first();
        if (!$existing) {
            return $this->apiError('Question not found.', 404);
        }
        DB::table('course_questions')->where('id', $id)->delete();
        return $this->apiSuccess(null, 'Question deleted successfully.');
    }
}
