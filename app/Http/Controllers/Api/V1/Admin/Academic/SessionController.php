<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Session;

class SessionController extends BaseAdminCrudController
{
    protected string $model = Session::class;
    protected string $resourceName = 'Session';
    protected array $searchColumns = ['sessionName'];

    protected function storeRules(): array
    {
        return [
            'sessionName' => 'required|string|max:191',
            'startdate' => 'nullable|string|max:50',
            'enddate' => 'nullable|string|max:50',
            'IsActive' => 'nullable|integer',
        ];
    }
}
