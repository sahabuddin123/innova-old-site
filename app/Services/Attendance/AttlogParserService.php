<?php

namespace App\Services\Attendance;

use Carbon\Carbon;

/**
 * Parses ZKTeco USB exported attlog.dat (tab-separated) or CSV attendance files,
 * as well as ADMS HTTP Push ATTLOG payloads.
 */
class AttlogParserService
{
    /**
     * Parse raw ATTLOG text (from ADMS POST body, USB attlog.dat, or CSV).
     *
     * @return array{records: array<int, array<string, mixed>>, skipped: int, total_lines: int}
     */
    public function parse(string $content): array
    {
        $lines = preg_split('/\r\n|\r|\n/', $content) ?: [];
        $records = [];
        $skipped = 0;
        $totalLines = 0;

        foreach ($lines as $idx => $rawLine) {
            $line = trim($rawLine);
            if ($line === '') {
                continue;
            }
            $totalLines++;

            // Detect tab-separated (standard ZKTeco attlog.dat & ADMS ATTLOG) vs comma/semicolon CSV
            if (str_contains($line, "\t")) {
                $parts = array_map('trim', explode("\t", $line));
            } elseif (str_contains($line, ',')) {
                $parts = array_map('trim', str_getcsv($line));
            } elseif (str_contains($line, ';')) {
                $parts = array_map('trim', explode(';', $line));
            } else {
                // Space-separated fallback: PIN YYYY-MM-DD HH:MM:SS [state] [verify]
                if (preg_match('/^([^\s]+)\s+(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})(?:\s+(\d+))?(?:\s+(\d+))?/', $line, $m)) {
                    $parts = [$m[1], $m[2], $m[3] ?? '0', $m[4] ?? '1'];
                } else {
                    $skipped++;
                    continue;
                }
            }

            if (count($parts) < 2) {
                $skipped++;
                continue;
            }

            // Skip header rows in CSV exports
            $firstLower = strtolower($parts[0]);
            if ($idx === 0 && in_array($firstLower, ['pin', 'user_id', 'userid', 'biometric_pin', 'enroll_id', 'id', 'ac-no.', 'emp_id'], true)) {
                $totalLines--;
                continue;
            }

            $pin = trim((string) $parts[0]);
            $timeRaw = trim((string) $parts[1]);

            if ($pin === '' || $timeRaw === '') {
                $skipped++;
                continue;
            }

            // Handle split date & time columns (e.g., pin, 2026-12-20, 09:05:12, ...)
            $stateIdx = 2;
            $verifyIdx = 3;
            if (
                preg_match('/^\d{4}-\d{2}-\d{2}$/', $timeRaw)
                && isset($parts[2])
                && preg_match('/^\d{1,2}:\d{2}(:\d{2})?$/', $parts[2])
            ) {
                $timeRaw = $timeRaw . ' ' . $parts[2];
                $stateIdx = 3;
                $verifyIdx = 4;
            }

            try {
                $punchTime = Carbon::parse($timeRaw, 'Asia/Dhaka');
            } catch (\Throwable) {
                $skipped++;
                continue;
            }

            // Reject absurd dates
            if ($punchTime->year < 2010 || $punchTime->year > 2099) {
                $skipped++;
                continue;
            }

            $punchState = isset($parts[$stateIdx]) && is_numeric($parts[$stateIdx]) ? (int) $parts[$stateIdx] : 0;
            $verifyMode = isset($parts[$verifyIdx]) && is_numeric($parts[$verifyIdx]) ? (int) $parts[$verifyIdx] : 1;

            $records[] = [
                'biometric_pin' => substr($pin, 0, 64),
                'punch_time' => $punchTime,
                'punch_state' => max(0, min(255, $punchState)),
                'verify_mode' => max(0, min(255, $verifyMode)),
                'raw_payload' => substr($line, 0, 500),
            ];
        }

        return [
            'records' => $records,
            'skipped' => $skipped,
            'total_lines' => $totalLines,
        ];
    }
}
