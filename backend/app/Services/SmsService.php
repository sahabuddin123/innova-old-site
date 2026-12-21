<?php

namespace App\Services;

use App\Models\Batchs;
use App\Models\Setting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class SmsService
{
    public const MANUAL_TEMPLATE_KEYS = [
        'due',
        'reminder',
        'today_postponed',
        'tomorrow_postponed',
        'schedule',
    ];

    public const AUTO_TRIGGER_KEYS = [
        'admission_received',
        'student_enrolled',
        'fee_collected',
        'reg_fee_collected',
        'fee_approved',
        'user_welcome',
        'password_reset',
        'certificate_delivered',
        'seminar_registered',
    ];

    public const DEFAULT_TEMPLATES = [
        // Manual Student & Batch SMS
        'due' => 'প্রিয় {name}, আপনার বর্তমান কোর্স ফি বকেয়াঃ {due} টাকা। অনুগ্রহপূর্বক কোর্স ফি পরিশোধ করুন। ধন্যবাদ, {brand}।',
        'reminder' => 'প্রিয় {name}, আজকে {date} তারিখ {schedule} আপনার {course} কোর্সের ক্লাস রয়েছে। যথাসময়ে উপস্থিত থাকার জন্য অনুরোধ করা হলো। ধন্যবাদ, {brand}।',
        'today_postponed' => 'প্রিয় {name}, অনিবার্য কারণবশত আপনার আজকের ক্লাসটি স্থগিত করা হয়েছে। বিস্তারিত তথ্যের জন্য যোগাযোগ করুন - {phone}। ধন্যবাদ, {brand}।',
        'tomorrow_postponed' => 'প্রিয় {name}, অনিবার্য কারণবশত আপনার আগামীকালকের ক্লাসটি স্থগিত করা হয়েছে। বিস্তারিত তথ্যের জন্য যোগাযোগ করুন - {phone}। ধন্যবাদ, {brand}।',
        'schedule' => 'প্রিয় {name}, আপনার ব্যাচ ({batch}) এর নতুন ক্লাসের সময়সূচীঃ {schedule}। ধন্যবাদ, {brand}।',
        // Automatic Event-Triggered SMS (each gated by sms_auto_<key> toggle)
        'admission_received' => 'প্রিয় {name}, {course} কোর্সে আপনার অনলাইন ভর্তির আবেদন সফলভাবে গৃহীত হয়েছে। শীঘ্রই আমাদের প্রতিনিধি আপনার সাথে যোগাযোগ করবেন। যোগাযোগ: {phone}। ধন্যবাদ, {brand}।',
        'student_enrolled' => 'অভিনন্দন {name}! আপনি {course} কোর্সে ({modules}টি মডিউল) ভর্তি হয়েছেন। আপনার স্টুডেন্ট আইডি: {student_id}, ব্যাচ: {batch}। ক্লাসের সময়সূচী: {schedule}। ধন্যবাদ, {brand}।',
        'fee_collected' => 'প্রিয় {name}, আপনি কোর্স ফিঃ {paid} টাকা জমা দিয়েছেন (ইনভয়েস: {invoice})। আপনার বর্তমান বকেয়াঃ {due} টাকা। ধন্যবাদ, {brand}।',
        'reg_fee_collected' => 'প্রিয় {name}, আপনি {payment_type} বাবদ {paid} টাকা জমা দিয়েছেন (ইনভয়েস: {invoice})। ধন্যবাদ, {brand}।',
        'fee_approved' => 'প্রিয় {name}, আপনার {payment_type} ({paid} টাকা, ইনভয়েস: {invoice}) সফলভাবে অনুমোদিত হয়েছে। বর্তমান বকেয়াঃ {due} টাকা। ধন্যবাদ, {brand}।',
        'user_welcome' => 'অভিনন্দন {name}! আপনার স্টুডেন্ট পোর্টাল অ্যাকাউন্ট তৈরি হয়েছে। লগইন: {login_url} | ইমেইল: {email} | পাসওয়ার্ড: {password} । ধন্যবাদ, {brand}।',
        'password_reset' => 'প্রিয় {name}, আপনার স্টুডেন্ট পোর্টালের অস্থায়ী পাসওয়ার্ড রিসেট করা হয়েছে। লগইন: {login_url} | ইমেইল: {email} | পাসওয়ার্ড: {password} । লগইনের পর পাসওয়ার্ড পরিবর্তন করুন। ধন্যবাদ, {brand}।',
        'certificate_delivered' => 'প্রিয় {name}, আপনার {course} কোর্সের সার্টিফিকেট (নং: {certificate_no}) প্রদান করা হয়েছে। গ্রহণকারী: {receiver}। ধন্যবাদ, {brand}।',
        'seminar_registered' => 'প্রিয় {name}, {seminar} সেমিনারে আপনার রেজিস্ট্রেশন সফল হয়েছে। তারিখ: {date}। বিস্তারিত তথ্যের জন্য যোগাযোগ করুন: {phone}। ধন্যবাদ, {brand}।',
    ];

    /**
     * @return string[]
     */
    public static function allTemplateKeys(): array
    {
        return array_keys(self::DEFAULT_TEMPLATES);
    }

    public const PROVIDER_URLS = [
        'mram' => 'https://msg.mram.com.bd/smsapi',
        'generic_http' => '',
        'bulksmsbd' => 'https://bulksmsbd.net/api/smsapi',
        'greenweb' => 'https://api.greenweb.com.bd/api.php',
        'mimsms' => 'https://api.mimsms.com/api/SmsSending/SMS',
        'alphasms' => 'https://api.sms.net.bd/sendsms',
    ];

    public const MRAM_ERROR_CODES = [
        '1002' => 'Sender ID / Masking Not Found (1002)',
        '1003' => 'API Not Found (1003)',
        '1004' => 'SPAM Detected (1004)',
        '1005' => 'Internal Gateway Error (1005)',
        '1006' => 'Internal Gateway Error (1006)',
        '1007' => 'Balance Insufficient (1007)',
        '1008' => 'Message is empty (1008)',
        '1009' => 'Message Type Not Set — text/unicode (1009)',
        '1010' => 'Invalid User & Password (1010)',
        '1011' => 'Invalid User ID (1011)',
        '1012' => 'Invalid Mobile Number (1012)',
        '1013' => 'API Limit Error (1013)',
        '1014' => 'No Matching Template (1014)',
        '1015' => 'SMS Content Validation Failed (1015)',
        '1016' => 'IP Address Not Allowed — whitelist server IP in MRAM panel (1016)',
        '1019' => 'SMS Purpose Missing (1019)',
    ];

    private function setting(string $key, ?string $envKey = null, string $default = ''): string
    {
        try {
            $val = Setting::where('key', $key)->value('value');
            if ($val !== null && trim((string) $val) !== '') {
                return trim((string) $val);
            }
        } catch (\Throwable $e) {
            // fallback
        }
        if ($envKey) {
            $envVal = env($envKey);
            if ($envVal !== null && trim((string) $envVal) !== '') {
                return trim((string) $envVal);
            }
        }
        return $default;
    }

    public function isEnabled(): bool
    {
        try {
            $raw = Setting::where('key', 'sms_enabled')->value('value');
            if ($raw !== null) {
                return ((string) $raw) === '1';
            }
        } catch (\Throwable $e) {
            // fallback
        }
        return !empty(env('SMS_URL')) && !empty(env('SMS_API_KEY'));
    }

    public function provider(): string
    {
        $p = strtolower($this->setting('sms_provider', null, 'generic_http'));
        return array_key_exists($p, self::PROVIDER_URLS) ? $p : 'generic_http';
    }

    public function apiUrl(): string
    {
        $custom = $this->setting('sms_api_url', 'SMS_URL', '');
        if ($custom !== '') {
            return $custom;
        }
        return self::PROVIDER_URLS[$this->provider()] ?? '';
    }

    public function apiKey(): string
    {
        return $this->setting('sms_api_key', 'SMS_API_KEY', '');
    }

    public function senderId(): string
    {
        return $this->setting('sms_sender_id', 'SMS_SENDER_ID', '');
    }

    public function httpMethod(): string
    {
        return strtoupper($this->setting('sms_http_method', null, 'POST')) === 'GET' ? 'GET' : 'POST';
    }

    public function normalizePhone(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if ($digits === '') {
            return '';
        }
        $prefix = preg_replace('/\D+/', '', $this->setting('sms_country_prefix', null, '88')) ?? '88';
        if ($prefix !== '' && !str_starts_with($digits, $prefix)) {
            if (str_starts_with($digits, '0')) {
                return $prefix . $digits;
            }
            return $prefix . '0' . $digits;
        }
        return $digits;
    }

    public function isAutoEnabled(string $triggerKey): bool
    {
        if (!in_array($triggerKey, self::AUTO_TRIGGER_KEYS, true)) {
            return false;
        }
        try {
            $raw = Setting::where('key', 'sms_auto_' . $triggerKey)->value('value');
            return ((string) $raw) === '1';
        } catch (\Throwable $e) {
            return false;
        }
    }

    /**
     * Check whether any SMS template (manual or auto-triggered) is enabled in Admin Settings.
     * - Auto templates (sms_auto_*) default to OFF ('0') unless explicitly turned ON.
     * - Manual templates (sms_tpl_enabled_*) default to ON ('1') unless explicitly turned OFF.
     */
    public function isTemplateEnabled(string $templateKey): bool
    {
        if (in_array($templateKey, self::AUTO_TRIGGER_KEYS, true)) {
            return $this->isAutoEnabled($templateKey);
        }
        if (in_array($templateKey, self::MANUAL_TEMPLATE_KEYS, true)) {
            try {
                $raw = Setting::where('key', 'sms_tpl_enabled_' . $templateKey)->value('value');
                if ($raw === null) {
                    return true;
                }
                return ((string) $raw) !== '0';
            } catch (\Throwable $e) {
                return true;
            }
        }
        return false;
    }

    public static function buildScheduleText(?Batchs $batch): string
    {
        if (!$batch) {
            return '';
        }
        $days = [
            1 => 'Friday',
            2 => 'Saturday',
            3 => 'Sunday',
            4 => 'Monday',
            5 => 'Tuesday',
            6 => 'Wednesday',
            7 => 'Thursday',
        ];
        $parts = [];
        foreach ($days as $idx => $label) {
            if ((int) ($batch->{'day' . $idx} ?? 0) === 1 && !empty($batch->{'schedule' . $idx})) {
                $parts[] = "{$label}: " . $batch->{'schedule' . $idx};
            }
        }
        return implode(', ', $parts);
    }

    public static function buildTodaySlot(?Batchs $batch): string
    {
        if (!$batch) {
            return 'নির্ধারিত সময়';
        }
        $w = (int) now('Asia/Dhaka')->format('w'); // 0=Sun..6=Sat
        $map = [
            0 => 'schedule3',
            1 => 'schedule4',
            2 => 'schedule5',
            3 => 'schedule6',
            4 => 'schedule7',
            5 => 'schedule1',
            6 => 'schedule2',
        ];
        $col = $map[$w] ?? 'schedule1';
        $val = trim((string) ($batch->{$col} ?? ''));
        return $val !== '' ? $val : 'নির্ধারিত সময়';
    }

    /**
     * Render any editable SMS template with placeholders.
     *
     * @param array<string, string|int|float|null> $vars
     */
    public function renderTemplate(string $templateKey, array $vars = []): string
    {
        $defaultTpl = self::DEFAULT_TEMPLATES[$templateKey] ?? '';
        $tpl = $this->setting('sms_tpl_' . $templateKey, null, $defaultTpl);
        if ($tpl === '') {
            $tpl = $defaultTpl;
        }

        $brand = $this->setting('sms_brand_name', null, 'ইনোভা কম্পিউটার্স বিডি');
        $helpline = $this->setting('sms_contact_phone', null, '01844463954');
        $loginUrl = rtrim((string) config('app.frontend_url', 'https://innovacomputersbd.com'), '/') . '/portal/login';

        $merged = array_merge([
            'name' => '',
            'due' => '0.00',
            'paid' => '0.00',
            'invoice' => '',
            'payment_type' => 'কোর্স ফি',
            'course' => '',
            'batch' => '',
            'modules' => '',
            'student_id' => '',
            'schedule' => '',
            'date' => now('Asia/Dhaka')->format('d-M-Y'),
            'email' => '',
            'password' => '',
            'login_url' => $loginUrl,
            'certificate_no' => '',
            'receiver' => '',
            'seminar' => '',
            'phone' => $helpline,
            'brand' => $brand,
        ], $vars);

        $search = [];
        $replace = [];
        foreach ($merged as $k => $v) {
            $search[] = '{' . $k . '}';
            $replace[] = (string) ($v ?? '');
        }
        return str_replace($search, $replace, $tpl);
    }

    /**
     * Safely dispatch an event-triggered SMS only when both master gateway and per-trigger toggle are ON.
     * Never throws so SMS failures never interrupt business workflows.
     *
     * @param array<string, string|int|float|null> $vars
     * @return array{ok:bool,skipped?:bool,reason?:string,gateway_response?:string,to?:string,provider?:string,msg_type?:string}
     */
    public function sendAuto(string $triggerKey, ?string $phone, array $vars = []): array
    {
        try {
            if (!$this->isEnabled() || !$this->isAutoEnabled($triggerKey)) {
                return ['ok' => false, 'skipped' => true, 'reason' => "Auto SMS disabled for trigger: {$triggerKey}"];
            }
            if ($phone === null || trim($phone) === '') {
                return ['ok' => false, 'skipped' => true, 'reason' => 'Recipient phone number is empty.'];
            }
            $msg = $this->renderTemplate($triggerKey, $vars);
            if (trim($msg) === '') {
                return ['ok' => false, 'skipped' => true, 'reason' => "Empty template for trigger: {$triggerKey}"];
            }
            $res = $this->send($phone, $msg);
            if (!$res['ok']) {
                Log::warning("SMS auto-send failed [{$triggerKey}]", ['to' => $phone, 'reason' => $res['reason'] ?? 'unknown']);
            }
            return $res;
        } catch (\Throwable $e) {
            Log::warning("SMS auto-send exception [{$triggerKey}]: " . $e->getMessage());
            return ['ok' => false, 'reason' => $e->getMessage()];
        }
    }

    public function detectMessageType(string $message): string
    {
        return preg_match('/[^\x00-\x7F]/', $message) === 1 ? 'unicode' : 'text';
    }

    public function label(): string
    {
        $l = strtolower($this->setting('sms_label', null, 'transactional'));
        return $l === 'promotional' ? 'promotional' : 'transactional';
    }

    private function httpClient(int $timeout = 25)
    {
        $client = Http::timeout($timeout);
        $envCa = env('SMS_CA_BUNDLE');
        if (!empty($envCa) && file_exists($envCa)) {
            return $client->withOptions(['verify' => $envCa]);
        }
        // Fallback for local Windows WAMP installations without curl.cainfo configured (keeps full TLS verification on).
        $iniCa = ini_get('curl.cainfo');
        if (empty($iniCa)) {
            $wampCa = 'C:/wamp64/apps/phpmyadmin5.2.3/vendor/composer/ca-bundle/res/cacert.pem';
            if (file_exists($wampCa)) {
                return $client->withOptions(['verify' => $wampCa]);
            }
        }
        return $client;
    }

    /**
     * Fetch live credit balance from MRAM Technologies API.
     *
     * @return array{ok:bool,balance?:string,provider:string,reason?:string}
     */
    public function getBalance(): array
    {
        $provider = $this->provider();
        $apiKey = $this->apiKey();
        if ($apiKey === '') {
            return ['ok' => false, 'provider' => $provider, 'reason' => 'SMS API Key is not configured.'];
        }

        if ($provider === 'mram') {
            try {
                $resp = $this->httpClient(15)->get('https://msg.mram.com.bd/miscapi/' . rawurlencode($apiKey) . '/getBalance');
                if (!$resp->successful()) {
                    return ['ok' => false, 'provider' => $provider, 'reason' => 'MRAM balance API returned HTTP ' . $resp->status()];
                }
                $body = trim($resp->body());
                if (isset(self::MRAM_ERROR_CODES[$body])) {
                    return ['ok' => false, 'provider' => $provider, 'reason' => self::MRAM_ERROR_CODES[$body]];
                }
                return ['ok' => true, 'provider' => $provider, 'balance' => $body];
            } catch (\Throwable $e) {
                return ['ok' => false, 'provider' => $provider, 'reason' => 'Failed to reach MRAM balance API: ' . $e->getMessage()];
            }
        }

        return ['ok' => false, 'provider' => $provider, 'reason' => 'Live balance check is currently supported for MRAM Technologies.'];
    }

    /**
     * Dispatch an SMS using the admin-configured provider (with .env fallback).
     *
     * @return array{ok:bool,reason?:string,gateway_response?:string,to?:string,provider?:string,msg_type?:string}
     */
    public function send(?string $phone, string $message): array
    {
        if (!$this->isEnabled()) {
            return ['ok' => false, 'reason' => 'SMS gateway is currently disabled in Admin Settings → SMS Gateway.'];
        }

        $url = $this->apiUrl();
        $apiKey = $this->apiKey();
        $senderId = $this->senderId();

        if ($url === '' || $apiKey === '') {
            return ['ok' => false, 'reason' => 'SMS gateway URL or API Key is not configured in Admin Settings → SMS Gateway.'];
        }

        $to = $this->normalizePhone((string) $phone);
        if ($to === '') {
            return ['ok' => false, 'reason' => 'Recipient phone number is missing or invalid.'];
        }

        $provider = $this->provider();
        $method = $this->httpMethod();
        $msgType = $this->detectMessageType($message);

        try {
            if ($provider === 'mram') {
                $payload = [
                    'api_key' => $apiKey,
                    'type' => $msgType,
                    'contacts' => $to,
                    'senderid' => $senderId,
                    'msg' => $message,
                    'label' => $this->label(),
                ];
                $response = $method === 'GET'
                    ? $this->httpClient(25)->get($url, $payload)
                    : $this->httpClient(25)->asForm()->post($url, $payload);

                if (!$response->successful()) {
                    return ['ok' => false, 'reason' => 'MRAM SMS gateway returned HTTP ' . $response->status()];
                }

                $body = trim($response->body());
                if (isset(self::MRAM_ERROR_CODES[$body])) {
                    return [
                        'ok' => false,
                        'reason' => 'MRAM Error: ' . self::MRAM_ERROR_CODES[$body],
                        'gateway_response' => $body,
                    ];
                }

                return [
                    'ok' => true,
                    'to' => $to,
                    'provider' => $provider,
                    'msg_type' => $msgType,
                    'gateway_response' => $body,
                ];
            } elseif ($provider === 'greenweb') {
                $payload = [
                    'token' => $apiKey,
                    'to' => $to,
                    'message' => $message,
                ];
                $response = $method === 'GET'
                    ? $this->httpClient(25)->get($url, $payload)
                    : $this->httpClient(25)->asForm()->post($url, $payload);
            } elseif ($provider === 'bulksmsbd') {
                $payload = [
                    'api_key' => $apiKey,
                    'type' => 'text',
                    'number' => $to,
                    'senderid' => $senderId,
                    'message' => $message,
                ];
                $response = $method === 'GET'
                    ? $this->httpClient(25)->get($url, $payload)
                    : $this->httpClient(25)->asForm()->post($url, $payload);
            } elseif ($provider === 'alphasms') {
                $payload = [
                    'api_key' => $apiKey,
                    'msg' => $message,
                    'to' => $to,
                ];
                if ($senderId !== '') {
                    $payload['sender_id'] = $senderId;
                }
                $response = $method === 'GET'
                    ? $this->httpClient(25)->get($url, $payload)
                    : $this->httpClient(25)->asForm()->post($url, $payload);
            } elseif ($provider === 'mimsms') {
                $payload = [
                    'UserName' => $this->setting('sms_param_sender', null, ''),
                    'Apikey' => $apiKey,
                    'MobileNumber' => $to,
                    'SenderName' => $senderId,
                    'TransactionType' => 'T',
                    'Message' => $message,
                ];
                $response = $this->httpClient(25)->asJson()->post($url, $payload);
            } else {
                // generic_http — defaults match legacy SMSController (api_key, senderid, contacts, msg)
                $paramKey = $this->setting('sms_param_key', null, 'api_key');
                $paramSender = $this->setting('sms_param_sender', null, 'senderid');
                $paramTo = $this->setting('sms_param_to', null, 'contacts');
                $paramMsg = $this->setting('sms_param_message', null, 'msg');
                $payload = [
                    $paramKey => $apiKey,
                    'type' => $msgType,
                    $paramTo => $to,
                    $paramSender => $senderId,
                    $paramMsg => $message,
                ];
                $response = $method === 'GET'
                    ? $this->httpClient(25)->get($url, $payload)
                    : $this->httpClient(25)->asForm()->post($url, $payload);
            }

            if (!$response->successful()) {
                return ['ok' => false, 'reason' => 'SMS gateway returned HTTP ' . $response->status()];
            }

            return [
                'ok' => true,
                'to' => $to,
                'provider' => $provider,
                'gateway_response' => $response->body(),
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'reason' => 'SMS gateway request failed: ' . $e->getMessage()];
        }
    }
}
