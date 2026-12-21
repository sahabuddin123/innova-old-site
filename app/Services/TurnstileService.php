<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class TurnstileService
{
    public const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

    private const FORM_KEY_MAP = [
        'admission' => 'turnstile_on_admission',
        'contact' => 'turnstile_on_contact',
        'seminar' => 'turnstile_on_seminar',
        'portal_login' => 'turnstile_on_portal_login',
        'portal_register' => 'turnstile_on_portal_register',
        'admin_login' => 'turnstile_on_admin_login',
    ];

    /**
     * Check whether Turnstile is active for the given form key.
     */
    public static function isRequiredFor(string $formKey): bool
    {
        $settingKey = self::FORM_KEY_MAP[$formKey] ?? null;
        if (!$settingKey) {
            return false;
        }

        $map = Setting::whereIn('key', [
            'turnstile_enabled',
            'turnstile_site_key',
            'turnstile_secret_key',
            $settingKey,
        ])->pluck('value', 'key')->all();

        $enabled = ((string) ($map['turnstile_enabled'] ?? '0')) === '1';
        $siteKey = trim((string) ($map['turnstile_site_key'] ?? ''));
        $secretKey = trim((string) ($map['turnstile_secret_key'] ?? ''));

        if (!$enabled || $siteKey === '' || $secretKey === '') {
            return false;
        }

        $defaultFlag = $formKey === 'admin_login' ? '0' : '1';
        return ((string) ($map[$settingKey] ?? $defaultFlag)) === '1';
    }

    /**
     * Verify a Cloudflare Turnstile token if active for the form.
     * Returns null when allowed, or an error message string when rejected.
     */
    public static function verifyError(Request $request, string $formKey): ?string
    {
        if (!self::isRequiredFor($formKey)) {
            return null;
        }

        $token = trim((string) (
            $request->input('cf_turnstile_response')
            ?? $request->input('cf-turnstile-response')
            ?? $request->input('turnstile_token')
            ?? ''
        ));

        if ($token === '') {
            return 'Please complete the security verification (Cloudflare Turnstile).';
        }

        $secretKey = trim((string) (Setting::where('key', 'turnstile_secret_key')->value('value') ?? ''));

        try {
            $resp = Http::asForm()->timeout(8)->post(self::VERIFY_URL, [
                'secret' => $secretKey,
                'response' => $token,
                'remoteip' => $request->ip(),
            ]);

            if (!$resp->successful()) {
                Log::warning('Turnstile verification HTTP error', ['status' => $resp->status(), 'form' => $formKey]);
                return 'Security verification service temporarily unavailable. Please try again.';
            }

            $data = $resp->json();
            if (!is_array($data) || empty($data['success'])) {
                return 'Security verification failed or expired. Please try again.';
            }

            return null;
        } catch (\Throwable $e) {
            Log::warning('Turnstile verification exception', ['error' => $e->getMessage(), 'form' => $formKey]);
            return 'Could not verify security challenge. Please try again.';
        }
    }
}
