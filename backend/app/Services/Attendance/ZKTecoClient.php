<?php

namespace App\Services\Attendance;

use Carbon\Carbon;
use RuntimeException;

/**
 * Pure-PHP ZKTeco Binary Protocol Client (Port 4370, TCP & UDP) using ext-sockets.
 * Compatible with ZKTeco K40, K50, F18, F22, MB460, uFace, SpeedFace, SenseFace, iClock LAN devices.
 */
class ZKTecoClient
{
    public const CMD_CONNECT = 1000;
    public const CMD_EXIT = 1001;
    public const CMD_ENABLEDEVICE = 1002;
    public const CMD_DISABLEDEVICE = 1003;
    public const CMD_ACK_OK = 2000;
    public const CMD_ACK_ERROR = 2001;
    public const CMD_ACK_DATA = 2002;
    public const CMD_ACK_UNAUTH = 2005;
    public const CMD_PREPARE_DATA = 1500;
    public const CMD_DATA = 1501;
    public const CMD_FREE_DATA = 1502;
    public const CMD_AUTH = 1102;
    public const CMD_VERSION = 1100;
    public const CMD_OPTIONS_RRQ = 11;
    public const CMD_GET_TIME = 201;
    public const CMD_SET_TIME = 202;
    public const CMD_ATTLOG_RRQ = 13;
    public const CMD_USERTEMP_RRQ = 9;
    public const USHRT_MAX = 65535;

    private string $ip;
    private int $port;
    private string $protocol; // 'tcp' | 'udp'
    private int $commKey;
    private int $timeoutSec;

    /** @var \Socket|resource|null */
    private $socket = null;
    private int $sessionId = 0;
    private int $replyId = 0;
    private bool $connected = false;

    public function __construct(
        string $ip,
        int $port = 4370,
        string $protocol = 'tcp',
        int $commKey = 0,
        int $timeoutSec = 3
    ) {
        $this->ip = trim($ip);
        $this->port = $port > 0 ? $port : 4370;
        $this->protocol = strtolower($protocol) === 'udp' ? 'udp' : 'tcp';
        $this->commKey = max(0, $commKey);
        $this->timeoutSec = max(1, min(15, $timeoutSec));
    }

    public function __destruct()
    {
        try {
            $this->disconnect();
        } catch (\Throwable) {
            // ignore on shutdown
        }
    }

    public function connect(): bool
    {
        if (!extension_loaded('sockets')) {
            throw new RuntimeException('PHP sockets extension is not enabled on this server.');
        }
        if (!filter_var($this->ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            $resolved = gethostbyname($this->ip);
            if (!filter_var($resolved, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
                throw new RuntimeException("Invalid ZKTeco device IP/host: {$this->ip}");
            }
            $this->ip = $resolved;
        }

        $type = $this->protocol === 'tcp' ? SOCK_STREAM : SOCK_DGRAM;
        $proto = $this->protocol === 'tcp' ? SOL_TCP : SOL_UDP;
        $sock = @socket_create(AF_INET, $type, $proto);
        if ($sock === false) {
            throw new RuntimeException('Failed to create socket: ' . socket_strerror(socket_last_error()));
        }

        socket_set_option($sock, SOL_SOCKET, SO_RCVTIMEO, ['sec' => $this->timeoutSec, 'usec' => 0]);
        socket_set_option($sock, SOL_SOCKET, SO_SNDTIMEO, ['sec' => $this->timeoutSec, 'usec' => 0]);

        if ($this->protocol === 'tcp') {
            socket_set_nonblock($sock);
            @socket_connect($sock, $this->ip, $this->port);
            $write = [$sock];
            $read = null;
            $except = [$sock];
            $ready = @socket_select($read, $write, $except, $this->timeoutSec, 0);
            if ($ready !== 1) {
                @socket_close($sock);
                throw new RuntimeException("Connection timed out reaching ZKTeco device at {$this->ip}:{$this->port} (TCP).");
            }
            $err = socket_get_option($sock, SOL_SOCKET, SO_ERROR);
            if ($err !== 0) {
                @socket_close($sock);
                throw new RuntimeException("Cannot connect to {$this->ip}:{$this->port}: " . socket_strerror($err));
            }
            socket_set_block($sock);
        } else {
            if (@socket_connect($sock, $this->ip, $this->port) === false) {
                $errMsg = socket_strerror(socket_last_error($sock));
                @socket_close($sock);
                throw new RuntimeException("UDP connect failed to {$this->ip}:{$this->port}: {$errMsg}");
            }
        }

        $this->socket = $sock;
        $this->sessionId = 0;
        $this->replyId = self::USHRT_MAX - 1;

        $reply = $this->sendCommand(self::CMD_CONNECT, '');
        $this->sessionId = $reply['session_id'];

        if ($reply['command'] === self::CMD_ACK_UNAUTH) {
            $authPayload = $this->makeCommKey($this->commKey, $this->sessionId);
            $authReply = $this->sendCommand(self::CMD_AUTH, $authPayload);
            if ($authReply['command'] !== self::CMD_ACK_OK) {
                $this->closeSocket();
                throw new RuntimeException('ZKTeco authentication failed — check CommKey.');
            }
        } elseif ($reply['command'] !== self::CMD_ACK_OK) {
            $this->closeSocket();
            throw new RuntimeException("ZKTeco device rejected connection (code {$reply['command']}).");
        }

        $this->connected = true;
        return true;
    }

    public function disconnect(): void
    {
        if ($this->connected && $this->socket !== null) {
            try {
                $this->sendCommand(self::CMD_EXIT, '', false);
            } catch (\Throwable) {
                // ignore
            }
        }
        $this->connected = false;
        $this->closeSocket();
    }

    public function testConnection(): array
    {
        $start = microtime(true);
        $this->connect();
        try {
            $info = [
                'reachable' => true,
                'ip' => $this->ip,
                'port' => $this->port,
                'protocol' => strtoupper($this->protocol),
                'serial_number' => $this->getOption('~SerialNumber'),
                'device_name' => $this->getOption('~DeviceName'),
                'platform' => $this->getOption('~Platform'),
                'firmware' => $this->getVersion(),
                'device_time' => $this->getTime()?->format('Y-m-d H:i:s'),
                'latency_ms' => (int) round((microtime(true) - $start) * 1000),
            ];
            return $info;
        } finally {
            $this->disconnect();
        }
    }

    public function getVersion(): ?string
    {
        $res = $this->sendCommand(self::CMD_VERSION, '');
        if ($res['command'] !== self::CMD_ACK_OK) {
            return null;
        }
        return trim(rtrim($res['data'], "\0")) ?: null;
    }

    public function getOption(string $optionName): ?string
    {
        $res = $this->sendCommand(self::CMD_OPTIONS_RRQ, $optionName . "\0");
        if ($res['command'] !== self::CMD_ACK_OK) {
            return null;
        }
        $str = trim(rtrim($res['data'], "\0"));
        if (str_contains($str, '=')) {
            [, $val] = explode('=', $str, 2);
            return trim($val) ?: null;
        }
        return $str ?: null;
    }

    public function getTime(): ?Carbon
    {
        $res = $this->sendCommand(self::CMD_GET_TIME, '');
        if ($res['command'] !== self::CMD_ACK_OK || strlen($res['data']) < 4) {
            return null;
        }
        $unpacked = unpack('Vtime', substr($res['data'], 0, 4));
        return $this->decodeTime((int) $unpacked['time']);
    }

    public function setTime(Carbon $dt): bool
    {
        $encoded = $this->encodeTime($dt);
        $res = $this->sendCommand(self::CMD_SET_TIME, pack('V', $encoded));
        return $res['command'] === self::CMD_ACK_OK;
    }

    /**
     * Pull attendance logs from device.
     * Returns array of ['biometric_pin' => string, 'punch_time' => Carbon, 'punch_state' => int, 'verify_mode' => int].
     */
    public function getAttendance(): array
    {
        $raw = $this->readWithBuffer(self::CMD_ATTLOG_RRQ);
        if (strlen($raw) <= 4) {
            return [];
        }

        // First 4 bytes are total size prefix
        $data = substr($raw, 4);
        $len = strlen($data);
        $records = [];

        // Standard modern ZKTeco attendance record = 40 bytes; legacy = 8 or 16 bytes
        if ($len % 40 === 0 && $len >= 40) {
            $count = intdiv($len, 40);
            for ($i = 0; $i < $count; $i++) {
                $chunk = substr($data, $i * 40, 40);
                // struct: uint16 uid, char[24] user_id, uint8 status/verify, uint32 timestamp, uint8 punch, ...
                $u = unpack('vuid/a24pin/Cverify/Vtime/Cpunch', substr($chunk, 0, 32));
                $pin = trim(str_replace("\0", '', (string) $u['pin']));
                if ($pin === '') {
                    $pin = (string) $u['uid'];
                }
                $dt = $this->decodeTime((int) $u['time']);
                if ($dt) {
                    $records[] = [
                        'biometric_pin' => $pin,
                        'punch_time' => $dt,
                        'verify_mode' => (int) $u['verify'],
                        'punch_state' => (int) $u['punch'],
                    ];
                }
            }
        } elseif ($len % 16 === 0 && $len >= 16) {
            $count = intdiv($len, 16);
            for ($i = 0; $i < $count; $i++) {
                $chunk = substr($data, $i * 16, 16);
                $u = unpack('Vpin/Vtime/Cverify/Cpunch', substr($chunk, 0, 10));
                $dt = $this->decodeTime((int) $u['time']);
                if ($dt) {
                    $records[] = [
                        'biometric_pin' => (string) $u['pin'],
                        'punch_time' => $dt,
                        'verify_mode' => (int) $u['verify'],
                        'punch_state' => (int) $u['punch'],
                    ];
                }
            }
        } elseif ($len % 8 === 0 && $len >= 8) {
            $count = intdiv($len, 8);
            for ($i = 0; $i < $count; $i++) {
                $chunk = substr($data, $i * 8, 8);
                $u = unpack('vuid/Cverify/Creserved/Vtime', $chunk);
                $dt = $this->decodeTime((int) $u['time']);
                if ($dt) {
                    $records[] = [
                        'biometric_pin' => (string) $u['uid'],
                        'punch_time' => $dt,
                        'verify_mode' => (int) $u['verify'],
                        'punch_state' => 0,
                    ];
                }
            }
        }

        return $records;
    }

    private function readWithBuffer(int $command, string $data = ''): string
    {
        $res = $this->sendCommand($command, $data);
        if ($res['command'] === self::CMD_ACK_DATA) {
            return $res['data'];
        }
        if ($res['command'] !== self::CMD_PREPARE_DATA) {
            return '';
        }

        $sizeUnpack = strlen($res['data']) >= 4 ? unpack('Vsize', substr($res['data'], 0, 4)) : ['size' => 0];
        $expectedSize = (int) $sizeUnpack['size'];
        $buffer = '';

        while (strlen($buffer) < $expectedSize) {
            $pkt = $this->receivePacket();
            if ($pkt['command'] === self::CMD_DATA) {
                $buffer .= $pkt['data'];
            } elseif ($pkt['command'] === self::CMD_ACK_OK) {
                break;
            } else {
                break;
            }
        }

        // Read trailing CMD_ACK_OK if not already consumed
        try {
            $this->sendCommand(self::CMD_FREE_DATA, '', false);
        } catch (\Throwable) {
            // ignore
        }

        return $buffer;
    }

    private function sendCommand(int $command, string $data, bool $expectReply = true): array
    {
        $this->replyId = ($this->replyId + 1) % self::USHRT_MAX;
        $packet = $this->buildPacket($command, $this->sessionId, $this->replyId, $data);

        $bytes = $packet;
        if ($this->protocol === 'tcp') {
            $bytes = pack('vvV', 0x5050, 0x7D82, strlen($packet)) . $packet;
        }

        $sent = @socket_send($this->socket, $bytes, strlen($bytes), 0);
        if ($sent === false) {
            throw new RuntimeException('Failed to send command to ZKTeco device: ' . socket_strerror(socket_last_error($this->socket)));
        }

        if (!$expectReply) {
            return ['command' => self::CMD_ACK_OK, 'session_id' => $this->sessionId, 'reply_id' => $this->replyId, 'data' => ''];
        }

        return $this->receivePacket();
    }

    private function receivePacket(): array
    {
        if ($this->protocol === 'tcp') {
            $tcpHeader = $this->readExact(8);
            $hdr = unpack('vmagic1/vmagic2/Vlength', $tcpHeader);
            $length = (int) $hdr['length'];
            if ($length < 8 || $length > 10 * 1024 * 1024) {
                throw new RuntimeException("Malformed ZKTeco TCP packet length ({$length}).");
            }
            $payload = $this->readExact($length);
        } else {
            $buf = '';
            $bytes = @socket_recv($this->socket, $buf, 65536, 0);
            if ($bytes === false || $bytes < 8) {
                throw new RuntimeException('No response received from ZKTeco UDP device (timeout or unreachable).');
            }
            $payload = $buf;
        }

        $unpacked = unpack('vcommand/vchecksum/vsession_id/vreply_id', substr($payload, 0, 8));
        return [
            'command' => (int) $unpacked['command'],
            'checksum' => (int) $unpacked['checksum'],
            'session_id' => (int) $unpacked['session_id'],
            'reply_id' => (int) $unpacked['reply_id'],
            'data' => substr($payload, 8),
        ];
    }

    private function readExact(int $length): string
    {
        $buffer = '';
        while (strlen($buffer) < $length) {
            $chunk = '';
            $read = @socket_recv($this->socket, $chunk, $length - strlen($buffer), 0);
            if ($read === false || $read === 0) {
                throw new RuntimeException('ZKTeco TCP connection closed or timed out while reading data.');
            }
            $buffer .= $chunk;
        }
        return $buffer;
    }

    private function buildPacket(int $command, int $sessionId, int $replyId, string $data): string
    {
        $headerNoChk = pack('vvvv', $command, 0, $sessionId, $replyId);
        $checksum = $this->calculateChecksum($headerNoChk . $data);
        return pack('vvvv', $command, $checksum, $sessionId, $replyId) . $data;
    }

    private function calculateChecksum(string $packet): int
    {
        $len = strlen($packet);
        $sum = 0;
        for ($i = 0; $i < $len; $i += 2) {
            if ($i + 1 < $len) {
                $val = unpack('v', substr($packet, $i, 2))[1];
            } else {
                $val = ord($packet[$i]);
            }
            $sum += $val;
            if ($sum > self::USHRT_MAX) {
                $sum -= self::USHRT_MAX;
            }
        }
        $sum = (~$sum) & self::USHRT_MAX;
        return $sum;
    }

    /**
     * Standard ZKTeco CommKey obfuscation algorithm for CMD_AUTH.
     */
    private function makeCommKey(int $key, int $sessionId, int $ticks = 50): string
    {
        $k = 0;
        for ($i = 0; $i < 32; $i++) {
            if (($key & (1 << $i)) !== 0) {
                $k = (($k << 1) | 1) & 0xFFFFFFFF;
            } else {
                $k = ($k << 1) & 0xFFFFFFFF;
            }
        }
        $k = ($k + $sessionId) & 0xFFFFFFFF;
        $b = unpack('C4', pack('V', $k));
        $b = [
            $b[1] ^ ord('Z'),
            $b[2] ^ ord('K'),
            $b[3] ^ ord('S'),
            $b[4] ^ ord('O'),
        ];
        $h = unpack('v2', pack('C4', $b[0], $b[1], $b[2], $b[3]));
        $swapped = pack('v2', $h[2], $h[1]);
        $c = unpack('C4', $swapped);
        $t = $ticks & 0xFF;
        return pack(
            'C4',
            $c[1] ^ $t,
            $c[2] ^ $t,
            $t,
            $c[4] ^ $t
        );
    }

    public function decodeTime(int $t): ?Carbon
    {
        if ($t <= 0) {
            return null;
        }
        $second = $t % 60;
        $t = intdiv($t, 60);
        $minute = $t % 60;
        $t = intdiv($t, 60);
        $hour = $t % 24;
        $t = intdiv($t, 24);
        $day = ($t % 31) + 1;
        $t = intdiv($t, 31);
        $month = ($t % 12) + 1;
        $year = intdiv($t, 12) + 2000;

        if ($year < 2000 || $year > 2099 || !checkdate($month, $day, $year)) {
            return null;
        }
        return Carbon::create($year, $month, $day, $hour, $minute, $second, 'Asia/Dhaka');
    }

    public function encodeTime(Carbon $dt): int
    {
        $d = $dt->copy()->setTimezone('Asia/Dhaka');
        return ((($d->year % 100) * 12 * 31 + (($d->month - 1) * 31) + ($d->day - 1)) * 24 * 60 * 60)
            + ($d->hour * 3600 + $d->minute * 60 + $d->second);
    }

    private function closeSocket(): void
    {
        if ($this->socket !== null) {
            @socket_close($this->socket);
            $this->socket = null;
        }
    }
}
