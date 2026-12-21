<?php

namespace App\Http\Controllers\Api\V1\Admin\Utility;

use App\Http\Controllers\Controller;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Artisan;

class SystemUtilityController extends Controller
{
    use ApiResponseTrait;

    public function optimizeClear(): JsonResponse
    {
        Artisan::call('optimize:clear');
        return $this->apiSuccess(['output' => trim(Artisan::output())], 'Application optimization cache cleared.');
    }

    public function cacheClear(): JsonResponse
    {
        Artisan::call('cache:clear');
        return $this->apiSuccess(['output' => trim(Artisan::output())], 'Application cache cleared.');
    }

    public function configClear(): JsonResponse
    {
        Artisan::call('config:clear');
        return $this->apiSuccess(['output' => trim(Artisan::output())], 'Configuration cache cleared.');
    }

    public function configCache(): JsonResponse
    {
        Artisan::call('config:cache');
        return $this->apiSuccess(['output' => trim(Artisan::output())], 'Configuration cached.');
    }

    public function viewClear(): JsonResponse
    {
        Artisan::call('view:clear');
        return $this->apiSuccess(['output' => trim(Artisan::output())], 'Compiled views cleared.');
    }

    public function storageLink(): JsonResponse
    {
        Artisan::call('storage:link');
        return $this->apiSuccess(['output' => trim(Artisan::output())], 'Storage link verified.');
    }
}
