<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\PricingService;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PricingQuoteController extends Controller
{
    use ApiResponseTrait;

    /**
     * Public quote endpoint (rate-limited, generic coupon error message).
     */
    public function publicQuote(Request $request, PricingService $pricing): JsonResponse
    {
        $validated = $request->validate([
            'course_id' => 'required|integer|exists:courses,id',
            'batch_id' => 'nullable|integer',
            'branch_id' => 'nullable|integer',
            'coupon_code' => 'nullable|string|max:64',
            'phone' => 'nullable|string|max:25',
        ]);

        $quote = $pricing->quote(
            (int) $validated['course_id'],
            isset($validated['batch_id']) ? (int) $validated['batch_id'] : null,
            isset($validated['branch_id']) ? (int) $validated['branch_id'] : null,
            PricingService::nowDhaka(),
            $validated['coupon_code'] ?? null,
            $validated['phone'] ?? null,
            null,
            true
        );

        return $this->apiSuccess($quote, 'Price quote calculated.');
    }

    /**
     * Public active campaigns list (for homepage banner & countdown).
     */
    public function publicActiveCampaigns(PricingService $pricing): JsonResponse
    {
        return $this->apiSuccess($pricing->activePublicCampaigns(), 'Active campaigns fetched.');
    }

    /**
     * Admin quote endpoint (detailed eligibility messages, supports lead price lock).
     */
    public function adminQuote(Request $request, PricingService $pricing): JsonResponse
    {
        $validated = $request->validate([
            'course_id' => 'required|integer|exists:courses,id',
            'batch_id' => 'nullable|integer',
            'branch_id' => 'nullable|integer',
            'coupon_code' => 'nullable|string|max:64',
            'phone' => 'nullable|string|max:25',
            'lead_id' => 'nullable|integer',
        ]);

        $quote = $pricing->quote(
            (int) $validated['course_id'],
            isset($validated['batch_id']) ? (int) $validated['batch_id'] : null,
            isset($validated['branch_id']) ? (int) $validated['branch_id'] : null,
            PricingService::nowDhaka(),
            $validated['coupon_code'] ?? null,
            $validated['phone'] ?? null,
            isset($validated['lead_id']) ? (int) $validated['lead_id'] : null,
            false
        );

        return $this->apiSuccess($quote, 'Admin price quote calculated.');
    }
}
