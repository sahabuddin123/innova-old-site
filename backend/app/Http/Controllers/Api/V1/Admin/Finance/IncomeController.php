<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Models\Income;
use App\Models\IncomeCategoris;
use App\Services\FeeIncomeSyncService;
use Illuminate\Http\JsonResponse;

class IncomeController extends BaseFinanceEntryController
{
    protected string $model = Income::class;
    protected string $categoryModel = IncomeCategoris::class;
    protected string $resourceName = 'Income';
    protected bool $hasBookNo = true;
    protected array $with = ['incomeCategory:id,categoris,branch_id', 'branches:id,bname'];
    protected array $searchColumns = ['bookNO', 'invoiceID', 'title', 'seller', 'recever', 'description', 'amount'];
    protected array $imageFields = ['image' => 'income'];

    public function feeCategoryMeta(FeeIncomeSyncService $sync): JsonResponse
    {
        return $this->apiSuccess([
            'auto_income_enabled' => $sync->isEnabled(),
            'effective_date' => $sync->effectiveDate(),
            'fee_category_ids' => $sync->allFeeCategoryIds(),
            'category_map' => $sync->categoryMap(),
        ], 'Fee auto-income category metadata fetched.');
    }
}
