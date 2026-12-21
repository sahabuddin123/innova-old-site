<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Models\Expanse;
use App\Models\ExpanseCategoris;

class ExpenseController extends BaseFinanceEntryController
{
    protected string $model = Expanse::class;
    protected string $categoryModel = ExpanseCategoris::class;
    protected string $resourceName = 'Expense';
    protected bool $hasBookNo = false;
    protected array $with = ['expanseCategory:id,categoris,branch_id', 'branches:id,bname'];
    protected array $searchColumns = ['invoiceID', 'title', 'seller', 'recever', 'description', 'amount'];
    protected array $imageFields = ['image' => 'expanse'];
}
