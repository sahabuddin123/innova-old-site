<?php

namespace App\Http\Controllers\Api\V1\Admin\Hr;

use App\Http\Controllers\Controller;
use App\Models\BiometricAttendanceLog;
use App\Models\BiometricDevice;
use App\Models\BiometricUserMapping;
use App\Models\Students;
use App\Models\Teachers;
use App\Services\Attendance\AttendanceProcessorService;
use App\Services\Attendance\AttlogParserService;
use App\Services\Attendance\ZKTecoClient;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BiometricAttendanceController extends Controller
{
    use ApiResponseTrait;

    public function __construct(
        private readonly AttendanceProcessorService $processor,
        private readonly AttlogParserService $parser
    ) {
    }

    // =========================================================================
    // DEVICES CRUD & LAN ACTIONS
    // =========================================================================

    private function resolveAdmsBaseUrl(Request $request): string
    {
        $configured = trim((string) (config('attendance.adms_base_url') ?? ''));
        if ($configured !== '') {
            return rtrim($configured, '/');
        }
        $origin = trim((string) $request->header('Origin', ''));
        if ($origin !== '' && preg_match('#^https?://[A-Za-z0-9.\-:]+$#', $origin)) {
            return rtrim($origin, '/');
        }
        return rtrim($request->getSchemeAndHttpHost() . $request->getBasePath(), '/');
    }

    public function devices(Request $request): JsonResponse
    {
        $admsBase = $this->resolveAdmsBaseUrl($request);
        $devices = BiometricDevice::with('branch:id,bname')
            ->orderByDesc('id')
            ->get()
            ->map(fn (BiometricDevice $d) => $d->toSafeArray($admsBase))
            ->values();

        $pushUrl = $admsBase . '/iclock/cdata';
        $backendUrl = rtrim($request->getSchemeAndHttpHost() . $request->getBasePath(), '/') . '/iclock/cdata';

        return $this->apiSuccess([
            'devices' => $devices,
            'adms_setup' => [
                'push_url' => $pushUrl,
                'direct_backend_url' => $backendUrl,
                'api_push_url' => url('/api/v1/iclock/cdata'),
                'getrequest_url' => $admsBase . '/iclock/getrequest',
                'timezone' => 'UTC+6 (Asia/Dhaka)',
                'cli_sync_command' => 'php artisan zkteco:sync',
                'config_env_key' => 'ZKTECO_ADMS_BASE_URL',
            ],
        ], 'Biometric devices fetched.')->header('Cache-Control', 'no-store, no-cache, must-revalidate');
    }

    public function storeDevice(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'serial_number' => 'required|string|max:100|unique:biometric_devices,serial_number',
            'branch_id' => 'nullable|integer|exists:branches,id',
            'connection_mode' => 'required|in:adms_push,lan_tcp,lan_udp',
            'ip_address' => 'nullable|string|max:64',
            'port' => 'nullable|integer|min:1|max:65535',
            'comm_key' => 'nullable|string|max:64',
            'push_secret' => 'nullable|string|max:128',
            'late_threshold_time' => 'nullable|date_format:H:i',
            'default_target' => 'nullable|in:auto,student,staff',
            'auto_match_id' => 'nullable|boolean',
            'is_active' => 'nullable|boolean',
        ]);

        if (in_array($validated['connection_mode'], ['lan_tcp', 'lan_udp'], true) && empty($validated['ip_address'])) {
            return $this->apiError('IP address is required for LAN TCP/UDP ZKTeco devices.', 422, [
                'ip_address' => ['IP address is required for LAN mode.'],
            ]);
        }

        $device = BiometricDevice::create([
            'name' => trim($validated['name']),
            'serial_number' => trim($validated['serial_number']),
            'branch_id' => $validated['branch_id'] ?? null,
            'connection_mode' => $validated['connection_mode'],
            'ip_address' => !empty($validated['ip_address']) ? trim($validated['ip_address']) : null,
            'port' => (int) ($validated['port'] ?? 4370),
            'comm_key' => isset($validated['comm_key']) && trim((string) $validated['comm_key']) !== '' ? trim((string) $validated['comm_key']) : null,
            'push_secret' => isset($validated['push_secret']) && trim((string) $validated['push_secret']) !== '' ? trim((string) $validated['push_secret']) : null,
            'late_threshold_time' => !empty($validated['late_threshold_time']) ? $validated['late_threshold_time'] . ':00' : '09:15:00',
            'default_target' => $validated['default_target'] ?? 'auto',
            'auto_match_id' => array_key_exists('auto_match_id', $validated) ? (bool) $validated['auto_match_id'] : true,
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : true,
            'last_status' => 'configured',
        ]);

        $device->load('branch:id,bname');
        return $this->apiSuccess($device->toSafeArray(), 'ZKTeco device added.', 201);
    }

    public function updateDevice(Request $request, int $id): JsonResponse
    {
        $device = BiometricDevice::find($id);
        if (!$device) {
            return $this->apiError('Device not found.', 404);
        }

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:120',
            'serial_number' => 'sometimes|required|string|max:100|unique:biometric_devices,serial_number,' . $device->id,
            'branch_id' => 'nullable|integer|exists:branches,id',
            'connection_mode' => 'sometimes|required|in:adms_push,lan_tcp,lan_udp',
            'ip_address' => 'nullable|string|max:64',
            'port' => 'nullable|integer|min:1|max:65535',
            'comm_key' => 'nullable|string|max:64',
            'clear_comm_key' => 'nullable|boolean',
            'push_secret' => 'nullable|string|max:128',
            'clear_push_secret' => 'nullable|boolean',
            'late_threshold_time' => 'nullable|date_format:H:i',
            'default_target' => 'nullable|in:auto,student,staff',
            'auto_match_id' => 'nullable|boolean',
            'is_active' => 'nullable|boolean',
        ]);

        $mode = $validated['connection_mode'] ?? $device->connection_mode;
        $ip = array_key_exists('ip_address', $validated) ? trim((string) ($validated['ip_address'] ?? '')) : $device->ip_address;
        if (in_array($mode, ['lan_tcp', 'lan_udp'], true) && empty($ip)) {
            return $this->apiError('IP address is required for LAN TCP/UDP ZKTeco devices.', 422, [
                'ip_address' => ['IP address is required for LAN mode.'],
            ]);
        }

        $updates = [];
        foreach (['name', 'serial_number', 'branch_id', 'connection_mode', 'port', 'default_target', 'auto_match_id', 'is_active'] as $field) {
            if (array_key_exists($field, $validated)) {
                $updates[$field] = is_string($validated[$field]) ? trim($validated[$field]) : $validated[$field];
            }
        }
        if (array_key_exists('ip_address', $validated)) {
            $updates['ip_address'] = $ip !== '' ? $ip : null;
        }
        if (!empty($validated['late_threshold_time'])) {
            $updates['late_threshold_time'] = $validated['late_threshold_time'] . ':00';
        }

        // Preserve secrets when omitted/blank unless explicitly cleared
        if (!empty($validated['clear_comm_key'])) {
            $updates['comm_key'] = null;
        } elseif (isset($validated['comm_key']) && trim((string) $validated['comm_key']) !== '') {
            $updates['comm_key'] = trim((string) $validated['comm_key']);
        }

        if (!empty($validated['clear_push_secret'])) {
            $updates['push_secret'] = null;
        } elseif (isset($validated['push_secret']) && trim((string) $validated['push_secret']) !== '') {
            $updates['push_secret'] = trim((string) $validated['push_secret']);
        }

        $device->update($updates);
        $device->load('branch:id,bname');

        return $this->apiSuccess($device->toSafeArray(), 'ZKTeco device updated.');
    }

    public function destroyDevice(int $id): JsonResponse
    {
        $device = BiometricDevice::find($id);
        if (!$device) {
            return $this->apiError('Device not found.', 404);
        }

        BiometricUserMapping::where('device_id', $device->id)->delete();
        $device->delete();

        return $this->apiSuccess(['deleted_id' => $id], 'ZKTeco device deleted.');
    }

    /**
     * Test connectivity to a ZKTeco device (LAN TCP/UDP 4370 probe or ADMS heartbeat check).
     */
    public function testDevice(Request $request, int $id): JsonResponse
    {
        $device = BiometricDevice::with('branch:id,bname')->find($id);
        if (!$device) {
            return $this->apiError('Device not found.', 404);
        }

        $admsBase = $this->resolveAdmsBaseUrl($request);
        $admsEndpoint = $admsBase . '/iclock/cdata';

        if ($device->connection_mode === 'adms_push') {
            $online = $device->isOnline();
            return $this->apiSuccess([
                'reachable' => $online,
                'mode' => 'adms_push',
                'last_heartbeat_at' => $device->last_heartbeat_at?->setTimezone('Asia/Dhaka')->toDateTimeString(),
                'adms_endpoint' => $admsEndpoint,
                'device' => $device->toSafeArray($admsBase),
            ], $online
                ? 'ADMS Push device is online (recent heartbeat received).'
                : 'ADMS Push device has not sent a heartbeat in the last 5 minutes. Point its Cloud Server URL to ' . $admsEndpoint);
        }

        if (empty($device->ip_address)) {
            return $this->apiError('Device IP address is not configured.', 422);
        }

        $protocol = $device->connection_mode === 'lan_udp' ? 'udp' : 'tcp';
        $commKey = 0;
        try {
            $commKey = (int) ($device->comm_key ?: 0);
        } catch (\Throwable) {
            $commKey = 0;
        }

        try {
            $client = new ZKTecoClient($device->ip_address, (int) ($device->port ?: 4370), $protocol, $commKey, 3);
            $info = $client->testConnection();
            $existingInfo = is_array($device->device_info) ? $device->device_info : [];
            $device->update([
                'last_heartbeat_at' => now(),
                'last_status' => 'online',
                'last_error' => null,
                'device_info' => array_merge($existingInfo, $info),
            ]);

            return $this->apiSuccess([
                'reachable' => true,
                'info' => $info,
                'device' => $device->fresh('branch:id,bname')->toSafeArray(),
            ], "Connected to {$device->name} ({$info['latency_ms']} ms).");
        } catch (\Throwable $e) {
            $device->update([
                'last_status' => 'offline',
                'last_error' => substr($e->getMessage(), 0, 500),
            ]);

            return $this->apiError($e->getMessage(), 502, [
                'device' => $device->fresh('branch:id,bname')->toSafeArray(),
            ]);
        }
    }

    /**
     * Pull attendance logs directly from a LAN TCP/UDP ZKTeco device.
     */
    public function syncDevice(int $id): JsonResponse
    {
        $device = BiometricDevice::with('branch:id,bname')->find($id);
        if (!$device) {
            return $this->apiError('Device not found.', 404);
        }

        if ($device->connection_mode === 'adms_push') {
            $reprocessed = $this->processor->reprocessUnprocessedLogs($device->id);
            return $this->apiSuccess([
                'mode' => 'adms_push',
                'reprocessed' => $reprocessed,
                'device' => $device->toSafeArray(),
            ], "ADMS devices push automatically. Reprocessed {$reprocessed['processed']} pending log(s).");
        }

        if (empty($device->ip_address)) {
            return $this->apiError('Device IP address is not configured.', 422);
        }

        $protocol = $device->connection_mode === 'lan_udp' ? 'udp' : 'tcp';
        $commKey = 0;
        try {
            $commKey = (int) ($device->comm_key ?: 0);
        } catch (\Throwable) {
            $commKey = 0;
        }

        try {
            $client = new ZKTecoClient($device->ip_address, (int) ($device->port ?: 4370), $protocol, $commKey, 4);
            $client->connect();
            $records = $client->getAttendance();
            $client->disconnect();

            $inserted = 0;
            $duplicates = 0;
            $processed = 0;
            $unmapped = 0;

            foreach ($records as $rec) {
                $res = $this->processor->ingestBiometricPunch($rec, $device, 'lan_pull');
                if ($res['inserted']) {
                    $inserted++;
                    if ($res['processed']) {
                        $processed++;
                    } else {
                        $unmapped++;
                    }
                } elseif ($res['duplicate']) {
                    $duplicates++;
                }
            }

            $device->update([
                'last_sync_at' => now(),
                'last_heartbeat_at' => now(),
                'last_status' => 'online',
                'last_error' => null,
            ]);

            return $this->apiSuccess([
                'fetched' => count($records),
                'inserted' => $inserted,
                'duplicates' => $duplicates,
                'processed' => $processed,
                'unmapped' => $unmapped,
                'device' => $device->fresh('branch:id,bname')->toSafeArray(),
            ], "Synced {$device->name}: {$inserted} new punch(es), {$processed} matched, {$unmapped} unmapped, {$duplicates} duplicate(s).");
        } catch (\Throwable $e) {
            $device->update([
                'last_status' => 'offline',
                'last_error' => substr($e->getMessage(), 0, 500),
            ]);
            return $this->apiError($e->getMessage(), 502);
        }
    }

    /**
     * Sync ZKTeco device internal clock to Asia/Dhaka server time.
     */
    public function syncDeviceTime(int $id): JsonResponse
    {
        $device = BiometricDevice::find($id);
        if (!$device) {
            return $this->apiError('Device not found.', 404);
        }

        if ($device->connection_mode === 'adms_push') {
            $info = is_array($device->device_info) ? $device->device_info : [];
            $cmds = isset($info['pending_commands']) && is_array($info['pending_commands']) ? $info['pending_commands'] : [];
            $cmds[] = 'C:' . time() . ':CHECK';
            $info['pending_commands'] = array_slice($cmds, -10);
            $device->update(['device_info' => $info]);
            return $this->apiSuccess(['queued' => true], 'Queued CHECK command for next ADMS heartbeat.');
        }

        if (empty($device->ip_address)) {
            return $this->apiError('Device IP address is not configured.', 422);
        }

        $protocol = $device->connection_mode === 'lan_udp' ? 'udp' : 'tcp';
        $commKey = 0;
        try {
            $commKey = (int) ($device->comm_key ?: 0);
        } catch (\Throwable) {
            $commKey = 0;
        }

        try {
            $client = new ZKTecoClient($device->ip_address, (int) ($device->port ?: 4370), $protocol, $commKey, 3);
            $client->connect();
            $nowDhaka = now('Asia/Dhaka');
            $ok = $client->setTime($nowDhaka);
            $client->disconnect();

            if (!$ok) {
                return $this->apiError('Device rejected time sync command.', 502);
            }

            return $this->apiSuccess([
                'synced_time' => $nowDhaka->format('Y-m-d H:i:s'),
            ], 'Device clock synchronized to ' . $nowDhaka->format('Y-m-d h:i:s A') . ' (Asia/Dhaka).');
        } catch (\Throwable $e) {
            return $this->apiError($e->getMessage(), 502);
        }
    }

    // =========================================================================
    // USER PIN MAPPINGS
    // =========================================================================

    public function mappings(Request $request): JsonResponse
    {
        $query = BiometricUserMapping::with('device:id,name,serial_number')->orderByDesc('id');

        if ($request->filled('person_type') && in_array($request->get('person_type'), ['student', 'staff'], true)) {
            $query->where('person_type', $request->get('person_type'));
        }
        if ($request->filled('device_id')) {
            $did = (string) $request->get('device_id');
            if ($did === 'global') {
                $query->whereNull('device_id');
            } elseif (ctype_digit($did)) {
                $query->where('device_id', (int) $did);
            }
        }
        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $studentIds = Students::whereNull('deleted_at')
                ->where(function ($q) use ($search) {
                    $q->where('sname', 'LIKE', "%{$search}%")
                      ->orWhere('phone', 'LIKE', "%{$search}%");
                    if (ctype_digit($search)) {
                        $q->orWhere('id', (int) $search);
                    }
                })
                ->pluck('id')
                ->all();

            $staffIds = Teachers::whereNull('deleted_at')
                ->where(function ($q) use ($search) {
                    $q->where('name', 'LIKE', "%{$search}%")
                      ->orWhere('stuffid', 'LIKE', "%{$search}%")
                      ->orWhere('phone', 'LIKE', "%{$search}%");
                })
                ->pluck('id')
                ->all();

            $query->where(function ($q) use ($search, $studentIds, $staffIds) {
                $q->where('biometric_pin', 'LIKE', "%{$search}%")
                  ->orWhere('card_no', 'LIKE', "%{$search}%");
                if (!empty($studentIds)) {
                    $q->orWhere(fn ($sq) => $sq->where('person_type', 'student')->whereIn('person_id', $studentIds));
                }
                if (!empty($staffIds)) {
                    $q->orWhere(fn ($sq) => $sq->where('person_type', 'staff')->whereIn('person_id', $staffIds));
                }
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 25)));
        $paginator = $query->paginate($perPage);
        $items = collect($paginator->items());

        $sIds = $items->where('person_type', 'student')->pluck('person_id')->unique()->all();
        $tIds = $items->where('person_type', 'staff')->pluck('person_id')->unique()->all();

        $students = !empty($sIds)
            ? Students::with('StudentsBatchs:id,batchnum')->whereIn('id', $sIds)->get(['id', 'sname', 'phone', 'batch_id'])->keyBy('id')
            : collect();
        $staff = !empty($tIds)
            ? Teachers::whereIn('id', $tIds)->get(['id', 'stuffid', 'name', 'designation', 'phone'])->keyBy('id')
            : collect();

        $rows = $items->map(function (BiometricUserMapping $m) use ($students, $staff) {
            if ($m->person_type === 'student') {
                $stu = $students->get($m->person_id);
                $personName = $stu?->sname ?: ('Student #' . $m->person_id);
                $personCode = '#' . $m->person_id;
                $personSub = $stu?->StudentsBatchs?->batchnum ?: '-';
            } else {
                $st = $staff->get($m->person_id);
                $personName = $st?->name ?: ('Staff #' . $m->person_id);
                $personCode = $st?->stuffid ?: ('STF-' . $m->person_id);
                $personSub = $st?->designation ?: 'Staff';
            }

            return [
                'id' => (int) $m->id,
                'device_id' => $m->device_id,
                'device_name' => $m->device?->name ?: 'All Devices (Global)',
                'biometric_pin' => $m->biometric_pin,
                'person_type' => $m->person_type,
                'person_id' => (int) $m->person_id,
                'person_code' => $personCode,
                'person_name' => $personName,
                'person_subtitle' => $personSub,
                'card_no' => $m->card_no,
                'is_active' => (bool) $m->is_active,
            ];
        })->values();

        return $this->apiSuccess($rows, 'Biometric user mappings fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    /**
     * Searchable person lookup for mapping Students or Staff.
     */
    public function personOptions(Request $request): JsonResponse
    {
        $type = $request->get('person_type', 'student') === 'staff' ? 'staff' : 'student';
        $search = trim((string) $request->get('search', ''));

        if ($type === 'staff') {
            $q = Teachers::whereNull('deleted_at')->orderBy('id');
            if ($search !== '') {
                $q->where(function ($sq) use ($search) {
                    $sq->where('name', 'LIKE', "%{$search}%")
                       ->orWhere('stuffid', 'LIKE', "%{$search}%")
                       ->orWhere('phone', 'LIKE', "%{$search}%");
                });
            }
            $rows = $q->limit(40)->get(['id', 'stuffid', 'name', 'designation', 'phone'])->map(fn (Teachers $t) => [
                'id' => (int) $t->id,
                'label' => trim(($t->stuffid ?: 'STF-' . $t->id) . ' — ' . $t->name . ($t->designation ? " ({$t->designation})" : '')),
                'suggested_pin' => preg_replace('/\D+/', '', (string) $t->stuffid) ?: (string) (9000 + $t->id),
            ])->values();
            return $this->apiSuccess($rows, 'Staff options fetched.');
        }

        $q = Students::with('StudentsBatchs:id,batchnum')->whereNull('deleted_at')->orderByDesc('id');
        if ($search !== '') {
            $q->where(function ($sq) use ($search) {
                $sq->where('sname', 'LIKE', "%{$search}%")
                   ->orWhere('phone', 'LIKE', "%{$search}%");
                if (ctype_digit($search)) {
                    $sq->orWhere('id', (int) $search);
                }
            });
        }
        $rows = $q->limit(40)->get(['id', 'sname', 'phone', 'batch_id'])->map(fn (Students $s) => [
            'id' => (int) $s->id,
            'label' => "#{$s->id} — {$s->sname}" . ($s->StudentsBatchs?->batchnum ? " ({$s->StudentsBatchs->batchnum})" : ''),
            'suggested_pin' => (string) $s->id,
        ])->values();

        return $this->apiSuccess($rows, 'Student options fetched.');
    }

    public function storeMapping(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'device_id' => 'nullable|integer|exists:biometric_devices,id',
            'biometric_pin' => 'required|string|max:64',
            'person_type' => 'required|in:student,staff',
            'person_id' => 'required|integer|min:1',
            'card_no' => 'nullable|string|max:64',
        ]);

        if ($validated['person_type'] === 'student') {
            if (!Students::whereNull('deleted_at')->where('id', (int) $validated['person_id'])->exists()) {
                return $this->apiError('Selected student does not exist.', 422);
            }
        } else {
            if (!Teachers::whereNull('deleted_at')->where('id', (int) $validated['person_id'])->exists()) {
                return $this->apiError('Selected staff member does not exist.', 422);
            }
        }

        $deviceId = !empty($validated['device_id']) ? (int) $validated['device_id'] : null;
        $scopeKey = BiometricUserMapping::makeScopeKey($deviceId);
        $pin = trim($validated['biometric_pin']);

        $mapping = BiometricUserMapping::updateOrCreate(
            ['device_scope_key' => $scopeKey, 'biometric_pin' => $pin],
            [
                'device_id' => $deviceId,
                'person_type' => $validated['person_type'],
                'person_id' => (int) $validated['person_id'],
                'card_no' => !empty($validated['card_no']) ? trim((string) $validated['card_no']) : null,
                'is_active' => true,
            ]
        );

        return $this->apiSuccess($mapping, 'Biometric PIN mapping saved.', 201);
    }

    /**
     * Auto-generate global PIN mappings for active staff or a batch of students without overwriting existing PINs.
     */
    public function autoGenerateMappings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'target' => 'required|in:staff,batch_students',
            'batch_id' => 'required_if:target,batch_students|nullable|integer|exists:batchs,id',
            'device_id' => 'nullable|integer|exists:biometric_devices,id',
        ]);

        $deviceId = !empty($validated['device_id']) ? (int) $validated['device_id'] : null;
        $scopeKey = BiometricUserMapping::makeScopeKey($deviceId);
        $created = 0;
        $skipped = 0;

        DB::transaction(function () use ($validated, $deviceId, $scopeKey, &$created, &$skipped) {
            if ($validated['target'] === 'staff') {
                $staffList = Teachers::whereNull('deleted_at')->where('IsActive', 1)->get(['id', 'stuffid']);
                foreach ($staffList as $st) {
                    $pin = preg_replace('/\D+/', '', (string) $st->stuffid) ?: (string) (9000 + $st->id);
                    $exists = BiometricUserMapping::where('device_scope_key', $scopeKey)
                        ->where('biometric_pin', $pin)
                        ->exists();
                    if ($exists) {
                        $skipped++;
                        continue;
                    }
                    BiometricUserMapping::create([
                        'device_id' => $deviceId,
                        'device_scope_key' => $scopeKey,
                        'biometric_pin' => $pin,
                        'person_type' => 'staff',
                        'person_id' => (int) $st->id,
                        'is_active' => true,
                    ]);
                    $created++;
                }
            } else {
                $students = Students::whereNull('deleted_at')
                    ->where('batch_id', (int) $validated['batch_id'])
                    ->get(['id']);
                foreach ($students as $stu) {
                    $pin = (string) $stu->id;
                    $exists = BiometricUserMapping::where('device_scope_key', $scopeKey)
                        ->where('biometric_pin', $pin)
                        ->exists();
                    if ($exists) {
                        $skipped++;
                        continue;
                    }
                    BiometricUserMapping::create([
                        'device_id' => $deviceId,
                        'device_scope_key' => $scopeKey,
                        'biometric_pin' => $pin,
                        'person_type' => 'student',
                        'person_id' => (int) $stu->id,
                        'is_active' => true,
                    ]);
                    $created++;
                }
            }
        });

        return $this->apiSuccess(
            ['created' => $created, 'skipped' => $skipped],
            "Auto-mapping complete: {$created} created, {$skipped} already existed."
        );
    }

    public function destroyMapping(int $id): JsonResponse
    {
        $mapping = BiometricUserMapping::find($id);
        if (!$mapping) {
            return $this->apiError('Mapping not found.', 404);
        }
        $mapping->delete();
        return $this->apiSuccess(['deleted_id' => $id], 'Biometric PIN mapping removed.');
    }

    // =========================================================================
    // RAW PUNCH LOGS, REPROCESS & USB FILE IMPORT
    // =========================================================================

    public function logs(Request $request): JsonResponse
    {
        $query = BiometricAttendanceLog::with('device:id,name,serial_number')
            ->orderByDesc('punch_time')
            ->orderByDesc('id');

        if ($request->filled('device_id') && ctype_digit((string) $request->get('device_id'))) {
            $query->where('device_id', (int) $request->get('device_id'));
        }
        if ($request->filled('processed')) {
            $p = (string) $request->get('processed');
            if ($p === '1' || $p === 'true') {
                $query->where('processed', true);
            } elseif ($p === '0' || $p === 'false') {
                $query->where('processed', false);
            }
        }
        if ($request->filled('date_from')) {
            $query->where('punch_time', '>=', (string) $request->get('date_from') . ' 00:00:00');
        }
        if ($request->filled('date_to')) {
            $query->where('punch_time', '<=', (string) $request->get('date_to') . ' 23:59:59');
        }
        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('biometric_pin', 'LIKE', "%{$search}%")
                  ->orWhere('device_sn', 'LIKE', "%{$search}%")
                  ->orWhere('process_note', 'LIKE', "%{$search}%");
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 25)));
        $paginator = $query->paginate($perPage);

        $rows = collect($paginator->items())->map(fn (BiometricAttendanceLog $l) => [
            'id' => (int) $l->id,
            'device_id' => $l->device_id,
            'device_name' => $l->device?->name ?: $l->device_sn,
            'device_sn' => $l->device_sn,
            'biometric_pin' => $l->biometric_pin,
            'punch_time' => $l->punch_time?->format('Y-m-d H:i:s'),
            'punch_state' => (int) $l->punch_state,
            'punch_state_label' => BiometricAttendanceLog::punchStateLabel((int) $l->punch_state),
            'verify_mode' => (int) $l->verify_mode,
            'verify_mode_label' => BiometricAttendanceLog::verifyModeLabel((int) $l->verify_mode),
            'person_type' => $l->person_type,
            'person_id' => $l->person_id,
            'sync_source' => $l->sync_source,
            'processed' => (bool) $l->processed,
            'process_note' => $l->process_note,
        ])->values();

        return $this->apiSuccess($rows, 'Biometric punch logs fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function reprocessLogs(Request $request): JsonResponse
    {
        $deviceId = $request->filled('device_id') ? (int) $request->input('device_id') : null;
        $summary = $this->processor->reprocessUnprocessedLogs($deviceId);

        return $this->apiSuccess(
            $summary,
            "Reprocessed {$summary['checked']} log(s): {$summary['processed']} matched, {$summary['unmapped']} still unmapped."
        );
    }

    /**
     * Import ZKTeco USB attlog.dat or CSV attendance log file.
     */
    public function importLogs(Request $request): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|max:10240', // up to 10 MB
            'device_id' => 'nullable|integer|exists:biometric_devices,id',
        ]);

        $file = $request->file('file');
        $ext = strtolower((string) $file->getClientOriginalExtension());
        if (!in_array($ext, ['dat', 'txt', 'csv', 'log'], true)) {
            return $this->apiError('Unsupported file type. Upload a ZKTeco attlog.dat, .csv, .txt, or .log file.', 422);
        }

        $content = (string) file_get_contents($file->getRealPath());
        $parsed = $this->parser->parse($content);

        if (empty($parsed['records'])) {
            return $this->apiError('No valid ZKTeco attendance rows found in the uploaded file.', 422, [
                'total_lines' => $parsed['total_lines'],
                'skipped' => $parsed['skipped'],
            ]);
        }

        $device = $request->filled('device_id') ? BiometricDevice::find((int) $request->input('device_id')) : null;
        $inserted = 0;
        $duplicates = 0;
        $processed = 0;
        $unmapped = 0;

        foreach ($parsed['records'] as $rec) {
            if (!$device) {
                $rec['device_sn'] = 'USB_IMPORT';
            }
            $res = $this->processor->ingestBiometricPunch($rec, $device, 'file_import');
            if ($res['inserted']) {
                $inserted++;
                if ($res['processed']) {
                    $processed++;
                } else {
                    $unmapped++;
                }
            } elseif ($res['duplicate']) {
                $duplicates++;
            }
        }

        if ($device) {
            $device->update(['last_sync_at' => now()]);
        }

        return $this->apiSuccess([
            'total_lines' => $parsed['total_lines'],
            'valid_rows' => count($parsed['records']),
            'skipped_malformed' => $parsed['skipped'],
            'inserted' => $inserted,
            'duplicates' => $duplicates,
            'processed' => $processed,
            'unmapped' => $unmapped,
        ], "Imported {$inserted} new punch(es) ({$processed} matched to attendance, {$unmapped} unmapped, {$duplicates} duplicate(s)).");
    }
}
