<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Services\PricingService;
use App\Traits\ApiResponseTrait;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CouponController extends Controller
{
    use ApiResponseTrait;

    private function decorate(Coupon $c): array
    {
        $used = (int) CouponRedemption::where('coupon_id', $c->id)->count();
        $totalDiscount = round((float) CouponRedemption::where('coupon_id', $c->id)->sum('discount_amount'), 2);
        $now = PricingService::nowDhaka();
        $starts = Carbon::parse($c->starts_at, PricingService::TZ);
        $ends = Carbon::parse($c->ends_at, PricingService::TZ);
        $effective = $c->status;
        if ($c->status === 'active' && $now->gte($ends)) {
            $effective = 'ended';
        } elseif ($c->status === 'active' && $c->usage_limit && $used >= (int) $c->usage_limit) {
            $effective = 'full';
        } elseif ($c->status === 'active' && $now->lt($starts)) {
            $effective = 'scheduled';
        }

        return [
            'id' => (int) $c->id,
            'campaign_id' => $c->campaign_id ? (int) $c->campaign_id : null,
            'campaign_name' => $c->relationLoaded('campaign') ? $c->campaign?->name : null,
            'code' => $c->code,
            'discount_type' => $c->discount_type,
            'discount_value' => (float) $c->discount_value,
            'discount_badge' => PricingService::formatBadgeLabel((string) $c->discount_type, (float) $c->discount_value),
            'max_discount_amount' => $c->max_discount_amount !== null ? (float) $c->max_discount_amount : null,
            'course_id' => $c->course_id ? (int) $c->course_id : null,
            'course_name' => $c->relationLoaded('course') ? $c->course?->name : null,
            'starts_at' => $starts->format('Y-m-d\TH:i'),
            'ends_at' => $ends->format('Y-m-d\TH:i'),
            'starts_at_iso' => $starts->toIso8601String(),
            'ends_at_iso' => $ends->toIso8601String(),
            'usage_limit' => $c->usage_limit,
            'per_phone_limit' => (int) ($c->per_phone_limit ?? 1),
            'used_count' => $used,
            'total_discount_given' => $totalDiscount,
            'status' => $c->status,
            'effective_status' => $effective,
            'created_at' => $c->created_at?->setTimezone(PricingService::TZ)->toIso8601String(),
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $query = Coupon::with(['campaign:id,name', 'course:id,name'])->whereNull('deleted_at');

        if ($request->filled('status') && in_array($request->get('status'), ['active', 'paused', 'ended'], true)) {
            $query->where('status', $request->get('status'));
        }
        if ($request->filled('campaign_id')) {
            $query->where('campaign_id', (int) $request->get('campaign_id'));
        }
        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $query->where('code', 'LIKE', '%' . strtoupper($search) . '%');
        }

        $perPage = max(1, min(100, (int) $request->get('per_page', 25)));
        $paginator = $query->orderByDesc('id')->paginate($perPage);

        $items = collect($paginator->items())->map(fn (Coupon $c) => $this->decorate($c))->values();

        return $this->apiSuccess($items, 'Coupons fetched.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(int|string $id): JsonResponse
    {
        $coupon = Coupon::with(['campaign:id,name', 'course:id,name'])->whereNull('deleted_at')->find($id);
        if (!$coupon) {
            return $this->apiError('Coupon not found.', 404);
        }
        $data = $this->decorate($coupon);
        $data['redemptions'] = CouponRedemption::with(['student:id,sname,phone'])
            ->where('coupon_id', $coupon->id)
            ->orderByDesc('id')
            ->limit(50)
            ->get();
        return $this->apiSuccess($data, 'Coupon fetched.');
    }

    public function store(Request $request): JsonResponse
    {
        $request->merge(['code' => strtoupper(trim((string) $request->input('code', '')))]);

        // P18 D5: Handle archived (soft-deleted) coupon code reuse gracefully (no dead-end error)
        $codeInput = (string) $request->input('code', '');
        $archived = $codeInput !== '' ? Coupon::onlyTrashed()->where('code', $codeInput)->first() : null;
        if ($archived && !$request->boolean('restore_if_archived')) {
            return response()->json([
                'success' => false,
                'message' => "Coupon {$codeInput} is archived. Restore and reuse it instead of creating a duplicate.",
                'data' => [
                    'can_restore' => true,
                    'archived_coupon_id' => (int) $archived->id,
                    'code' => $codeInput,
                ],
                'errors' => [
                    'code' => ["Coupon {$codeInput} is archived — click Restore & Reuse to reactivate it."],
                ],
            ], 409);
        }

        $uniqueRule = $archived
            ? Rule::unique('coupons', 'code')->ignore($archived->id)
            : Rule::unique('coupons', 'code');

        $validated = $request->validate([
            'campaign_id' => 'nullable|integer|exists:campaigns,id',
            'code' => ['required', 'string', 'min:3', 'max:64', 'regex:/^[A-Z0-9_-]+$/', $uniqueRule],
            'discount_type' => 'required|in:percent,fixed',
            'discount_value' => 'required|numeric|gt:0',
            'max_discount_amount' => 'nullable|numeric|gte:0',
            'course_id' => 'nullable|integer|exists:courses,id',
            'starts_at' => 'required|date',
            'ends_at' => 'required|date|after:starts_at',
            'usage_limit' => 'nullable|integer|min:1',
            'per_phone_limit' => 'nullable|integer|min:1',
            'status' => 'nullable|in:active,paused,ended',
        ]);

        if ($validated['discount_type'] === 'percent' && (float) $validated['discount_value'] > 100) {
            return $this->apiError('Percentage discount cannot exceed 100%.', 422);
        }

        $payload = [
            'campaign_id' => !empty($validated['campaign_id']) ? (int) $validated['campaign_id'] : null,
            'code' => $validated['code'],
            'discount_type' => $validated['discount_type'],
            'discount_value' => (float) $validated['discount_value'],
            'max_discount_amount' => isset($validated['max_discount_amount']) && $validated['max_discount_amount'] !== '' ? (float) $validated['max_discount_amount'] : null,
            'course_id' => !empty($validated['course_id']) ? (int) $validated['course_id'] : null,
            'starts_at' => Carbon::parse($validated['starts_at'], PricingService::TZ)->format('Y-m-d H:i:s'),
            'ends_at' => Carbon::parse($validated['ends_at'], PricingService::TZ)->format('Y-m-d H:i:s'),
            'usage_limit' => isset($validated['usage_limit']) && $validated['usage_limit'] !== '' ? (int) $validated['usage_limit'] : null,
            'per_phone_limit' => (int) ($validated['per_phone_limit'] ?? 1),
            'status' => $validated['status'] ?? 'active',
        ];

        if ($archived) {
            $archived->restore();
            $archived->forceFill($payload)->save();
            return $this->apiSuccess(
                $this->decorate($archived->fresh(['campaign:id,name', 'course:id,name'])),
                "Archived coupon {$validated['code']} restored and updated.",
                200
            );
        }

        $coupon = Coupon::create(array_merge($payload, [
            'created_by' => $request->user()?->id,
        ]));

        return $this->apiSuccess(
            $this->decorate($coupon->fresh(['campaign:id,name', 'course:id,name'])),
            'Coupon created successfully.',
            201
        );
    }

    public function restore(int|string $id): JsonResponse
    {
        $coupon = Coupon::onlyTrashed()->find($id);
        if (!$coupon) {
            return $this->apiError('Archived coupon not found.', 404);
        }
        $coupon->restore();
        if ($coupon->status === 'ended') {
            $coupon->status = 'active';
            $coupon->save();
        }
        return $this->apiSuccess(
            $this->decorate($coupon->fresh(['campaign:id,name', 'course:id,name'])),
            "Coupon {$coupon->code} restored successfully."
        );
    }

    public function bulkGenerate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'prefix' => 'nullable|string|max:16|regex:/^[A-Za-z0-9_-]*$/',
            'quantity' => 'required|integer|min:1|max:50',
            'campaign_id' => 'nullable|integer|exists:campaigns,id',
            'discount_type' => 'required|in:percent,fixed',
            'discount_value' => 'required|numeric|gt:0',
            'max_discount_amount' => 'nullable|numeric|gte:0',
            'course_id' => 'nullable|integer|exists:courses,id',
            'starts_at' => 'required|date',
            'ends_at' => 'required|date|after:starts_at',
            'usage_limit' => 'nullable|integer|min:1',
            'per_phone_limit' => 'nullable|integer|min:1',
        ]);

        if ($validated['discount_type'] === 'percent' && (float) $validated['discount_value'] > 100) {
            return $this->apiError('Percentage discount cannot exceed 100%.', 422);
        }

        $prefix = strtoupper(trim((string) ($validated['prefix'] ?? 'INNOVA')));
        $starts = Carbon::parse($validated['starts_at'], PricingService::TZ)->format('Y-m-d H:i:s');
        $ends = Carbon::parse($validated['ends_at'], PricingService::TZ)->format('Y-m-d H:i:s');
        $created = [];
        $qty = (int) $validated['quantity'];

        for ($i = 0; $i < $qty; $i++) {
            $attempts = 0;
            do {
                $code = ($prefix !== '' ? $prefix . '-' : '') . strtoupper(Str::random(6));
                $attempts++;
            } while (Coupon::withTrashed()->where('code', $code)->exists() && $attempts < 20);

            $coupon = Coupon::create([
                'campaign_id' => !empty($validated['campaign_id']) ? (int) $validated['campaign_id'] : null,
                'code' => $code,
                'discount_type' => $validated['discount_type'],
                'discount_value' => (float) $validated['discount_value'],
                'max_discount_amount' => isset($validated['max_discount_amount']) && $validated['max_discount_amount'] !== '' ? (float) $validated['max_discount_amount'] : null,
                'course_id' => !empty($validated['course_id']) ? (int) $validated['course_id'] : null,
                'starts_at' => $starts,
                'ends_at' => $ends,
                'usage_limit' => isset($validated['usage_limit']) && $validated['usage_limit'] !== '' ? (int) $validated['usage_limit'] : 1,
                'per_phone_limit' => (int) ($validated['per_phone_limit'] ?? 1),
                'status' => 'active',
                'created_by' => $request->user()?->id,
            ]);
            $created[] = $this->decorate($coupon);
        }

        return $this->apiSuccess($created, "{$qty} coupon codes generated.", 201);
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $coupon = Coupon::whereNull('deleted_at')->find($id);
        if (!$coupon) {
            return $this->apiError('Coupon not found.', 404);
        }

        if ($request->has('code')) {
            $request->merge(['code' => strtoupper(trim((string) $request->input('code')))]);
        }

        $validated = $request->validate([
            'campaign_id' => 'sometimes|nullable|integer|exists:campaigns,id',
            'code' => ['sometimes', 'required', 'string', 'min:3', 'max:64', 'regex:/^[A-Z0-9_-]+$/', Rule::unique('coupons', 'code')->ignore($coupon->id)],
            'discount_type' => 'sometimes|required|in:percent,fixed',
            'discount_value' => 'sometimes|required|numeric|gt:0',
            'max_discount_amount' => 'sometimes|nullable|numeric|gte:0',
            'course_id' => 'sometimes|nullable|integer|exists:courses,id',
            'starts_at' => 'sometimes|required|date',
            'ends_at' => 'sometimes|required|date',
            'usage_limit' => 'sometimes|nullable|integer|min:1',
            'per_phone_limit' => 'sometimes|nullable|integer|min:1',
            'status' => 'sometimes|required|in:active,paused,ended',
        ]);

        $update = [];
        foreach (['campaign_id', 'code', 'discount_type', 'discount_value', 'max_discount_amount', 'course_id', 'usage_limit', 'per_phone_limit', 'status'] as $k) {
            if (array_key_exists($k, $validated)) {
                $update[$k] = $validated[$k] === '' ? null : $validated[$k];
            }
        }
        if (isset($validated['starts_at'])) {
            $update['starts_at'] = Carbon::parse($validated['starts_at'], PricingService::TZ)->format('Y-m-d H:i:s');
        }
        if (isset($validated['ends_at'])) {
            $update['ends_at'] = Carbon::parse($validated['ends_at'], PricingService::TZ)->format('Y-m-d H:i:s');
        }

        $coupon->forceFill($update)->save();

        return $this->apiSuccess(
            $this->decorate($coupon->fresh(['campaign:id,name', 'course:id,name'])),
            'Coupon updated successfully.'
        );
    }

    public function destroy(int|string $id): JsonResponse
    {
        $coupon = Coupon::whereNull('deleted_at')->find($id);
        if (!$coupon) {
            return $this->apiError('Coupon not found.', 404);
        }
        // Soft-delete only (preserves coupon_redemptions history)
        $coupon->delete();
        return $this->apiSuccess(null, 'Coupon archived (soft-deleted). Redemptions preserved.');
    }
}
