<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Util\BkashCredential;
use Illuminate\Http\Request;
use Session;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use App\Models\FeesTransections;
use App\Models\Setting;
use Carbon\Carbon;
class BkashController extends Controller
{
    private $base_url;

    private function settingValue(string $key, ?string $envKey = null, string $default = ''): string
    {
        try {
            $val = Setting::where('key', $key)->value('value');
            if ($val !== null && trim((string) $val) !== '') {
                return trim((string) $val);
            }
        } catch (\Throwable $e) {
            // fallback to env
        }
        if ($envKey) {
            $envVal = env($envKey);
            if ($envVal !== null && trim((string) $envVal) !== '') {
                return trim((string) $envVal);
            }
        }
        return $default;
    }

    public function getMode(): string
    {
        $m = strtolower($this->settingValue('bkash_mode', 'BKASH_MODE', 'live'));
        return $m === 'sandbox' ? 'sandbox' : 'live';
    }

    public function getBaseUrl(): string
    {
        return $this->getMode() === 'sandbox'
            ? 'https://checkout.sandbox.bka.sh/v1.2.0-beta'
            : 'https://checkout.pay.bka.sh/v1.2.0-beta';
    }

    public function isEnabled(): bool
    {
        try {
            $raw = Setting::where('key', 'bkash_enabled')->value('value');
            if ($raw !== null) {
                return ((string) $raw) === '1';
            }
        } catch (\Throwable $e) {
            // fallback
        }
        return $this->hasCredentials();
    }

    public function hasCredentials(): bool
    {
        return $this->settingValue('bkash_app_key', 'BKASH_CHECKOUT_APP_KEY') !== ''
            && $this->settingValue('bkash_app_secret', 'BKASH_CHECKOUT_APP_SECRET') !== ''
            && $this->settingValue('bkash_username', 'BKASH_CHECKOUT_USER_NAME') !== ''
            && $this->settingValue('bkash_password', 'BKASH_CHECKOUT_PASSWORD') !== '';
    }

    public function isConfigured(): bool
    {
        return $this->isEnabled() && $this->hasCredentials();
    }

    public function __construct()
    {
        $this->base_url = $this->getBaseUrl();
    }

    public function authHeaders(){
        return array(
            'Content-Type:application/json',
            'Authorization:' .Session::get('bkash_token'),
            'X-APP-Key:'.$this->settingValue('bkash_app_key', 'BKASH_CHECKOUT_APP_KEY')
        );
    }
         
    public function curlWithBody($url, $header, $method, $body_data_json)
    {
        if (function_exists('curl_init')) {
            $curl = curl_init($this->base_url . $url);
            curl_setopt($curl, CURLOPT_HTTPHEADER, $header);
            curl_setopt($curl, CURLOPT_CUSTOMREQUEST, $method);
            curl_setopt($curl, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($curl, CURLOPT_POSTFIELDS, $body_data_json);
            curl_setopt($curl, CURLOPT_FOLLOWLOCATION, false);
            curl_setopt($curl, CURLOPT_SSL_VERIFYPEER, true);
            curl_setopt($curl, CURLOPT_SSL_VERIFYHOST, 2);
            curl_setopt($curl, CURLOPT_TIMEOUT, 30);
            curl_setopt($curl, CURLOPT_IPRESOLVE, CURL_IPRESOLVE_V4);
            $response = curl_exec($curl);
            curl_close($curl);
            return $response;
        }

        $headersAssoc = [];
        foreach ((array) $header as $line) {
            if (strpos($line, ':') !== false) {
                [$k, $v] = explode(':', $line, 2);
                $headersAssoc[trim($k)] = trim($v);
            }
        }
        $res = Http::withHeaders($headersAssoc)
            ->withBody((string) $body_data_json, 'application/json')
            ->timeout(30)
            ->send($method, $this->base_url . $url);
        return $res->body();
    }

    public function curlWithoutBody($url, $header, $method)
    {
        if (function_exists('curl_init')) {
            $curl = curl_init($this->base_url . $url);
            curl_setopt($curl, CURLOPT_HTTPHEADER, $header);
            curl_setopt($curl, CURLOPT_CUSTOMREQUEST, $method);
            curl_setopt($curl, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($curl, CURLOPT_FOLLOWLOCATION, false);
            curl_setopt($curl, CURLOPT_SSL_VERIFYPEER, true);
            curl_setopt($curl, CURLOPT_SSL_VERIFYHOST, 2);
            curl_setopt($curl, CURLOPT_TIMEOUT, 30);
            $response = curl_exec($curl);
            curl_close($curl);
            return $response;
        }

        $headersAssoc = [];
        foreach ((array) $header as $line) {
            if (strpos($line, ':') !== false) {
                [$k, $v] = explode(':', $line, 2);
                $headersAssoc[trim($k)] = trim($v);
            }
        }
        $res = Http::withHeaders($headersAssoc)
            ->timeout(30)
            ->send($method, $this->base_url . $url);
        return $res->body();
    }

    public function storeLog($url, $header, $body_data, $response)
    {
        // Redact sensitive credentials/tokens before writing to log
        $safeHeaders = array_map(function ($h) {
            if (stripos($h, 'Authorization:') === 0) {
                return 'Authorization: [REDACTED]';
            }
            if (stripos($h, 'X-APP-Key:') === 0) {
                return 'X-APP-Key: [REDACTED]';
            }
            return $h;
        }, (array) $header);

        $log_data = ["url" => $this->base_url . $url, "header" => $safeHeaders, "body" => $body_data, "api response" => json_decode($response)];
        return Log::channel('bkash')->info($log_data);
    }

    public function grant()
    {
        $this->base_url = $this->getBaseUrl();
        $header = array(
                'Content-Type:application/json',
                'username:'.$this->settingValue('bkash_username', 'BKASH_CHECKOUT_USER_NAME'),
                'password:'.$this->settingValue('bkash_password', 'BKASH_CHECKOUT_PASSWORD')
                );
        $header_data_json=json_encode($header);

        $body_data = array(
            'app_key'=> $this->settingValue('bkash_app_key', 'BKASH_CHECKOUT_APP_KEY'),
            'app_secret'=> $this->settingValue('bkash_app_secret', 'BKASH_CHECKOUT_APP_SECRET')
        );
        $body_data_json=json_encode($body_data);
        
        $response = $this->curlWithBody('/checkout/token/grant',$header,'POST',$body_data_json);

        $decoded = json_decode((string) $response);
        if (!$decoded || empty($decoded->id_token)) {
            $msg = is_object($decoded) && !empty($decoded->statusMessage)
                ? $decoded->statusMessage
                : 'Failed to connect to bKash gateway. Check BKASH_CHECKOUT_* credentials.';
            throw new \RuntimeException($msg);
        }

        return $decoded->id_token;
    }

    public function pay(Request $request)
    {
        // $amount = 10000;
        // Session::put('payment_amount', $amount);

        // return view('Iframe.pay')->with([
        //     'amount' => $amount,
        // ]);
    }

    public function create(Request $request)
    {    
        // dd($request->all());
        // $data = $request->all();
        // $request = json_encode($data);
        $token = $this->grant();
        Session::put('bkash_token', $token);

        $header =$this->authHeaders();
        // print_r($data);
        $body_data = array(
            'amount' => Session::get('due_amount'),
            'currency' => 'BDT',
            'intent' => 'sale',
            'merchantInvoiceNumber' => "Inv".Str::random(8)
        );
        $body_data_json=json_encode($body_data);
        // dd($body_data);
        $response = $this->curlWithBody('/checkout/payment/create',$header,'POST',$body_data_json);
        // dd($body_data_json);
        Session::put('paymentID', json_decode($response)->paymentID);
        // dd($response);
        return $response;
    }

    public function execute()
    {
        $paymentID = Session::get('paymentID');

        $header =$this->authHeaders();

        $response = $this->curlWithoutBody('/checkout/payment/execute/'.$paymentID,$header,'POST');
        
        $arr = json_decode($response,true);

        if(array_key_exists("errorCode",$arr) && $arr['errorCode'] != '0000'){
            Session::put('errorMessage', $arr['errorMessage']);
        }else if(array_key_exists("message",$arr)){
            // if execute api failed to response
            sleep(1);
            $response = $this->queryIframe($paymentID);
        }
        
        Session::put('response',$response);
        Session::put('arr', $arr);
        // dd($arr);
        // $this->storeLog('/checkout/payment/execute/'.$paymentID,$header,$body_data = null,$response); // your database operation
        // if(array_key_exists("trxID",$arr) && $arr['trxID'] != null){
            //database inset
            // dd("Testing Datbase");
            // dd($arr);
            // $fees =  new FeesTransections;
            // $fees->student_id = Session::get('student_id');
            // $fees->paidamount = $arr['amount'];
            // $fees->paymentType = 1;
            // $fees->paiddate = Carbon::now()->format('Y-m-d');
            // $fees->paidremark = null;
            // $fees->channel = 2;
            // $fees->trxID = $arr['trxID'];
            // $fees->paymentID = $arr['paymentID'];
            // $fess->save();
        // }
        return $response;
    }

    public function queryIframe($paymentID){

        $header =$this->authHeaders();

        $response = $this->curlWithoutBody('/checkout/payment/query/'.$paymentID,$header,'GET');

        // $this->storeLog('/checkout/payment/query/'.$paymentID,$header,$body_data = null,$response); // your database operation

         return $response;
    }

    public function success(Request $request)
    {
        $arr = Session::get('arr');
        $fees =  new FeesTransections;
        $fees->student_id = Session::get('student_id');
        $fees->paidamount = $arr['amount'];
        $fees->paymentType = Session::get('payment_type');
        $fees->paiddate = Carbon::now()->format('Y-m-d');
        $fees->paidremark ="Pay by Bkash";
        $fees->channel = 2;
        $fees->status = 1;
        $fees->trxID = $arr['trxID'];
        $fees->paymentID = $arr['paymentID'];
        $fees->save();
        return view('users.profile.success')->with([
            'response' => Session::get('response')
        ]);
    }
    
    public function fail(Request $request)
    {
        return view('users.profile.fail')->with([
            'errorMessage' => Session::get('errorMessage')
        ]);
    }
    

    public function search(Request $request){
        return view('users.profile.search-transaction');
    }

    public function searchTransaction(Request $request)
    {
        $validated = $request->validate([
            'trxID' => 'required|alpha_num|max:50',
        ]);
        $trxID = urlencode($validated['trxID']);

        $token = $this->grant();
        Session::put('bkash_token', $token);

        $header = $this->authHeaders();

        $response = $this->curlWithoutBody('/checkout/payment/search/' . $trxID, $header, 'GET');

        return view('users.profile.search-transaction')->with([
            'response' => $response,
        ]);
    }

    public function getRefund(Request $request)
    {
        return view('users.profile.refund');
    }

    public function refund(Request $request)
    {
        $validated = $request->validate([
            'paymentID' => 'required|string|max:100',
            'amount' => 'required|numeric|min:1',
            'trxID' => 'required|alpha_num|max:50',
        ]);

        $token = $this->grant();
        Session::put('bkash_token', $token);

        $header = $this->authHeaders();

        $body_data = array(
            'paymentID' => $validated['paymentID'],
            'amount' => $validated['amount'],
            'trxID' => $validated['trxID'],
            'sku' => 'sku',
            'reason' => 'Quality issue'
        );
     
        $body_data_json=json_encode($body_data);

        $response = $this->curlWithBody('/checkout/payment/refund',$header,'POST',$body_data_json);

        $arr = json_decode($response,true);
        
        $this->storeLog('/checkout/payment/refund',$header,$body_data,$response); // your database operation

        return view('users.profile.refund')->with([
            'response' => $response,
        ]);
    }

    public function getRefundStatus(Request $request)
    {
        return view('users.profile.Iframe.refund-status');
    }
    
    public function refundStatus(Request $request)
    {
        $validated = $request->validate([
            'paymentID' => 'required|string|max:100',
            'trxID' => 'required|alpha_num|max:50',
        ]);

        $token = $this->grant();
        Session::put('bkash_token', $token);

        $header = $this->authHeaders();

        $body_data = array(
            'paymentID' => $validated['paymentID'],
            'trxID' => $validated['trxID'],
        );
        $body_data_json = json_encode($body_data);

        $response = $this->curlWithBody('/checkout/payment/refund',$header,'POST',$body_data_json);

        return view('users.profile.Iframe.refund-status')->with([
            'response' => $response,
        ]);
    }

}

