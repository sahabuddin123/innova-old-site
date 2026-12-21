<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Controller;
use App\Models\Admission;
use App\Models\Campaign;
use App\Models\CampaignTarget;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\Courses;
use App\Models\FeesTransections;
use App\Models\StudentEnrollment;
use App\Services\PricingService;
use App\Traits\ApiResponseTrait;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CampaignController extends Controller
{
    use ApiResponseTrait;

    private function decorate(Campaign $c, PricingService $pricing): array
    {
        $now = PricingService::nowDhaka();
        $starts = Carbon::parse($c->starts_at, PricingService::TZ);
        $ends = Carbon::parse($c->ends_at, PricingService::TZ);
        $used = $pricing->activeUsageCountForCampaign((int) $c->id);
        $isWindowActive = $c->status === 'active' && $starts->lte($now) && $now->lt($ends);
        $isFull = $c->usage_limit !== null && $c->usage_limit > 0 && $used >= (int) $c->usage_limit;
        $effectiveStatus = $c->status;
        if ($c->status === 'active' && $now->gte($ends)) {
            $effectiveStatus = 'ended';
        } elseif ($c->status === 'active' && $isFull) {
            $effectiveStatus = 'full';
        } elseif ($c->status === 'active' && $now->lt($starts)) {
            $effectiveStatus = 'scheduled';
        }

        $leadsCount = (int) Admission::whereNull('deleted_at')->where('campaign_id', $c->id)->count();
        $enrollRows = StudentEnrollment::whereNull('deleted_at')->where('campaign_id', $c->id)->get(['id', 'base_course_fee', 'course_fee', 'campaign_discount_amount', 'discount_source']);
        $admissionsCount = $enrollRows->where('discount_source', StudentEnrollment::DISCOUNT_CAMPAIGN)->count();
        $discountGiven = round((float) $enrollRows->where('discount_source', StudentEnrollment::DISCOUNT_CAMPAIGN)->sum('campaign_discount_amount'), 2);

        $targets = $c->relationLoaded('targets') ? $c->targets : $c->targets()->with(['course:id,name,coursefee,IsActive', 'batch:id,batchnum', 'branch:id,bname'])->get();
        $uniqueCourses = $targets->map(function ($t) use ($c) {
            $base = (float) ($t->course?->coursefee ?? 0);
            $disc = PricingService::calculateDiscount($base, (string) $c->discount_type, (float) $c->discount_value, $c->max_discount_amount !== null ? (float) $c->max_discount_amount : null);
            return [
                'course_id' => (int) $t->course_id,
                'course_name' => $t->course?->name ?? "Course #{$t->course_id}",
                'course_is_active' => $t->course ? ((int) ($t->course->IsActive ?? 1) !== 0) : false,
                'batch_id' => $t->batch_id ? (int) $t->batch_id : null,
                'batch_name' => $t->batch?->batchnum,
                'branch_id' => $t->branch_id ? (int) $t->branch_id : null,
                'branch_name' => $t->branch?->bname,
                'base_fee' => $base,
                'discount_amount' => $disc,
                'final_fee' => max(0.0, round($base - $disc, 2)),
            ];
        })->values()->all();

        $endsInSeconds = $ends->gt($now) ? $now->diffInSeconds($ends) : 0;

        return [
            'id' => (int) $c->id,
            'name' => $c->name,
            'slug' => $c->slug,
            'headline' => $c->headline,
            'subtext' => $c->subtext,
            'banner_image' => $c->banner_image,
            'banner_url' => $c->banner_image ? storage_asset($c->banner_image) : null,
            'discount_type' => $c->discount_type,
            'discount_value' => (float) $c->discount_value,
            'discount_badge' => PricingService::formatBadgeLabel((string) $c->discount_type, (float) $c->discount_value),
            'max_discount_amount' => $c->max_discount_amount !== null ? (float) $c->max_discount_amount : null,
            'starts_at' => $starts->format('Y-m-d\TH:i'),
            'ends_at' => $ends->format('Y-m-d\TH:i'),
            'starts_at_iso' => $starts->toIso8601String(),
            'ends_at_iso' => $ends->toIso8601String(),
            'ends_in_seconds' => $endsInSeconds,
            'status' => $c->status,
            'effective_status' => $effectiveStatus,
            'is_live' => $isWindowActive && !$isFull,
            'usage_limit' => $c->usage_limit,
            'used_count' => $used,
            'priority' => (int) $c->priority,
            'is_public' => (bool) $c->is_public,
            'applies_to' => $c->applies_to,
            'leads_count' => $leadsCount,
            'admissions_count' => $admissionsCount,
            'discount_given' => $discountGiven,
            'targets' => $uniqueCourses,
            'course_ids' => array_values(array_unique(array_column($uniqueCourses, 'course_id'))),
            'server_now' => $now->toIso8601String(),
            'created_at' => $c->created_at?->setTimezone(PricingService::TZ)->toIso8601String(),
            'updated_at' => $c->updated_at?->setTimezone(PricingService::TZ)->toIso8601String(),
        ];
    }

    private function handleBannerUpload(Request $request, ?string $existing = null): ?string
    {
        if (!$request->hasFile('banner_image')) {
            return $existing;
        }
        $file = $request->file('banner_image');
        $ext = strtolower($file->getClientOriginalExtension());
        if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
            abort(response()->json(['success' => false, 'message' => 'Banner image must be JPG, PNG, or WebP.'], 422));
        }
        if (!@getimagesize($file->getRealPath())) {
            abort(response()->json(['success' => false, 'message' => 'Invalid image file.'], 422));
        }
        if ($file->getSize() > 5 * 1024 * 1024) {
            abort(response()->json(['success' => false, 'message' => 'Banner image must be 5MB or smaller.'], 422));
        }
        $path = $file->store('campaigns', 'public');
        return $path;
    }

    private function syncTargets(Campaign $campaign, array $targetsInput): void
    {
        CampaignTarget::where('campaign_id', $campaign->id)->delete();
        $rows = [];
        foreach ($targetsInput as $item) {
            if (is_numeric($item)) {
                $rows[] = [
                    'campaign_id' => $campaign->id,
                    'course_id' => (int) $item,
                    'batch_id' => null,
                    'branch_id' => null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            } elseif (is_array($item) && !empty($item['course_id'])) {
                $rows[] = [
                    'campaign_id' => $campaign->id,
                    'course_id' => (int) $item['course_id'],
                    'batch_id' => !empty($item['batch_id']) ? (int) $item['batch_id'] : null,
                    'branch_id' => !empty($item['branch_id']) ? (int) $item['branch_id'] : null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            }
        }
        if (!empty($rows)) {
            CampaignTarget::insert($rows);
        }
    }

    public function index(Request $request, PricingService $pricing): JsonResponse
    {
        $query = Campaign::with(['targets.course:id,name,coursefee', 'targets.batch:id,batchnum', 'targets.branch:id,bname'])
            ->whereNull('deleted_at');

        if ($request->filled('status') && in_array($request->get('status'), ['draft', 'active', 'paused', 'ended'], true)) {
            $query->where('status', $request->get('status'));
        }
        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'LIKE', "%{$search}%")
                    ->orWhere('slug', 'LIKE', "%{$search}%")
                    ->orWhere('headline', 'LIKE', "%{$search}%");
            });
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 20)));
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        $items = collect($paginator->items())->map(fn (Campaign $c) => $this->decorate($c, $pricing))->values();

        return $this->apiSuccess($items, 'Campaigns fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'server_now' => PricingService::nowDhaka()->toIso8601String(),
        ]);
    }

    public function show(int|string $id, PricingService $pricing): JsonResponse
    {
        $c = Campaign::with(['targets.course:id,name,coursefee', 'targets.batch:id,batchnum', 'targets.branch:id,bname'])
            ->whereNull('deleted_at')
            ->find($id);
        if (!$c) {
            return $this->apiError('Campaign not found.', 404);
        }
        return $this->apiSuccess($this->decorate($c, $pricing), 'Campaign fetched.');
    }

    public function store(Request $request, PricingService $pricing): JsonResponse
    {
        $rawTargets = $request->input('targets', $request->input('course_ids', []));
        if (is_string($rawTargets)) {
            $decoded = json_decode($rawTargets, true);
            $rawTargets = is_array($decoded) ? $decoded : array_filter(array_map('trim', explode(',', $rawTargets)));
        }

        $validated = $request->validate([
            'name' => 'required|string|max:150',
            'slug' => 'nullable|string|max:160|unique:campaigns,slug',
            'headline' => 'nullable|string|max:255',
            'subtext' => 'nullable|string|max:2000',
            'discount_type' => 'required|in:percent,fixed',
            'discount_value' => 'required|numeric|gt:0',
            'max_discount_amount' => 'nullable|numeric|gte:0',
            'starts_at' => 'required|date',
            'ends_at' => 'required|date|after:starts_at',
            'status' => 'nullable|in:draft,active,paused,ended',
            'usage_limit' => 'nullable|integer|min:1',
            'priority' => 'nullable|integer|min:-100|max:1000',
            'is_public' => 'nullable|boolean',
            'applies_to' => 'nullable|in:new_enrollments,all_new',
        ]);

        if ($validated['discount_type'] === 'percent' && (float) $validated['discount_value'] > 100) {
            return $this->apiError('Percentage discount cannot exceed 100%.', 422, ['discount_value' => ['Cannot exceed 100%.']]);
        }
        if (empty($rawTargets)) {
            return $this->apiError('Select at least one target course.', 422, ['targets' => ['Select at least one target course.']]);
        }

        $slug = trim((string) ($validated['slug'] ?? ''));
        if ($slug === '') {
            $baseSlug = Str::slug($validated['name']) ?: 'campaign';
            $slug = $baseSlug;
            $suffix = 1;
            while (Campaign::withTrashed()->where('slug', $slug)->exists()) {
                $slug = $baseSlug . '-' . (++$suffix);
            }
        }

        $starts = Carbon::parse($validated['starts_at'], PricingService::TZ)->format('Y-m-d H:i:s');
        $ends = Carbon::parse($validated['ends_at'], PricingService::TZ)->format('Y-m-d H:i:s');
        $bannerPath = $this->handleBannerUpload($request, null);

        $campaign = DB::transaction(function () use ($validated, $slug, $starts, $ends, $bannerPath, $rawTargets, $request) {
            $c = Campaign::create([
                'name' => trim(strip_tags($validated['name'])),
                'slug' => $slug,
                'headline' => isset($validated['headline']) ? trim(strip_tags($validated['headline'])) : null,
                'subtext' => isset($validated['subtext']) ? trim(strip_tags($validated['subtext'])) : null,
                'banner_image' => $bannerPath,
                'discount_type' => $validated['discount_type'],
                'discount_value' => (float) $validated['discount_value'],
                'max_discount_amount' => isset($validated['max_discount_amount']) && $validated['max_discount_amount'] !== '' ? (float) $validated['max_discount_amount'] : null,
                'starts_at' => $starts,
                'ends_at' => $ends,
                'status' => $validated['status'] ?? 'draft',
                'usage_limit' => isset($validated['usage_limit']) && $validated['usage_limit'] !== '' ? (int) $validated['usage_limit'] : null,
                'priority' => (int) ($validated['priority'] ?? 0),
                'is_public' => array_key_exists('is_public', $validated) ? (bool) $validated['is_public'] : true,
                'applies_to' => $validated['applies_to'] ?? 'new_enrollments',
                'created_by' => $request->user()?->id,
            ]);
            $this->syncTargets($c, $rawTargets);
            return $c;
        });

        PricingService::bumpCacheVersion();

        return $this->apiSuccess(
            $this->decorate($campaign->fresh(['targets.course:id,name,coursefee', 'targets.batch:id,batchnum', 'targets.branch:id,bname']), $pricing),
            'Campaign created successfully.',
            201
        );
    }

    public function update(Request $request, int|string $id, PricingService $pricing): JsonResponse
    {
        $campaign = Campaign::whereNull('deleted_at')->find($id);
        if (!$campaign) {
            return $this->apiError('Campaign not found.', 404);
        }

        $hasTargets = $request->has('targets') || $request->has('course_ids');
        $rawTargets = $request->input('targets', $request->input('course_ids', []));
        if (is_string($rawTargets)) {
            $decoded = json_decode($rawTargets, true);
            $rawTargets = is_array($decoded) ? $decoded : array_filter(array_map('trim', explode(',', $rawTargets)));
        }

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:150',
            'slug' => ['sometimes', 'nullable', 'string', 'max:160', Rule::unique('campaigns', 'slug')->ignore($campaign->id)],
            'headline' => 'sometimes|nullable|string|max:255',
            'subtext' => 'sometimes|nullable|string|max:2000',
            'discount_type' => 'sometimes|required|in:percent,fixed',
            'discount_value' => 'sometimes|required|numeric|gt:0',
            'max_discount_amount' => 'sometimes|nullable|numeric|gte:0',
            'starts_at' => 'sometimes|required|date',
            'ends_at' => 'sometimes|required|date',
            'status' => 'sometimes|required|in:draft,active,paused,ended',
            'usage_limit' => 'sometimes|nullable|integer|min:1',
            'priority' => 'sometimes|nullable|integer|min:-100|max:1000',
            'is_public' => 'sometimes|boolean',
            'applies_to' => 'sometimes|in:new_enrollments,all_new',
        ]);

        $newType = $validated['discount_type'] ?? $campaign->discount_type;
        $newVal = isset($validated['discount_value']) ? (float) $validated['discount_value'] : (float) $campaign->discount_value;
        if ($newType === 'percent' && $newVal > 100) {
            return $this->apiError('Percentage discount cannot exceed 100%.', 422);
        }

        $newStarts = isset($validated['starts_at'])
            ? Carbon::parse($validated['starts_at'], PricingService::TZ)->format('Y-m-d H:i:s')
            : Carbon::parse($campaign->starts_at, PricingService::TZ)->format('Y-m-d H:i:s');
        $newEnds = isset($validated['ends_at'])
            ? Carbon::parse($validated['ends_at'], PricingService::TZ)->format('Y-m-d H:i:s')
            : Carbon::parse($campaign->ends_at, PricingService::TZ)->format('Y-m-d H:i:s');

        if (Carbon::parse($newEnds, PricingService::TZ)->lte(Carbon::parse($newStarts, PricingService::TZ))) {
            return $this->apiError('End date/time must be after start date/time.', 422, ['ends_at' => ['Must be after start time.']]);
        }

        $bannerPath = $this->handleBannerUpload($request, $campaign->banner_image);

        DB::transaction(function () use ($campaign, $validated, $newStarts, $newEnds, $bannerPath, $hasTargets, $rawTargets) {
            $update = [
                'starts_at' => $newStarts,
                'ends_at' => $newEnds,
                'banner_image' => $bannerPath,
            ];
            foreach (['name', 'slug', 'headline', 'subtext', 'discount_type', 'discount_value', 'max_discount_amount', 'status', 'usage_limit', 'priority', 'is_public', 'applies_to'] as $k) {
                if (array_key_exists($k, $validated)) {
                    $update[$k] = $validated[$k] === '' ? null : $validated[$k];
                }
            }
            $campaign->forceFill($update)->save();
            if ($hasTargets) {
                $this->syncTargets($campaign, is_array($rawTargets) ? $rawTargets : []);
            }
        });

        PricingService::bumpCacheVersion();

        return $this->apiSuccess(
            $this->decorate($campaign->fresh(['targets.course:id,name,coursefee', 'targets.batch:id,batchnum', 'targets.branch:id,bname']), $pricing),
            'Campaign updated successfully.'
        );
    }

    public function updateStatus(Request $request, int|string $id, PricingService $pricing): JsonResponse
    {
        $campaign = Campaign::whereNull('deleted_at')->find($id);
        if (!$campaign) {
            return $this->apiError('Campaign not found.', 404);
        }
        $validated = $request->validate([
            'status' => 'required|in:draft,active,paused,ended',
        ]);
        $campaign->status = $validated['status'];
        $campaign->save();
        PricingService::bumpCacheVersion();

        return $this->apiSuccess(
            $this->decorate($campaign->fresh(['targets.course:id,name,coursefee', 'targets.batch:id,batchnum', 'targets.branch:id,bname']), $pricing),
            'Campaign status updated to ' . ucfirst($validated['status']) . '.'
        );
    }

    public function destroy(int|string $id): JsonResponse
    {
        $campaign = Campaign::whereNull('deleted_at')->find($id);
        if (!$campaign) {
            return $this->apiError('Campaign not found.', 404);
        }
        // Soft-delete only (preserves enrollment/lead snapshots)
        $campaign->delete();
        PricingService::bumpCacheVersion();

        return $this->apiSuccess(null, 'Campaign archived (soft-deleted). Historical enrollments remain unchanged.');
    }

    public function report(Request $request): JsonResponse
    {
        $campaignId = $request->filled('campaign_id') ? (int) $request->get('campaign_id') : null;
        $courseId = $request->filled('course_id') ? (int) $request->get('course_id') : null;
        $branchId = $request->filled('branch_id') ? (int) $request->get('branch_id') : null;
        $from = $request->filled('from') ? (string) $request->get('from') : null;
        $to = $request->filled('to') ? (string) $request->get('to') : null;

        $campaigns = Campaign::withTrashed()
            ->when($campaignId, fn ($q) => $q->where('id', $campaignId))
            ->orderByDesc('id')
            ->get();

        $rows = [];
        $totals = [
            'leads' => 0,
            'converted_leads' => 0,
            'walk_in_admissions' => 0,
            'admissions' => 0,
            'dropped_or_transferred' => 0,
            'gross_fee' => 0.0,
            'discount_given' => 0.0,
            'net_payable' => 0.0,
            'collected' => 0.0,
            'redemptions' => 0,
        ];

        foreach ($campaigns as $c) {
            $leadsQ = Admission::whereNull('deleted_at')->where('campaign_id', $c->id);
            if ($courseId) {
                $leadsQ->where('courseId', $courseId);
            }
            if ($from) {
                $leadsQ->whereDate('created_at', '>=', $from);
            }
            if ($to) {
                $leadsQ->whereDate('created_at', '<=', $to);
            }
            $leadsCount = (int) $leadsQ->count();
            $convertedLeads = (int) (clone $leadsQ)->whereNotNull('converted_enrollment_id')->count();

            // D4: Count ONLY active + completed enrollments for Admissions/Discount/Collected
            $allCampEnrollQ = StudentEnrollment::whereNull('deleted_at')
                ->where('campaign_id', $c->id)
                ->where('discount_source', StudentEnrollment::DISCOUNT_CAMPAIGN);
            if ($courseId) {
                $allCampEnrollQ->where('course_id', $courseId);
            }
            if ($branchId) {
                $allCampEnrollQ->where('branch_id', $branchId);
            }
            if ($from) {
                $allCampEnrollQ->whereDate('enrollment_date', '>=', $from);
            }
            if ($to) {
                $allCampEnrollQ->whereDate('enrollment_date', '<=', $to);
            }
            $allEnrolls = $allCampEnrollQ->get(['id', 'student_id', 'lead_id', 'status', 'base_course_fee', 'course_fee', 'campaign_discount_amount']);
            $enrolls = $allEnrolls->whereIn('status', ['active', 'completed']);
            $droppedOrTransferred = $allEnrolls->whereIn('status', ['dropped', 'transferred'])->count();
            $admissionsCount = $enrolls->count();
            $walkInCount = $enrolls->filter(fn ($e) => empty($e->lead_id))->count();
            $grossFee = round((float) $enrolls->sum(fn ($e) => (float) ($e->base_course_fee ?? $e->course_fee ?? 0)), 2);
            $discountGiven = round((float) $enrolls->sum('campaign_discount_amount'), 2);
            $netPayable = max(0.0, round($grossFee - $discountGiven, 2));

            $enrollIds = $enrolls->pluck('id')->all();
            $collected = empty($enrollIds) ? 0.0 : round((float) FeesTransections::whereNull('deleted_at')
                ->whereIn('enrollment_id', $enrollIds)
                ->where('paymentType', 1)
                ->where(fn ($q) => $q->where('status', 0)->orWhereNull('status'))
                ->sum('paidamount'), 2);

            $couponIds = Coupon::withTrashed()->where('campaign_id', $c->id)->pluck('id')->all();
            $redemptions = empty($couponIds) ? 0 : (int) CouponRedemption::whereIn('coupon_id', $couponIds)
                ->when($from, fn ($q) => $q->whereDate('redeemed_at', '>=', $from))
                ->when($to, fn ($q) => $q->whereDate('redeemed_at', '<=', $to))
                ->count();

            // D4: Conversion % = converted leads / total leads (capped <= 100%); walk-ins separate!
            $conversion = $leadsCount > 0 ? min(100.0, round(($convertedLeads / $leadsCount) * 100, 1)) : 0.0;

            $rows[] = [
                'campaign_id' => (int) $c->id,
                'name' => $c->name,
                'status' => $c->deleted_at ? 'archived' : $c->status,
                'discount_badge' => PricingService::formatBadgeLabel((string) $c->discount_type, (float) $c->discount_value),
                'leads' => $leadsCount,
                'converted_leads' => $convertedLeads,
                'walk_in_admissions' => $walkInCount,
                'admissions' => $admissionsCount,
                'dropped_or_transferred' => $droppedOrTransferred,
                'conversion_pct' => $conversion,
                'gross_fee' => $grossFee,
                'discount_given' => $discountGiven,
                'net_payable' => $netPayable,
                'collected' => $collected,
                'redemptions' => $redemptions,
            ];

            $totals['leads'] += $leadsCount;
            $totals['converted_leads'] += $convertedLeads;
            $totals['walk_in_admissions'] += $walkInCount;
            $totals['admissions'] += $admissionsCount;
            $totals['dropped_or_transferred'] += $droppedOrTransferred;
            $totals['gross_fee'] += $grossFee;
            $totals['discount_given'] += $discountGiven;
            $totals['net_payable'] += $netPayable;
            $totals['collected'] += $collected;
            $totals['redemptions'] += $redemptions;
        }

        // Also include standalone coupon redemptions summary
        $standaloneCouponRedemptions = CouponRedemption::query()
            ->when($from, fn ($q) => $q->whereDate('redeemed_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('redeemed_at', '<=', $to))
            ->whereHas('coupon', fn ($q) => $q->whereNull('campaign_id'))
            ->selectRaw('COUNT(*) as cnt, COALESCE(SUM(discount_amount), 0) as total_disc')
            ->first();

        $totals['conversion_pct'] = $totals['leads'] > 0
            ? min(100.0, round(($totals['converted_leads'] / $totals['leads']) * 100, 1))
            : 0.0;
        $totals['gross_fee'] = round($totals['gross_fee'], 2);
        $totals['discount_given'] = round($totals['discount_given'], 2);
        $totals['net_payable'] = round($totals['net_payable'], 2);
        $totals['collected'] = round($totals['collected'], 2);

        return $this->apiSuccess([
            'rows' => $rows,
            'totals' => $totals,
            'standalone_coupons' => [
                'redemptions' => (int) ($standaloneCouponRedemptions->cnt ?? 0),
                'discount_given' => round((float) ($standaloneCouponRedemptions->total_disc ?? 0), 2),
            ],
            'filters' => [
                'campaigns' => Campaign::withTrashed()->orderByDesc('id')->get(['id', 'name', 'status']),
                'courses' => Courses::whereNull('deleted_at')->orderBy('id')->get(['id', 'name', 'coursefee']),
                'branches' => DB::table('branches')->whereNull('deleted_at')->orderBy('id')->get(['id', 'bname']),
            ],
            'server_now' => PricingService::nowDhaka()->toIso8601String(),
        ], 'Campaign report generated.');
    }
}
