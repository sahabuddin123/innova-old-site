<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Services\FeeIncomeSyncService;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FeeReconciliationController extends Controller
{
    use ApiResponseTrait;

    private function resolveFeeBranchCaseSql(FeeIncomeSyncService $sync): string
    {
        $map = $sync->branchMap();
        $allowed = $sync->allowedCollectionBranches();
        $parts = [];
        foreach ($map as $src => $dst) {
            $parts[] = "WHEN COALESCE(e.branch_id, s.branch_id, b.branch_id, 1) = " . ((int) $src) . " THEN " . ((int) $dst);
        }
        $fallback = (int) ($allowed[0] ?? 1);
        $mappedExpr = !empty($parts)
            ? "CASE " . implode(' ', $parts) . " ELSE {$fallback} END"
            : (string) $fallback;

        return "COALESCE(NULLIF(f.branch_id, 0), {$mappedExpr})";
    }

    public function index(Request $request, FeeIncomeSyncService $sync): JsonResponse
    {
        $mode = strtolower(trim((string) $request->get('mode', 'history')));
        $branchFilter = $request->integer('branch_id') ?: null;
        $yearFilter = trim((string) $request->get('year', ''));

        $allowedBranches = $sync->allowedCollectionBranches();
        $branches = Branch::whereNull('deleted_at')
            ->whereIn('id', $allowedBranches)
            ->orderBy('id')
            ->get(['id', 'bname']);

        $feeCatIds = $sync->allFeeCategoryIds();
        if (empty($feeCatIds)) {
            $feeCatIds = [1, 40, 42, 45, 72];
        }
        $courseFeeCatIds = [1, 42];
        $branchExpr = $this->resolveFeeBranchCaseSql($sync);
        $effectiveDate = $sync->effectiveDate();

        // Overall historical summary
        $totalFeesAll = (float) DB::table('fees_transections')
            ->whereNull('deleted_at')
            ->sum(DB::raw('CAST(REPLACE(COALESCE(paidamount, "0"), ",", "") AS DECIMAL(15,2))'));
        $totalFeesApproved = (float) DB::table('fees_transections')
            ->whereNull('deleted_at')
            ->where(function ($q) { $q->where('status', 0)->orWhereNull('status'); })
            ->sum(DB::raw('CAST(REPLACE(COALESCE(paidamount, "0"), ",", "") AS DECIMAL(15,2))'));
        $totalFeesPending = (float) DB::table('fees_transections')
            ->whereNull('deleted_at')
            ->where('status', 1)
            ->sum(DB::raw('CAST(REPLACE(COALESCE(paidamount, "0"), ",", "") AS DECIMAL(15,2))'));

        $manualCourseOnly = (float) DB::table('incomes')
            ->whereNull('deleted_at')
            ->whereNull('linked_fee_id')
            ->whereIn('categoris_id', $courseFeeCatIds)
            ->sum(DB::raw('CAST(REPLACE(COALESCE(amount, "0"), ",", "") AS DECIMAL(15,2))'));

        $manualAllFeeCats = (float) DB::table('incomes')
            ->whereNull('deleted_at')
            ->whereNull('linked_fee_id')
            ->whereIn('categoris_id', $feeCatIds)
            ->sum(DB::raw('CAST(REPLACE(COALESCE(amount, "0"), ",", "") AS DECIMAL(15,2))'));

        $linkedAll = (float) DB::table('incomes')
            ->whereNull('deleted_at')
            ->whereNotNull('linked_fee_id')
            ->sum(DB::raw('CAST(REPLACE(COALESCE(amount, "0"), ",", "") AS DECIMAL(15,2))'));

        $linkedCount = DB::table('incomes')
            ->whereNull('deleted_at')
            ->whereNotNull('linked_fee_id')
            ->count();

        // Monthly fee aggregates
        $feesQuery = DB::table('fees_transections as f')
            ->leftJoin('student_enrollments as e', 'e.id', '=', 'f.enrollment_id')
            ->leftJoin('students as s', 's.id', '=', 'f.student_id')
            ->leftJoin('batchs as b', 'b.id', '=', 's.batch_id')
            ->whereNull('f.deleted_at')
            ->where(function ($q) { $q->where('f.status', 0)->orWhereNull('f.status'); });

        if ($yearFilter !== '' && ctype_digit($yearFilter)) {
            $feesQuery->whereYear('f.paiddate', (int) $yearFilter);
        }
        if ($mode === 'ongoing') {
            $feesQuery->whereDate('f.paiddate', '>=', $effectiveDate);
        }

        $feeRows = $feesQuery
            ->selectRaw("LEFT(f.paiddate, 7) as ym, {$branchExpr} as bid, COUNT(*) as cnt, SUM(CAST(REPLACE(COALESCE(f.paidamount, '0'), ',', '') AS DECIMAL(15,2))) as total")
            ->groupByRaw("LEFT(f.paiddate, 7), {$branchExpr}")
            ->get();

        // Monthly income aggregates (linked vs manual)
        $incQuery = DB::table('incomes as i')
            ->whereNull('i.deleted_at')
            ->whereIn('i.categoris_id', $feeCatIds);

        if ($yearFilter !== '' && ctype_digit($yearFilter)) {
            $incQuery->whereYear('i.invoiceDate', (int) $yearFilter);
        }
        if ($mode === 'ongoing') {
            $incQuery->whereDate('i.invoiceDate', '>=', $effectiveDate);
        }

        $incRows = $incQuery
            ->selectRaw("LEFT(i.invoiceDate, 7) as ym, i.branch_id as bid,
                SUM(CASE WHEN i.linked_fee_id IS NOT NULL THEN 1 ELSE 0 END) as linked_cnt,
                SUM(CASE WHEN i.linked_fee_id IS NOT NULL THEN CAST(REPLACE(COALESCE(i.amount, '0'), ',', '') AS DECIMAL(15,2)) ELSE 0 END) as linked_total,
                SUM(CASE WHEN i.linked_fee_id IS NULL THEN 1 ELSE 0 END) as manual_cnt,
                SUM(CASE WHEN i.linked_fee_id IS NULL THEN CAST(REPLACE(COALESCE(i.amount, '0'), ',', '') AS DECIMAL(15,2)) ELSE 0 END) as manual_total")
            ->groupByRaw("LEFT(i.invoiceDate, 7), i.branch_id")
            ->get();

        $branchNames = $branches->pluck('bname', 'id')->all();
        $buckets = [];

        foreach ($feeRows as $r) {
            $bid = (int) $r->bid;
            if ($branchFilter && $bid !== $branchFilter) {
                continue;
            }
            $k = $r->ym . '|' . $bid;
            $buckets[$k] = $buckets[$k] ?? [
                'month' => (string) $r->ym,
                'branch_id' => $bid,
                'branch_name' => $branchNames[$bid] ?? "Branch #{$bid}",
                'fees_count' => 0,
                'fees_total' => 0.0,
                'linked_income_count' => 0,
                'linked_income_total' => 0.0,
                'manual_income_count' => 0,
                'manual_income_total' => 0.0,
            ];
            $buckets[$k]['fees_count'] += (int) $r->cnt;
            $buckets[$k]['fees_total'] += (float) $r->total;
        }

        foreach ($incRows as $r) {
            $bid = (int) $r->bid;
            if ($branchFilter && $bid !== $branchFilter) {
                continue;
            }
            $k = $r->ym . '|' . $bid;
            $buckets[$k] = $buckets[$k] ?? [
                'month' => (string) $r->ym,
                'branch_id' => $bid,
                'branch_name' => $branchNames[$bid] ?? "Branch #{$bid}",
                'fees_count' => 0,
                'fees_total' => 0.0,
                'linked_income_count' => 0,
                'linked_income_total' => 0.0,
                'manual_income_count' => 0,
                'manual_income_total' => 0.0,
            ];
            $buckets[$k]['linked_income_count'] += (int) $r->linked_cnt;
            $buckets[$k]['linked_income_total'] += (float) $r->linked_total;
            $buckets[$k]['manual_income_count'] += (int) $r->manual_cnt;
            $buckets[$k]['manual_income_total'] += (float) $r->manual_total;
        }

        $rows = array_values($buckets);
        foreach ($rows as &$row) {
            $incomeTotal = round($row['linked_income_total'] + $row['manual_income_total'], 2);
            $row['income_total'] = $incomeTotal;
            $row['gap'] = round($incomeTotal - $row['fees_total'], 2);
        }
        unset($row);

        usort($rows, function ($a, $b) {
            $cmp = strcmp($b['month'], $a['month']);
            return $cmp !== 0 ? $cmp : ($a['branch_id'] <=> $b['branch_id']);
        });

        // Per-branch summary across all history
        $branchSummary = [];
        foreach ($branches as $b) {
            $bid = (int) $b->id;
            $fTot = (float) DB::table('fees_transections as f')
                ->leftJoin('student_enrollments as e', 'e.id', '=', 'f.enrollment_id')
                ->leftJoin('students as s', 's.id', '=', 'f.student_id')
                ->leftJoin('batchs as b', 'b.id', '=', 's.batch_id')
                ->whereNull('f.deleted_at')
                ->whereRaw("{$branchExpr} = ?", [$bid])
                ->sum(DB::raw('CAST(REPLACE(COALESCE(f.paidamount, "0"), ",", "") AS DECIMAL(15,2))'));

            $mTot = (float) DB::table('incomes')
                ->whereNull('deleted_at')
                ->whereNull('linked_fee_id')
                ->where('branch_id', $bid)
                ->whereIn('categoris_id', $feeCatIds)
                ->sum(DB::raw('CAST(REPLACE(COALESCE(amount, "0"), ",", "") AS DECIMAL(15,2))'));

            $lTot = (float) DB::table('incomes')
                ->whereNull('deleted_at')
                ->whereNotNull('linked_fee_id')
                ->where('branch_id', $bid)
                ->sum(DB::raw('CAST(REPLACE(COALESCE(amount, "0"), ",", "") AS DECIMAL(15,2))'));

            $branchSummary[] = [
                'branch_id' => $bid,
                'branch_name' => $b->bname,
                'fees_total' => round($fTot, 2),
                'manual_fee_income_total' => round($mTot, 2),
                'linked_income_total' => round($lTot, 2),
                'gap' => round(($mTot + $lTot) - $fTot, 2),
            ];
        }

        // Available years for dropdown
        $years = DB::table('fees_transections')
            ->whereNull('deleted_at')
            ->selectRaw('DISTINCT LEFT(paiddate, 4) as yr')
            ->orderByDesc('yr')
            ->pluck('yr')
            ->filter(fn ($y) => strlen((string) $y) === 4 && (int) $y >= 2020)
            ->values()
            ->all();

        return $this->apiSuccess([
            'mode' => $mode,
            'effective_date' => $effectiveDate,
            'auto_income_enabled' => $sync->isEnabled(),
            'branches' => $branches,
            'years' => $years,
            'summary' => [
                'total_fees_all' => round($totalFeesAll, 2),
                'total_fees_approved' => round($totalFeesApproved, 2),
                'total_fees_pending' => round($totalFeesPending, 2),
                'manual_course_fee_income_total' => round($manualCourseOnly, 2),
                'manual_all_fee_cats_total' => round($manualAllFeeCats, 2),
                'course_cat_diff_vs_all_fees' => round($manualCourseOnly - $totalFeesAll, 2),
                'linked_income_count' => $linkedCount,
                'linked_income_total' => round($linkedAll, 2),
                'branch_summary' => $branchSummary,
            ],
            'rows' => $rows,
        ], 'Fee reconciliation report fetched.');
    }

    public function drilldown(Request $request, FeeIncomeSyncService $sync): JsonResponse
    {
        $validated = $request->validate([
            'month' => 'required|regex:/^\d{4}-\d{2}$/',
            'branch_id' => 'required|integer',
        ]);

        $ym = $validated['month'];
        $branchId = (int) $validated['branch_id'];
        $branchExpr = $this->resolveFeeBranchCaseSql($sync);
        $feeCatIds = $sync->allFeeCategoryIds();

        $fees = DB::table('fees_transections as f')
            ->leftJoin('student_enrollments as e', 'e.id', '=', 'f.enrollment_id')
            ->leftJoin('students as s', 's.id', '=', 'f.student_id')
            ->leftJoin('batchs as b', 'b.id', '=', 's.batch_id')
            ->leftJoin('incomes as li', function ($join) {
                $join->on('li.linked_fee_id', '=', 'f.id')->whereNull('li.deleted_at');
            })
            ->whereNull('f.deleted_at')
            ->whereRaw("LEFT(f.paiddate, 7) = ?", [$ym])
            ->whereRaw("{$branchExpr} = ?", [$branchId])
            ->orderBy('f.paiddate')
            ->orderBy('f.id')
            ->get([
                'f.id', 'f.student_id', 'f.paiddate', 'f.paidamount', 'f.paymentType', 'f.status',
                'f.channel', 's.sname', 'li.id as linked_income_id',
            ]);

        $manualIncomes = DB::table('incomes as i')
            ->leftJoin('income_categoris as c', 'c.id', '=', 'i.categoris_id')
            ->whereNull('i.deleted_at')
            ->whereNull('i.linked_fee_id')
            ->where('i.branch_id', $branchId)
            ->whereIn('i.categoris_id', $feeCatIds)
            ->whereRaw("LEFT(i.invoiceDate, 7) = ?", [$ym])
            ->orderBy('i.invoiceDate')
            ->orderBy('i.id')
            ->get([
                'i.id', 'i.invoiceDate', 'i.amount', 'i.title', 'i.recever', 'i.manual_override_reason', 'c.categoris as category_name',
            ]);

        $pool = [];
        foreach ($manualIncomes as $inc) {
            $key = $inc->invoiceDate . '|' . number_format((float) str_replace(',', '', (string) $inc->amount), 2, '.', '');
            $pool[$key][] = $inc;
        }

        $matched = [];
        $unmatchedFees = [];
        $linked = [];

        foreach ($fees as $f) {
            if (!empty($f->linked_income_id)) {
                $linked[] = $f;
                continue;
            }
            $key = $f->paiddate . '|' . number_format((float) str_replace(',', '', (string) $f->paidamount), 2, '.', '');
            if (!empty($pool[$key])) {
                $inc = array_shift($pool[$key]);
                $matched[] = ['fee' => $f, 'income' => $inc];
            } else {
                $unmatchedFees[] = $f;
            }
        }

        $unmatchedManual = [];
        foreach ($pool as $arr) {
            foreach ($arr as $inc) {
                $unmatchedManual[] = $inc;
            }
        }

        return $this->apiSuccess([
            'month' => $ym,
            'branch_id' => $branchId,
            'branch_name' => Branch::where('id', $branchId)->value('bname') ?? "Branch #{$branchId}",
            'linked' => $linked,
            'matched' => $matched,
            'unmatched_fees' => $unmatchedFees,
            'unmatched_manual' => $unmatchedManual,
        ], 'Fee reconciliation drilldown fetched.');
    }
}
