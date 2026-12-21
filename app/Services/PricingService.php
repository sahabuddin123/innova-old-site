<?php

namespace App\Services;

use App\Models\Admission;
use App\Models\Campaign;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\Courses;
use App\Models\PricingAuditLog;
use App\Models\StudentEnrollment;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class PricingService
{
    public const TZ = 'Asia/Dhaka';
    public const LEAD_LOCK_HOURS = 72;
    public const CACHE_VERSION_KEY = 'pricing_campaign_version_v1';

    public static function nowDhaka(): Carbon
    {
        return Carbon::now(self::TZ);
    }

    public static function bumpCacheVersion(): void
    {
        Cache::forever(self::CACHE_VERSION_KEY, (string) microtime(true));
        Cache::forget('home_page_data_v1');
    }

    public static function cacheVersion(): string
    {
        return (string) Cache::get(self::CACHE_VERSION_KEY, '1');
    }

    public static function normalizePhone(?string $raw): string
    {
        $digits = preg_replace('/\D+/', '', trim((string) $raw)) ?? '';
        if (str_starts_with($digits, '8801') && strlen($digits) === 13) {
            return '0' . substr($digits, 3);
        }
        return $digits;
    }

    public static function calculateDiscount(float $baseFee, string $type, float $value, ?float $cap = null): float
    {
        $base = max(0.0, round($baseFee, 2));
        if ($base <= 0 || $value <= 0) {
            return 0.0;
        }
        if ($type === 'percent') {
            // Round percent discount to nearest taka per owner rule
            $raw = round($base * ($value / 100.0), 0);
        } else {
            $raw = round($value, 2);
        }
        if ($cap !== null && $cap > 0 && $raw > $cap) {
            $raw = round($cap, 2);
        }
        return min($base, max(0.0, $raw));
    }

    public static function formatBadgeLabel(string $type, float $value): string
    {
        if ($type === 'percent') {
            $v = fmod($value, 1.0) === 0.0 ? (string) (int) $value : number_format($value, 1);
            return "−{$v}%";
        }
        return '−৳' . number_format($value, 0);
    }

    public function activeUsageCountForCampaign(int $campaignId): int
    {
        return (int) StudentEnrollment::whereNull('deleted_at')
            ->where('campaign_id', $campaignId)
            ->where('discount_source', StudentEnrollment::DISCOUNT_CAMPAIGN)
            ->count();
    }

    public function activeUsageCountForCoupon(int $couponId): int
    {
        return (int) CouponRedemption::where('coupon_id', $couponId)->count();
    }

    public function phoneUsageCountForCoupon(int $couponId, string $normalizedPhone): int
    {
        if ($normalizedPhone === '') {
            return 0;
        }
        return (int) CouponRedemption::where('coupon_id', $couponId)
            ->where('phone', $normalizedPhone)
            ->count();
    }

    public function isCampaignWindowActive(Campaign $c, ?Carbon $at = null): bool
    {
        $now = $at ? $at->copy()->setTimezone(self::TZ) : self::nowDhaka();
        if ($c->status !== 'active') {
            return false;
        }
        $starts = Carbon::parse($c->starts_at, self::TZ);
        $ends = Carbon::parse($c->ends_at, self::TZ);
        // ends_at is strictly EXCLUSIVE
        return $starts->lte($now) && $now->lt($ends);
    }

    public function campaignMatchesTarget(Campaign $c, int $courseId, ?int $batchId = null, ?int $branchId = null): bool
    {
        $targets = $c->relationLoaded('targets') ? $c->targets : $c->targets()->get();
        if ($targets->isEmpty()) {
            return false;
        }
        foreach ($targets as $t) {
            if ((int) $t->course_id !== $courseId) {
                continue;
            }
            if ($t->batch_id !== null && $batchId !== null && (int) $t->batch_id !== $batchId) {
                continue;
            }
            if ($t->batch_id !== null && $batchId === null) {
                // Target is batch-specific; on public course-level quote still allow only if we treat course-level broadly? No: restrict.
                continue;
            }
            if ($t->branch_id !== null && $branchId !== null && (int) $t->branch_id !== $branchId) {
                continue;
            }
            if ($t->branch_id !== null && $branchId === null) {
                continue;
            }
            return true;
        }
        return false;
    }

    /**
     * Find the winning active campaign for a course/batch/branch at a given Asia/Dhaka timestamp.
     * Overlap tie-breaker: highest priority → larger discount → earliest ends_at.
     */
    public function bestActiveCampaign(
        int $courseId,
        float $baseFee,
        ?int $batchId = null,
        ?int $branchId = null,
        ?Carbon $at = null
    ): ?array {
        $now = $at ? $at->copy()->setTimezone(self::TZ) : self::nowDhaka();
        $nowStr = $now->format('Y-m-d H:i:s');

        $candidates = Campaign::with('targets')
            ->whereNull('deleted_at')
            ->where('status', 'active')
            ->where('starts_at', '<=', $nowStr)
            ->where('ends_at', '>', $nowStr)
            ->whereHas('targets', function ($q) use ($courseId) {
                $q->where('course_id', $courseId);
            })
            ->get();

        $best = null;
        foreach ($candidates as $c) {
            if (!$this->campaignMatchesTarget($c, $courseId, $batchId, $branchId)) {
                continue;
            }
            if ($c->usage_limit !== null && $c->usage_limit > 0) {
                if ($this->activeUsageCountForCampaign((int) $c->id) >= (int) $c->usage_limit) {
                    continue;
                }
            }
            $disc = self::calculateDiscount($baseFee, (string) $c->discount_type, (float) $c->discount_value, $c->max_discount_amount !== null ? (float) $c->max_discount_amount : null);
            $endsTs = Carbon::parse($c->ends_at, self::TZ)->getTimestamp();
            $candidate = [
                'campaign' => $c,
                'discount' => $disc,
                'priority' => (int) $c->priority,
                'ends_ts' => $endsTs,
            ];

            if ($best === null) {
                $best = $candidate;
                continue;
            }
            if ($candidate['priority'] !== $best['priority']) {
                if ($candidate['priority'] > $best['priority']) {
                    $best = $candidate;
                }
                continue;
            }
            if ($candidate['discount'] !== $best['discount']) {
                if ($candidate['discount'] > $best['discount']) {
                    $best = $candidate;
                }
                continue;
            }
            if ($candidate['ends_ts'] < $best['ends_ts']) {
                $best = $candidate;
            }
        }

        return $best;
    }

    /**
     * Single source of truth quote engine.
     * Note: quoting never consumes coupon or campaign usage.
     */
    public function quote(
        int $courseId,
        ?int $batchId = null,
        ?int $branchId = null,
        ?Carbon $at = null,
        ?string $couponCode = null,
        ?string $phone = null,
        ?int $leadId = null,
        bool $isPublic = false
    ): array {
        $now = $at ? $at->copy()->setTimezone(self::TZ) : self::nowDhaka();
        $course = Courses::whereNull('deleted_at')->find($courseId);
        if (!$course) {
            return [
                'course_id' => $courseId,
                'course_name' => null,
                'base_fee' => 0.0,
                'campaign_discount' => 0.0,
                'coupon_discount' => 0.0,
                'applied_discount' => 0.0,
                'final_fee' => 0.0,
                'campaign_id' => null,
                'campaign_name' => null,
                'campaign_slug' => null,
                'campaign_badge' => null,
                'campaign_ends_at' => null,
                'coupon_id' => null,
                'coupon_code' => null,
                'coupon_valid' => false,
                'discount_source' => StudentEnrollment::DISCOUNT_NONE,
                'discount_label' => null,
                'price_locked' => false,
                'price_locked_until' => null,
                'lead_notice' => null,
                'server_now' => $now->toIso8601String(),
                'breakdown' => [],
                'messages' => ['Course not found.'],
                'errors' => ['course' => 'Course not found.'],
            ];
        }

        $baseFee = max(0.0, round((float) ($course->coursefee ?? 0), 2));
        $normalizedPhone = self::normalizePhone($phone);
        $messages = [];
        $errors = [];

        $priceLocked = false;
        $priceLockedUntilIso = null;
        $leadNotice = null;
        $lead = null;
        $effectiveCouponCode = $couponCode !== null && trim($couponCode) !== '' ? strtoupper(trim($couponCode)) : null;

        if ($leadId !== null && $leadId > 0) {
            $lead = Admission::whereNull('deleted_at')->find($leadId);
            if ($lead) {
                if ($normalizedPhone === '' && !empty($lead->phone)) {
                    $normalizedPhone = self::normalizePhone((string) $lead->phone);
                }
                if ($effectiveCouponCode === null && !empty($lead->coupon_code)) {
                    $effectiveCouponCode = strtoupper(trim((string) $lead->coupon_code));
                }
                if ($lead->price_locked_until) {
                    $lockUntil = Carbon::parse($lead->price_locked_until, self::TZ);
                    $priceLockedUntilIso = $lockUntil->toIso8601String();
                    if ($now->lte($lockUntil)) {
                        $priceLocked = true;
                        $messages[] = 'Lead price lock active until ' . $lockUntil->format('d M Y, h:i A') . ' (Asia/Dhaka).';
                    } else {
                        $leadNotice = 'Lead price lock expired on ' . $lockUntil->format('d M Y, h:i A') . '. Current pricing applied.';
                        $messages[] = $leadNotice;
                    }
                }
            }
        }

        // 1. Campaign evaluation
        $campaignObj = null;
        $campaignDiscount = 0.0;

        if ($priceLocked && $lead && $lead->campaign_id) {
            $lockedCampaign = Campaign::with('targets')->whereNull('deleted_at')->find((int) $lead->campaign_id);
            if ($lockedCampaign && $this->campaignMatchesTarget($lockedCampaign, $courseId, $batchId, $branchId)) {
                $withinLimit = true;
                if ($lockedCampaign->usage_limit !== null && $lockedCampaign->usage_limit > 0) {
                    if ($this->activeUsageCountForCampaign((int) $lockedCampaign->id) >= (int) $lockedCampaign->usage_limit) {
                        $withinLimit = false;
                        $messages[] = 'Locked campaign usage limit has been reached.';
                    }
                }
                if ($withinLimit) {
                    $campaignObj = $lockedCampaign;
                    $campaignDiscount = self::calculateDiscount(
                        $baseFee,
                        (string) $lockedCampaign->discount_type,
                        (float) $lockedCampaign->discount_value,
                        $lockedCampaign->max_discount_amount !== null ? (float) $lockedCampaign->max_discount_amount : null
                    );
                }
            }
        } else {
            $best = $this->bestActiveCampaign($courseId, $baseFee, $batchId, $branchId, $now);
            if ($best) {
                $campaignObj = $best['campaign'];
                $campaignDiscount = (float) $best['discount'];
            }
        }

        // 2. Coupon evaluation (does NOT consume usage)
        $couponObj = null;
        $couponDiscount = 0.0;
        $couponValid = false;

        if ($effectiveCouponCode !== null) {
            $couponRes = $this->validateCoupon($effectiveCouponCode, $courseId, $baseFee, $normalizedPhone, $now, $priceLocked && $lead && $lead->coupon_code === $effectiveCouponCode, $isPublic);
            if ($couponRes['valid']) {
                $couponObj = $couponRes['coupon'];
                $couponDiscount = (float) $couponRes['discount'];
                $couponValid = true;
            } else {
                $errors['coupon'] = $couponRes['error'];
                $messages[] = $couponRes['error'];
            }
        }

        // 3. No stacking rule: best single discount wins
        $appliedDiscount = 0.0;
        $discountSource = StudentEnrollment::DISCOUNT_NONE;
        $appliedCampaignId = null;
        $appliedCouponId = null;
        $discountLabel = null;

        if ($campaignDiscount > 0 || $couponDiscount > 0) {
            if ($couponDiscount > $campaignDiscount) {
                $appliedDiscount = $couponDiscount;
                $discountSource = StudentEnrollment::DISCOUNT_COUPON;
                $appliedCouponId = $couponObj?->id;
                $badge = $couponObj ? self::formatBadgeLabel((string) $couponObj->discount_type, (float) $couponObj->discount_value) : '';
                $discountLabel = 'Coupon ' . ($couponObj?->code ?? $effectiveCouponCode) . ($badge ? " ({$badge})" : '');
                if ($campaignDiscount > 0) {
                    $messages[] = "No stacking: coupon discount (৳" . number_format($couponDiscount, 0) . ") beat campaign discount (৳" . number_format($campaignDiscount, 0) . ").";
                }
            } else {
                $appliedDiscount = $campaignDiscount;
                $discountSource = StudentEnrollment::DISCOUNT_CAMPAIGN;
                $appliedCampaignId = $campaignObj?->id;
                $badge = $campaignObj ? self::formatBadgeLabel((string) $campaignObj->discount_type, (float) $campaignObj->discount_value) : '';
                $discountLabel = ($campaignObj?->name ?? 'Campaign') . ($badge ? " ({$badge})" : '');
                if ($couponDiscount > 0) {
                    $messages[] = "No stacking: campaign discount (৳" . number_format($campaignDiscount, 0) . ") applied instead of lower/equal coupon (৳" . number_format($couponDiscount, 0) . ").";
                }
            }
        }

        $finalFee = max(0.0, round($baseFee - $appliedDiscount, 2));

        $breakdown = [
            ['key' => 'base', 'label' => 'Base Course Fee', 'amount' => $baseFee, 'type' => 'base'],
        ];
        if ($discountSource === StudentEnrollment::DISCOUNT_CAMPAIGN && $appliedDiscount > 0) {
            $breakdown[] = [
                'key' => 'campaign',
                'label' => $discountLabel ?: 'Campaign Discount',
                'amount' => -$appliedDiscount,
                'type' => 'discount',
            ];
        } elseif ($discountSource === StudentEnrollment::DISCOUNT_COUPON && $appliedDiscount > 0) {
            $breakdown[] = [
                'key' => 'coupon',
                'label' => $discountLabel ?: 'Coupon Discount',
                'amount' => -$appliedDiscount,
                'type' => 'discount',
            ];
        }
        $breakdown[] = ['key' => 'payable', 'label' => 'Payable Course Fee', 'amount' => $finalFee, 'type' => 'total'];

        return [
            'course_id' => (int) $course->id,
            'course_name' => $course->name,
            'base_fee' => $baseFee,
            'campaign_discount' => $campaignDiscount,
            'coupon_discount' => $couponDiscount,
            'applied_discount' => $appliedDiscount,
            'final_fee' => $finalFee,
            'campaign_id' => $appliedCampaignId,
            'campaign_name' => $campaignObj?->name,
            'campaign_slug' => $campaignObj?->slug,
            'campaign_badge' => $campaignObj ? self::formatBadgeLabel((string) $campaignObj->discount_type, (float) $campaignObj->discount_value) : null,
            'campaign_ends_at' => $campaignObj ? Carbon::parse($campaignObj->ends_at, self::TZ)->toIso8601String() : null,
            'campaign_usage_limit' => $campaignObj?->usage_limit,
            'campaign_used' => $campaignObj ? $this->activeUsageCountForCampaign((int) $campaignObj->id) : 0,
            'coupon_id' => $couponObj?->id,
            'coupon_code' => $couponObj?->code ?? $effectiveCouponCode,
            'coupon_valid' => $couponValid,
            'discount_source' => $discountSource,
            'discount_label' => $discountLabel,
            'price_locked' => $priceLocked,
            'price_locked_until' => $priceLockedUntilIso,
            'lead_notice' => $leadNotice,
            'server_now' => $now->toIso8601String(),
            'breakdown' => $breakdown,
            'messages' => $messages,
            'errors' => $errors,
        ];
    }

    public function validateCoupon(
        string $rawCode,
        int $courseId,
        float $baseFee,
        string $normalizedPhone = '',
        ?Carbon $at = null,
        bool $allowLockedWindow = false,
        bool $isPublic = false
    ): array {
        $code = strtoupper(trim($rawCode));
        $now = $at ? $at->copy()->setTimezone(self::TZ) : self::nowDhaka();
        $genericError = 'Invalid or inapplicable coupon code.';

        $coupon = Coupon::whereNull('deleted_at')->whereRaw('UPPER(code) = ?', [$code])->first();
        if (!$coupon) {
            return ['valid' => false, 'coupon' => null, 'discount' => 0.0, 'error' => $isPublic ? $genericError : 'Coupon code not found.'];
        }

        if (!$allowLockedWindow && $coupon->status !== 'active') {
            return ['valid' => false, 'coupon' => null, 'discount' => 0.0, 'error' => $isPublic ? $genericError : "Coupon {$code} is {$coupon->status}."];
        }

        if (!$allowLockedWindow) {
            $starts = Carbon::parse($coupon->starts_at, self::TZ);
            $ends = Carbon::parse($coupon->ends_at, self::TZ);
            if ($now->lt($starts)) {
                return ['valid' => false, 'coupon' => null, 'discount' => 0.0, 'error' => $isPublic ? $genericError : "Coupon {$code} is not active yet (starts " . $starts->format('d M Y, h:i A') . ').'];
            }
            if ($now->gte($ends)) {
                return ['valid' => false, 'coupon' => null, 'discount' => 0.0, 'error' => $isPublic ? $genericError : "Coupon {$code} expired on " . $ends->format('d M Y, h:i A') . '.'];
            }
        }

        if ($coupon->course_id !== null && (int) $coupon->course_id !== $courseId) {
            return ['valid' => false, 'coupon' => null, 'discount' => 0.0, 'error' => $isPublic ? $genericError : "Coupon {$code} is not valid for this course."];
        }

        if ($coupon->usage_limit !== null && $coupon->usage_limit > 0) {
            if ($this->activeUsageCountForCoupon((int) $coupon->id) >= (int) $coupon->usage_limit) {
                return ['valid' => false, 'coupon' => null, 'discount' => 0.0, 'error' => $isPublic ? $genericError : "Coupon {$code} has reached its usage limit."];
            }
        }

        $perPhoneLimit = $coupon->per_phone_limit !== null ? (int) $coupon->per_phone_limit : 1;
        if ($normalizedPhone !== '' && $perPhoneLimit > 0) {
            if ($this->phoneUsageCountForCoupon((int) $coupon->id, $normalizedPhone) >= $perPhoneLimit) {
                return ['valid' => false, 'coupon' => null, 'discount' => 0.0, 'error' => $isPublic ? $genericError : 'Coupon already used for this phone'];
            }
        }

        $discount = self::calculateDiscount(
            $baseFee,
            (string) $coupon->discount_type,
            (float) $coupon->discount_value,
            $coupon->max_discount_amount !== null ? (float) $coupon->max_discount_amount : null
        );

        return ['valid' => true, 'coupon' => $coupon, 'discount' => $discount, 'error' => null];
    }

    /**
     * Atomically validate & consume coupon (or campaign limit) inside a DB transaction.
     */
    public function applyAndLockForEnrollment(
        StudentEnrollment $enrollment,
        ?string $couponCode = null,
        ?string $phone = null,
        ?int $leadId = null,
        ?float $manualFee = null,
        ?float $manualDiscountPct = null,
        ?string $manualReason = null,
        ?int $adminId = null
    ): array {
        $now = self::nowDhaka();
        $normalizedPhone = self::normalizePhone($phone);
        $submittedCoupon = $couponCode !== null && trim($couponCode) !== '' ? strtoupper(trim($couponCode)) : null;
        $hasManualOverride = false;
        $quote = $this->quote(
            (int) $enrollment->course_id,
            $enrollment->batch_id ? (int) $enrollment->batch_id : null,
            $enrollment->branch_id ? (int) $enrollment->branch_id : null,
            $now,
            $submittedCoupon,
            $normalizedPhone,
            $leadId,
            false
        );

        // D1: When a coupon code is explicitly submitted and invalid/reused/expired/over-limit,
        // reject with explicit 422 — NEVER silently fall back to campaign price!
        if ($submittedCoupon !== null && !$quote['coupon_valid']) {
            throw new \RuntimeException($quote['errors']['coupon'] ?? 'Invalid or inapplicable coupon code.');
        }

        // Lock target campaign or coupon row to prevent race over-redemption
        if ($quote['discount_source'] === StudentEnrollment::DISCOUNT_CAMPAIGN && $quote['campaign_id']) {
            $lockedCamp = Campaign::where('id', (int) $quote['campaign_id'])->lockForUpdate()->first();
            if ($lockedCamp && $lockedCamp->usage_limit !== null && $lockedCamp->usage_limit > 0) {
                $used = (int) StudentEnrollment::whereNull('deleted_at')
                    ->where('campaign_id', $lockedCamp->id)
                    ->where('discount_source', StudentEnrollment::DISCOUNT_CAMPAIGN)
                    ->where('id', '!=', $enrollment->id)
                    ->count();
                if ($used >= (int) $lockedCamp->usage_limit) {
                    // Re-quote without campaign
                    $quote['campaign_id'] = null;
                    $quote['campaign_discount'] = 0.0;
                    $quote['applied_discount'] = 0.0;
                    $quote['discount_source'] = StudentEnrollment::DISCOUNT_NONE;
                    $quote['final_fee'] = $quote['base_fee'];
                    $quote['messages'][] = 'Campaign usage limit just filled; base fee applied.';
                }
            }
        }

        if ($quote['discount_source'] === StudentEnrollment::DISCOUNT_COUPON && $quote['coupon_id']) {
            $lockedCoupon = Coupon::where('id', (int) $quote['coupon_id'])->lockForUpdate()->first();
            if ($lockedCoupon) {
                $totalUsed = (int) CouponRedemption::where('coupon_id', $lockedCoupon->id)->count();
                $phoneUsed = $normalizedPhone !== ''
                    ? (int) CouponRedemption::where('coupon_id', $lockedCoupon->id)->where('phone', $normalizedPhone)->count()
                    : 0;
                $overTotal = $lockedCoupon->usage_limit !== null && $lockedCoupon->usage_limit > 0 && $totalUsed >= (int) $lockedCoupon->usage_limit;
                $overPhone = $normalizedPhone !== '' && $lockedCoupon->per_phone_limit > 0 && $phoneUsed >= (int) $lockedCoupon->per_phone_limit;
                if ($overTotal || $overPhone) {
                    throw new \RuntimeException($overPhone
                        ? 'Coupon already used for this phone'
                        : "Coupon {$lockedCoupon->code} has reached its usage limit.");
                }
            }
        }

        $baseFee = (float) $quote['base_fee'];
        $finalFee = (float) $quote['final_fee'];

        // Check manual override (manual fee differs from base/quoted, or manual discount % supplied)
        $manualReasonClean = trim(strip_tags((string) ($manualReason ?? '')));
        $feeDiffersFromQuote = $manualFee !== null && abs(round($manualFee, 2) - $baseFee) > 0.009 && abs(round($manualFee, 2) - $finalFee) > 0.009;
        $hasManualDisc = $manualDiscountPct !== null && $manualDiscountPct > 0.009;

        if ($feeDiffersFromQuote || $hasManualDisc) {
            if (mb_strlen($manualReasonClean) < 5) {
                throw new \InvalidArgumentException('Manual fee/discount override requires a reason (minimum 5 characters).');
            }
            $hasManualOverride = true;
            $overrideCourseFee = $manualFee !== null ? round($manualFee, 2) : $baseFee;
            $overrideDiscPct = $manualDiscountPct !== null ? max(0.0, min(100.0, $manualDiscountPct)) : 0.0;
            $appliedFinal = round($overrideCourseFee - ($overrideCourseFee * ($overrideDiscPct / 100.0)), 2);

            $enrollment->forceFill([
                'base_course_fee' => $baseFee,
                'course_fee' => $overrideCourseFee,
                'discount' => $overrideDiscPct,
                'campaign_id' => $quote['campaign_id'],
                'coupon_id' => null,
                'campaign_discount_amount' => 0.0,
                'coupon_discount_amount' => 0.0,
                'discount_source' => StudentEnrollment::DISCOUNT_MANUAL_OVERRIDE,
                'fee_override_reason' => $manualReasonClean,
                'price_locked_at' => $quote['price_locked'] ? $now : null,
                'lead_id' => $leadId ?: null,
            ])->save();

            PricingAuditLog::create([
                'entity_type' => 'enrollment',
                'entity_id' => $enrollment->id,
                'action' => 'manual_override',
                'admin_id' => $adminId,
                'student_id' => $enrollment->student_id,
                'quoted_base_fee' => $baseFee,
                'quoted_final_fee' => $finalFee,
                'applied_final_fee' => $appliedFinal,
                'discount_source' => StudentEnrollment::DISCOUNT_MANUAL_OVERRIDE,
                'reason' => $manualReasonClean,
                'payload' => [
                    'quote' => $quote,
                    'override_course_fee' => $overrideCourseFee,
                    'override_discount_pct' => $overrideDiscPct,
                ],
            ]);
        } else {
            $enrollment->forceFill([
                'base_course_fee' => $baseFee,
                'course_fee' => $baseFee,
                'discount' => 0.0,
                'campaign_id' => $quote['discount_source'] === StudentEnrollment::DISCOUNT_CAMPAIGN ? $quote['campaign_id'] : null,
                'coupon_id' => $quote['discount_source'] === StudentEnrollment::DISCOUNT_COUPON ? $quote['coupon_id'] : null,
                'campaign_discount_amount' => $quote['discount_source'] === StudentEnrollment::DISCOUNT_CAMPAIGN ? $quote['applied_discount'] : 0.0,
                'coupon_discount_amount' => $quote['discount_source'] === StudentEnrollment::DISCOUNT_COUPON ? $quote['applied_discount'] : 0.0,
                'discount_source' => $quote['discount_source'],
                'price_locked_at' => $now,
                'lead_id' => $leadId ?: null,
            ])->save();

            if ($quote['discount_source'] === StudentEnrollment::DISCOUNT_COUPON && $quote['coupon_id']) {
                CouponRedemption::create([
                    'coupon_id' => (int) $quote['coupon_id'],
                    'enrollment_id' => (int) $enrollment->id,
                    'student_id' => (int) $enrollment->student_id,
                    'phone' => $normalizedPhone !== '' ? $normalizedPhone : null,
                    'discount_amount' => (float) $quote['applied_discount'],
                    'redeemed_at' => $now,
                ]);
            }

            if ($quote['applied_discount'] > 0) {
                PricingAuditLog::create([
                    'entity_type' => 'enrollment',
                    'entity_id' => $enrollment->id,
                    'action' => 'snapshot',
                    'admin_id' => $adminId,
                    'student_id' => $enrollment->student_id,
                    'quoted_base_fee' => $baseFee,
                    'quoted_final_fee' => $finalFee,
                    'applied_final_fee' => $finalFee,
                    'discount_source' => $quote['discount_source'],
                    'reason' => $quote['discount_label'],
                    'payload' => ['lead_id' => $leadId, 'price_locked' => $quote['price_locked']],
                ]);
            }
        }

        // Link converted lead
        if ($leadId) {
            Admission::where('id', $leadId)->update([
                'converted_enrollment_id' => $enrollment->id,
                'status' => 'admitted',
                'isActive' => Admission::legacyIsActiveForStatus('admitted'),
            ]);
        }

        return [
            'quote' => $quote,
            'manual_override' => $hasManualOverride,
        ];
    }

    /**
     * Attach live campaign quote metadata onto a collection of course models/arrays.
     */
    public function decorateCoursesWithQuotes(iterable $courses, bool $isPublic = true): array
    {
        $now = self::nowDhaka();
        $out = [];
        foreach ($courses as $c) {
            $arr = is_array($c) ? $c : $c->toArray();
            $cid = (int) ($arr['id'] ?? 0);
            $q = $cid > 0 ? $this->quote($cid, null, null, $now, null, null, null, $isPublic) : null;
            $arr['pricing'] = $q ? [
                'base_fee' => $q['base_fee'],
                'campaign_discount' => $q['campaign_discount'],
                'final_fee' => $q['final_fee'],
                'discount_source' => $q['discount_source'],
                'campaign_id' => $q['campaign_id'],
                'campaign_name' => $q['campaign_name'],
                'campaign_slug' => $q['campaign_slug'],
                'campaign_badge' => $q['campaign_badge'],
                'ends_at' => $q['campaign_ends_at'],
                'server_now' => $q['server_now'],
                'has_campaign' => $q['discount_source'] === StudentEnrollment::DISCOUNT_CAMPAIGN && $q['applied_discount'] > 0,
            ] : null;
            $out[] = $arr;
        }
        return $out;
    }

    /**
     * Active public campaigns for homepage banner display.
     */
    public function activePublicCampaigns(): array
    {
        $now = self::nowDhaka();
        $nowStr = $now->format('Y-m-d H:i:s');
        $rows = Campaign::with(['targets.course:id,name,coursefee'])
            ->whereNull('deleted_at')
            ->where('status', 'active')
            ->where('is_public', true)
            ->where('starts_at', '<=', $nowStr)
            ->where('ends_at', '>', $nowStr)
            ->orderByDesc('priority')
            ->orderBy('ends_at')
            ->get();

        return $rows->filter(function (Campaign $c) {
            if ($c->usage_limit !== null && $c->usage_limit > 0) {
                return $this->activeUsageCountForCampaign((int) $c->id) < (int) $c->usage_limit;
            }
            return true;
        })->map(function (Campaign $c) use ($now) {
            $used = $this->activeUsageCountForCampaign((int) $c->id);
            return [
                'id' => (int) $c->id,
                'name' => $c->name,
                'slug' => $c->slug,
                'headline' => $c->headline ?: $c->name,
                'subtext' => $c->subtext,
                'banner_image' => $c->banner_image,
                'discount_type' => $c->discount_type,
                'discount_value' => (float) $c->discount_value,
                'badge' => self::formatBadgeLabel((string) $c->discount_type, (float) $c->discount_value),
                'starts_at' => Carbon::parse($c->starts_at, self::TZ)->toIso8601String(),
                'ends_at' => Carbon::parse($c->ends_at, self::TZ)->toIso8601String(),
                'usage_limit' => $c->usage_limit,
                'used_count' => $used,
                'seats_left' => $c->usage_limit ? max(0, (int) $c->usage_limit - $used) : null,
                'server_now' => $now->toIso8601String(),
                'courses' => $c->targets->map(fn ($t) => [
                    'id' => (int) $t->course_id,
                    'name' => $t->course?->name,
                    'base_fee' => (float) ($t->course?->coursefee ?? 0),
                ])->unique('id')->values()->all(),
            ];
        })->values()->all();
    }
}
