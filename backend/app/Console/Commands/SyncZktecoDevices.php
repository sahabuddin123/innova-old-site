<?php

namespace App\Console\Commands;

use App\Models\BiometricDevice;
use App\Services\Attendance\AttendanceProcessorService;
use App\Services\Attendance\ZKTecoClient;
use Illuminate\Console\Command;

class SyncZktecoDevices extends Command
{
    protected $signature = 'zkteco:sync {--device= : Specific biometric device ID to sync}';
    protected $description = 'Pull attendance logs from active LAN ZKTeco biometric devices (TCP/UDP port 4370)';

    public function handle(AttendanceProcessorService $processor): int
    {
        $query = BiometricDevice::where('is_active', true)
            ->whereIn('connection_mode', ['lan_tcp', 'lan_udp']);

        if ($this->option('device')) {
            $query->where('id', (int) $this->option('device'));
        }

        $devices = $query->get();
        if ($devices->isEmpty()) {
            $this->info('No active LAN ZKTeco devices configured.');
            return self::SUCCESS;
        }

        $hasError = false;
        foreach ($devices as $device) {
            $this->line("Syncing {$device->name} ({$device->ip_address}:{$device->port})...");
            if (empty($device->ip_address)) {
                $this->warn("  Skipped: IP address missing.");
                continue;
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
                    $res = $processor->ingestBiometricPunch($rec, $device, 'lan_pull');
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

                $this->info("  Done: fetched=" . count($records) . ", new={$inserted}, dup={$duplicates}, processed={$processed}, unmapped={$unmapped}");
            } catch (\Throwable $e) {
                $hasError = true;
                $device->update([
                    'last_status' => 'offline',
                    'last_error' => substr($e->getMessage(), 0, 500),
                ]);
                $this->error("  Failed: {$e->getMessage()}");
            }
        }

        return $hasError ? self::FAILURE : self::SUCCESS;
    }
}
