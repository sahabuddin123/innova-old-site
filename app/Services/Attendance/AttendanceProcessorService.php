<?php

namespace App\Services\Attendance;

use App\Models\BiometricAttendanceLog;
use App\Models\BiometricDevice;
use App\Models\BiometricUserMapping;
use App\Models\StaffAttendance;
use App\Models\StudentAttendance;
use App\Models\Students;
use App\Models\Teachers;
use Carbon\Carbon;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

/**
 * Unified attendance processor for QR Kiosk scans, Classroom QR check-ins,
 * ZKTeco ADMS HTTP Push, ZKTeco LAN Pull, and USB attlog.dat / CSV imports.
 */
class AttendanceProcessorService
{
    /**
     * Parse scanned QR payload from Student ID card, Staff ID card, or direct input.
     * Supports:
     *  - https://innovacomputersbd.com/std/671  (or /std/671)
     *  - https://innovacomputersbd.com/emp/ICBDEP-2001 (or /emp/ICBDEP-2001)
     *  - STD:671 / STUDENT:671
     *  - EMP:ICBDEP-2001 / STAFF:1 / ICBDEP-2001
     *  - Bare numeric student ID (e.g. 671)
     */
    public function parseQrPayload(string $raw, string $mode = 'auto'): array
    {
        $text = trim($raw);
        if ($text === '') {
            return ['type' => null, 'identifier' => null];
        }

        // 1. Check /std/{id} URL pattern
        if (preg_match('~(?:^|/)std/(\d+)(?:[/?#]|$)~i', $text, $m)) {
            return ['type' => 'student', 'identifier' => (string) ((int) $m[1])];
        }

        // 2. Check /emp/{code} URL pattern
        if (preg_match('~(?:^|/)emp/([A-Za-z0-9\-_]+)(?:[/?#]|$)~i', $text, $m)) {
            return ['type' => 'staff', 'identifier' => strtoupper(trim($m[1]))];
        }

        // 3. Explicit prefixes STD: / STUDENT: / EMP: / STAFF:
        if (preg_match('/^(?:STD|STUDENT)[:#\-\s]+(\d+)$/i', $text, $m)) {
            return ['type' => 'student', 'identifier' => (string) ((int) $m[1])];
        }
        if (preg_match('/^(?:EMP|STAFF|STF)[:#\-\s]+([A-Za-z0-9\-_]+)$/i', $text, $m)) {
            return ['type' => 'staff', 'identifier' => strtoupper(trim($m[1]))];
        }

        // 4. Staff employee code format (e.g. ICBDEP-2001)
        if (preg_match('/^ICBDEP[\-_]?\d+$/i', $text)) {
            return ['type' => 'staff', 'identifier' => strtoupper($text)];
        }

        // 5. Bare numeric ID (respect requested mode)
        if (ctype_digit($text)) {
            if ($mode === 'staff') {
                return ['type' => 'staff', 'identifier' => $text];
            }
            return ['type' => 'student', 'identifier' => $text];
        }

        return ['type' => $mode === 'staff' ? 'staff' : null, 'identifier' => $text];
    }

    /**
     * Resolve a ZKTeco biometric PIN to a Student or Staff model.
     */
    public function resolvePersonFromPin(string $pin, ?BiometricDevice $device = null): ?array
    {
        $pin = trim($pin);
        if ($pin === '') {
            return null;
        }

        // 1. Explicit device-specific mapping first, then global mapping
        $mapping = null;
        if ($device) {
            $mapping = BiometricUserMapping::where('is_active', true)
                ->where('device_scope_key', (string) $device->id)
                ->where('biometric_pin', $pin)
                ->first();
        }
        if (!$mapping) {
            $mapping = BiometricUserMapping::where('is_active', true)
                ->where('device_scope_key', 'global')
                ->where('biometric_pin', $pin)
                ->first();
        }

        if ($mapping) {
            if ($mapping->person_type === 'student') {
                $student = Students::whereNull('deleted_at')->find($mapping->person_id);
                if ($student) {
                    return ['type' => 'student', 'id' => (int) $student->id, 'record' => $student, 'matched_via' => 'explicit_mapping'];
                }
            } elseif ($mapping->person_type === 'staff') {
                $staff = Teachers::whereNull('deleted_at')->find($mapping->person_id);
                if ($staff) {
                    return ['type' => 'staff', 'id' => (int) $staff->id, 'record' => $staff, 'matched_via' => 'explicit_mapping'];
                }
            }
        }

        // 2. Auto-match fallback if enabled on device (or when no device is bound)
        $autoMatch = $device ? (bool) $device->auto_match_id : true;
        if (!$autoMatch) {
            return null;
        }

        $target = $device?->default_target ?: 'auto';

        // Helper for staff resolution
        $findStaff = function (string $code): ?Teachers {
            $upper = strtoupper($code);
            $byCode = Teachers::whereNull('deleted_at')
                ->where(function ($q) use ($upper, $code) {
                    $q->whereRaw('UPPER(stuffid) = ?', [$upper])
                      ->orWhere('stuffid', 'LIKE', '%-' . $code);
                })
                ->first();
            if ($byCode) {
                return $byCode;
            }
            if (ctype_digit($code)) {
                return Teachers::whereNull('deleted_at')->find((int) $code);
            }
            return null;
        };

        $findStudent = function (string $code): ?Students {
            if (ctype_digit($code)) {
                return Students::whereNull('deleted_at')->find((int) $code);
            }
            return null;
        };

        if ($target === 'staff') {
            $staff = $findStaff($pin);
            return $staff ? ['type' => 'staff', 'id' => (int) $staff->id, 'record' => $staff, 'matched_via' => 'auto_staff'] : null;
        }

        if ($target === 'student') {
            $student = $findStudent($pin);
            return $student ? ['type' => 'student', 'id' => (int) $student->id, 'record' => $student, 'matched_via' => 'auto_student'] : null;
        }

        // Auto mode: check explicit staff code first (e.g. ICBDEP-2001 or suffix match like 2001),
        // then Student exact ID, then Staff numeric ID
        if (str_starts_with(strtoupper($pin), 'ICBDEP')) {
            $staff = $findStaff($pin);
            if ($staff) {
                return ['type' => 'staff', 'id' => (int) $staff->id, 'record' => $staff, 'matched_via' => 'auto_staff_code'];
            }
        }

        if (ctype_digit($pin)) {
            $staffSuffix = Teachers::whereNull('deleted_at')
                ->where('stuffid', 'LIKE', '%-' . $pin)
                ->first();
            if ($staffSuffix) {
                return ['type' => 'staff', 'id' => (int) $staffSuffix->id, 'record' => $staffSuffix, 'matched_via' => 'auto_staff_suffix'];
            }

            $student = $findStudent($pin);
            if ($student) {
                return ['type' => 'student', 'id' => (int) $student->id, 'record' => $student, 'matched_via' => 'auto_student_id'];
            }

            $staffById = Teachers::whereNull('deleted_at')->find((int) $pin);
            if ($staffById) {
                return ['type' => 'staff', 'id' => (int) $staffById->id, 'record' => $staffById, 'matched_via' => 'auto_staff_id'];
            }
        }

        return null;
    }

    /**
     * Ingest a single biometric punch into biometric_attendance_logs and apply attendance if mapped.
     *
     * @return array{inserted: bool, duplicate: bool, processed: bool, person_type: ?string, person_id: ?int, note: string, log_id: ?int}
     */
    public function ingestBiometricPunch(array $punch, ?BiometricDevice $device, string $syncSource): array
    {
        $deviceSn = $device?->serial_number ?: ($punch['device_sn'] ?? 'MANUAL');
        $pin = trim((string) ($punch['biometric_pin'] ?? ''));
        /** @var Carbon $punchTime */
        $punchTime = $punch['punch_time'] instanceof Carbon
            ? $punch['punch_time']->copy()->setTimezone('Asia/Dhaka')
            : Carbon::parse((string) $punch['punch_time'], 'Asia/Dhaka');

        $punchState = (int) ($punch['punch_state'] ?? 0);
        $verifyModeCode = (int) ($punch['verify_mode'] ?? 1);

        // Deduplicate strictly on (device_sn, biometric_pin, punch_time)
        $existing = BiometricAttendanceLog::where('device_sn', $deviceSn)
            ->where('biometric_pin', $pin)
            ->where('punch_time', $punchTime->format('Y-m-d H:i:s'))
            ->first();

        if ($existing) {
            return [
                'inserted' => false,
                'duplicate' => true,
                'processed' => (bool) $existing->processed,
                'person_type' => $existing->person_type,
                'person_id' => $existing->person_id,
                'note' => 'Duplicate punch skipped',
                'log_id' => (int) $existing->id,
            ];
        }

        try {
            $log = BiometricAttendanceLog::create([
                'device_id' => $device?->id,
                'device_sn' => $deviceSn,
                'biometric_pin' => $pin,
                'punch_time' => $punchTime->format('Y-m-d H:i:s'),
                'punch_state' => $punchState,
                'verify_mode' => $verifyModeCode,
                'sync_source' => $syncSource,
                'processed' => false,
                'raw_payload' => $punch['raw_payload'] ?? null,
            ]);
        } catch (QueryException $e) {
            // Concurrent insert race on unique key
            if ((int) ($e->errorInfo[1] ?? 0) === 1062) {
                return [
                    'inserted' => false,
                    'duplicate' => true,
                    'processed' => true,
                    'person_type' => null,
                    'person_id' => null,
                    'note' => 'Duplicate punch skipped',
                    'log_id' => null,
                ];
            }
            throw $e;
        }

        $res = $this->processBiometricLog($log, $device);
        return array_merge(['inserted' => true, 'duplicate' => false, 'log_id' => (int) $log->id], $res);
    }

    /**
     * Attempt to process an existing BiometricAttendanceLog row into student_attendances or staff_attendances.
     */
    public function processBiometricLog(BiometricAttendanceLog $log, ?BiometricDevice $device = null): array
    {
        $device = $device ?: ($log->device_id ? BiometricDevice::find($log->device_id) : null);
        $resolved = $this->resolvePersonFromPin($log->biometric_pin, $device);

        if (!$resolved) {
            $log->update([
                'processed' => false,
                'process_note' => "Unmapped PIN '{$log->biometric_pin}' — add a user mapping and reprocess.",
            ]);
            return [
                'processed' => false,
                'person_type' => null,
                'person_id' => null,
                'note' => 'Unmapped PIN',
            ];
        }

        $punchTime = Carbon::parse($log->punch_time, 'Asia/Dhaka');
        $source = match ($log->sync_source) {
            'adms_push' => 'zkteco_push',
            'lan_pull' => 'zkteco_pull',
            default => 'zkteco_import',
        };
        $verifyLabel = BiometricAttendanceLog::verifyModeLabel((int) $log->verify_mode);
        $lateAfter = $device?->late_threshold_time ? substr((string) $device->late_threshold_time, 0, 5) : null;
        $checkMode = ((int) $log->punch_state === 1) ? 'out' : 'auto';

        if ($resolved['type'] === 'student') {
            /** @var Students $student */
            $student = $resolved['record'];
            if ((int) ($student->batch_id ?? 0) <= 0) {
                $log->update([
                    'person_type' => 'student',
                    'person_id' => (int) $student->id,
                    'processed' => false,
                    'process_note' => "Student #{$student->id} has no assigned batch.",
                ]);
                return [
                    'processed' => false,
                    'person_type' => 'student',
                    'person_id' => (int) $student->id,
                    'note' => 'Student has no batch',
                ];
            }

            $applied = $this->applyStudentPunch(
                $student,
                $punchTime,
                $source,
                $verifyLabel,
                $device?->id,
                $lateAfter,
                $checkMode
            );
            $note = "Student #{$student->id} ({$student->sname}) {$applied['action']} ({$applied['status']}) via {$resolved['matched_via']}";
        } else {
            /** @var Teachers $staff */
            $staff = $resolved['record'];
            $applied = $this->applyStaffPunch(
                $staff,
                $punchTime,
                $source,
                $verifyLabel,
                $device?->id,
                $lateAfter,
                $checkMode,
                null,
                $device?->branch_id
            );
            $note = "Staff {$staff->stuffid} ({$staff->name}) {$applied['action']} ({$applied['status']}) via {$resolved['matched_via']}";
        }

        $log->update([
            'person_type' => $resolved['type'],
            'person_id' => $resolved['id'],
            'processed' => true,
            'process_note' => substr($note, 0, 255),
        ]);

        return [
            'processed' => true,
            'person_type' => $resolved['type'],
            'person_id' => $resolved['id'],
            'note' => $note,
        ];
    }

    /**
     * Reprocess all unprocessed biometric logs (e.g. after adding new PIN mappings).
     */
    public function reprocessUnprocessedLogs(?int $deviceId = null): array
    {
        $query = BiometricAttendanceLog::where('processed', false)->orderBy('punch_time');
        if ($deviceId) {
            $query->where('device_id', $deviceId);
        }

        $logs = $query->limit(2000)->get();
        $processed = 0;
        $stillUnmapped = 0;

        foreach ($logs as $log) {
            $res = $this->processBiometricLog($log);
            if ($res['processed']) {
                $processed++;
            } else {
                $stillUnmapped++;
            }
        }

        return [
            'checked' => $logs->count(),
            'processed' => $processed,
            'unmapped' => $stillUnmapped,
        ];
    }

    /**
     * Apply a check-in / check-out punch to student_attendances.
     */
    public function applyStudentPunch(
        Students $student,
        Carbon $punchTime,
        string $source,
        ?string $verifyMode = 'qr',
        ?int $deviceId = null,
        ?string $lateAfter = null,
        string $checkMode = 'auto',
        ?int $markedBy = null,
        ?int $batchIdOverride = null
    ): array {
        $dt = $punchTime->copy()->setTimezone('Asia/Dhaka');
        $date = $dt->toDateString();
        $timeStr = $dt->format('H:i:s');
        $batchId = $batchIdOverride ?: (int) $student->batch_id;

        $existing = StudentAttendance::where('batch_id', $batchId)
            ->where('student_id', $student->id)
            ->where('attendance_date', $date)
            ->first();

        $computedStatus = $this->determineStatus($timeStr, $lateAfter);

        if (!$existing) {
            $rec = StudentAttendance::create([
                'batch_id' => $batchId,
                'student_id' => (int) $student->id,
                'attendance_date' => $date,
                'check_in_time' => $checkMode === 'out' ? null : $timeStr,
                'check_out_time' => $checkMode === 'out' ? $timeStr : null,
                'status' => $computedStatus,
                'source' => $source,
                'device_id' => $deviceId,
                'verify_mode' => $verifyMode,
                'marked_by' => $markedBy,
            ]);
            return [
                'action' => $checkMode === 'out' ? 'checked_out' : 'checked_in',
                'status' => $rec->status,
                'record' => $rec,
            ];
        }

        // Existing record for today — handle check-in vs check-out intelligently
        $action = 'updated';
        if ($checkMode === 'in') {
            if (!$existing->check_in_time || $timeStr < $existing->check_in_time) {
                $existing->check_in_time = $timeStr;
            }
            if ($existing->status === 'absent') {
                $existing->status = $computedStatus;
            }
            $action = 'checked_in';
        } elseif ($checkMode === 'out') {
            if (!$existing->check_out_time || $timeStr > $existing->check_out_time) {
                $existing->check_out_time = $timeStr;
            }
            $action = 'checked_out';
        } else {
            // Auto mode: first punch is check_in, subsequent later punch is check_out
            if (!$existing->check_in_time) {
                $existing->check_in_time = $timeStr;
                if ($existing->status === 'absent') {
                    $existing->status = $computedStatus;
                }
                $action = 'checked_in';
            } elseif ($timeStr < $existing->check_in_time) {
                if (!$existing->check_out_time) {
                    $existing->check_out_time = $existing->check_in_time;
                }
                $existing->check_in_time = $timeStr;
                $action = 'checked_in';
            } elseif ($timeStr > $existing->check_in_time) {
                if (!$existing->check_out_time || $timeStr > $existing->check_out_time) {
                    $existing->check_out_time = $timeStr;
                }
                $action = 'checked_out';
            } else {
                $action = 'already_checked_in';
            }
        }

        if ($existing->source === 'manual' && $source !== 'manual') {
            $existing->source = $source;
        }
        if ($deviceId) {
            $existing->device_id = $deviceId;
        }
        if ($verifyMode) {
            $existing->verify_mode = $verifyMode;
        }
        if ($markedBy) {
            $existing->marked_by = $markedBy;
        }
        $existing->save();

        return [
            'action' => $action,
            'status' => $existing->status,
            'record' => $existing,
        ];
    }

    /**
     * Apply a check-in / check-out punch to staff_attendances.
     */
    public function applyStaffPunch(
        Teachers $staff,
        Carbon $punchTime,
        string $source,
        ?string $verifyMode = 'qr',
        ?int $deviceId = null,
        ?string $lateAfter = null,
        string $checkMode = 'auto',
        ?int $markedBy = null,
        ?int $branchId = null
    ): array {
        $dt = $punchTime->copy()->setTimezone('Asia/Dhaka');
        $date = $dt->toDateString();
        $timeStr = $dt->format('H:i:s');

        $existing = StaffAttendance::where('staff_id', $staff->id)
            ->where('attendance_date', $date)
            ->first();

        $computedStatus = $this->determineStatus($timeStr, $lateAfter);

        if (!$existing) {
            $rec = StaffAttendance::create([
                'staff_id' => (int) $staff->id,
                'branch_id' => $branchId,
                'attendance_date' => $date,
                'check_in_time' => $checkMode === 'out' ? null : $timeStr,
                'check_out_time' => $checkMode === 'out' ? $timeStr : null,
                'status' => $computedStatus,
                'source' => $source,
                'device_id' => $deviceId,
                'verify_mode' => $verifyMode,
                'marked_by' => $markedBy,
            ]);
            return [
                'action' => $checkMode === 'out' ? 'checked_out' : 'checked_in',
                'status' => $rec->status,
                'record' => $rec,
            ];
        }

        $action = 'updated';
        if ($checkMode === 'in') {
            if (!$existing->check_in_time || $timeStr < $existing->check_in_time) {
                $existing->check_in_time = $timeStr;
            }
            if ($existing->status === 'absent') {
                $existing->status = $computedStatus;
            }
            $action = 'checked_in';
        } elseif ($checkMode === 'out') {
            if (!$existing->check_out_time || $timeStr > $existing->check_out_time) {
                $existing->check_out_time = $timeStr;
            }
            $action = 'checked_out';
        } else {
            if (!$existing->check_in_time) {
                $existing->check_in_time = $timeStr;
                if ($existing->status === 'absent') {
                    $existing->status = $computedStatus;
                }
                $action = 'checked_in';
            } elseif ($timeStr < $existing->check_in_time) {
                if (!$existing->check_out_time) {
                    $existing->check_out_time = $existing->check_in_time;
                }
                $existing->check_in_time = $timeStr;
                $action = 'checked_in';
            } elseif ($timeStr > $existing->check_in_time) {
                if (!$existing->check_out_time || $timeStr > $existing->check_out_time) {
                    $existing->check_out_time = $timeStr;
                }
                $action = 'checked_out';
            } else {
                $action = 'already_checked_in';
            }
        }

        if ($existing->source === 'manual' && $source !== 'manual') {
            $existing->source = $source;
        }
        if ($branchId && !$existing->branch_id) {
            $existing->branch_id = $branchId;
        }
        if ($deviceId) {
            $existing->device_id = $deviceId;
        }
        if ($verifyMode) {
            $existing->verify_mode = $verifyMode;
        }
        if ($markedBy) {
            $existing->marked_by = $markedBy;
        }
        $existing->save();

        return [
            'action' => $action,
            'status' => $existing->status,
            'record' => $existing,
        ];
    }

    private function determineStatus(string $timeStr, ?string $lateAfter): string
    {
        if (!$lateAfter || trim($lateAfter) === '') {
            return 'present';
        }
        $cutoff = strlen(trim($lateAfter)) === 5 ? trim($lateAfter) . ':00' : trim($lateAfter);
        return $timeStr > $cutoff ? 'late' : 'present';
    }
}
