<?php

namespace App\Http\Controllers\Api\V1\Admin\Cms;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\SeminorRegistration;

class SeminarRegistrationController extends BaseAdminCrudController
{
    protected string $model = SeminorRegistration::class;
    protected string $resourceName = 'Seminar Registration';
    protected array $with = ['Seminors'];
    protected array $searchColumns = ['username', 'phone', 'email'];

    protected function storeRules(): array
    {
        return [
            'seminor_id' => 'nullable|integer',
            'username' => 'required|string|max:100',
            'phone' => 'required|string|max:30',
            'email' => 'nullable|email|max:150',
            'profession' => 'nullable|string|max:100',
            'address' => 'nullable|string|max:255',
            'isCall' => 'nullable|integer',
            'isAttand' => 'nullable|integer',
            'isConvance' => 'nullable|integer',
            'IsActive' => 'nullable|integer',
        ];
    }
}
