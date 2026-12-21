<?php

namespace App\Http\Controllers;

use App\Models\BiometricDevice;
use App\Services\Attendance\AttendanceProcessorService;
use App\Services\Attendance\AttlogParserService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * ZKTeco ADMS / iClock HTTP Push Protocol Receiver.
 * Endpoints:
 *   GET  /iclock/cdata       (Device registration handshake & config)
 *   POST /iclock/cdata       (Attendance log ATTLOG / OPERLOG push)
 *   GET  /iclock/getrequest  (Heartbeat & pending remote commands)
 *   POST /iclock/devicecmd   (Command execution receipt)
 */
class IclockController extends Controller
{
    public function __construct(
        private readonly AttlogParserService $parser,
        private readonly AttendanceProcessorService $processor
    ) {
    }

    private function resolveAuthorizedDevice(Request $request): array
    {
        $sn = trim((string) ($request->query('SN') ?: $request->query('sn') ?: ''));
        if ($sn === '') {
            return [null, response("ERROR: Missing SN\n", 400, ['Content-Type' => 'text/plain'])];
        }

        $device = BiometricDevice::where('serial_number', $sn)->where('is_active', true)->first();
        if (!$device) {
            return [null, response("ERROR: Unregistered or inactive device\n", 403, ['Content-Type' => 'text/plain'])];
        }

        // If push_secret is configured on the device, verify via ?token= or X-Push-Secret header
        $expectedSecret = null;
        try {
            $expectedSecret = $device->push_secret;
        } catch (\Throwable) {
            $expectedSecret = null;
        }
        if (!empty($expectedSecret)) {
            $provided = (string) ($request->header('X-Push-Secret') ?: $request->query('token') ?: '');
            if (!hash_equals((string) $expectedSecret, $provided)) {
                return [null, response("ERROR: Invalid push secret\n", 403, ['Content-Type' => 'text/plain'])];
            }
        }

        return [$device, null];
    }

    /**
     * GET /iclock/cdata — Device handshake & option response.
     */
    public function handshake(Request $request): Response
    {
        [$device, $err] = $this->resolveAuthorizedDevice($request);
        if ($err) {
            return $err;
        }

        $info = is_array($device->device_info) ? $device->device_info : [];
        if ($request->filled('pushver')) {
            $info['pushver'] = (string) $request->query('pushver');
        }
        if ($request->filled('language')) {
            $info['language'] = (string) $request->query('language');
        }
        $info['last_ip'] = $request->ip();

        $device->update([
            'last_heartbeat_at' => now(),
            'last_status' => 'online',
            'last_error' => null,
            'device_info' => $info,
        ]);

        $sn = $device->serial_number;
        $body = implode("\n", [
            "GET OPTION FROM: {$sn}",
            'ATTLOGStamp=0',
            'OPERLOGStamp=9999',
            'ATTPHOTOStamp=None',
            'ErrorDelay=60',
            'Delay=30',
            'TransTimes=00:00;14:05',
            'TransInterval=1',
            'TransFlag=1111000000',
            'TimeZone=6', // Asia/Dhaka UTC+6
            'Realtime=1',
            'Encrypt=0',
            'ServerVer=2.4.1',
        ]) . "\n";

        return response($body, 200, ['Content-Type' => 'text/plain; charset=utf-8']);
    }

    /**
     * POST /iclock/cdata — Receive ATTLOG / OPERLOG / OPTIONS pushed from ZKTeco device.
     */
    public function receiveData(Request $request): Response
    {
        [$device, $err] = $this->resolveAuthorizedDevice($request);
        if ($err) {
            return $err;
        }

        $table = strtoupper(trim((string) ($request->query('table') ?: 'ATTLOG')));
        $rawBody = (string) $request->getContent();

        $device->update([
            'last_heartbeat_at' => now(),
            'last_status' => 'online',
            'last_error' => null,
        ]);

        if ($table === 'ATTLOG') {
            $parsed = $this->parser->parse($rawBody);
            $count = 0;
            foreach ($parsed['records'] as $rec) {
                $res = $this->processor->ingestBiometricPunch($rec, $device, 'adms_push');
                if ($res['inserted'] || $res['duplicate']) {
                    $count++;
                }
            }
            $device->update(['last_sync_at' => now()]);
            return response("OK: {$count}\n", 200, ['Content-Type' => 'text/plain; charset=utf-8']);
        }

        if ($table === 'OPTIONS') {
            $info = is_array($device->device_info) ? $device->device_info : [];
            foreach (preg_split('/[,\r\n]+/', $rawBody) ?: [] as $pair) {
                if (str_contains($pair, '=')) {
                    [$k, $v] = explode('=', $pair, 2);
                    $k = trim($k);
                    if ($k !== '' && strlen($k) <= 64) {
                        $info[$k] = trim($v);
                    }
                }
            }
            $device->update(['device_info' => $info]);
            return response("OK\n", 200, ['Content-Type' => 'text/plain; charset=utf-8']);
        }

        // OPERLOG / other tables acknowledged cleanly
        return response("OK\n", 200, ['Content-Type' => 'text/plain; charset=utf-8']);
    }

    /**
     * GET /iclock/getrequest — Heartbeat polling & queued commands.
     */
    public function getRequest(Request $request): Response
    {
        [$device, $err] = $this->resolveAuthorizedDevice($request);
        if ($err) {
            return $err;
        }

        $info = is_array($device->device_info) ? $device->device_info : [];
        $pending = isset($info['pending_commands']) && is_array($info['pending_commands'])
            ? $info['pending_commands']
            : [];

        $out = 'OK';
        if (!empty($pending)) {
            $lines = [];
            foreach ($pending as $cmd) {
                if (is_string($cmd) && trim($cmd) !== '') {
                    $lines[] = trim($cmd);
                }
            }
            if (!empty($lines)) {
                $out = implode("\n", $lines);
            }
            $info['pending_commands'] = [];
        }

        $device->update([
            'last_heartbeat_at' => now(),
            'last_status' => 'online',
            'device_info' => $info,
        ]);

        return response($out . "\n", 200, ['Content-Type' => 'text/plain; charset=utf-8']);
    }

    /**
     * POST /iclock/devicecmd — Device command execution receipt.
     */
    public function deviceCmd(Request $request): Response
    {
        [$device, $err] = $this->resolveAuthorizedDevice($request);
        if ($err) {
            return $err;
        }

        $info = is_array($device->device_info) ? $device->device_info : [];
        $info['last_cmd_ack'] = [
            'at' => now('Asia/Dhaka')->toDateTimeString(),
            'payload' => substr((string) $request->getContent(), 0, 500),
        ];

        $device->update([
            'last_heartbeat_at' => now(),
            'last_status' => 'online',
            'device_info' => $info,
        ]);

        return response("OK\n", 200, ['Content-Type' => 'text/plain; charset=utf-8']);
    }
}
