<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Controller;
use App\Models\Batchs;
use App\Models\Branch;
use App\Models\Setting;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BatchReportController extends Controller
{
    use ApiResponseTrait;

    private function headerSetting(): array
    {
        $map = Setting::pluck('value', 'key')->all();
        return [
            'site_name' => ($map['site_name'] ?? '') ?: 'INNOVA Computers BD',
            'site_logo' => ($map['site_logo'] ?? '') ?: null,
            'site_phone' => ($map['site_phone'] ?? '') ?: '',
            'default_email_address' => ($map['default_email_address'] ?? '') ?: 'innovacomputersbd@gmail.com',
            'site_address' => ($map['site_address'] ?? '') ?: '',
        ];
    }

    /**
     * Report 1: Seat Utilization per batch (enrollments for seats; unique persons separately).
     */
    public function seatUtilization(Request $request): JsonResponse
    {
        $query = Batchs::with(['course:id,name', 'branch:id,bname'])
            ->whereNull('deleted_at')
            ->orderByDesc('id');

        if ($request->filled('branch_id')) {
            $query->where('branch_id', (int) $request->get('branch_id'));
        }
        if ($request->filled('status')) {
            $query->where('status', strtolower(trim((string) $request->get('status'))));
        }

        $batches = $query->get();
        $batchIds = $batches->pluck('id')->all();

        $seatStats = empty($batchIds)
            ? collect()
            : DB::table('student_enrollments')
                ->whereNull('deleted_at')
                ->whereIn('batch_id', $batchIds)
                ->selectRaw("
                    batch_id,
                    SUM(CASE WHEN status='active' THEN 1 ELSE 0 END) as active_seats,
                    SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed_count,
                    SUM(CASE WHEN status='dropped' THEN 1 ELSE 0 END) as dropped_count,
                    SUM(CASE WHEN status='transferred' THEN 1 ELSE 0 END) as transferred_count,
                    COUNT(*) as total_enrollments
                ")
                ->groupBy('batch_id')
                ->get()
                ->keyBy('batch_id');

        $rows = [];
        $totalCap = 0;
        $totalActive = 0;
        $overCapCount = 0;

        foreach ($batches as $b) {
            $st = $seatStats->get($b->id);
            $cap = (int) ($b->totalseat ?? 0);
            $act = (int) ($st->active_seats ?? 0);
            $pct = $cap > 0 ? round(($act / $cap) * 100, 1) : 0.0;
            $isOver = $cap > 0 && $act > $cap;
            if ($isOver) $overCapCount++;

            $totalCap += $cap;
            $totalActive += $act;

            $rows[] = [
                'batch_id' => (int) $b->id,
                'batchnum' => $b->batchnum,
                'course_name' => $b->course?->name ?: 'Unassigned',
                'branch_name' => $b->branch?->bname ?: 'হেড অফিস',
                'status' => $b->status,
                'capacity' => $cap,
                'active_seats' => $act,
                'available_seats' => max(0, $cap - $act),
                'utilization_pct' => $pct,
                'completed_count' => (int) ($st->completed_count ?? 0),
                'dropped_count' => (int) ($st->dropped_count ?? 0),
                'is_over_capacity' => $isOver,
                'is_full' => $cap > 0 && $act >= $cap,
            ];
        }

        $uniquePersons = (int) DB::table('students')->whereNull('deleted_at')->count();

        return $this->apiSuccess([
            'setting' => $this->headerSetting(),
            'branches' => Branch::whereNull('deleted_at')->orderBy('id')->get(['id', 'bname']),
            'rows' => $rows,
            'totals' => [
                'batches' => count($rows),
                'capacity' => $totalCap,
                'active_seats' => $totalActive,
                'utilization_pct' => $totalCap > 0 ? round(($totalActive / $totalCap) * 100, 1) : 0.0,
                'over_capacity_batches' => $overCapCount,
                'unique_persons' => $uniquePersons,
            ],
        ], 'Seat utilization report fetched.');
    }

    /**
     * Report 2: Collection by Batch — MUST reconcile exactly to fees_transections total (with explicit Unlinked row).
     */
    public function collectionByBatch(Request $request): JsonResponse
    {
        $branchId = $request->filled('branch_id') ? (int) $request->get('branch_id') : null;
        $from = trim((string) $request->get('from', ''));
        $to = trim((string) $request->get('to', ''));

        $feeQuery = DB::table('fees_transections as f')
            ->leftJoin('student_enrollments as e', function ($join) {
                $join->on('e.id', '=', 'f.enrollment_id')->whereNull('e.deleted_at');
            })
            ->leftJoin('batchs as b', 'b.id', '=', 'e.batch_id')
            ->leftJoin('courses as c', 'c.id', '=', 'e.course_id')
            ->leftJoin('branches as br', 'br.id', '=', 'e.branch_id')
            ->whereNull('f.deleted_at');

        if ($branchId) {
            $feeQuery->where('e.branch_id', $branchId);
        }
        if ($from !== '') {
            $feeQuery->whereDate('f.paiddate', '>=', $from);
        }
        if ($to !== '') {
            $feeQuery->whereDate('f.paiddate', '<=', $to);
        }

        $grouped = $feeQuery->selectRaw("
            e.batch_id,
            COALESCE(b.batchnum, 'Unlinked / Soft-Deleted Student') as batchnum,
            COALESCE(c.name, '-') as course_name,
            COALESCE(br.bname, '-') as branch_name,
            COUNT(f.id) as tx_count,
            SUM(CASE WHEN f.paymentType = 1 THEN f.paidamount ELSE 0 END) as course_fee_total,
            SUM(CASE WHEN f.paymentType = 2 THEN f.paidamount ELSE 0 END) as bteb_fee_total,
            SUM(CASE WHEN f.paymentType = 3 THEN f.paidamount ELSE 0 END) as nsda_fee_total,
            SUM(f.paidamount) as grand_total
        ")
            ->groupBy('e.batch_id', 'b.batchnum', 'c.name', 'br.bname')
            ->orderByRaw('CASE WHEN e.batch_id IS NULL THEN 1 ELSE 0 END, SUM(f.paidamount) DESC')
            ->get()
            ->map(fn ($r) => [
                'batch_id' => $r->batch_id ? (int) $r->batch_id : null,
                'batchnum' => $r->batchnum,
                'course_name' => $r->course_name,
                'branch_name' => $r->branch_name,
                'is_unlinked' => $r->batch_id === null,
                'tx_count' => (int) $r->tx_count,
                'course_fee_total' => round((float) $r->course_fee_total, 2),
                'bteb_fee_total' => round((float) $r->bteb_fee_total, 2),
                'nsda_fee_total' => round((float) $r->nsda_fee_total, 2),
                'grand_total' => round((float) $r->grand_total, 2),
            ])
            ->values();

        $totalFees = (float) $grouped->sum('grand_total');
        $totalTx = (int) $grouped->sum('tx_count');
        $unlinkedRow = $grouped->firstWhere('is_unlinked', true);

        return $this->apiSuccess([
            'setting' => $this->headerSetting(),
            'branches' => Branch::whereNull('deleted_at')->orderBy('id')->get(['id', 'bname']),
            'filters' => ['branch_id' => $branchId, 'from' => $from, 'to' => $to],
            'rows' => $grouped,
            'totals' => [
                'tx_count' => $totalTx,
                'course_fee_total' => round((float) $grouped->sum('course_fee_total'), 2),
                'bteb_fee_total' => round((float) $grouped->sum('bteb_fee_total'), 2),
                'nsda_fee_total' => round((float) $grouped->sum('nsda_fee_total'), 2),
                'grand_total' => round($totalFees, 2),
                'unlinked_tx_count' => $unlinkedRow['tx_count'] ?? 0,
                'unlinked_amount' => $unlinkedRow['grand_total'] ?? 0.0,
            ],
        ], 'Collection by batch report fetched.');
    }

    /**
     * Report 3: Trainer Load — running batch-modules, batches, weekly sessions from batch schedules, conflict overrides.
     */
    public function trainerLoad(): JsonResponse
    {
        $mods = DB::table('batch_modules as bm')
            ->join('batchs as b', 'b.id', '=', 'bm.batch_id')
            ->leftJoin('teachers as t', 't.id', '=', 'bm.trainer_id')
            ->whereNull('bm.deleted_at')
            ->whereNull('b.deleted_at')
            ->whereNotNull('bm.trainer_id')
            ->select([
                'bm.id', 'bm.trainer_id', 't.name as trainer_name', 't.designation',
                'bm.batch_id', 'b.batchnum', 'b.status as batch_status',
                'b.day1', 'b.day2', 'b.day3', 'b.day4', 'b.day5', 'b.day6', 'b.day7',
                'bm.title as module_title', 'bm.status as module_status',
                'bm.conflict_override_reason',
            ])
            ->get();

        $rows = $mods->groupBy('trainer_id')->map(function ($group) {
            $first = $group->first();
            $runningMods = $group->where('batch_status', 'running')->where('module_status', '!=', 'completed');
            $runningBatchIds = $runningMods->pluck('batch_id')->unique();

            $weeklySessions = 0;
            foreach ($runningBatchIds as $bid) {
                $b = $runningMods->firstWhere('batch_id', $bid);
                for ($d = 1; $d <= 7; $d++) {
                    if ((int) ($b->{"day{$d}"} ?? 0) === 1) {
                        $weeklySessions++;
                    }
                }
            }

            $overrides = $group->filter(fn ($m) => !empty($m->conflict_override_reason))
                ->map(fn ($m) => [
                    'batchnum' => $m->batchnum,
                    'module_title' => $m->module_title,
                    'reason' => $m->conflict_override_reason,
                ])->values();

            return [
                'trainer_id' => (int) $first->trainer_id,
                'trainer_name' => $first->trainer_name ?: ('Trainer #' . $first->trainer_id),
                'designation' => $first->designation ?: '-',
                'total_modules' => $group->count(),
                'running_modules' => $runningMods->count(),
                'running_batches' => $runningBatchIds->count(),
                'weekly_sessions' => $weeklySessions,
                'conflict_overrides_count' => $overrides->count(),
                'conflict_overrides' => $overrides,
                'assigned_modules' => $group->map(fn ($m) => [
                    'batchnum' => $m->batchnum,
                    'module_title' => $m->module_title,
                    'status' => $m->module_status,
                ])->values(),
            ];
        })->sortByDesc('running_modules')->values();

        return $this->apiSuccess([
            'setting' => $this->headerSetting(),
            'rows' => $rows,
            'totals' => [
                'trainers' => $rows->count(),
                'total_modules_assigned' => (int) $rows->sum('total_modules'),
                'running_modules' => (int) $rows->sum('running_modules'),
                'conflict_overrides' => (int) $rows->sum('conflict_overrides_count'),
            ],
        ], 'Trainer load report fetched.');
    }
}
