<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Batchs;
use App\Models\Courses;
use App\Models\FeesTransections;
use App\Models\Registration;
use App\Models\Students;
use App\Services\Finance\BankLoanService;
use App\Support\AdminPermissionRegistry;
use App\Traits\ApiResponseTrait;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminDashboardController extends Controller
{
    use ApiResponseTrait;

    private function adminCanAny(?Admin $admin, array $perms): bool
    {
        if (!$admin) {
            return false;
        }
        if ($admin->hasRole(AdminPermissionRegistry::SUPER_ADMIN_ROLE, AdminPermissionRegistry::GUARD)) {
            return true;
        }
        foreach ($perms as $perm) {
            if ($admin->checkPermissionTo($perm, AdminPermissionRegistry::GUARD)) {
                return true;
            }
        }
        return false;
    }

    private function pctDelta(float $current, float $previous): ?float
    {
        if ($previous <= 0.0) {
            return $current > 0 ? 100.0 : 0.0;
        }
        return round((($current - $previous) / $previous) * 100, 1);
    }

    public function index(Request $request): JsonResponse
    {
        /** @var Admin|null $admin */
        $admin = $request->user() instanceof Admin ? $request->user() : null;

        $canStudents = $this->adminCanAny($admin, ['student-list']);
        $canRegistrations = $this->adminCanAny($admin, ['registration-list']);
        $canBatches = $this->adminCanAny($admin, ['batch-list']);
        $canCourses = $this->adminCanAny($admin, ['course-list']);
        $canFinance = $this->adminCanAny($admin, ['fees-list', 'fees-log', 'report-list']);
        $canLoans = $this->adminCanAny($admin, ['bank-loan-list', 'emi-installment-list', 'report-list']);
        $canInvestors = $this->adminCanAny($admin, ['shareholder-list', 'investment-list', 'dividend-withdraw-list', 'report-list']);
        $canCerts = $this->adminCanAny($admin, ['certificate-icbd-list', 'certificate-list', 'document-approve', 'student-list']);
        $canAdmissions = $this->adminCanAny($admin, ['admission-list', 'student-list']);

        $now = Carbon::now('Asia/Dhaka');
        $range = strtolower(trim((string) $request->get('range', '12m')));
        if (!in_array($range, ['12m', '6m', '30d', '7d'], true)) {
            $range = '12m';
        }

        $payload = [
            'permitted_widgets' => [
                'students' => $canStudents,
                'registrations' => $canRegistrations,
                'batches' => $canBatches,
                'courses' => $canCourses,
                'finance' => $canFinance,
                'loans' => $canLoans,
                'investors' => $canInvestors,
                'certificates' => $canCerts,
                'admissions' => $canAdmissions,
            ],
            'range' => $range,
            'generated_at' => $now->toIso8601String(),
        ];

        $pendingApprovals = [
            'total' => 0,
            'fees' => 0,
            'documents' => 0,
            'emis' => 0,
            'admissions' => 0,
        ];

        if ($canStudents || $canRegistrations) {
            $studentsData = [];
            if ($canStudents) {
                $studentsData['total'] = Students::whereNull('deleted_at')->count();
                $studentsData['active'] = Students::where('IsActive', 1)->whereNull('deleted_at')->count();
                $studentsData['irregular'] = Students::where('IsActive', 2)->whereNull('deleted_at')->count();
                $studentsData['complete'] = Students::where('IsActive', 3)->whereNull('deleted_at')->count();
                $studentsData['restricted'] = Students::where('IsActive', 4)->whereNull('deleted_at')->count();
                $studentsData['postponed'] = Students::where('IsActive', 5)->whereNull('deleted_at')->count();
                $studentsData['unset'] = Students::whereNull('IsActive')->whereNull('deleted_at')->count();
                $pendingDocs = (int) \App\Models\StudentDocumentRequest::where('status', 'pending')->count();
                $studentsData['pending_document_requests'] = $pendingDocs;
                $pendingApprovals['documents'] = $pendingDocs;

                // New students this month vs last month + 6-month sparkline
                $thisMonthStart = $now->copy()->startOfMonth()->toDateString();
                $lastMonthStart = $now->copy()->subMonth()->startOfMonth()->toDateString();
                $lastMonthEnd = $now->copy()->subMonth()->endOfMonth()->toDateString();
                $thisMonthNew = (int) DB::table('students')->whereNull('deleted_at')
                    ->whereDate('created_at', '>=', $thisMonthStart)->count();
                $lastMonthNew = (int) DB::table('students')->whereNull('deleted_at')
                    ->whereBetween(DB::raw('DATE(created_at)'), [$lastMonthStart, $lastMonthEnd])->count();
                $studentsData['new_this_month'] = $thisMonthNew;
                $studentsData['new_last_month'] = $lastMonthNew;
                $studentsData['delta_pct'] = $this->pctDelta((float) $thisMonthNew, (float) $lastMonthNew);

                $spark = [];
                for ($i = 5; $i >= 0; $i--) {
                    $mStart = $now->copy()->subMonths($i)->startOfMonth();
                    $mEnd = $now->copy()->subMonths($i)->endOfMonth();
                    $spark[] = [
                        'label' => $mStart->format('M'),
                        'value' => (int) DB::table('students')->whereNull('deleted_at')
                            ->whereBetween(DB::raw('DATE(created_at)'), [$mStart->toDateString(), $mEnd->toDateString()])
                            ->count(),
                    ];
                }
                $studentsData['sparkline'] = $spark;

                // Recent admissions table (real latest students + enrollment/fee summary)
                $page = max(1, (int) $request->get('admissions_page', 1));
                $perPage = max(5, min(20, (int) $request->get('admissions_per_page', 5)));
                $totalRecent = (int) DB::table('students')->whereNull('deleted_at')->count();
                $recentRows = DB::table('students as s')
                    ->leftJoin('courses as c', 'c.id', '=', 's.course_id')
                    ->leftJoin(DB::raw('(
                        SELECT student_id, SUM(CAST(REPLACE(COALESCE(paidamount,"0"),",","") AS DECIMAL(15,2))) AS paid
                        FROM fees_transections
                        WHERE deleted_at IS NULL AND (status = 0 OR status IS NULL)
                        GROUP BY student_id
                    ) fp'), 'fp.student_id', '=', 's.id')
                    ->whereNull('s.deleted_at')
                    ->orderByDesc('s.id')
                    ->offset(($page - 1) * $perPage)
                    ->limit($perPage)
                    ->get([
                        's.id',
                        's.sname',
                        's.phone',
                        's.image',
                        's.course_fee',
                        's.IsActive',
                        's.admission_date',
                        's.created_at',
                        'c.name as course_name',
                        DB::raw('COALESCE(fp.paid, 0) as total_paid'),
                    ]);

                $payload['recent_admissions'] = [
                    'items' => $recentRows->map(function ($r) {
                        $statusMap = [
                            1 => 'Active',
                            2 => 'Irregular',
                            3 => 'Complete',
                            4 => 'Restricted',
                            5 => 'Postponed',
                        ];
                        return [
                            'id' => (int) $r->id,
                            'name' => (string) ($r->sname ?: "Student #{$r->id}"),
                            'phone' => (string) ($r->phone ?? ''),
                            'image' => $r->image ?: null,
                            'course_name' => (string) ($r->course_name ?? 'Course'),
                            'date' => (string) ($r->admission_date ?: substr((string) ($r->created_at ?? ''), 0, 10)),
                            'amount' => (float) ($r->total_paid > 0 ? $r->total_paid : ($r->course_fee ?? 0)),
                            'paid' => (float) $r->total_paid,
                            'course_fee' => (float) ($r->course_fee ?? 0),
                            'status_code' => (int) ($r->IsActive ?? 1),
                            'status' => $statusMap[(int) ($r->IsActive ?? 1)] ?? 'Active',
                        ];
                    })->values(),
                    'meta' => [
                        'current_page' => $page,
                        'per_page' => $perPage,
                        'total' => $totalRecent,
                        'last_page' => max(1, (int) ceil($totalRecent / $perPage)),
                    ],
                ];

                // Top courses grouped by trimmed name (D2: merges duplicate-name tiers visually)
                $topCourses = DB::table('students as s')
                    ->join('courses as c', 'c.id', '=', 's.course_id')
                    ->whereNull('s.deleted_at')
                    ->selectRaw('MIN(c.id) as id, TRIM(c.name) as name, COUNT(*) as cnt')
                    ->groupByRaw('TRIM(c.name)')
                    ->orderByDesc('cnt')
                    ->limit(5)
                    ->get();
                $payload['top_courses'] = $topCourses->map(fn ($r) => [
                    'id' => (int) $r->id,
                    'name' => (string) $r->name,
                    'count' => (int) $r->cnt,
                ])->values();
            }

            if ($canRegistrations) {
                $studentsData['registered'] = Registration::whereNull('deleted_at')->count();
                $unpaidRegStats = DB::selectOne("
                    SELECT COUNT(*) AS cnt, COALESCE(SUM(GREATEST(0, COALESCE(r.balance, 0) - COALESCE(fp.paid, 0))), 0) AS total_due
                    FROM registrations r
                    LEFT JOIN (
                        SELECT student_id, SUM(paidamount) AS paid
                        FROM fees_transections
                        WHERE deleted_at IS NULL AND paymentType != 1 AND (status = 0 OR status IS NULL)
                        GROUP BY student_id
                    ) fp ON fp.student_id = r.student_id
                    WHERE r.deleted_at IS NULL
                      AND COALESCE(r.balance, 0) > COALESCE(fp.paid, 0)
                ");
                $studentsData['unpaid_registrations_count'] = (int) ($unpaidRegStats->cnt ?? 0);
                $studentsData['unpaid_registrations_due'] = (float) ($unpaidRegStats->total_due ?? 0);
            }
            $payload['students'] = $studentsData;
        }

        if ($canAdmissions) {
            $waitingLeads = (int) DB::table('admissions')
                ->whereNull('deleted_at')
                ->where('status', 'waiting')
                ->count();
            $pendingApprovals['admissions'] = $waitingLeads;
        }

        if ($canBatches) {
            $batchSeatRows = DB::table('batchs as b')
                ->leftJoin('courses as c', 'c.id', '=', 'b.course_id')
                ->leftJoin(DB::raw("(SELECT e.batch_id, COUNT(*) as filled FROM student_enrollments e INNER JOIN students s ON s.id = e.student_id WHERE e.deleted_at IS NULL AND s.deleted_at IS NULL AND e.status = 'active' GROUP BY e.batch_id) e"), 'e.batch_id', '=', 'b.id')
                ->whereNull('b.deleted_at')
                ->where('b.IsActive', 1)
                ->orderByDesc(DB::raw('COALESCE(e.filled, 0)'))
                ->limit(6)
                ->get(['b.id', 'b.batchnum', 'c.name as course_name', 'b.totalseat', DB::raw('COALESCE(e.filled, 0) as filled')]);

            $payload['batches'] = [
                'total' => Batchs::whereNull('deleted_at')->count(),
                'running' => Batchs::where('IsActive', 1)->whereNull('deleted_at')->count(),
                'complete' => Batchs::where('IsActive', 3)->whereNull('deleted_at')->count(),
                'pending' => Batchs::where('IsActive', 0)->whereNull('deleted_at')->count(),
                'upcoming' => Batchs::where('IsActive', 2)->whereNull('deleted_at')->count(),
            ];
            $payload['batch_seat_fill'] = $batchSeatRows->map(function ($b) {
                $cap = max(0, (int) ($b->totalseat ?? 0));
                $filled = (int) ($b->filled ?? 0);
                return [
                    'id' => (int) $b->id,
                    'batchnum' => (string) ($b->batchnum ?? "Batch #{$b->id}"),
                    'course_name' => (string) ($b->course_name ?? 'Course'),
                    'filled' => $filled,
                    'capacity' => $cap,
                    'pct' => $cap > 0 ? round(($filled / $cap) * 100) : 0,
                    'over_capacity' => $cap > 0 && $filled > $cap,
                ];
            })->values();
        }

        if ($canCourses) {
            $payload['courses'] = [
                'total' => Courses::whereNull('deleted_at')->count(),
            ];
        }

        if ($canFinance) {
            $year = $now->format('Y');
            $month = $now->format('m');
            $today = $now->toDateString();
            $yesterday = $now->copy()->subDay()->toDateString();

            $totalPayments = (float) FeesTransections::whereNull('deleted_at')
                ->where(function ($q) {
                    $q->where('status', 0)->orWhereNull('status');
                })
                ->where(function ($q) {
                    $q->where('paymentType', 1)->orWhereNull('paymentType');
                })
                ->sum('paidamount');
            // D3: compute payable strictly from active+completed enrollment snapshots (matches Collect Fee + Students + Portal)
            $enrollPayableRow = DB::selectOne("
                SELECT ROUND(COALESCE(SUM(CASE
                    WHEN discount_source = 'campaign' THEN GREATEST(0, COALESCE(course_fee,0) - COALESCE(campaign_discount_amount,0))
                    WHEN discount_source = 'coupon' THEN GREATEST(0, COALESCE(course_fee,0) - COALESCE(coupon_discount_amount,0))
                    ELSE GREATEST(0, COALESCE(course_fee,0) - (COALESCE(course_fee,0) * (COALESCE(discount,0) / 100)))
                END), 0), 2) AS payable
                FROM student_enrollments
                WHERE deleted_at IS NULL AND status IN ('active', 'completed')
            ");
            $payableAmount = (float) ($enrollPayableRow->payable ?? 0);
            $totalDueAmount = round($payableAmount - $totalPayments, 2);
            $paidCurrentMonth = (float) FeesTransections::whereNull('deleted_at')
                ->whereMonth('paiddate', $month)->whereYear('paiddate', $year)->sum('paidamount');

            // Current month earning HO vs Khaserhat split
            $monthSplitRows = DB::select("
                SELECT COALESCE(f.branch_id, CASE WHEN e.branch_id = 2 THEN 3 WHEN s.branch_id = 2 THEN 3 ELSE 1 END) AS eff_branch,
                       COALESCE(SUM(CAST(REPLACE(COALESCE(f.paidamount,'0'),',','') AS DECIMAL(15,2))), 0) AS total
                FROM fees_transections f
                LEFT JOIN student_enrollments e ON e.id = f.enrollment_id
                LEFT JOIN students s ON s.id = f.student_id
                WHERE f.deleted_at IS NULL AND YEAR(f.paiddate) = ? AND MONTH(f.paiddate) = ?
                GROUP BY eff_branch
            ", [$year, $month]);
            $monthHo = 0.0;
            $monthKhaserhat = 0.0;
            foreach ($monthSplitRows as $sr) {
                if ((int) $sr->eff_branch === 3) {
                    $monthKhaserhat += (float) $sr->total;
                } else {
                    $monthHo += (float) $sr->total;
                }
            }

            // Today's collection (HO vs Khaserhat split) + yesterday delta + 14-day sparkline
            $todaySplitRows = DB::select("
                SELECT COALESCE(f.branch_id, CASE WHEN e.branch_id = 2 THEN 3 WHEN s.branch_id = 2 THEN 3 ELSE 1 END) AS eff_branch,
                       COALESCE(SUM(CAST(REPLACE(COALESCE(f.paidamount,'0'),',','') AS DECIMAL(15,2))), 0) AS total
                FROM fees_transections f
                LEFT JOIN student_enrollments e ON e.id = f.enrollment_id
                LEFT JOIN students s ON s.id = f.student_id
                WHERE f.deleted_at IS NULL AND DATE(f.paiddate) = ? AND (f.status = 0 OR f.status IS NULL)
                GROUP BY eff_branch
            ", [$today]);
            $todayHo = 0.0;
            $todayKhaserhat = 0.0;
            foreach ($todaySplitRows as $sr) {
                if ((int) $sr->eff_branch === 3) {
                    $todayKhaserhat += (float) $sr->total;
                } else {
                    $todayHo += (float) $sr->total;
                }
            }
            $todayCollection = $todayHo + $todayKhaserhat;

            $yesterdayCollection = (float) DB::table('fees_transections')
                ->whereNull('deleted_at')
                ->whereDate('paiddate', $yesterday)
                ->where(function ($q) { $q->where('status', 0)->orWhereNull('status'); })
                ->sum(DB::raw('CAST(REPLACE(COALESCE(paidamount,"0"),",","") AS DECIMAL(15,2))'));

            $feeSpark = [];
            for ($i = 13; $i >= 0; $i--) {
                $d = $now->copy()->subDays($i)->toDateString();
                $feeSpark[] = [
                    'label' => $now->copy()->subDays($i)->format('d M'),
                    'value' => (float) DB::table('fees_transections')
                        ->whereNull('deleted_at')
                        ->whereDate('paiddate', $d)
                        ->where(function ($q) { $q->where('status', 0)->orWhereNull('status'); })
                        ->sum(DB::raw('CAST(REPLACE(COALESCE(paidamount,"0"),",","") AS DECIMAL(15,2))')),
                ];
            }

            // Month Income vs Month Expense across all branches + net pill
            $curMonthStart = $now->copy()->startOfMonth()->toDateString();
            $curMonthEnd = $now->copy()->endOfMonth()->toDateString();
            $prevMonthStart = $now->copy()->subMonth()->startOfMonth()->toDateString();
            $prevMonthEnd = $now->copy()->subMonth()->endOfMonth()->toDateString();

            $monthIncome = (float) DB::table('incomes')
                ->whereNull('deleted_at')
                ->whereBetween('invoiceDate', [$curMonthStart, $curMonthEnd])
                ->sum(DB::raw('CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))'));

            $monthExpense = (float) DB::table('expanses')
                ->whereNull('deleted_at')
                ->whereBetween('invoiceDate', [$curMonthStart, $curMonthEnd])
                ->sum(DB::raw('CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))'));

            $prevMonthIncome = (float) DB::table('incomes')
                ->whereNull('deleted_at')
                ->whereBetween('invoiceDate', [$prevMonthStart, $prevMonthEnd])
                ->sum(DB::raw('CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))'));

            $incSpark = [];
            for ($i = 5; $i >= 0; $i--) {
                $ms = $now->copy()->subMonths($i)->startOfMonth();
                $me = $now->copy()->subMonths($i)->endOfMonth();
                $incSpark[] = [
                    'label' => $ms->format('M'),
                    'value' => (float) DB::table('incomes')
                        ->whereNull('deleted_at')
                        ->whereBetween('invoiceDate', [$ms->toDateString(), $me->toDateString()])
                        ->sum(DB::raw('CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))')),
                ];
            }

            // Top 5 due students (active/completed enrollments minus approved course fee payments)
            $topDueRows = DB::select("
                SELECT s.id, s.sname, s.phone,
                       COALESCE(en.payable, 0) AS payable,
                       COALESCE(fp.paid, 0) AS paid,
                       GREATEST(0, COALESCE(en.payable, 0) - COALESCE(fp.paid, 0)) AS due
                FROM students s
                LEFT JOIN (
                    SELECT student_id, ROUND(SUM(CASE
                        WHEN discount_source = 'campaign' THEN GREATEST(0, COALESCE(course_fee,0) - COALESCE(campaign_discount_amount,0))
                        WHEN discount_source = 'coupon' THEN GREATEST(0, COALESCE(course_fee,0) - COALESCE(coupon_discount_amount,0))
                        ELSE GREATEST(0, COALESCE(course_fee,0) - (COALESCE(course_fee,0) * (COALESCE(discount,0) / 100)))
                    END), 2) AS payable
                    FROM student_enrollments
                    WHERE deleted_at IS NULL AND status IN ('active', 'completed')
                    GROUP BY student_id
                ) en ON en.student_id = s.id
                LEFT JOIN (
                    SELECT student_id, SUM(CAST(REPLACE(COALESCE(paidamount,'0'),',','') AS DECIMAL(15,2))) AS paid
                    FROM fees_transections
                    WHERE deleted_at IS NULL AND (status = 0 OR status IS NULL) AND (paymentType = 1 OR paymentType IS NULL)
                    GROUP BY student_id
                ) fp ON fp.student_id = s.id
                WHERE s.deleted_at IS NULL
                HAVING due > 0
                ORDER BY due DESC
                LIMIT 5
            ");
            $topDueStudents = array_map(fn ($r) => [
                'id' => (int) $r->id,
                'name' => (string) ($r->sname ?: "Student #{$r->id}"),
                'phone' => (string) ($r->phone ?? ''),
                'payable' => round((float) $r->payable, 2),
                'paid' => round((float) $r->paid, 2),
                'due' => round((float) $r->due, 2),
            ], $topDueRows);

            $incSpark = [];
            for ($i = 5; $i >= 0; $i--) {
                $ms = $now->copy()->subMonths($i)->startOfMonth();
                $me = $now->copy()->subMonths($i)->endOfMonth();
                $incSpark[] = [
                    'label' => $ms->format('M'),
                    'value' => (float) DB::table('incomes')
                        ->whereNull('deleted_at')
                        ->whereBetween('invoiceDate', [$ms->toDateString(), $me->toDateString()])
                        ->sum(DB::raw('CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))')),
                ];
            }

            $pendingFeesCount = (int) DB::table('fees_transections')
                ->whereNull('deleted_at')->where('status', 1)->count();
            $pendingApprovals['fees'] = $pendingFeesCount;

            // Legacy 12m array for backward compatibility
            $areaChart = [];
            for ($m = 1; $m <= 12; $m++) {
                $mStr = str_pad((string) $m, 2, '0', STR_PAD_LEFT);
                $areaChart[] = (float) FeesTransections::whereNull('deleted_at')
                    ->whereMonth('paiddate', $mStr)->whereYear('paiddate', $year)->sum('paidamount');
            }

            // Dynamic dual-line collection chart based on ?range=12m|6m|30d|7d
            $series = [];
            if ($range === '12m' || $range === '6m') {
                $count = $range === '12m' ? 12 : 6;
                for ($i = $count - 1; $i >= 0; $i--) {
                    $ms = $now->copy()->subMonths($i)->startOfMonth();
                    $me = $now->copy()->subMonths($i)->endOfMonth();
                    $incVal = (float) DB::table('incomes')->whereNull('deleted_at')
                        ->whereBetween('invoiceDate', [$ms->toDateString(), $me->toDateString()])
                        ->sum(DB::raw('CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))'));
                    $feeVal = (float) DB::table('fees_transections')->whereNull('deleted_at')
                        ->whereBetween('paiddate', [$ms->toDateString(), $me->toDateString()])
                        ->where(function ($q) { $q->where('status', 0)->orWhereNull('status'); })
                        ->sum(DB::raw('CAST(REPLACE(COALESCE(paidamount,"0"),",","") AS DECIMAL(15,2))'));
                    $series[] = [
                        'label' => $ms->format('M y'),
                        'income' => round($incVal, 2),
                        'fees' => round($feeVal, 2),
                    ];
                }
            } else {
                $days = $range === '30d' ? 30 : 7;
                for ($i = $days - 1; $i >= 0; $i--) {
                    $d = $now->copy()->subDays($i);
                    $ds = $d->toDateString();
                    $incVal = (float) DB::table('incomes')->whereNull('deleted_at')
                        ->whereDate('invoiceDate', $ds)
                        ->sum(DB::raw('CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))'));
                    $feeVal = (float) DB::table('fees_transections')->whereNull('deleted_at')
                        ->whereDate('paiddate', $ds)
                        ->where(function ($q) { $q->where('status', 0)->orWhereNull('status'); })
                        ->sum(DB::raw('CAST(REPLACE(COALESCE(paidamount,"0"),",","") AS DECIMAL(15,2))'));
                    $series[] = [
                        'label' => $d->format($days === 7 ? 'D d' : 'd M'),
                        'income' => round($incVal, 2),
                        'fees' => round($feeVal, 2),
                    ];
                }
            }

            // Branch share donut (current year real incomes across HO #1, Shop #2, Khaserhat #3)
            $branchRows = DB::table('branches as b')
                ->leftJoin('incomes as i', function ($join) use ($year) {
                    $join->on('i.branch_id', '=', 'b.id')
                        ->whereNull('i.deleted_at')
                        ->whereBetween('i.invoiceDate', ["{$year}-01-01", "{$year}-12-31"]);
                })
                ->whereNull('b.deleted_at')
                ->whereIn('b.id', [1, 2, 3])
                ->groupBy('b.id', 'b.bname')
                ->orderBy('b.id')
                ->selectRaw('b.id, b.bname, COALESCE(SUM(CAST(REPLACE(COALESCE(i.amount,"0"),",","") AS DECIMAL(15,2))), 0) as total')
                ->get();

            $branchTotal = (float) $branchRows->sum('total');
            $branchShare = $branchRows->map(function ($b) use ($branchTotal) {
                $val = round((float) $b->total, 2);
                return [
                    'branch_id' => (int) $b->id,
                    'name' => (string) $b->bname,
                    'value' => $val,
                    'pct' => $branchTotal > 0 ? round(($val / $branchTotal) * 100, 1) : 0.0,
                ];
            })->values();

            $payload['payments'] = [
                'total_paid' => $totalPayments,
                'payable_amount' => $payableAmount,
                'total_due' => $totalDueAmount,
                'current_month_paid' => $paidCurrentMonth,
                'current_month_ho' => round($monthHo, 2),
                'current_month_khaserhat' => round($monthKhaserhat, 2),
                'today_collection' => $todayCollection,
                'today_ho' => round($todayHo, 2),
                'today_khaserhat' => round($todayKhaserhat, 2),
                'yesterday_collection' => $yesterdayCollection,
                'today_delta_pct' => $this->pctDelta($todayCollection, $yesterdayCollection),
                'today_sparkline' => $feeSpark,
                'month_income' => $monthIncome,
                'month_expense' => $monthExpense,
                'month_net' => round($monthIncome - $monthExpense, 2),
                'month_income_label' => $now->format('M Y'),
                'prev_month_income' => $prevMonthIncome,
                'month_income_delta_pct' => $this->pctDelta($monthIncome, $prevMonthIncome),
                'month_income_sparkline' => $incSpark,
                'pending_fees_count' => $pendingFeesCount,
                'top_due_students' => $topDueStudents,
            ];
            $payload['charts'] = [
                'monthly_income' => $areaChart,
                'yearly_earnings_year' => (int) $year,
                'yearly_earnings_series' => array_map(
                    fn ($val, $idx) => [
                        'label' => Carbon::create((int) $year, $idx + 1, 1)->format('M'),
                        'amount' => round((float) $val, 2),
                    ],
                    $areaChart,
                    array_keys($areaChart)
                ),
                'pie_data' => [$totalPayments, $totalDueAmount],
                'collection_series' => $series,
                'branch_share' => $branchShare,
                'branch_share_total' => round($branchTotal, 2),
                'branch_share_year' => (int) $year,
            ];
        }

        if ($canLoans) {
            $loanService = app(BankLoanService::class);
            $loanService->maybeRunLazyGeneration();
            $loanSummary = $loanService->portfolioSummary();
            $payload['loans'] = $loanSummary;
            $pendingApprovals['emis'] = (int) ($loanSummary['pending_approval_count'] ?? 0);

            // EMI due mini-list (overdue + pending_approval + approved unpaid; exclude void/adjusted/zero)
            $upcomingEmis = DB::table('emi_installments as e')
                ->join('bank_loans as l', 'l.id', '=', 'e.bank_loan_id')
                ->whereNull('e.deleted_at')
                ->whereNull('l.deleted_at')
                ->whereIn('e.approval_status', ['pending_approval', 'approved'])
                ->whereNotIn('e.status', ['void', 'adjusted', 'paid'])
                ->where('e.emi_amount', '>', 0)
                ->whereNull('e.paid_at')
                ->orderByDesc('e.emi_amount')
                ->orderBy('e.due_date')
                ->limit(5)
                ->get(['e.id', 'e.bank_loan_id', 'l.bank_name', 'e.billing_month', 'e.due_date', 'e.emi_amount', 'e.approval_status']);
            $payload['emi_due_list'] = $upcomingEmis->map(fn ($e) => [
                'id' => (int) $e->id,
                'loan_id' => (int) $e->bank_loan_id,
                'bank_name' => (string) $e->bank_name,
                'billing_month' => (string) ($e->billing_month ?? ''),
                'due_date' => (string) ($e->due_date ?? ''),
                'amount' => (float) ($e->emi_amount ?? 0),
                'status' => (string) ($e->approval_status ?? 'pending_approval'),
                'is_overdue' => !empty($e->due_date) && $e->due_date < $now->toDateString() && $e->approval_status === 'approved',
            ])->values();
        }

        if ($canInvestors) {
            $curStart = $now->copy()->startOfMonth()->toDateString();
            $curEnd = $now->copy()->endOfMonth()->toDateString();

            $shareholders = DB::table('shareholders')->whereNull('deleted_at')->get(['id', 'name', 'isActive']);
            $invBySh = DB::table('invesments')
                ->whereNull('deleted_at')
                ->groupBy('shareholder_id')
                ->selectRaw('shareholder_id, SUM(CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))) as total')
                ->pluck('total', 'shareholder_id');
            $wdBySh = DB::table('investment_withdraws')
                ->whereNull('deleted_at')
                ->where('status', 'paid')
                ->groupBy('shareholder_id')
                ->selectRaw('shareholder_id, SUM(CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))) as principal, SUM(COALESCE(charge_amount,0)) as charges')
                ->get()
                ->keyBy('shareholder_id');

            $totalInvested = 0.0;
            $totalWithdrawn = 0.0;
            $totalBalance = 0.0;
            foreach ($shareholders as $sh) {
                $inv = (float) ($invBySh[$sh->id] ?? 0);
                $wd = $wdBySh[$sh->id] ?? null;
                $prin = $wd ? (float) $wd->principal : 0.0;
                $chg = $wd ? (float) $wd->charges : 0.0;
                $totalInvested += $inv;
                $totalWithdrawn += $prin;
                // P8 formula: balance never negative (charges exceeding capital adjusted against profit)
                $totalBalance += max(0.0, $inv - $prin - $chg);
            }

            $profitPaidThisMonth = (float) DB::table('dividend_withdraws')
                ->whereNull('deleted_at')
                ->where('status', 'paid')
                ->whereBetween('withdraw_date', [$curStart, $curEnd])
                ->sum(DB::raw('CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))'));

            $profitPendingTotal = (float) DB::table('dividend_withdraws')
                ->whereNull('deleted_at')
                ->whereIn('status', ['pending', 'approved'])
                ->sum(DB::raw('CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))'));
            $profitPendingCount = (int) DB::table('dividend_withdraws')
                ->whereNull('deleted_at')
                ->whereIn('status', ['pending', 'approved'])
                ->count();

            $profitPaidAll = (float) DB::table('dividend_withdraws')
                ->whereNull('deleted_at')
                ->where('status', 'paid')
                ->sum(DB::raw('CAST(REPLACE(COALESCE(amount,"0"),",","") AS DECIMAL(15,2))'));

            $payload['investors'] = [
                'active_count' => $shareholders->where('isActive', 1)->count(),
                'total_count' => $shareholders->count(),
                'total_invested' => round($totalInvested, 2),
                'total_withdrawn' => round($totalWithdrawn, 2),
                'capital_balance' => round($totalBalance, 2),
                'profit_paid_total' => round($profitPaidAll, 2),
                'profit_paid_this_month' => round($profitPaidThisMonth, 2),
                'profit_payable_this_month' => round($profitPendingTotal, 2),
                'profit_pending_count' => $profitPendingCount,
            ];
        }

        if ($canCerts) {
            $icbdCounts = DB::table('certificates_icbd')
                ->whereNull('deleted_at')
                ->selectRaw('is_active, COUNT(*) as cnt')
                ->groupBy('is_active')
                ->pluck('cnt', 'is_active')
                ->all();
            $btebCount = (int) DB::table('certificates')->whereNull('deleted_at')->count();
            $nsdaCount = (int) DB::table('nsda_certificates')->whereNull('deleted_at')->count();
            $payload['certificate_queue'] = [
                'icbd_printing_queue' => (int) ($icbdCounts[3] ?? 0),
                'icbd_waiting' => (int) ($icbdCounts[2] ?? 0),
                'icbd_delivered' => (int) ($icbdCounts[1] ?? 0),
                'icbd_cancelled' => (int) ($icbdCounts[4] ?? 0),
                'bteb_total' => $btebCount,
                'nsda_total' => $nsdaCount,
            ];
        }

        $pendingApprovals['total'] = $pendingApprovals['fees']
            + $pendingApprovals['documents']
            + $pendingApprovals['emis']
            + $pendingApprovals['admissions'];
        $payload['pending_approvals'] = $pendingApprovals;

        // P18: Active Campaigns widget (permitted for campaigns/report/student/finance admins)
        $canCampaigns = $this->adminCanAny($admin, ['campaigns.view', 'campaign-reports.view', 'report-list', 'student-list']);
        $payload['permitted_widgets']['campaigns'] = $canCampaigns;
        if ($canCampaigns) {
            $todayStr = $now->toDateString();
            $nowStr = $now->format('Y-m-d H:i:s');
            $activeCamps = \App\Models\Campaign::whereNull('deleted_at')
                ->where('status', 'active')
                ->where('starts_at', '<=', $nowStr)
                ->where('ends_at', '>', $nowStr)
                ->orderByDesc('priority')
                ->orderBy('ends_at')
                ->limit(5)
                ->get();

            $payload['active_campaigns'] = $activeCamps->map(function ($c) use ($now, $todayStr) {
                $ends = \Carbon\Carbon::parse($c->ends_at, \App\Services\PricingService::TZ);
                $admissionsToday = (int) \App\Models\StudentEnrollment::whereNull('deleted_at')
                    ->where('campaign_id', $c->id)
                    ->where('discount_source', 'campaign')
                    ->whereDate('enrollment_date', $todayStr)
                    ->count();
                $totalAdmissions = (int) \App\Models\StudentEnrollment::whereNull('deleted_at')
                    ->where('campaign_id', $c->id)
                    ->where('discount_source', 'campaign')
                    ->count();
                $discountGiven = round((float) \App\Models\StudentEnrollment::whereNull('deleted_at')
                    ->where('campaign_id', $c->id)
                    ->where('discount_source', 'campaign')
                    ->sum('campaign_discount_amount'), 2);
                return [
                    'id' => (int) $c->id,
                    'name' => $c->name,
                    'discount_badge' => \App\Services\PricingService::formatBadgeLabel((string) $c->discount_type, (float) $c->discount_value),
                    'ends_at_iso' => $ends->toIso8601String(),
                    'ends_in_seconds' => $ends->gt($now) ? $now->diffInSeconds($ends) : 0,
                    'usage_limit' => $c->usage_limit,
                    'used_count' => $totalAdmissions,
                    'admissions_today' => $admissionsToday,
                    'discount_given' => $discountGiven,
                ];
            })->values()->all();
        }

        return $this->apiSuccess($payload, 'Admin dashboard summary fetched.')
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
}
