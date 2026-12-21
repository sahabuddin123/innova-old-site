<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class NagadService
{
    private function getSetting(string $key, string $default = ''): string
    {
        $val = Setting::where('key', $key)->value('value');
        return $val !== null ? trim((string) $val) : $default;
    }

    public function isEnabled(): bool
    {
        return $this->getSetting('nagad_enabled', '0') === '1';
    }

    public function integrationType(): string
    {
        return $this->getSetting('nagad_integration_type', 'manual') === 'api' ? 'api' : 'manual';
    }

    public function mode(): string
    {
        return $this->getSetting('nagad_mode', 'sandbox') === 'live' ? 'live' : 'sandbox';
    }

    public function merchantNumber(): string
    {
        return $this->getSetting('nagad_merchant_number', '');
    }

    public function isApiConfigured(): bool
    {
        return $this->isEnabled()
            && $this->integrationType() === 'api'
            && $this->getSetting('nagad_merchant_id') !== ''
            && $this->getSetting('nagad_public_key') !== ''
            && $this->getSetting('nagad_private_key') !== '';
    }

    public function isManualConfigured(): bool
    {
        return $this->isEnabled()
            && $this->integrationType() === 'manual'
            && $this->merchantNumber() !== '';
    }

    public function baseUrl(): string
    {
        return $this->mode() === 'live'
            ? 'https://api.mynagad.com'
            : 'https://sandbox.mynagad.com:10080/remote-payment-gateway-1.0';
    }

    private function formatPublicPem(string $key): string
    {
        $key = trim($key);
        if (str_contains($key, 'BEGIN PUBLIC KEY')) {
            return $key;
        }
        return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(preg_replace('/\s+/', '', $key), 64, "\n") . "-----END PUBLIC KEY-----";
    }

    private function formatPrivatePem(string $key): string
    {
        $key = trim($key);
        if (str_contains($key, 'BEGIN')) {
            return $key;
        }
        return "-----BEGIN PRIVATE KEY-----\n" . chunk_split(preg_replace('/\s+/', '', $key), 64, "\n") . "-----END PRIVATE KEY-----";
    }

    private function encryptWithPublicKey(string $data): string
    {
        $pubPem = $this->formatPublicPem($this->getSetting('nagad_public_key'));
        $pubKey = openssl_pkey_get_public($pubPem);
        if (!$pubKey) {
            throw new \RuntimeException('Invalid Nagad PG Public Key configured in Admin Settings.');
        }
        $encrypted = '';
        if (!openssl_public_encrypt($data, $encrypted, $pubKey, OPENSSL_PKCS1_PADDING)) {
            throw new \RuntimeException('Failed to encrypt Nagad payload.');
        }
        return base64_encode($encrypted);
    }

    private function decryptWithPrivateKey(string $encryptedBase64): string
    {
        $privPem = $this->formatPrivatePem($this->getSetting('nagad_private_key'));
        $privKey = openssl_pkey_get_private($privPem);
        if (!$privKey) {
            throw new \RuntimeException('Invalid Nagad Merchant Private Key configured in Admin Settings.');
        }
        $decrypted = '';
        if (!openssl_private_decrypt(base64_decode($encryptedBase64), $decrypted, $privKey, OPENSSL_PKCS1_PADDING)) {
            throw new \RuntimeException('Failed to decrypt Nagad response.');
        }
        return $decrypted;
    }

    private function signData(string $data): string
    {
        $privPem = $this->formatPrivatePem($this->getSetting('nagad_private_key'));
        $privKey = openssl_pkey_get_private($privPem);
        if (!$privKey) {
            throw new \RuntimeException('Invalid Nagad Merchant Private Key configured in Admin Settings.');
        }
        $signature = '';
        if (!openssl_sign($data, $signature, $privKey, OPENSSL_ALGO_SHA256)) {
            throw new \RuntimeException('Failed to sign Nagad payload.');
        }
        return base64_encode($signature);
    }

    /**
     * Initialize & complete Nagad Merchant Checkout order.
     *
     * @return array{callBackUrl:string,paymentRefId:string,orderId:string}
     */
    public function createCheckout(string $orderId, float $amount, string $callbackUrl, string $clientIp): array
    {
        if (!$this->isApiConfigured()) {
            throw new \RuntimeException('Nagad Merchant API is not fully configured.');
        }

        $merchantId = $this->getSetting('nagad_merchant_id');
        $dateTime = now('Asia/Dhaka')->format('YmdHis');
        $challenge = bin2hex(random_bytes(20));

        $sensitiveInit = json_encode([
            'merchantId' => $merchantId,
            'datetime' => $dateTime,
            'orderId' => $orderId,
            'challenge' => $challenge,
        ]);

        $headers = [
            'Content-Type' => 'application/json',
            'X-KM-Api-Version' => 'v-0.2.0',
            'X-KM-IP-V4' => filter_var($clientIp, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) ? $clientIp : '127.0.0.1',
            'X-KM-Client-Type' => 'PC_WEB',
        ];

        $initUrl = $this->baseUrl() . "/api/dfs/check-out/initialize/{$merchantId}/{$orderId}";
        $initResp = Http::withHeaders($headers)->timeout(20)->post($initUrl, [
            'dateTime' => $dateTime,
            'sensitiveData' => $this->encryptWithPublicKey($sensitiveInit),
            'signature' => $this->signData($sensitiveInit),
        ]);

        if (!$initResp->successful()) {
            Log::warning('Nagad init failed', ['status' => $initResp->status(), 'body' => $initResp->body()]);
            throw new \RuntimeException('Unable to initialize Nagad checkout.');
        }

        $initJson = $initResp->json();
        if (empty($initJson['sensitiveData'])) {
            throw new \RuntimeException('Nagad initialize response missing sensitiveData.');
        }

        $plainInit = json_decode($this->decryptWithPrivateKey($initJson['sensitiveData']), true);
        $paymentRefId = (string) ($plainInit['paymentReferenceId'] ?? '');
        $serverChallenge = (string) ($plainInit['challenge'] ?? '');

        if ($paymentRefId === '' || $serverChallenge === '') {
            throw new \RuntimeException('Invalid Nagad initialize payload.');
        }

        $sensitiveOrder = json_encode([
            'merchantId' => $merchantId,
            'orderId' => $orderId,
            'currencyCode' => '050',
            'amount' => number_format($amount, 2, '.', ''),
            'challenge' => $serverChallenge,
        ]);

        $completeUrl = $this->baseUrl() . "/api/dfs/check-out/complete/{$paymentRefId}";
        $completeResp = Http::withHeaders($headers)->timeout(20)->post($completeUrl, [
            'sensitiveData' => $this->encryptWithPublicKey($sensitiveOrder),
            'signature' => $this->signData($sensitiveOrder),
            'merchantCallbackURL' => $callbackUrl,
        ]);

        if (!$completeResp->successful()) {
            Log::warning('Nagad complete failed', ['status' => $completeResp->status(), 'body' => $completeResp->body()]);
            throw new \RuntimeException('Unable to complete Nagad checkout initiation.');
        }

        $completeJson = $completeResp->json();
        $callBackUrl = (string) ($completeJson['callBackUrl'] ?? '');
        if ($callBackUrl === '') {
            throw new \RuntimeException('Nagad did not return a checkout URL.');
        }

        return [
            'callBackUrl' => $callBackUrl,
            'paymentRefId' => $paymentRefId,
            'orderId' => $orderId,
        ];
    }

    /**
     * Server-to-server verification of a Nagad paymentRefId.
     *
     * @return array<string, mixed>|null
     */
    public function verifyPayment(string $paymentRefId): ?array
    {
        if (!$this->isApiConfigured() || trim($paymentRefId) === '') {
            return null;
        }

        $url = $this->baseUrl() . '/api/dfs/verify/payment/' . urlencode(trim($paymentRefId));
        $resp = Http::timeout(20)->get($url);
        if (!$resp->successful()) {
            Log::warning('Nagad verify failed', ['status' => $resp->status(), 'ref' => $paymentRefId]);
            return null;
        }

        $json = $resp->json();
        return is_array($json) ? $json : null;
    }
}
