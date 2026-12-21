<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Services\ImageOptimizerService;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class SettingController extends Controller
{
    use ApiResponseTrait;

    private const SECRET_KEYS = [
        'meta_capi_token',
        'turnstile_secret_key',
        'bkash_app_secret',
        'bkash_password',
        'nagad_private_key',
        'sms_api_key',
    ];

    private const ALLOWED_KEYS = [
        // General (5 live §7.2 + Institute Phone & Address for letterheads/footer/contact)
        'site_name',
        'site_title',
        'default_email_address',
        'currency_code',
        'currency_symbol',
        'site_phone',
        'payslip_phone',
        'site_address',
        // Registration Fee Defaults (P9)
        'bteb_reg_fee_default',
        'nsda_reg_fee_default',
        // P12 Fee Auto-Post to Income
        'fee_auto_income_enabled',
        'fee_auto_income_effective_date',
        'fee_auto_income_branch_map',
        'fee_auto_income_category_map',
        'fee_collection_branch_ids',
        // Logo
        'site_logo',
        'site_favicon',
        // Footer & Global SEO
        'footer_copyright_text',
        'seo_meta_title',
        'seo_meta_description',
        'seo_meta_keywords',
        'seo_og_image',
        'seo_og_title',
        'seo_og_description',
        'seo_twitter_handle',
        'seo_author',
        'seo_robots',
        'seo_theme_color',
        'seo_geo_region',
        'seo_geo_placename',
        'seo_geo_position',
        'seo_knows_about',
        'short_about',
        // Social Links
        'social_facebook',
        'social_twitter',
        'social_instagram',
        'social_linkedin',
        // Analytics, Tag Manager, Webmaster Verification, Meta Events & Catalog
        'google_analytics',
        'google_tag_manager',
        'google_site_verification',
        'bing_site_verification',
        'yandex_site_verification',
        'facebook_pixels',
        'meta_domain_verification',
        'meta_events_enabled',
        'meta_capi_token',
        'meta_catalog_id',
        'google_merchant_id',
        // Cloudflare Turnstile CAPTCHA
        'turnstile_enabled',
        'turnstile_site_key',
        'turnstile_secret_key',
        'turnstile_on_admission',
        'turnstile_on_contact',
        'turnstile_on_seminar',
        'turnstile_on_portal_login',
        'turnstile_on_portal_register',
        'turnstile_on_admin_login',
        // bKash Payment Gateway (Admin-customizable, .env fallback)
        'bkash_enabled',
        'bkash_mode',
        'bkash_app_key',
        'bkash_app_secret',
        'bkash_username',
        'bkash_password',
        'bkash_merchant_number',
        'bkash_instructions',
        // Nagad Payment Gateway
        'nagad_enabled',
        'nagad_mode',
        'nagad_integration_type',
        'nagad_merchant_id',
        'nagad_merchant_number',
        'nagad_public_key',
        'nagad_private_key',
        'nagad_instructions',
        // Dynamic SMS Gateway
        'sms_enabled',
        'sms_provider',
        'sms_api_url',
        'sms_api_key',
        'sms_sender_id',
        'sms_http_method',
        'sms_label',
        'sms_param_key',
        'sms_param_sender',
        'sms_param_to',
        'sms_param_message',
        'sms_country_prefix',
        'sms_contact_phone',
        'sms_brand_name',
        // Manual Student & Batch SMS Templates
        'sms_tpl_due',
        'sms_tpl_reminder',
        'sms_tpl_today_postponed',
        'sms_tpl_tomorrow_postponed',
        'sms_tpl_schedule',
        // Automatic Event-Triggered SMS Templates
        'sms_tpl_admission_received',
        'sms_tpl_student_enrolled',
        'sms_tpl_fee_collected',
        'sms_tpl_reg_fee_collected',
        'sms_tpl_fee_approved',
        'sms_tpl_user_welcome',
        'sms_tpl_password_reset',
        'sms_tpl_certificate_delivered',
        'sms_tpl_seminar_registered',
        // Manual Student & Batch SMS Template ON/OFF Toggles (default ON)
        'sms_tpl_enabled_due',
        'sms_tpl_enabled_reminder',
        'sms_tpl_enabled_today_postponed',
        'sms_tpl_enabled_tomorrow_postponed',
        'sms_tpl_enabled_schedule',
        // Per-Event Auto-SMS ON/OFF Toggles
        'sms_auto_admission_received',
        'sms_auto_student_enrolled',
        'sms_auto_fee_collected',
        'sms_auto_reg_fee_collected',
        'sms_auto_fee_approved',
        'sms_auto_user_welcome',
        'sms_auto_password_reset',
        'sms_auto_certificate_delivered',
        'sms_auto_seminar_registered',
    ];

    private const URL_KEYS = [
        'social_facebook',
        'social_twitter',
        'social_instagram',
        'social_linkedin',
    ];

    /**
     * Build admin settings response with secret values omitted and presence flags exposed.
     *
     * @return array<string, mixed>
     */
    private function buildAdminPayload(): array
    {
        $raw = Setting::pluck('value', 'key')->all();
        $payload = [];
        $hasSecrets = [];

        foreach (self::ALLOWED_KEYS as $key) {
            $val = array_key_exists($key, $raw) && $raw[$key] !== null ? (string) $raw[$key] : '';
            if (in_array($key, self::SECRET_KEYS, true)) {
                $hasSecrets[$key] = trim($val) !== '';
                $payload[$key] = '';
            } else {
                $payload[$key] = $val;
            }
        }

        $payload['has_secrets'] = $hasSecrets;
        $payload['sms_defaults'] = \App\Services\SmsService::DEFAULT_TEMPLATES;

        return $payload;
    }

    public function index(): JsonResponse
    {
        return $this->apiSuccess($this->buildAdminPayload(), 'Settings fetched.');
    }

    public function update(Request $request, ImageOptimizerService $optimizer): JsonResponse
    {
        $uploadedAny = false;

        if ($request->hasFile('site_logo')) {
            $request->validate([
                'site_logo' => 'required|image|mimes:jpeg,png,jpg,gif,webp|max:2048',
            ]);
            $file = $request->file('site_logo');
            $info = @getimagesize($file->getRealPath());
            if (!$info || empty($info['mime']) || !in_array($info['mime'], ['image/jpeg', 'image/pjpeg', 'image/png', 'image/webp', 'image/gif'], true)) {
                return $this->apiError('Site Logo must be a valid JPG, PNG, GIF, or WebP image.', 422, [
                    'site_logo' => ['Site Logo must be a valid JPG, PNG, GIF, or WebP image.'],
                ]);
            }
            $prevLogo = Setting::where('key', 'site_logo')->value('value');
            if (!empty($prevLogo)) {
                Storage::disk('public')->delete($prevLogo);
            }
            $logo = $optimizer->optimizeAndStoreUploadedFile($file, 'img', 'public');
            Setting::set('site_logo', $logo);
            $uploadedAny = true;
        }

        if ($request->hasFile('site_favicon')) {
            $request->validate([
                'site_favicon' => 'required|file|mimes:jpeg,png,jpg,gif,webp,ico|max:1024',
            ]);
            $prevFav = Setting::where('key', 'site_favicon')->value('value');
            if (!empty($prevFav)) {
                Storage::disk('public')->delete($prevFav);
            }
            $favicon = $optimizer->optimizeAndStoreUploadedFile($request->file('site_favicon'), 'img', 'public');
            Setting::set('site_favicon', $favicon);
            $uploadedAny = true;
        }

        if ($request->hasFile('seo_og_image')) {
            $request->validate([
                'seo_og_image' => 'required|image|mimes:jpeg,png,jpg,webp|max:5120',
            ]);
            $file = $request->file('seo_og_image');
            $info = @getimagesize($file->getRealPath());
            if (!$info || empty($info['mime']) || !in_array($info['mime'], ['image/jpeg', 'image/pjpeg', 'image/png', 'image/webp'], true)) {
                return $this->apiError('Default OG Image must be a valid JPG, PNG, or WebP image.', 422, [
                    'seo_og_image' => ['Default OG Image must be a valid JPG, PNG, or WebP image.'],
                ]);
            }
            $prevOg = Setting::where('key', 'seo_og_image')->value('value');
            if (!empty($prevOg)) {
                Storage::disk('public')->delete($prevOg);
            }
            $ogPath = $optimizer->optimizeAndStoreUploadedFile($file, 'seo', 'public');
            Setting::set('seo_og_image', $ogPath);
            $uploadedAny = true;
        }

        if ($request->boolean('remove_seo_og_image')) {
            $prevOg = Setting::where('key', 'seo_og_image')->value('value');
            if (!empty($prevOg)) {
                Storage::disk('public')->delete($prevOg);
            }
            Setting::set('seo_og_image', '');
            $uploadedAny = true;
        }

        if (!$uploadedAny) {
            $input = $request->only(self::ALLOWED_KEYS);
            $rules = [];

            if (array_key_exists('default_email_address', $input)) {
                $input['default_email_address'] = trim((string) $input['default_email_address']);
                $rules['default_email_address'] = 'required|email|max:191';
            }
            if (array_key_exists('site_name', $input)) {
                $rules['site_name'] = 'nullable|string|max:191';
            }
            if (array_key_exists('site_title', $input)) {
                $rules['site_title'] = 'nullable|string|max:191';
            }
            if (array_key_exists('currency_code', $input)) {
                $rules['currency_code'] = 'nullable|string|max:20';
            }
            if (array_key_exists('currency_symbol', $input)) {
                $rules['currency_symbol'] = 'nullable|string|max:20';
            }
            if (array_key_exists('site_phone', $input)) {
                $rules['site_phone'] = 'nullable|string|max:255';
            }
            if (array_key_exists('payslip_phone', $input)) {
                $rules['payslip_phone'] = 'nullable|string|max:255';
            }
            if (array_key_exists('site_address', $input)) {
                $rules['site_address'] = 'nullable|string|max:500';
            }
            if (array_key_exists('bteb_reg_fee_default', $input)) {
                $rules['bteb_reg_fee_default'] = 'nullable|numeric|min:0|max:100000';
            }
            if (array_key_exists('nsda_reg_fee_default', $input)) {
                $rules['nsda_reg_fee_default'] = 'nullable|numeric|min:0|max:100000';
            }
            if (array_key_exists('fee_auto_income_enabled', $input)) {
                $rules['fee_auto_income_enabled'] = 'nullable|in:0,1';
            }
            if (array_key_exists('fee_auto_income_effective_date', $input)) {
                $rules['fee_auto_income_effective_date'] = 'nullable|date_format:Y-m-d';
            }
            if (array_key_exists('google_analytics', $input)) {
                $rules['google_analytics'] = 'nullable|string|max:8000';
            }
            if (array_key_exists('google_tag_manager', $input)) {
                $rules['google_tag_manager'] = 'nullable|string|max:8000';
            }
            if (array_key_exists('facebook_pixels', $input)) {
                $rules['facebook_pixels'] = 'nullable|string|max:8000';
            }
            if (array_key_exists('google_site_verification', $input)) {
                $input['google_site_verification'] = $this->extractMetaContent((string) $input['google_site_verification']);
                $rules['google_site_verification'] = 'nullable|string|max:255';
            }
            if (array_key_exists('bing_site_verification', $input)) {
                $input['bing_site_verification'] = $this->extractMetaContent((string) $input['bing_site_verification']);
                $rules['bing_site_verification'] = 'nullable|string|max:255';
            }
            if (array_key_exists('yandex_site_verification', $input)) {
                $input['yandex_site_verification'] = $this->extractMetaContent((string) $input['yandex_site_verification']);
                $rules['yandex_site_verification'] = 'nullable|string|max:255';
            }
            if (array_key_exists('meta_domain_verification', $input)) {
                $input['meta_domain_verification'] = $this->extractMetaContent((string) $input['meta_domain_verification']);
                $rules['meta_domain_verification'] = 'nullable|string|max:255';
            }
            if (array_key_exists('meta_events_enabled', $input)) {
                $rules['meta_events_enabled'] = 'nullable|in:0,1';
            }
            if (array_key_exists('meta_catalog_id', $input)) {
                $input['meta_catalog_id'] = trim((string) $input['meta_catalog_id']);
                $rules['meta_catalog_id'] = 'nullable|string|max:100';
            }
            if (array_key_exists('google_merchant_id', $input)) {
                $input['google_merchant_id'] = trim((string) $input['google_merchant_id']);
                $rules['google_merchant_id'] = 'nullable|string|max:100';
            }
            if (array_key_exists('meta_capi_token', $input)) {
                $rules['meta_capi_token'] = 'nullable|string|max:1000';
            }
            if (array_key_exists('seo_meta_title', $input)) {
                $rules['seo_meta_title'] = 'nullable|string|max:160';
            }
            if (array_key_exists('seo_meta_description', $input)) {
                $rules['seo_meta_description'] = 'nullable|string|max:500';
            }
            if (array_key_exists('seo_meta_keywords', $input)) {
                $rules['seo_meta_keywords'] = 'nullable|string|max:1000';
            }
            if (array_key_exists('seo_og_title', $input)) {
                $rules['seo_og_title'] = 'nullable|string|max:160';
            }
            if (array_key_exists('seo_og_description', $input)) {
                $rules['seo_og_description'] = 'nullable|string|max:500';
            }
            if (array_key_exists('seo_twitter_handle', $input)) {
                $rules['seo_twitter_handle'] = 'nullable|string|max:100';
            }
            if (array_key_exists('seo_author', $input)) {
                $rules['seo_author'] = 'nullable|string|max:120';
            }
            if (array_key_exists('seo_robots', $input)) {
                $rules['seo_robots'] = ['nullable', Rule::in(['index, follow', 'noindex, follow', 'index, nofollow', 'noindex, nofollow'])];
            }
            if (array_key_exists('seo_theme_color', $input)) {
                $rules['seo_theme_color'] = 'nullable|string|max:20';
            }
            if (array_key_exists('seo_geo_region', $input)) {
                $rules['seo_geo_region'] = 'nullable|string|max:40';
            }
            if (array_key_exists('seo_geo_placename', $input)) {
                $rules['seo_geo_placename'] = 'nullable|string|max:120';
            }
            if (array_key_exists('seo_geo_position', $input)) {
                $rules['seo_geo_position'] = 'nullable|string|max:80';
            }
            if (array_key_exists('seo_knows_about', $input)) {
                $rules['seo_knows_about'] = 'nullable|string|max:1000';
            }
            foreach ([
                'turnstile_enabled',
                'turnstile_on_admission',
                'turnstile_on_contact',
                'turnstile_on_seminar',
                'turnstile_on_portal_login',
                'turnstile_on_portal_register',
                'turnstile_on_admin_login',
            ] as $tk) {
                if (array_key_exists($tk, $input)) {
                    $rules[$tk] = 'nullable|in:0,1';
                }
            }
            if (array_key_exists('turnstile_site_key', $input)) {
                $input['turnstile_site_key'] = trim((string) $input['turnstile_site_key']);
                $rules['turnstile_site_key'] = 'nullable|string|max:255';
            }
            if (array_key_exists('turnstile_secret_key', $input)) {
                $rules['turnstile_secret_key'] = 'nullable|string|max:255';
            }
            foreach (['bkash_enabled', 'nagad_enabled'] as $gk) {
                if (array_key_exists($gk, $input)) {
                    $rules[$gk] = 'nullable|in:0,1';
                }
            }
            foreach (['bkash_mode', 'nagad_mode'] as $mk) {
                if (array_key_exists($mk, $input)) {
                    $rules[$mk] = 'nullable|in:sandbox,live';
                }
            }
            if (array_key_exists('nagad_integration_type', $input)) {
                $rules['nagad_integration_type'] = 'nullable|in:manual,api';
            }
            foreach (['bkash_app_key', 'bkash_app_secret', 'bkash_username', 'bkash_password', 'bkash_merchant_number', 'nagad_merchant_id', 'nagad_merchant_number'] as $sk) {
                if (array_key_exists($sk, $input)) {
                    $rules[$sk] = 'nullable|string|max:255';
                }
            }
            foreach (['bkash_instructions', 'nagad_instructions'] as $ik) {
                if (array_key_exists($ik, $input)) {
                    $rules[$ik] = 'nullable|string|max:1000';
                }
            }
            if (array_key_exists('nagad_public_key', $input)) {
                $rules['nagad_public_key'] = 'nullable|string|max:8000';
            }
            if (array_key_exists('nagad_private_key', $input)) {
                $rules['nagad_private_key'] = 'nullable|string|max:8000';
            }
            if (array_key_exists('sms_enabled', $input)) {
                $rules['sms_enabled'] = 'nullable|in:0,1';
            }
            if (array_key_exists('sms_provider', $input)) {
                $rules['sms_provider'] = 'nullable|in:mram,generic_http,bulksmsbd,greenweb,mimsms,alphasms';
            }
            if (array_key_exists('sms_label', $input)) {
                $rules['sms_label'] = 'nullable|in:transactional,promotional';
            }
            if (array_key_exists('sms_http_method', $input)) {
                $rules['sms_http_method'] = 'nullable|in:POST,GET';
            }
            if (array_key_exists('sms_api_url', $input)) {
                $input['sms_api_url'] = trim((string) $input['sms_api_url']);
                $rules['sms_api_url'] = 'nullable|url|max:255';
            }
            foreach (['sms_api_key', 'sms_sender_id', 'sms_param_key', 'sms_param_sender', 'sms_param_to', 'sms_param_message', 'sms_country_prefix', 'sms_contact_phone', 'sms_brand_name'] as $smk) {
                if (array_key_exists($smk, $input)) {
                    $rules[$smk] = 'nullable|string|max:255';
                }
            }
            foreach (\App\Services\SmsService::allTemplateKeys() as $stk) {
                $k = 'sms_tpl_' . $stk;
                if (array_key_exists($k, $input)) {
                    $rules[$k] = 'nullable|string|max:1000';
                }
            }
            foreach (\App\Services\SmsService::MANUAL_TEMPLATE_KEYS as $mtk) {
                $k = 'sms_tpl_enabled_' . $mtk;
                if (array_key_exists($k, $input)) {
                    $rules[$k] = 'nullable|in:0,1';
                }
            }
            foreach (\App\Services\SmsService::AUTO_TRIGGER_KEYS as $atk) {
                $k = 'sms_auto_' . $atk;
                if (array_key_exists($k, $input)) {
                    $rules[$k] = 'nullable|in:0,1';
                }
            }

            if (!empty($rules)) {
                $validator = Validator::make($input, $rules);
                if ($validator->fails()) {
                    return $this->apiError('Validation failed.', 422, $validator->errors()->toArray());
                }
            }

            foreach (self::URL_KEYS as $urlKey) {
                if (!array_key_exists($urlKey, $input)) {
                    continue;
                }
                $val = trim((string) ($input[$urlKey] ?? ''));
                if ($val !== '' && $val !== '#' && !str_starts_with($val, '/')) {
                    if (!filter_var($val, FILTER_VALIDATE_URL)) {
                        return $this->apiError('Please enter a valid URL (e.g. https://...) or leave blank.', 422, [
                            $urlKey => ['Please enter a valid URL (starting with http:// or https://), #, or leave blank.'],
                        ]);
                    }
                }
                $input[$urlKey] = $val;
            }

            $clearSecrets = $request->input('clear_secrets', []);
            if (!is_array($clearSecrets)) {
                $clearSecrets = [];
            }

            foreach ($input as $key => $value) {
                if (in_array($key, ['site_logo', 'site_favicon', 'seo_og_image'], true)) {
                    // File paths are only updated via uploaded files above.
                    continue;
                }

                $strVal = is_scalar($value) ? (string) $value : '';

                if (in_array($key, self::SECRET_KEYS, true)) {
                    if (in_array($key, $clearSecrets, true)) {
                        Setting::set($key, '');
                    } elseif (trim($strVal) !== '') {
                        Setting::set($key, trim($strVal));
                    }
                    // When blank and not cleared, keep existing stored secret untouched.
                    continue;
                }

                Setting::updateOrCreate(['key' => $key], ['value' => $strVal]);
            }

            foreach ($clearSecrets as $secretKey) {
                if (in_array($secretKey, self::SECRET_KEYS, true)) {
                    Setting::set($secretKey, '');
                }
            }
        }

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess($this->buildAdminPayload(), 'Settings updated successfully.');
    }

    /**
     * Accept either a raw verification token or a full <meta name="..." content="TOKEN"> tag.
     */
    private function extractMetaContent(string $value): string
    {
        $trimmed = trim($value);
        if ($trimmed === '') {
            return '';
        }
        if (preg_match('/content\s*=\s*["\']([^"\']+)["\']/i', $trimmed, $m)) {
            return trim($m[1]);
        }
        return $trimmed;
    }
}
