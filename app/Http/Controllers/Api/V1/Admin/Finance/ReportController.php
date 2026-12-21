<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Expanse;
use App\Models\ExpanseCategoris;
use App\Models\FeesTransections;
use App\Models\Income;
use App\Models\IncomeCategoris;
use App\Models\Setting;
use App\Traits\ApiResponseTrait;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use lemonpatwari\BanglaNumber\NumberToBangla;

class ReportController extends Controller
{
    use ApiResponseTrait;

    private function formatBanglaMoneyInWords(float $amount): string
    {
        try {
            $converter = new NumberToBangla();
            $taka = (int) floor(abs($amount));
            $poisha = (int) round((abs($amount) - $taka) * 100);
            if ($poisha === 100) {
                $taka += 1;
                $poisha = 0;
            }
            $takaText = $converter->bnWord($taka);
            $poishaText = $poisha > 0 ? ($converter->bnNum((string) $poisha) . ' পয়সা') : 'শূন্য পয়সা';
            $prefix = $amount < 0 ? 'ঋণাত্মক ' : '';
            return $prefix . $takaText . ' টাকা ' . $poishaText . ' মাত্র';
        } catch (\Throwable $e) {
            return number_format($amount, 2) . ' টাকা মাত্র';
        }
    }

    private function banglaMonthName(int $month): string
    {
        $map = [
            1 => 'জানুয়ারী', 2 => 'ফেব্রুয়ারী', 3 => 'মার্চ', 4 => 'এপ্রিল',
            5 => 'মে', 6 => 'জুন', 7 => 'জুলাই', 8 => 'আগস্ট',
            9 => 'সেপ্টেম্বর', 10 => 'অক্টোবর', 11 => 'নভেম্বর', 12 => 'ডিসেম্বর',
        ];
        return $map[$month] ?? 'Unknown';
    }

    private function sumNumericAmountColumn(string $table, ?int $branchId = null, ?string $from = null, ?string $to = null, ?int $categoryId = null): float
    {
        $colDate = 'invoiceDate';
        $q = DB::table($table)->whereNull('deleted_at');
        if ($branchId) {
            $q->where('branch_id', $branchId);
        }
        if ($categoryId) {
            $q->where('categoris_id', $categoryId);
        }
        if ($from && $to) {
            $q->whereBetween($colDate, [$from, $to]);
        }
        return (float) $q->sum(DB::raw("CAST(REPLACE(COALESCE(amount, '0'), ',', '') AS DECIMAL(15,2))"));
    }

    public function filters(): JsonResponse
    {
        $branches = Branch::whereNull('deleted_at')
            ->orderBy('id')
            ->get(['id', 'bname', 'baddress']);

        return $this->apiSuccess([
            'branches' => $branches,
        ], 'Report filters fetched.');
    }

    public function summary(Request $request): JsonResponse
    {
        $branchId = $request->integer('branch_id') ?: null;
        $from = $request->get('from');
        $to = $request->get('to');

        if ($from && $to && $from > $to) {
            return $this->apiError('Start date cannot be after end date.', 422);
        }

        // Align default unfiltered Summary range to 2020-01-01..end-of-current-month
        // (matching Monthly Report cumulative range so typo/zero dates stay aligned with live).
        $effectiveFrom = ($from && $to) ? $from : '2020-01-01';
        $effectiveTo = ($from && $to) ? $to : Carbon::now('Asia/Dhaka')->endOfMonth()->format('Y-m-d');

        $totalIncome = $this->sumNumericAmountColumn('incomes', $branchId, $effectiveFrom, $effectiveTo);
        $totalExpense = $this->sumNumericAmountColumn('expanses', $branchId, $effectiveFrom, $effectiveTo);

        $feeQuery = FeesTransections::whereNull('deleted_at');
        if ($from && $to) {
            $feeQuery->whereBetween('paiddate', [$from, $to]);
        }
        $totalFees = (float) $feeQuery->sum('paidamount');

        $branches = Branch::whereNull('deleted_at')->orderBy('id')->get(['id', 'bname', 'baddress']);
        $branchBreakdown = $branches->map(function ($b) use ($effectiveFrom, $effectiveTo) {
            $inc = $this->sumNumericAmountColumn('incomes', (int) $b->id, $effectiveFrom, $effectiveTo);
            $exp = $this->sumNumericAmountColumn('expanses', (int) $b->id, $effectiveFrom, $effectiveTo);
            return [
                'branch_id' => $b->id,
                'branch_name' => $b->bname,
                'total_income' => $inc,
                'total_expense' => $exp,
                'net_balance' => $inc - $exp,
            ];
        })->values();

        return $this->apiSuccess([
            'total_income' => $totalIncome,
            'total_expense' => $totalExpense,
            'total_student_fees' => $totalFees,
            'net_balance' => ($totalIncome + $totalFees) - $totalExpense,
            'income_only_net' => $totalIncome - $totalExpense,
            'branch_breakdown' => $branchBreakdown,
            'branches' => $branches,
            'filters' => [
                'branch_id' => $branchId,
                'from' => $from,
                'to' => $to,
                'effective_from' => $effectiveFrom,
                'effective_to' => $effectiveTo,
            ],
        ], 'Financial report summary fetched.');
    }

    private function parseCategoryIdsFilter(Request $request): array
    {
        $rawIds = trim((string) $request->get('categoris_ids', ''));
        if ($rawIds !== '') {
            return array_values(array_filter(array_map('intval', explode(',', $rawIds)), fn ($v) => $v > 0));
        }
        $single = $request->integer('categoris_id');
        return $single > 0 ? [$single] : [];
    }

    public function incomes(Request $request): JsonResponse
    {
        $branchId = $request->integer('branch_id') ?: null;
        $categoryIds = $this->parseCategoryIdsFilter($request);
        $from = $request->get('from');
        $to = $request->get('to');

        if (($from && !$to) || (!$from && $to)) {
            return $this->apiError('Both From Date and To Date are required.', 422);
        }
        if ($from && $to && $from > $to) {
            return $this->apiError('From Date cannot be later than To Date.', 422);
        }

        $groupedQuery = DB::table('incomes as inc')
            ->join('income_categoris as ic', 'inc.categoris_id', '=', 'ic.id')
            ->whereNull('inc.deleted_at')
            ->select(
                'ic.id as categoris_id',
                'ic.categoris as category_name',
                DB::raw('COUNT(inc.id) as entry_count'),
                DB::raw("SUM(CAST(REPLACE(COALESCE(inc.amount, '0'), ',', '') AS DECIMAL(15,2))) as total_amount")
            )
            ->groupBy('ic.id', 'ic.categoris')
            ->orderBy('ic.id');

        $listQuery = Income::with(['inCategoris:id,categoris', 'branches:id,bname'])
            ->whereNull('deleted_at');

        if ($branchId) {
            $groupedQuery->where('inc.branch_id', $branchId);
            $listQuery->where('branch_id', $branchId);
        }
        if (!empty($categoryIds)) {
            $groupedQuery->whereIn('inc.categoris_id', $categoryIds);
            $listQuery->whereIn('categoris_id', $categoryIds);
        }
        if ($from && $to) {
            $groupedQuery->whereBetween('inc.invoiceDate', [$from, $to]);
            $listQuery->whereBetween('invoiceDate', [$from, $to]);
        }

        $groupedRows = $groupedQuery->get()->values()->map(function ($row, $idx) {
            return [
                'serial' => $idx + 1,
                'categoris_id' => (int) $row->categoris_id,
                'category_name' => $row->category_name,
                'entry_count' => (int) $row->entry_count,
                'total_amount' => (float) $row->total_amount,
            ];
        });

        $grandTotal = (float) $groupedRows->sum('total_amount');
        $items = $listQuery->orderByDesc('id')->paginate(max(1, min(100, (int) $request->get('per_page', 25))));
        $branch = $branchId ? Branch::whereNull('deleted_at')->find($branchId) : null;

        return $this->apiSuccess([
            'report_title' => 'আয়ের রিপোর্ট (Income Report)',
            'setting' => $this->getLetterheadSetting(),
            'generated_at' => Carbon::now('Asia/Dhaka')->format('d-m-Y h:i A'),
            'branch' => $branch ? ['id' => $branch->id, 'bname' => $branch->bname, 'baddress' => $branch->baddress] : null,
            'branch_name' => $branch ? $branch->bname : 'সকল শাখা (All Branches)',
            'period' => ['from' => $from, 'to' => $to],
            'grouped_categories' => $groupedRows,
            'total_amount' => $grandTotal,
            'total_in_words' => $this->formatBanglaMoneyInWords($grandTotal),
            'categories' => IncomeCategoris::whereNull('deleted_at')->orderBy('categoris')->get(['id', 'categoris', 'branch_id']),
            'items' => $items->items(),
        ], 'Income report fetched.', 200, [
            'current_page' => $items->currentPage(),
            'last_page' => $items->lastPage(),
            'per_page' => $items->perPage(),
            'total' => $items->total(),
        ]);
    }

    public function expenses(Request $request): JsonResponse
    {
        $branchId = $request->integer('branch_id') ?: null;
        $categoryIds = $this->parseCategoryIdsFilter($request);
        $from = $request->get('from');
        $to = $request->get('to');

        if (($from && !$to) || (!$from && $to)) {
            return $this->apiError('Both From Date and To Date are required.', 422);
        }
        if ($from && $to && $from > $to) {
            return $this->apiError('From Date cannot be later than To Date.', 422);
        }

        $groupedQuery = DB::table('expanses as exp')
            ->join('expanse_categoris as ec', 'exp.categoris_id', '=', 'ec.id')
            ->whereNull('exp.deleted_at')
            ->select(
                'ec.id as categoris_id',
                'ec.categoris as category_name',
                DB::raw('COUNT(exp.id) as entry_count'),
                DB::raw("SUM(CAST(REPLACE(COALESCE(exp.amount, '0'), ',', '') AS DECIMAL(15,2))) as total_amount")
            )
            ->groupBy('ec.id', 'ec.categoris')
            ->orderBy('ec.id');

        $listQuery = Expanse::with(['exCategoris:id,categoris', 'branches:id,bname'])
            ->whereNull('deleted_at');

        if ($branchId) {
            $groupedQuery->where('exp.branch_id', $branchId);
            $listQuery->where('branch_id', $branchId);
        }
        if (!empty($categoryIds)) {
            $groupedQuery->whereIn('exp.categoris_id', $categoryIds);
            $listQuery->whereIn('categoris_id', $categoryIds);
        }
        if ($from && $to) {
            $groupedQuery->whereBetween('exp.invoiceDate', [$from, $to]);
            $listQuery->whereBetween('invoiceDate', [$from, $to]);
        }

        $groupedRows = $groupedQuery->get()->values()->map(function ($row, $idx) {
            return [
                'serial' => $idx + 1,
                'categoris_id' => (int) $row->categoris_id,
                'category_name' => $row->category_name,
                'entry_count' => (int) $row->entry_count,
                'total_amount' => (float) $row->total_amount,
            ];
        });

        $grandTotal = (float) $groupedRows->sum('total_amount');
        $items = $listQuery->orderByDesc('id')->paginate(max(1, min(100, (int) $request->get('per_page', 25))));
        $branch = $branchId ? Branch::whereNull('deleted_at')->find($branchId) : null;
        $selectedCat = !empty($categoryIds) ? ExpanseCategoris::whereNull('deleted_at')->find($categoryIds[0]) : null;

        return $this->apiSuccess([
            'report_title' => 'ব্যয়ের রিপোর্ট (Expense Report)',
            'setting' => $this->getLetterheadSetting(),
            'generated_at' => Carbon::now('Asia/Dhaka')->format('d-m-Y h:i A'),
            'branch' => $branch ? ['id' => $branch->id, 'bname' => $branch->bname, 'baddress' => $branch->baddress] : null,
            'branch_name' => $branch ? $branch->bname : 'সকল শাখা (All Branches)',
            'selected_category' => $selectedCat ? ['id' => $selectedCat->id, 'categoris' => $selectedCat->categoris] : null,
            'period' => ['from' => $from, 'to' => $to],
            'grouped_categories' => $groupedRows,
            'total_amount' => $grandTotal,
            'total_in_words' => $this->formatBanglaMoneyInWords($grandTotal),
            'categories' => ExpanseCategoris::whereNull('deleted_at')->orderBy('categoris')->get(['id', 'categoris', 'branch_id']),
            'items' => $items->items(),
        ], 'Expense report fetched.', 200, [
            'current_page' => $items->currentPage(),
            'last_page' => $items->lastPage(),
            'per_page' => $items->perPage(),
            'total' => $items->total(),
        ]);
    }

    public function monthly(Request $request): JsonResponse
    {
        $branchId = $request->integer('branch_id');
        $monthParam = trim((string) $request->get('month', ''));

        if (!$branchId) {
            return $this->apiError('Please select a branch.', 422);
        }
        if (!preg_match('/^(\d{4})-(\d{2})$/', $monthParam, $matches)) {
            return $this->apiError('Please select a valid Month and Year (YYYY-MM).', 422);
        }

        $branch = Branch::whereNull('deleted_at')->find($branchId);
        if (!$branch) {
            return $this->apiError('Branch not found.', 404);
        }

        $year = (int) $matches[1];
        $month = (int) $matches[2];
        if ($month < 1 || $month > 12) {
            return $this->apiError('Invalid month.', 422);
        }

        $currentStart = sprintf('%04d-%02d-01', $year, $month);
        $currentEnd = Carbon::createFromDate($year, $month, 1)->endOfMonth()->format('Y-m-d');

        $prevCarbon = Carbon::createFromDate($year, $month, 1)->subMonth();
        $prevStart = $prevCarbon->copy()->startOfMonth()->format('Y-m-d');
        $prevEnd = $prevCarbon->copy()->endOfMonth()->format('Y-m-d');

        // Current month category totals for this branch
        $incCategories = IncomeCategoris::whereNull('deleted_at')
            ->where('branch_id', $branchId)
            ->orderBy('id')
            ->get(['id', 'categoris']);

        $expCategories = ExpanseCategoris::whereNull('deleted_at')
            ->where('branch_id', $branchId)
            ->orderBy('id')
            ->get(['id', 'categoris']);

        $incomeSums = DB::table('incomes')
            ->whereNull('deleted_at')
            ->where('branch_id', $branchId)
            ->whereBetween('invoiceDate', [$currentStart, $currentEnd])
            ->groupBy('categoris_id')
            ->select(
                'categoris_id',
                DB::raw("SUM(CAST(REPLACE(COALESCE(amount, '0'), ',', '') AS DECIMAL(15,2))) as total_amount")
            )
            ->pluck('total_amount', 'categoris_id')
            ->all();

        $expenseSums = DB::table('expanses')
            ->whereNull('deleted_at')
            ->where('branch_id', $branchId)
            ->whereBetween('invoiceDate', [$currentStart, $currentEnd])
            ->groupBy('categoris_id')
            ->select(
                'categoris_id',
                DB::raw("SUM(CAST(REPLACE(COALESCE(amount, '0'), ',', '') AS DECIMAL(15,2))) as total_amount")
            )
            ->pluck('total_amount', 'categoris_id')
            ->all();

        $incomeRows = $incCategories->values()->map(function ($cat, $idx) use ($incomeSums) {
            return [
                'serial' => $idx + 1,
                'category_id' => (int) $cat->id,
                'category_name' => $cat->categoris,
                'total_amount' => (float) ($incomeSums[$cat->id] ?? 0),
            ];
        });

        $expenseRows = $expCategories->values()->map(function ($cat, $idx) use ($expenseSums) {
            return [
                'serial' => $idx + 1,
                'category_id' => (int) $cat->id,
                'category_name' => $cat->categoris,
                'total_amount' => (float) ($expenseSums[$cat->id] ?? 0),
            ];
        });

        $thisMonthIncome = (float) $incomeRows->sum('total_amount');
        $thisMonthExpense = (float) $expenseRows->sum('total_amount');
        $thisMonthSurplus = max(0, $thisMonthIncome - $thisMonthExpense);
        $thisMonthDeficit = max(0, $thisMonthExpense - $thisMonthIncome);

        $prevMonthIncome = $this->sumNumericAmountColumn('incomes', $branchId, $prevStart, $prevEnd);
        $prevMonthExpense = $this->sumNumericAmountColumn('expanses', $branchId, $prevStart, $prevEnd);
        $prevMonthSurplus = max(0, $prevMonthIncome - $prevMonthExpense);
        $prevMonthDeficit = max(0, $prevMonthExpense - $prevMonthIncome);

        // Cumulative from 2020-01-01 up through the selected month (matching legacy Admin\ReportController::generateReportMonthly)
        $cumIncome = $this->sumNumericAmountColumn('incomes', $branchId, '2020-01-01', $currentEnd);
        $cumExpense = $this->sumNumericAmountColumn('expanses', $branchId, '2020-01-01', $currentEnd);
        $cumSurplus = max(0, $cumIncome - $cumExpense);
        $cumDeficit = max(0, $cumExpense - $cumIncome);

        $letterhead = $this->getLetterheadSetting();
        $siteLogo = $letterhead['site_logo'];

        return $this->apiSuccess([
            'report_title' => 'অর্থনৈতিক প্রতিবেদন (Monthly Financial Report)',
            'site_logo' => $siteLogo ?: null,
            'setting' => $letterhead,
            'branch' => [
                'id' => $branch->id,
                'bname' => $branch->bname,
                'baddress' => $branch->baddress,
            ],
            'month_param' => $monthParam,
            'month' => $month,
            'year' => $year,
            'month_name_bn' => $this->banglaMonthName($month),
            'income_rows' => $incomeRows,
            'expense_rows' => $expenseRows,
            'grand_income' => $thisMonthIncome,
            'grand_income_words' => $this->formatBanglaMoneyInWords($thisMonthIncome),
            'grand_expense' => $thisMonthExpense,
            'grand_expense_words' => $this->formatBanglaMoneyInWords($thisMonthExpense),
            'balance' => [
                'this_month_income' => $thisMonthIncome,
                'this_month_expense' => $thisMonthExpense,
                'deficit' => $thisMonthDeficit,
                'surplus' => $thisMonthSurplus,
                'previous_month_deficit' => $prevMonthDeficit,
                'previous_month_surplus' => $prevMonthSurplus,
                'cumulative_income' => $cumIncome,
                'cumulative_expense' => $cumExpense,
                'cumulative_deficit' => $cumDeficit,
                'cumulative_surplus' => $cumSurplus,
            ],
        ], 'Monthly financial report fetched.');
    }

    public function yearly(Request $request): JsonResponse
    {
        $branchId = $request->integer('branch_id') ?: null;
        $year = (int) $request->get('year', Carbon::now('Asia/Dhaka')->year);
        if ($year < 2015 || $year > 2100) {
            return $this->apiError('Please select a valid year (2015–2100).', 422, [
                'year' => ['Please select a valid year.'],
            ]);
        }

        $branch = null;
        if ($branchId) {
            $branch = Branch::whereNull('deleted_at')->find($branchId);
            if (!$branch) {
                return $this->apiError('Branch not found.', 404);
            }
        }

        $yearStart = sprintf('%04d-01-01', $year);
        $yearEnd = sprintf('%04d-12-31', $year);

        $incByMonth = DB::table('incomes')
            ->whereNull('deleted_at')
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId))
            ->whereBetween('invoiceDate', [$yearStart, $yearEnd])
            ->selectRaw("MONTH(invoiceDate) as m, SUM(CAST(REPLACE(COALESCE(amount, '0'), ',', '') AS DECIMAL(15,2))) as total_amount")
            ->groupByRaw('MONTH(invoiceDate)')
            ->pluck('total_amount', 'm')
            ->all();

        $expByMonth = DB::table('expanses')
            ->whereNull('deleted_at')
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId))
            ->whereBetween('invoiceDate', [$yearStart, $yearEnd])
            ->selectRaw("MONTH(invoiceDate) as m, SUM(CAST(REPLACE(COALESCE(amount, '0'), ',', '') AS DECIMAL(15,2))) as total_amount")
            ->groupByRaw('MONTH(invoiceDate)')
            ->pluck('total_amount', 'm')
            ->all();

        $months = [];
        $totalIncome = 0.0;
        $totalExpense = 0.0;
        for ($m = 1; $m <= 12; $m++) {
            $inc = (float) ($incByMonth[$m] ?? 0);
            $exp = (float) ($expByMonth[$m] ?? 0);
            $totalIncome += $inc;
            $totalExpense += $exp;
            $months[] = [
                'month' => $m,
                'month_param' => sprintf('%04d-%02d', $year, $m),
                'month_name_bn' => $this->banglaMonthName($m),
                'month_name_en' => Carbon::createFromDate($year, $m, 1)->format('F'),
                'income' => $inc,
                'expense' => $exp,
                'net' => $inc - $exp,
            ];
        }

        $incCatRows = DB::table('incomes as t')
            ->leftJoin('income_categoris as c', 'c.id', '=', 't.categoris_id')
            ->whereNull('t.deleted_at')
            ->when($branchId, fn ($q) => $q->where('t.branch_id', $branchId))
            ->whereBetween('t.invoiceDate', [$yearStart, $yearEnd])
            ->groupBy('t.categoris_id', 'c.categoris')
            ->selectRaw("t.categoris_id as category_id, COALESCE(c.categoris, 'অন্যান্য') as category_name, COUNT(*) as entry_count, SUM(CAST(REPLACE(COALESCE(t.amount, '0'), ',', '') AS DECIMAL(15,2))) as total_amount")
            ->orderByDesc('total_amount')
            ->get()
            ->values()
            ->map(fn ($r, $i) => [
                'serial' => $i + 1,
                'category_id' => (int) $r->category_id,
                'category_name' => $r->category_name,
                'entry_count' => (int) $r->entry_count,
                'total_amount' => (float) $r->total_amount,
            ]);

        $expCatRows = DB::table('expanses as t')
            ->leftJoin('expanse_categoris as c', 'c.id', '=', 't.categoris_id')
            ->whereNull('t.deleted_at')
            ->when($branchId, fn ($q) => $q->where('t.branch_id', $branchId))
            ->whereBetween('t.invoiceDate', [$yearStart, $yearEnd])
            ->groupBy('t.categoris_id', 'c.categoris')
            ->selectRaw("t.categoris_id as category_id, COALESCE(c.categoris, 'অন্যান্য') as category_name, COUNT(*) as entry_count, SUM(CAST(REPLACE(COALESCE(t.amount, '0'), ',', '') AS DECIMAL(15,2))) as total_amount")
            ->orderByDesc('total_amount')
            ->get()
            ->values()
            ->map(fn ($r, $i) => [
                'serial' => $i + 1,
                'category_id' => (int) $r->category_id,
                'category_name' => $r->category_name,
                'entry_count' => (int) $r->entry_count,
                'total_amount' => (float) $r->total_amount,
            ]);

        $netBalance = $totalIncome - $totalExpense;
        $letterhead = $this->getLetterheadSetting();

        return $this->apiSuccess([
            'report_title' => 'বার্ষিক অর্থনৈতিক প্রতিবেদন (Yearly Financial Report)',
            'setting' => $letterhead,
            'year' => $year,
            'branch' => $branch ? [
                'id' => $branch->id,
                'bname' => $branch->bname,
                'baddress' => $branch->baddress,
            ] : null,
            'branch_name' => $branch ? $branch->bname : 'সকল শাখা (All Branches)',
            'months' => $months,
            'income_categories' => $incCatRows,
            'expense_categories' => $expCatRows,
            'total_income' => $totalIncome,
            'total_income_words' => $this->formatBanglaMoneyInWords($totalIncome),
            'total_expense' => $totalExpense,
            'total_expense_words' => $this->formatBanglaMoneyInWords($totalExpense),
            'net_balance' => $netBalance,
            'net_balance_words' => $this->formatBanglaMoneyInWords($netBalance),
            'generated_at' => Carbon::now('Asia/Dhaka')->format('d M Y, h:i A'),
        ], 'Yearly financial report fetched.');
    }

    /**
     * Load institute letterhead settings for all report endpoints.
     *
     * @return array<string, string|null>
     */
    private function getLetterheadSetting(): array
    {
        $map = Setting::pluck('value', 'key')->all();
        return [
            'site_name' => ($map['site_name'] ?? '') ?: 'INNOVA Computers BD',
            'site_logo' => ($map['site_logo'] ?? '') ?: null,
            'phone' => $map['site_phone'] ?? '',
            'email' => $map['default_email_address'] ?? '',
            'address' => $map['site_address'] ?? '',
        ];
    }
}
