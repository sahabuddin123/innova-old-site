<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class MetaCapiService
{
    public const GRAPH_VERSION = 'v21.0';

    public static function formatCourseContentId(int|string $courseId): string
    {
        $clean = trim((string) $courseId);
        if ($clean === '') {
            return '';
        }
        return str_starts_with(strtoupper($clean), 'ICBD-COURSE-')
            ? strtoupper($clean)
            : 'ICBD-COURSE-' . $clean;
    }

    public function accessToken(): string
    {
        // .env / config takes priority (never committed, never returned via API)
        $envToken = trim((string) config('services.meta.capi_token', ''));
        if ($envToken !== '') {
            return $envToken;
        }
        try {
            return trim((string) (Setting::where('key', 'meta_capi_token')->value('value') ?? ''));
        } catch (\Throwable) {
            return '';
        }
    }

    public function pixelId(): string
    {
        try {
            $raw = trim((string) (Setting::where('key', 'facebook_pixels')->value('value') ?? ''));
            return preg_match('/^\d{6,20}$/', $raw) ? $raw : '';
        } catch (\Throwable) {
            return '';
        }
    }

    public function isEnabled(): bool
    {
        try {
            $flag = Setting::where('key', 'meta_events_enabled')->value('value');
            if ($flag !== null && ((string) $flag) === '0') {
                return false;
            }
        } catch (\Throwable) {
            // default enabled
        }
        return $this->pixelId() !== '' && $this->accessToken() !== '';
    }

    /**
     * Send a server-side Lead event to Meta Conversions API with shared event_id dedup.
     * Forwards test_event_code ONLY when explicitly supplied on the request.
     *
     * @param  array<string, mixed>  $lead
     * @return array<string, mixed>
     */
    public function sendLeadEvent(Request $request, array $lead): array
    {
        $eventId = trim((string) ($lead['event_id'] ?? ''));
        if ($eventId === '') {
            $eventId = (string) Str::uuid();
        }

        if (!$this->isEnabled()) {
            return ['sent' => false, 'reason' => 'not_configured', 'event_id' => $eventId];
        }

        $pixelId = $this->pixelId();
        $token = $this->accessToken();

        $phoneDigits = preg_replace('/\D+/', '', (string) ($lead['phone'] ?? ''));
        if ($phoneDigits !== '' && str_starts_with($phoneDigits, '01') && strlen($phoneDigits) === 11) {
            $phoneDigits = '88' . $phoneDigits;
        }
        $email = strtolower(trim((string) ($lead['email'] ?? '')));
        $fullName = trim((string) ($lead['name'] ?? ''));
        $nameParts = preg_split('/\s+/', $fullName) ?: [];
        $firstName = strtolower(trim((string) ($nameParts[0] ?? '')));
        $lastName = count($nameParts) > 1 ? strtolower(trim((string) end($nameParts))) : '';

        $userData = array_filter([
            'ph' => $phoneDigits !== '' ? [hash('sha256', $phoneDigits)] : null,
            'em' => $email !== '' ? [hash('sha256', $email)] : null,
            'fn' => $firstName !== '' ? [hash('sha256', $firstName)] : null,
            'ln' => $lastName !== '' ? [hash('sha256', $lastName)] : null,
            'country' => [hash('sha256', 'bd')],
            'client_ip_address' => $request->ip(),
            'client_user_agent' => (string) $request->userAgent(),
        ], static fn ($v) => $v !== null && $v !== '');

        $fbp = trim((string) ($lead['fbp'] ?? $request->cookie('_fbp', '')));
        if ($fbp !== '') {
            $userData['fbp'] = $fbp;
        }
        $fbc = trim((string) ($lead['fbc'] ?? $request->cookie('_fbc', '')));
        if ($fbc === '' && !empty($lead['fbclid'])) {
            $fbc = 'fb.1.' . time() . '.' . trim((string) $lead['fbclid']);
        }
        if ($fbc !== '') {
            $userData['fbc'] = $fbc;
        }

        $courseId = $lead['course_id'] ?? null;
        $contentId = $courseId ? self::formatCourseContentId($courseId) : '';
        $value = isset($lead['value']) && is_numeric($lead['value']) && (float) $lead['value'] > 0
            ? round((float) $lead['value'], 2)
            : null;

        $customData = [
            'content_name' => (string) ($lead['course_name'] ?? 'Online Admission'),
            'content_type' => 'product',
            'currency' => 'BDT',
        ];
        if ($contentId !== '') {
            $customData['content_ids'] = [$contentId];
        }
        if ($value !== null) {
            $customData['value'] = $value;
        }

        $sourceUrl = trim((string) ($lead['event_source_url'] ?? $request->headers->get('referer', '')));
        if ($sourceUrl === '' || !preg_match('/^https?:\/\//i', $sourceUrl)) {
            $sourceUrl = rtrim((string) config('app.frontend_url', 'https://innovacomputersbd.com'), '/') . '/admission';
        }

        $payload = [
            'data' => [
                [
                    'event_name' => 'Lead',
                    'event_time' => time(),
                    'event_id' => $eventId,
                    'action_source' => 'website',
                    'event_source_url' => $sourceUrl,
                    'user_data' => $userData,
                    'custom_data' => $customData,
                ],
            ],
        ];

        $testEventCode = trim((string) ($lead['test_event_code'] ?? ''));
        if ($testEventCode !== '' && preg_match('/^[A-Za-z0-9_-]{3,40}$/', $testEventCode)) {
            $payload['test_event_code'] = $testEventCode;
        }

        try {
            $url = sprintf(
                'https://graph.facebook.com/%s/%s/events?access_token=%s',
                self::GRAPH_VERSION,
                $pixelId,
                urlencode($token)
            );
            $resp = Http::timeout(5)->acceptJson()->post($url, $payload);
            if ($resp->successful()) {
                Log::info('Meta CAPI Lead sent', [
                    'event_id' => $eventId,
                    'content_id' => $contentId,
                    'test_mode' => $testEventCode !== '',
                    'status' => $resp->status(),
                ]);
                return [
                    'sent' => true,
                    'event_id' => $eventId,
                    'status' => $resp->status(),
                    'test_mode' => $testEventCode !== '',
                ];
            }

            Log::warning('Meta CAPI Lead failed', [
                'event_id' => $eventId,
                'status' => $resp->status(),
                'body' => mb_substr($resp->body(), 0, 300),
            ]);
            return [
                'sent' => false,
                'event_id' => $eventId,
                'status' => $resp->status(),
            ];
        } catch (\Throwable $e) {
            Log::warning('Meta CAPI Lead exception', [
                'event_id' => $eventId,
                'error' => mb_substr($e->getMessage(), 0, 200),
            ]);
            return [
                'sent' => false,
                'event_id' => $eventId,
                'error' => 'request_failed',
            ];
        }
    }
}
