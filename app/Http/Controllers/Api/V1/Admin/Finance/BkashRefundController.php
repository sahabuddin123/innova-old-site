<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\BkashController;
use App\Http\Controllers\Controller;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Session;

class BkashRefundController extends Controller
{
    use ApiResponseTrait;

    public function refund(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'paymentID' => 'required|string|max:100',
            'amount' => 'required|numeric|min:1',
            'trxID' => 'required|alpha_num|max:50',
            'sku' => 'nullable|string|max:100',
            'reason' => 'nullable|string|max:255',
        ]);

        $bkash = app(BkashController::class);
        $token = $bkash->grant();
        Session::put('bkash_token', $token);
        $headers = $bkash->authHeaders();

        $body = [
            'paymentID' => $validated['paymentID'],
            'amount' => $validated['amount'],
            'trxID' => $validated['trxID'],
            'sku' => $validated['sku'] ?? 'sku',
            'reason' => $validated['reason'] ?? 'Admin refund',
        ];

        $response = $bkash->curlWithBody('/checkout/payment/refund', $headers, 'POST', json_encode($body));
        $decoded = json_decode((string) $response, true);

        return $this->apiSuccess($decoded ?? ['raw' => $response], 'bKash refund request processed.');
    }

    public function refundStatus(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'paymentID' => 'required|string|max:100',
            'trxID' => 'required|alpha_num|max:50',
        ]);

        $bkash = app(BkashController::class);
        $token = $bkash->grant();
        Session::put('bkash_token', $token);
        $headers = $bkash->authHeaders();

        $body = [
            'paymentID' => $validated['paymentID'],
            'trxID' => $validated['trxID'],
        ];

        $response = $bkash->curlWithBody('/checkout/payment/refund', $headers, 'POST', json_encode($body));
        $decoded = json_decode((string) $response, true);

        return $this->apiSuccess($decoded ?? ['raw' => $response], 'bKash refund status fetched.');
    }
}
