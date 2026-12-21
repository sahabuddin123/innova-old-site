<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Controller;
use App\Models\Batchs;
use App\Models\QrAttendanceSession;
use App\Models\StaffAttendance;
use App\Models\StudentAttendance;
use App\Models\Students;
use App\Models\Teachers;
use App\Services\Attendance\AttendanceProcessorService;
use App\Services\StudentMediaService;
use App\Traits\ApiResponseTrait;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class QrAttendanceController extends Controller
{
    use ApiResponseTrait;

    public function __construct(
        private readonly AttendanceProcessorService $processor
    ) {
    }

    /**
     * Admin / Teacher Kiosk QR Scanner endpoint.
     * Scans Student ID Card QR (/std/{id}), Staff ID Card QR (/emp/{stuffid}), or typed ID.
     */
    public function scan(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'payload' => 'required|string|max:500',
            'mode' => 'nullable|in:auto,student,staff',
            'entry_method' => 'nullable|in:qr,manual',
            'batch_id' => 'nullable|integer|exists:batchs,id',
            'date' => 'nullable|date',
            'check_type' => 'nullable|in:auto,in,out',
            'late_after' => 'nullable|date_format:H:i',
        ]);

        $mode = (string) ($validated['mode'] ?? 'auto');
        $entryMethod = (string) ($validated['entry_method'] ?? 'qr');
        $sourceValue = $entryMethod === 'manual' ? 'manual' : 'qr_card';
        $verifyModeValue = $entryMethod === 'manual' ? 'manual' : 'qr';
        $checkType = (string) ($validated['check_type'] ?? 'auto');
        $lateAfter = $validated['late_after'] ?? null;
        $batchFilterId = !empty($validated['batch_id']) ? (int) $validated['batch_id'] : null;

        $now = now('Asia/Dhaka');
        $punchTime = !empty($validated['date'])
            ? Carbon::parse($validated['date'] . ' ' . $now->format('H:i:s'), 'Asia/Dhaka')
            : $now;

        $parsed = $this->processor->parseQrPayload((string) $validated['payload'], $mode);
        $personType = $parsed['type'];
        $identifier = $parsed['identifier'];

        if (!$personType || !$identifier) {
            return $this->apiError('Unrecognized QR code or ID. Scan a valid Student or Staff ID card QR.', 422);
        }

        if ($mode !== 'auto' && $personType !== $mode) {
            return $this->apiError("Scanner is locked to {$mode} mode, but scanned a {$personType} ID card.", 422);
        }

        $adminId = $request->user()?->id;

        if ($personType === 'student') {
            $student = Students::with(['StudentsCourses:id,name', 'StudentsBatchs:id,batchnum'])
                ->whereNull('deleted_at')
                ->find((int) $identifier);

            if (!$student) {
                return $this->apiError("Student #{$identifier} not found.", 404);
            }

            if ((int) ($student->batch_id ?? 0) <= 0) {
                return $this->apiError("Student #{$student->id} ({$student->sname}) has no assigned batch.", 422);
            }

            if ($batchFilterId && (int) $student->batch_id !== $batchFilterId) {
                $actualBatch = $student->StudentsBatchs?->batchnum ?: ('Batch #' . $student->batch_id);
                return $this->apiError(
                    "{$student->sname} (#{$student->id}) belongs to {$actualBatch}, not the selected batch.",
                    422
                );
            }

            $applied = $this->processor->applyStudentPunch(
                $student,
                $punchTime,
                $sourceValue,
                $verifyModeValue,
                null,
                $lateAfter,
                $checkType,
                $adminId
            );

            /** @var StudentAttendance $rec */
            $rec = $applied['record'];
            $photoUrl = StudentMediaService::signedStudentPhotoUrl((int) $student->id, $student->getRawOriginal('image'));

            return $this->apiSuccess([
                'person_type' => 'student',
                'action' => $applied['action'],
                'status' => $applied['status'],
                'attendance_date' => $rec->attendance_date,
                'check_in_time' => $rec->check_in_time ? substr((string) $rec->check_in_time, 0, 5) : null,
                'check_out_time' => $rec->check_out_time ? substr((string) $rec->check_out_time, 0, 5) : null,
                'source' => $rec->source,
                'verify_mode' => $rec->verify_mode,
                'entry_method' => $entryMethod,
                'person' => [
                    'id' => (int) $student->id,
                    'code' => '#' . $student->id,
                    'name' => $student->sname,
                    'phone' => $student->phone,
                    'subtitle' => trim(($student->StudentsCourses?->name ?: '') . ' · ' . ($student->StudentsBatchs?->batchnum ?: ''), ' ·'),
                    'batch_id' => (int) $student->batch_id,
                    'batch_name' => $student->StudentsBatchs?->batchnum ?: '-',
                    'photo_url' => $photoUrl,
                ],
            ], $this->buildActionMessage($student->sname, $applied['action'], $applied['status']));
        }

        // Staff scan
        $staff = Teachers::whereNull('deleted_at')
            ->where(function ($q) use ($identifier) {
                $q->whereRaw('UPPER(stuffid) = ?', [strtoupper($identifier)]);
                if (ctype_digit($identifier)) {
                    $q->orWhere('id', (int) $identifier)
                      ->orWhere('stuffid', 'LIKE', '%-' . $identifier);
                }
            })
            ->first();

        if (!$staff) {
            return $this->apiError("Staff member '{$identifier}' not found.", 404);
        }

        $applied = $this->processor->applyStaffPunch(
            $staff,
            $punchTime,
            $sourceValue,
            $verifyModeValue,
            null,
            $lateAfter,
            $checkType,
            $adminId
        );

        /** @var StaffAttendance $rec */
        $rec = $applied['record'];
        $photoUrl = !empty($staff->image) ? url('storage/' . ltrim((string) $staff->image, '/')) : null;

        return $this->apiSuccess([
            'person_type' => 'staff',
            'action' => $applied['action'],
            'status' => $applied['status'],
            'attendance_date' => $rec->attendance_date,
            'check_in_time' => $rec->check_in_time ? substr((string) $rec->check_in_time, 0, 5) : null,
            'check_out_time' => $rec->check_out_time ? substr((string) $rec->check_out_time, 0, 5) : null,
            'source' => $rec->source,
            'verify_mode' => $rec->verify_mode,
            'entry_method' => $entryMethod,
            'person' => [
                'id' => (int) $staff->id,
                'code' => $staff->stuffid ?: ('STF-' . $staff->id),
                'name' => $staff->name,
                'phone' => $staff->phone,
                'subtitle' => trim(($staff->designation ?: 'Staff') . ($staff->department ? ' · ' . $staff->department : ''), ' ·'),
                'photo_url' => $photoUrl,
            ],
        ], $this->buildActionMessage($staff->name, $applied['action'], $applied['status']));
    }

    /**
     * Recent QR & biometric check-ins for a date (default today Asia/Dhaka) for Kiosk live feed.
     */
    public function recentScans(Request $request): JsonResponse
    {
        $date = trim((string) $request->get('date', now('Asia/Dhaka')->toDateString()));
        $limit = max(5, min(100, (int) $request->get('limit', 25)));

        $studentRows = StudentAttendance::with(['student:id,sname,phone', 'batch:id,batchnum'])
            ->where('attendance_date', $date)
            ->where(function ($q) {
                $q->where('source', '!=', 'manual')
                  ->orWhereNotNull('check_in_time')
                  ->orWhereNotNull('check_out_time');
            })
            ->orderByDesc('updated_at')
            ->limit($limit)
            ->get()
            ->map(fn (StudentAttendance $r) => [
                'id' => 'stu-' . $r->id,
                'person_type' => 'student',
                'person_id' => (int) $r->student_id,
                'code' => '#' . $r->student_id,
                'name' => $r->student?->sname ?: ('Student #' . $r->student_id),
                'subtitle' => $r->batch?->batchnum ?: '-',
                'status' => $r->status,
                'source' => $r->source ?: 'manual',
                'verify_mode' => $r->verify_mode,
                'check_in_time' => $r->check_in_time ? substr((string) $r->check_in_time, 0, 5) : null,
                'check_out_time' => $r->check_out_time ? substr((string) $r->check_out_time, 0, 5) : null,
                'updated_at' => $r->updated_at?->setTimezone('Asia/Dhaka')->toDateTimeString(),
            ]);

        $staffRows = StaffAttendance::with(['staff:id,stuffid,name,designation'])
            ->where('attendance_date', $date)
            ->where(function ($q) {
                $q->where('source', '!=', 'manual')
                  ->orWhereNotNull('check_in_time')
                  ->orWhereNotNull('check_out_time');
            })
            ->orderByDesc('updated_at')
            ->limit($limit)
            ->get()
            ->map(fn (StaffAttendance $r) => [
                'id' => 'stf-' . $r->id,
                'person_type' => 'staff',
                'person_id' => (int) $r->staff_id,
                'code' => $r->staff?->stuffid ?: ('STF-' . $r->staff_id),
                'name' => $r->staff?->name ?: ('Staff #' . $r->staff_id),
                'subtitle' => $r->staff?->designation ?: 'Staff',
                'status' => $r->status,
                'source' => $r->source ?: 'manual',
                'verify_mode' => $r->verify_mode,
                'check_in_time' => $r->check_in_time ? substr((string) $r->check_in_time, 0, 5) : null,
                'check_out_time' => $r->check_out_time ? substr((string) $r->check_out_time, 0, 5) : null,
                'updated_at' => $r->updated_at?->setTimezone('Asia/Dhaka')->toDateTimeString(),
            ]);

        $merged = $studentRows->concat($staffRows)
            ->sortByDesc('updated_at')
            ->take($limit)
            ->values();

        return $this->apiSuccess([
            'date' => $date,
            'scans' => $merged,
        ], 'Recent scans fetched.')->header('Cache-Control', 'no-store, no-cache, must-revalidate');
    }

    /**
     * List classroom dynamic QR sessions.
     */
    public function sessions(Request $request): JsonResponse
    {
        $query = QrAttendanceSession::with('batch:id,batchnum')
            ->orderByDesc('id');

        if ($request->filled('batch_id') && ctype_digit((string) $request->get('batch_id'))) {
            $query->where('batch_id', (int) $request->get('batch_id'));
        }
        if ($request->boolean('active_only')) {
            $query->where('is_active', true)->where('expires_at', '>', now());
        }

        $items = $query->limit(30)->get()->map(fn (QrAttendanceSession $s) => $this->formatSession($s))->values();

        return $this->apiSuccess($items, 'QR attendance sessions fetched.')
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate');
    }

    /**
     * Create a new expiring classroom QR session for student portal self check-in.
     */
    public function createSession(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'batch_id' => 'required|integer|exists:batchs,id',
            'attendance_date' => 'nullable|date',
            'duration_minutes' => 'nullable|integer|min:1|max:240',
            'late_after_time' => 'nullable|date_format:H:i',
        ]);

        $batch = Batchs::whereNull('deleted_at')->find((int) $validated['batch_id']);
        if (!$batch) {
            return $this->apiError('Batch not found.', 404);
        }

        $date = !empty($validated['attendance_date'])
            ? (string) $validated['attendance_date']
            : now('Asia/Dhaka')->toDateString();
        $duration = (int) ($validated['duration_minutes'] ?? 15);

        // Deactivate any older open sessions for this batch + date
        QrAttendanceSession::where('batch_id', $batch->id)
            ->where('attendance_date', $date)
            ->where('is_active', true)
            ->update(['is_active' => false]);

        $session = QrAttendanceSession::create([
            'batch_id' => (int) $batch->id,
            'attendance_date' => $date,
            'token' => bin2hex(random_bytes(20)),
            'short_code' => $this->generateShortCode(),
            'late_after_time' => !empty($validated['late_after_time']) ? $validated['late_after_time'] . ':00' : null,
            'expires_at' => now()->addMinutes($duration),
            'is_active' => true,
            'created_by' => $request->user()?->id,
        ]);

        $session->load('batch:id,batchnum');

        return $this->apiSuccess($this->formatSession($session), 'Classroom QR session created.', 201);
    }

    /**
     * Rotate QR token & short code to prevent screenshot sharing.
     */
    public function rotateSession(Request $request, int $id): JsonResponse
    {
        $session = QrAttendanceSession::with('batch:id,batchnum')->find($id);
        if (!$session) {
            return $this->apiError('QR session not found.', 404);
        }

        $extendMinutes = (int) $request->input('duration_minutes', 15);
        $extendMinutes = max(1, min(240, $extendMinutes));

        $session->update([
            'token' => bin2hex(random_bytes(20)),
            'short_code' => $this->generateShortCode(),
            'expires_at' => now()->addMinutes($extendMinutes),
            'is_active' => true,
        ]);

        return $this->apiSuccess($this->formatSession($session->fresh('batch:id,batchnum')), 'QR code rotated.');
    }

    /**
     * Close/deactivate a classroom QR session immediately.
     */
    public function closeSession(int $id): JsonResponse
    {
        $session = QrAttendanceSession::with('batch:id,batchnum')->find($id);
        if (!$session) {
            return $this->apiError('QR session not found.', 404);
        }

        $session->update(['is_active' => false]);
        return $this->apiSuccess($this->formatSession($session->fresh('batch:id,batchnum')), 'QR session closed.');
    }

    private function generateShortCode(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $code = '';
        for ($i = 0; $i < 6; $i++) {
            $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }
        return $code;
    }

    private function formatSession(QrAttendanceSession $session): array
    {
        $valid = $session->isCurrentlyValid();
        $qrPayload = 'INNOVA-QR:' . $session->token;
        $qrSvgDataUri = null;

        if ($valid) {
            try {
                $svg = (string) QrCode::format('svg')->size(280)->margin(1)->generate($qrPayload);
                $qrSvgDataUri = 'data:image/svg+xml;base64,' . base64_encode($svg);
            } catch (\Throwable) {
                $qrSvgDataUri = null;
            }
        }

        $checkedInCount = StudentAttendance::where('batch_id', $session->batch_id)
            ->where('attendance_date', $session->attendance_date)
            ->whereIn('status', ['present', 'late'])
            ->count();

        $qrCheckins = StudentAttendance::where('batch_id', $session->batch_id)
            ->where('attendance_date', $session->attendance_date)
            ->where('source', 'qr_session')
            ->count();

        $batchTotal = Students::whereNull('deleted_at')
            ->where('batch_id', $session->batch_id)
            ->count();

        return [
            'id' => (int) $session->id,
            'batch_id' => (int) $session->batch_id,
            'batch_name' => $session->batch?->batchnum ?: ('Batch #' . $session->batch_id),
            'attendance_date' => $session->attendance_date,
            'token' => $session->token,
            'qr_payload' => $qrPayload,
            'short_code' => $session->short_code,
            'late_after_time' => $session->late_after_time ? substr((string) $session->late_after_time, 0, 5) : null,
            'expires_at' => $session->expires_at?->toIso8601String(),
            'expires_at_dhaka' => $session->expires_at?->setTimezone('Asia/Dhaka')->format('Y-m-d h:i A'),
            'is_active' => (bool) $session->is_active,
            'is_valid' => $valid,
            'qr_svg_data_uri' => $qrSvgDataUri,
            'checked_in_count' => $checkedInCount,
            'qr_checkin_count' => $qrCheckins,
            'batch_total_students' => $batchTotal,
        ];
    }

    private function buildActionMessage(string $name, string $action, string $status): string
    {
        return match ($action) {
            'checked_in' => "{$name} checked IN (" . ucfirst($status) . ').',
            'checked_out' => "{$name} checked OUT.",
            'already_checked_in' => "{$name} is already checked in.",
            default => "{$name} attendance recorded (" . ucfirst($status) . ').',
        };
    }
}
