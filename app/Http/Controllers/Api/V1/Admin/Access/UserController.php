<?php

namespace App\Http\Controllers\Api\V1\Admin\Access;

use App\Http\Controllers\Controller;
use App\Models\Students;
use App\Models\User;
use App\Traits\ApiResponseTrait;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class UserController extends Controller
{
    use ApiResponseTrait;

    private function normalizePhone(?string $phone): string
    {
        $digits = preg_replace('/\D+/', '', (string) $phone);
        if ($digits === '') {
            return '';
        }
        if (str_starts_with($digits, '880') && strlen($digits) >= 13) {
            return '0' . substr($digits, 3);
        }
        if (strlen($digits) === 10 && str_starts_with($digits, '1')) {
            return '0' . $digits;
        }
        return $digits;
    }

    /**
     * Normalize a phone query into candidate substrings for matching 0/+880/880 formats.
     *
     * @return string[]
     */
    private function phoneVariants(string $search): array
    {
        $digits = preg_replace('/\D+/', '', $search);
        if ($digits === '') {
            return [];
        }

        $variants = [$digits];

        if (str_starts_with($digits, '880') && strlen($digits) > 3) {
            $local = '0' . substr($digits, 3);
            $variants[] = $local;
            $variants[] = substr($digits, 3);
        } elseif (str_starts_with($digits, '0') && strlen($digits) > 1) {
            $withoutZero = substr($digits, 1);
            $variants[] = '880' . $withoutZero;
            $variants[] = '+880' . $withoutZero;
            $variants[] = $withoutZero;
        } elseif (str_starts_with($digits, '1') && strlen($digits) >= 3) {
            $variants[] = '0' . $digits;
            $variants[] = '880' . $digits;
            $variants[] = '+880' . $digits;
        }

        return array_values(array_unique(array_filter($variants, fn ($v) => $v !== '')));
    }

    /**
     * Hydrate linked student and role metadata for a single user.
     *
     * @return array<string, mixed>
     */
    private function formatUserPayload(User $user): array
    {
        $student = Students::query()
            ->where('user_id', $user->id)
            ->whereNull('deleted_at')
            ->orderByDesc('id')
            ->first(['id', 'sname', 'phone', 'image', 'user_id', 'course_id', 'batch_id']);

        $roles = DB::table('model_has_roles')
            ->join('roles', 'roles.id', '=', 'model_has_roles.role_id')
            ->where('model_has_roles.model_id', $user->id)
            ->whereIn('model_has_roles.model_type', [User::class, 'App\\Models\\User'])
            ->pluck('roles.name')
            ->values()
            ->all();

        $signedStudentImg = $student
            ? \App\Services\StudentMediaService::signedStudentPhotoUrl((int) $student->id, $student->image)
            : null;
        $payload = $user->toArray();
        $payload['student_id'] = $student ? (int) $student->id : null;
        $payload['student_name'] = $student ? $student->sname : null;
        $payload['student_phone'] = $student ? $student->phone : null;
        $payload['student_image'] = $signedStudentImg;
        $payload['student'] = $student ? [
            'id' => (int) $student->id,
            'sname' => $student->sname,
            'phone' => $student->phone,
            'image' => $signedStudentImg,
            'email' => $user->email,
        ] : null;
        $payload['roles'] = $roles;

        return $payload;
    }

    public function index(Request $request): JsonResponse
    {
        $studentSub = DB::table('students')
            ->select('user_id', DB::raw('MAX(id) as latest_student_id'))
            ->whereNull('deleted_at')
            ->whereNotNull('user_id')
            ->groupBy('user_id');

        $query = DB::table('users')
            ->leftJoinSub($studentSub, 'su', 'su.user_id', '=', 'users.id')
            ->leftJoin('students', 'students.id', '=', 'su.latest_student_id')
            ->select([
                'users.id',
                'users.name',
                'users.email',
                'users.email_verified_at',
                'users.must_change_password',
                'users.is_locked',
                'users.locked_reason',
                'users.last_login_at',
                'users.created_at',
                'users.updated_at',
                'students.id as student_id',
                'students.sname as student_name',
                'students.phone as student_phone',
                'students.image as student_image',
            ]);

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $lowerLike = '%' . mb_strtolower($search, 'UTF-8') . '%';
            $phoneVariants = $this->phoneVariants($search);
            $digits = preg_replace('/\D+/', '', $search);

            $query->where(function ($q) use ($lowerLike, $search, $phoneVariants, $digits) {
                $q->whereRaw('LOWER(users.name) LIKE ?', [$lowerLike])
                  ->orWhereRaw('LOWER(users.email) LIKE ?', [$lowerLike])
                  ->orWhereRaw('LOWER(COALESCE(students.sname, \'\')) LIKE ?', [$lowerLike])
                  ->orWhere('students.phone', 'LIKE', '%' . $search . '%');

                if (!empty($phoneVariants)) {
                    foreach ($phoneVariants as $variant) {
                        $q->orWhereRaw(
                            "REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(students.phone, ''), '+', ''), '-', ''), ' ', ''), '(', '') LIKE ?",
                            ['%' . ltrim($variant, '+') . '%']
                        );
                    }
                }

                if ($digits !== '' && !str_starts_with($digits, '0')) {
                    $q->orWhere('students.id', '=', (int) $digits);
                }
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 25)));
        $paginator = $query->orderByDesc('users.id')->paginate($perPage);

        $items = array_map(function ($row) {
            $signedImg = $row->student_id !== null
                ? \App\Services\StudentMediaService::signedStudentPhotoUrl((int) $row->student_id, $row->student_image)
                : null;
            return [
                'id' => (int) $row->id,
                'name' => $row->name,
                'email' => $row->email,
                'email_verified_at' => $row->email_verified_at,
                'must_change_password' => (bool) ($row->must_change_password ?? false),
                'is_locked' => (bool) ($row->is_locked ?? false),
                'locked_reason' => $row->locked_reason ?? null,
                'last_login_at' => $row->last_login_at ?? null,
                'created_at' => $row->created_at,
                'updated_at' => $row->updated_at,
                'student_id' => $row->student_id !== null ? (int) $row->student_id : null,
                'student_name' => $row->student_name,
                'student_phone' => $row->student_phone,
                'student_image' => $signedImg,
            ];
        }, $paginator->items());

        return $this->apiSuccess($items, 'Users fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    /**
     * Searchable student picker options for user create/edit.
     */
    public function studentOptions(Request $request): JsonResponse
    {
        $includeUserId = $request->filled('user_id') ? (int) $request->get('user_id') : null;
        $search = trim((string) $request->get('search', ''));
        $showAll = $request->boolean('all', false);

        $query = DB::table('students')
            ->whereNull('students.deleted_at')
            ->leftJoin('users', 'users.id', '=', 'students.user_id')
            ->select([
                'students.id',
                'students.sname',
                'students.phone',
                'students.image',
                'students.user_id',
                'users.email as linked_email',
            ]);

        if (!$showAll) {
            $query->where(function ($q) use ($includeUserId) {
                $q->whereNull('students.user_id')
                  ->orWhereNull('users.id');
                if ($includeUserId) {
                    $q->orWhere('students.user_id', $includeUserId);
                }
            });
        }

        if ($search !== '') {
            $lowerLike = '%' . mb_strtolower($search, 'UTF-8') . '%';
            $phoneVariants = $this->phoneVariants($search);
            $digits = preg_replace('/\D+/', '', $search);

            $query->where(function ($q) use ($lowerLike, $search, $phoneVariants, $digits) {
                $q->whereRaw('LOWER(students.sname) LIKE ?', [$lowerLike])
                  ->orWhere('students.phone', 'LIKE', '%' . $search . '%')
                  ->orWhereRaw('LOWER(COALESCE(users.email, \'\')) LIKE ?', [$lowerLike]);

                foreach ($phoneVariants as $variant) {
                    $q->orWhereRaw(
                        "REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(students.phone, ''), '+', ''), '-', ''), ' ', ''), '(', '') LIKE ?",
                        ['%' . ltrim($variant, '+') . '%']
                    );
                }

                if ($digits !== '') {
                    $q->orWhere('students.id', '=', (int) $digits);
                }
            });
        }

        if ($includeUserId) {
            $query->orderByRaw('CASE WHEN students.user_id = ? THEN 0 ELSE 1 END', [$includeUserId]);
        }

        $rows = $query->orderByDesc('students.id')->limit(50)->get();

        // Map known admission emails by normalized phone so unlinked students can prefill Email too.
        $admissionEmailByPhone = [];
        $phonesToLookup = [];
        foreach ($rows as $s) {
            if (!$s->linked_email && !empty($s->phone)) {
                $np = $this->normalizePhone($s->phone);
                if ($np !== '') {
                    $phonesToLookup[$np] = true;
                }
            }
        }
        if (!empty($phonesToLookup)) {
            $adms = DB::table('admissions')
                ->whereNull('deleted_at')
                ->whereNotNull('email')
                ->where('email', '!=', '')
                ->orderByDesc('id')
                ->get(['phone', 'email']);
            foreach ($adms as $a) {
                $np = $this->normalizePhone($a->phone);
                if ($np !== '' && isset($phonesToLookup[$np]) && !isset($admissionEmailByPhone[$np])) {
                    $admissionEmailByPhone[$np] = trim((string) $a->email);
                }
            }
        }

        $formatted = $rows->map(function ($s) use ($admissionEmailByPhone) {
            $np = $this->normalizePhone($s->phone);
            $resolvedEmail = $s->linked_email ?: ($np !== '' ? ($admissionEmailByPhone[$np] ?? null) : null);

            return [
                'id' => (int) $s->id,
                'sname' => $s->sname,
                'phone' => $s->phone,
                'image' => \App\Services\StudentMediaService::signedStudentPhotoUrl((int) $s->id, $s->image),
                'user_id' => $s->user_id !== null ? (int) $s->user_id : null,
                'linked_email' => $s->linked_email,
                'email' => $resolvedEmail,
            ];
        });

        return $this->apiSuccess($formatted, 'Student options fetched.');
    }

    public function show(int|string $id): JsonResponse
    {
        $user = User::find($id);
        if (!$user) {
            return $this->apiError('User not found.', 404);
        }

        return $this->apiSuccess($this->formatUserPayload($user), 'User fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $normalizedEmail = mb_strtolower(trim((string) $request->input('email', '')), 'UTF-8');
        if ($request->has('email')) {
            $request->merge(['email' => $normalizedEmail]);
        }
        if (!$request->has('password_confirmation') && $request->has('confirm_password')) {
            $request->merge(['password_confirmation' => $request->input('confirm_password')]);
        }

        $validated = $request->validate([
            'student_id' => 'nullable|integer|exists:students,id',
            'name' => 'required_without:student_id|nullable|string|max:191',
            'email' => 'required|email|max:191|unique:users,email',
            'password' => 'required|string|min:6|confirmed',
        ], [
            'email.unique' => 'A user account with this email address already exists.',
            'password.confirmed' => 'Password and confirm password do not match.',
        ]);

        $emailToSave = mb_strtolower(trim((string) $validated['email']), 'UTF-8');
        if (User::whereRaw('LOWER(TRIM(email)) = ?', [$emailToSave])->exists()) {
            return $this->apiError('Validation failed.', 422, [
                'email' => ['A user account with this email address already exists.'],
            ]);
        }

        $student = null;
        if (!empty($validated['student_id'])) {
            $student = Students::whereNull('deleted_at')->find($validated['student_id']);
            if (!$student) {
                return $this->apiError('Selected student could not be found.', 422, [
                    'student_id' => ['Selected student could not be found.'],
                ]);
            }
            if (!empty($student->user_id) && User::where('id', $student->user_id)->exists()) {
                return $this->apiError('Selected student is already linked to another user account.', 422, [
                    'student_id' => ['Selected student is already linked to another user account.'],
                ]);
            }
        }

        $name = trim((string) ($validated['name'] ?? ''));
        if ($name === '' && $student) {
            $name = (string) $student->sname;
        }

        try {
            $user = DB::transaction(function () use ($name, $emailToSave, $validated, $student) {
                $created = User::create([
                    'name' => $name,
                    'email' => $emailToSave,
                    'password' => Hash::make($validated['password']),
                ]);

                if ($student) {
                    $student->user_id = $created->id;
                    $student->save();
                }

                return $created;
            });
        } catch (QueryException $e) {
            if ((string) $e->getCode() === '23000') {
                return $this->apiError('Validation failed.', 422, [
                    'email' => ['A user account with this email address already exists.'],
                ]);
            }
            throw $e;
        }

        if ($student && !empty($student->phone)) {
            app(\App\Services\SmsService::class)->sendAuto('user_welcome', $student->phone, [
                'name' => (string) $student->sname,
                'email' => $emailToSave,
                'password' => (string) $validated['password'],
            ]);
        }

        return $this->apiSuccess($this->formatUserPayload($user), 'User created successfully.', 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $user = User::find($id);
        if (!$user) {
            return $this->apiError('User not found.', 404);
        }

        $normalizedEmail = mb_strtolower(trim((string) $request->input('email', '')), 'UTF-8');
        if ($request->has('email')) {
            $request->merge(['email' => $normalizedEmail]);
        }
        if (!$request->has('password_confirmation') && $request->has('confirm_password')) {
            $request->merge(['password_confirmation' => $request->input('confirm_password')]);
        }

        $validated = $request->validate([
            'student_id' => 'nullable|integer|exists:students,id',
            'name' => 'sometimes|required|string|max:191',
            'email' => 'required|email|max:191|unique:users,email,' . $user->id,
            'password' => 'nullable|string|min:6|confirmed',
        ], [
            'email.unique' => 'A user account with this email address already exists.',
            'password.confirmed' => 'Password and confirm password do not match.',
        ]);

        $emailToSave = mb_strtolower(trim((string) $validated['email']), 'UTF-8');
        if (User::whereRaw('LOWER(TRIM(email)) = ?', [$emailToSave])->where('id', '!=', $user->id)->exists()) {
            return $this->apiError('Validation failed.', 422, [
                'email' => ['A user account with this email address already exists.'],
            ]);
        }

        $student = null;
        if (!empty($validated['student_id'])) {
            $student = Students::whereNull('deleted_at')->find($validated['student_id']);
            if (!$student) {
                return $this->apiError('Selected student could not be found.', 422, [
                    'student_id' => ['Selected student could not be found.'],
                ]);
            }
            if (!empty($student->user_id) && (int) $student->user_id !== (int) $user->id && User::where('id', $student->user_id)->exists()) {
                return $this->apiError('Selected student is already linked to another user account.', 422, [
                    'student_id' => ['Selected student is already linked to another user account.'],
                ]);
            }
        }

        try {
            DB::transaction(function () use ($user, $validated, $emailToSave, $student, $request) {
                $data = [
                    'email' => $emailToSave,
                ];
                if (array_key_exists('name', $validated)) {
                    $data['name'] = trim((string) $validated['name']);
                } elseif ($student && $user->name === '') {
                    $data['name'] = $student->sname;
                }
                if (!empty($validated['password'])) {
                    $data['password'] = Hash::make($validated['password']);
                }

                $user->forceFill($data)->save();

                if ($request->has('student_id')) {
                    $prevStudents = Students::where('user_id', $user->id)->whereNull('deleted_at');
                    if ($student) {
                        $prevStudents->where('id', '!=', $student->id);
                    }
                    $prevStudents->update(['user_id' => null]);

                    if ($student && (int) $student->user_id !== (int) $user->id) {
                        $student->user_id = $user->id;
                        $student->save();
                    }
                }
            });
        } catch (QueryException $e) {
            if ((string) $e->getCode() === '23000') {
                return $this->apiError('Validation failed.', 422, [
                    'email' => ['A user account with this email address already exists.'],
                ]);
            }
            throw $e;
        }

        return $this->apiSuccess($this->formatUserPayload($user->fresh()), 'User updated successfully.');
    }

    public function resetPassword(Request $request, int|string $id): JsonResponse
    {
        $user = User::find($id);
        if (!$user) {
            return $this->apiError('User not found.', 404);
        }

        $validated = $request->validate([
            'temp_password' => 'nullable|string|min:8|max:64',
            'force_change' => 'nullable|boolean',
        ]);

        $tempPassword = !empty($validated['temp_password'])
            ? (string) $validated['temp_password']
            : ('ICBD' . random_int(100000, 999999));

        $forceChange = array_key_exists('force_change', $validated) ? (bool) $validated['force_change'] : true;

        $user->password = Hash::make($tempPassword);
        $user->must_change_password = $forceChange;
        $user->save();

        // Revoke active student tokens so old sessions must re-authenticate
        $user->tokens()->delete();

        $studentForSms = Students::where('user_id', $user->id)->whereNull('deleted_at')->orderByDesc('id')->first();
        if ($studentForSms && !empty($studentForSms->phone)) {
            app(\App\Services\SmsService::class)->sendAuto('password_reset', $studentForSms->phone, [
                'name' => (string) $studentForSms->sname,
                'email' => (string) $user->email,
                'password' => $tempPassword,
            ]);
        }

        return $this->apiSuccess([
            'user' => $this->formatUserPayload($user->fresh()),
            'temp_password' => $tempPassword,
            'must_change_password' => $forceChange,
        ], 'Temporary password generated and student forced to change password on next login.');
    }

    public function toggleLock(Request $request, int|string $id): JsonResponse
    {
        $user = User::find($id);
        if (!$user) {
            return $this->apiError('User not found.', 404);
        }

        $validated = $request->validate([
            'is_locked' => 'required|boolean',
            'locked_reason' => 'nullable|string|max:255',
        ]);

        $lock = (bool) $validated['is_locked'];
        $reason = trim(strip_tags((string) ($validated['locked_reason'] ?? '')));

        if ($lock && $reason === '') {
            return $this->apiError('A reason is required when locking a student portal account.', 422, [
                'locked_reason' => ['Please provide a reason for locking this account.'],
            ]);
        }

        $user->is_locked = $lock;
        $user->locked_reason = $lock ? $reason : null;
        $user->save();

        if ($lock) {
            $user->tokens()->delete();
        }

        return $this->apiSuccess(
            $this->formatUserPayload($user->fresh()),
            $lock ? 'Student portal account locked.' : 'Student portal account unlocked.'
        );
    }

    public function destroy(int|string $id): JsonResponse
    {
        $user = User::find($id);
        if (!$user) {
            return $this->apiError('User not found.', 404);
        }

        DB::transaction(function () use ($user) {
            Students::where('user_id', $user->id)->update(['user_id' => null]);
            $user->delete();
        });

        return $this->apiSuccess(null, 'User deleted successfully.');
    }
}
