<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class DocumentTemplate extends Model
{
    use SoftDeletes;

    public const TYPE_STUDENT_CERTIFICATE = 'student_certificate';
    public const TYPE_STAFF_CERTIFICATE = 'staff_certificate';
    public const TYPE_STUDENT_ID_CARD = 'student_id_card';
    public const TYPE_STAFF_ID_CARD = 'staff_id_card';

    public const VALID_TYPES = [
        self::TYPE_STUDENT_CERTIFICATE,
        self::TYPE_STAFF_CERTIFICATE,
        self::TYPE_STUDENT_ID_CARD,
        self::TYPE_STAFF_ID_CARD,
    ];

    public const VALIDITY_COURSE_DURATION = 'course_duration';
    public const VALIDITY_MONTHS = 'months';
    public const VALIDITY_FIXED_DATE = 'fixed_date';

    public const VALID_VALIDITY_MODES = [
        self::VALIDITY_COURSE_DURATION,
        self::VALIDITY_MONTHS,
        self::VALIDITY_FIXED_DATE,
    ];

    protected $table = 'templates';

    protected $fillable = [
        'name',
        'type',
        'is_default',
        'status',
        'title',
        'subtitle',
        'body',
        'hours_line',
        'footer_note',
        'terms_text',
        'accent_color',
        'secondary_color',
        'logo_path',
        'signature_image',
        'signature_name',
        'signature_title',
        'validity_mode',
        'validity_months',
        'validity_fixed_date',
        'background_style',
    ];

    protected $casts = [
        'is_default' => 'boolean',
        'status' => 'boolean',
        'validity_months' => 'integer',
    ];

    public static function resolveForType(string $type, ?int $templateId = null): ?self
    {
        if ($templateId) {
            $explicit = self::query()
                ->whereNull('deleted_at')
                ->where('type', $type)
                ->where('id', $templateId)
                ->first();
            if ($explicit) {
                return $explicit;
            }
        }

        $default = self::query()
            ->whereNull('deleted_at')
            ->where('type', $type)
            ->where('is_default', true)
            ->where('status', true)
            ->orderBy('id', 'asc')
            ->first();

        if ($default) {
            return $default;
        }

        return self::query()
            ->whereNull('deleted_at')
            ->where('type', $type)
            ->where('status', true)
            ->orderByDesc('is_default')
            ->orderBy('id', 'asc')
            ->first();
    }

    /**
     * List active templates of a given type for template switcher dropdowns.
     */
    public static function activeOptionsForType(string $type): array
    {
        return self::query()
            ->whereNull('deleted_at')
            ->where('type', $type)
            ->where('status', true)
            ->orderByDesc('is_default')
            ->orderBy('id', 'asc')
            ->get(['id', 'name', 'type', 'is_default', 'accent_color', 'secondary_color'])
            ->toArray();
    }

    /**
     * Replace {placeholder} tokens cleanly in a template string.
     *
     * @param array<string, string|int|float|null> $vars
     */
    public static function interpolate(?string $text, array $vars): string
    {
        if ($text === null || $text === '') {
            return '';
        }

        $replacements = [];
        foreach ($vars as $key => $value) {
            $replacements['{' . $key . '}'] = (string) ($value ?? '');
        }

        return strtr($text, $replacements);
    }

    /**
     * Compute validity string based on template's validity_mode.
     */
    public function computeValidity(
        ?string $baseDate = null,
        ?int $courseDurationMonths = null,
        ?string $fallbackDate = null,
        string $format = 'd-M-Y'
    ): string {
        $mode = $this->validity_mode ?: self::VALIDITY_MONTHS;

        if ($mode === self::VALIDITY_FIXED_DATE && !empty($this->validity_fixed_date)) {
            try {
                return Carbon::parse((string) $this->validity_fixed_date)->format($format);
            } catch (\Throwable $e) {
                return (string) $this->validity_fixed_date;
            }
        }

        if ($mode === self::VALIDITY_COURSE_DURATION) {
            $hasBase = !empty($baseDate) && $baseDate !== '0000-00-00';
            if ($hasBase && $courseDurationMonths && $courseDurationMonths > 0) {
                try {
                    return Carbon::parse($baseDate)->addMonths($courseDurationMonths)->format($format);
                } catch (\Throwable $e) {
                    // fall through
                }
            }
            if (!empty($fallbackDate) && $fallbackDate !== '0000-00-00') {
                try {
                    return Carbon::parse($fallbackDate)->format($format);
                } catch (\Throwable $e) {
                    // fall through
                }
            }
            return '-';
        }

        // Default: +N months from current date (or baseDate if future? Always current issue date + N months so cards are never expired!)
        $months = $this->validity_months && $this->validity_months > 0 ? (int) $this->validity_months : 12;
        return Carbon::now()->addMonths($months)->format($format);
    }

    /**
     * Split terms_text into clean non-empty lines with placeholders interpolated.
     *
     * @param array<string, string|int|float|null> $vars
     * @return array<int, string>
     */
    public function resolveTermsLines(array $vars): array
    {
        $resolved = self::interpolate($this->terms_text, $vars);
        $lines = preg_split('/\r\n|\r|\n/', $resolved) ?: [];
        return array_values(array_filter(array_map('trim', $lines), fn ($line) => $line !== ''));
    }
}
