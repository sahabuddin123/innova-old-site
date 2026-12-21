<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Admin\Finance\FeeTransactionController;
use App\Http\Controllers\Api\V1\Admin\Utility\PrintDataController;
use App\Http\Controllers\BkashController;
use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\BatchRoutine;
use App\Models\Certificate_icbd;
use App\Models\Certificates;
use App\Models\FeesTransections;
use App\Models\PortalMessage;
use App\Models\PortalMessageRead;
use App\Models\QrAttendanceSession;
use App\Models\Registration;
use App\Models\StudentAttendance;
use App\Services\Attendance\AttendanceProcessorService;
use App\Models\StudentDocumentRequest;
use App\Models\StudentExam;
use App\Models\StudentExamResult;
use App\Models\StudentNotice;
use App\Models\Students;
use App\Models\User;
use App\Services\StudentMediaService;
use App\Traits\ApiResponseTrait;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class UserPortalController extends Controller
{
    use ApiResponseTrait;

    public const EXAM_NAME_MAP = [
        '1' => 'JSC',
        '2' => 'JDC',
        '3' => 'SSC',
        '4' => 'Dakhil',
    ];

    public const EXAM_BOARD_MAP = [
        '1' => 'Barisal',
        '2' => 'Chittagong',
        '3' => 'Comilla',
        '4' => 'Dhaka',
        '5' => 'Dinajpur',
        '6' => 'Jessore',
        '7' => 'Mymensingh',
        '8' => 'Rajshahi',
        '9' => 'Sylhet',
        '10' => 'Madrasah',
        '11' => 'Technical',
        '12' => 'DIBS(Dhaka)',
    ];

    public const BATCH_DAYS = [
        1 => ['en' => 'Friday', 'bn' => 'শুক্রবার', 'short' => 'Fri'],
        2 => ['en' => 'Saturday', 'bn' => 'শনিবার', 'short' => 'Sat'],
        3 => ['en' => 'Sunday', 'bn' => 'রবিবার', 'short' => 'Sun'],
        4 => ['en' => 'Monday', 'bn' => 'সোমবার', 'short' => 'Mon'],
        5 => ['en' => 'Tuesday', 'bn' => 'মঙ্গলবার', 'short' => 'Tue'],
        6 => ['en' => 'Wednesday', 'bn' => 'বুধবার', 'short' => 'Wed'],
        7 => ['en' => 'Thursday', 'bn' => 'বৃহস্পতিবার', 'short' => 'Thu'],
    ];

    public static function decodeExamName(mixed $val): string
    {
        $key = trim((string) ($val ?? ''));
        if ($key === '') {
            return '-';
        }
        return self::EXAM_NAME_MAP[$key] ?? $key;
    }

    public static function decodeExamBoard(mixed $val): string
    {
        $key = trim((string) ($val ?? ''));
        if ($key === '') {
            return '-';
        }
        return self::EXAM_BOARD_MAP[$key] ?? $key;
    }

    public static function portalChannelLabel(mixed $channel): string
    {
        $raw = strtolower(trim((string) ($channel ?? '1')));
        if ($raw === '4' || str_contains($raw, 'nagad')) {
            return 'Nagad';
        }
        if ($raw === '2' || str_contains($raw, 'bkash') || str_contains($raw, 'mobile')) {
            return 'bKash';
        }
        if ($raw === '3' || str_contains($raw, 'bank')) {
            return 'Bank Transfer';
        }
        return 'Cash';
    }

    public static function computeRegistrationUnifiedState(?object $reg, float $regDue): array
    {
        if (!$reg) {
            return [
                'code' => 'none',
                'label' => 'Not Registered',
                'label_bn' => 'নিবন্ধিত নয়',
                'badge' => 'secondary',
                'blocks_certificate' => false,
                'has_override' => false,
                'override_reason' => null,
            ];
        }

        $raw = (int) ($reg->IsActive ?? 2);
        $overrideReason = trim((string) ($reg->fee_override_reason ?? ''));
        $hasOverride = $overrideReason !== '';

        if ($raw === 3) {
            return [
                'code' => 'postponed',
                'label' => 'Postponed',
                'label_bn' => 'স্থগিত',
                'badge' => 'secondary',
                'blocks_certificate' => true,
                'has_override' => false,
                'override_reason' => null,
            ];
        }

        if ($raw === 4) {
            return [
                'code' => 'restricted',
                'label' => 'Restricted',
                'label_bn' => 'সীমাবদ্ধ',
                'badge' => 'danger',
                'blocks_certificate' => true,
                'has_override' => false,
                'override_reason' => null,
            ];
        }

        if ($raw === 1 && $regDue <= 0) {
            return [
                'code' => 'approved_paid',
                'label' => 'Approved & Paid',
                'label_bn' => 'অনুমোদিত ও পরিশোধিত',
                'badge' => 'success',
                'blocks_certificate' => false,
                'has_override' => false,
                'override_reason' => null,
            ];
        }

        if ($raw === 1 && $regDue > 0 && $hasOverride) {
            return [
                'code' => 'approved_override',
                'label' => 'Approved (Fee Due — Override)',
                'label_bn' => 'অনুমোদিত (ফি বকেয়া — ওভাররাইড)',
                'badge' => 'info',
                'blocks_certificate' => false,
                'has_override' => true,
                'override_reason' => $overrideReason,
            ];
        }

        if ($raw === 1 && $regDue > 0) {
            return [
                'code' => 'fee_due',
                'label' => 'Fee Due — Payment Pending',
                'label_bn' => 'ফি বকেয়া — পেমেন্ট অপেক্ষমাণ',
                'badge' => 'warning',
                'blocks_certificate' => true,
                'has_override' => false,
                'override_reason' => null,
            ];
        }

        return [
            'code' => 'pending',
            'label' => $regDue > 0 ? 'Pending — Fee Due' : 'Pending Approval',
            'label_bn' => $regDue > 0 ? 'অপেক্ষমাণ — ফি বকেয়া' : 'অনুমোদন অপেক্ষমাণ',
            'badge' => 'warning',
            'blocks_certificate' => true,
            'has_override' => false,
            'override_reason' => null,
        ];
    }

    private function resolveUser(Request $request): ?User
    {
        $user = $request->user();
        if (!$user instanceof User) {
            return null;
        }
        return $user;
    }

    private function rejectIfLockedOrNotUser(Request $request): ?JsonResponse
    {
        $user = $this->resolveUser($request);
        if (!$user) {
            return $this->apiError('Forbidden: student user token required.', 403);
        }
        if ($user->is_locked) {
            $reason = trim((string) ($user->locked_reason ?? ''));
            return $this->apiError(
                'Your student portal account has been locked.' . ($reason !== '' ? ' Reason: ' . $reason : ''),
                403
            );
        }
        return null;
    }

    private function resolveStudent(Request $request): ?Students
    {
        $user = $this->resolveUser($request);
        if (!$user || $user->is_locked) {
            return null;
        }
        return Students::where('user_id', $user->id)->whereNull('deleted_at')->first();
    }

    public static function computeStudentFinancials(Students $student): array
    {
        return (new self())->computeFinancialSummary($student);
    }

    private function computeFinancialSummary(Students $student): array
    {
        // P11 Phase C + P18: per-enrollment fee payable drives portal (campaign/coupon exact taka aware)
        $enrollRows = DB::table('student_enrollments')
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->whereIn('status', ['active', 'completed'])
            ->get(['course_fee', 'discount', 'discount_source', 'campaign_discount_amount', 'coupon_discount_amount']);

        if ($enrollRows->isNotEmpty()) {
            $courseFee = (float) $enrollRows->sum(fn ($r) => (float) ($r->course_fee ?? 0));
            $discountAmt = (float) $enrollRows->sum(fn ($r) => \App\Models\StudentEnrollment::rowDiscountAmount($r));
            $discountPct = $courseFee > 0 ? round(($discountAmt / $courseFee) * 100, 2) : 0.0;
            $coursePayable = max(0.0, round($courseFee - $discountAmt, 2));
        } else {
            $courseFee = (float) ($student->course_fee ?? 0);
            $discountPct = (float) ($student->discount ?? 0);
            $discountAmt = round($courseFee * ($discountPct / 100), 2);
            $basePayable = $courseFee > 0
                ? max(0.0, round($courseFee - $discountAmt, 2))
                : max(0.0, (float) ($student->balance ?? 0));
            // Legacy student_course_enrollments retired (P11 Phase D): reads strictly from student_enrollments
            $coursePayable = $basePayable;
        }

        $courseFees = FeesTransections::where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->where('paymentType', 1)
            ->orderByDesc('id')
            ->get();

        $coursePaid = (float) $courseFees
            ->filter(fn ($f) => (int) ($f->status ?? 0) === 0)
            ->sum('paidamount');
        $courseDue = max(0.0, round($coursePayable - $coursePaid, 2));

        $reg = DB::table('registrations')
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->where(function ($q) {
                $q->whereNull('ExamBoard')->orWhere('ExamBoard', '!=', 'NSDA');
            })
            ->orderByDesc('id')
            ->first();

        $btebRegFees = FeesTransections::where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->where('paymentType', 2)
            ->orderByDesc('id')
            ->get();

        $nsdaRegFees = FeesTransections::where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->where('paymentType', 3)
            ->orderByDesc('id')
            ->get();

        $regFees = FeesTransections::where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->whereIn('paymentType', [2, 3])
            ->orderByDesc('id')
            ->get();

        $btebPaid = (float) $btebRegFees
            ->filter(fn ($f) => (int) ($f->status ?? 0) === 0)
            ->sum('paidamount');
        $btebTotal = $reg ? max(0.0, (float) ($reg->balance ?? 0)) : 0.0;
        $btebDue = max(0.0, round($btebTotal - $btebPaid, 2));

        $nsdaApprovedTotal = (float) DB::table('nsda_registrations')
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->where('status', 1)
            ->sum('reg_fee');
        $nsdaPaid = (float) $nsdaRegFees
            ->filter(fn ($f) => (int) ($f->status ?? 0) === 0)
            ->sum('paidamount');
        $nsdaDue = max(0.0, round($nsdaApprovedTotal - $nsdaPaid, 2));

        $regPaid = round($btebPaid + $nsdaPaid, 2);
        $regTotal = round($btebTotal + $nsdaApprovedTotal, 2);
        $regDue = round($btebDue + $nsdaDue, 2);
        $totalDue = round($courseDue + $regDue, 2);

        $regState = self::computeRegistrationUnifiedState($reg, $btebDue);

        return [
            'course_fee' => $courseFee,
            'discount_pct' => $discountPct,
            'discount_amount' => $discountAmt,
            'course_payable' => $coursePayable,
            'course_paid' => $coursePaid,
            'course_due' => $courseDue,
            'bteb_reg_total' => $btebTotal,
            'bteb_reg_paid' => $btebPaid,
            'bteb_reg_due' => $btebDue,
            'nsda_reg_total' => $nsdaApprovedTotal,
            'nsda_reg_paid' => $nsdaPaid,
            'nsda_reg_due' => $nsdaDue,
            'reg_total' => $regTotal,
            'reg_paid' => $regPaid,
            'reg_due' => $regDue,
            'total_payable' => round($coursePayable + $regTotal, 2),
            'total_paid' => round($coursePaid + $regPaid, 2),
            'total_due' => $totalDue,
            'registration' => $reg,
            'reg_status' => $regState,
            'course_fees' => $courseFees,
            'reg_fees' => $regFees,
        ];
    }

    private function formatFeeRow(FeesTransections $fee): array
    {
        $channelLabel = self::portalChannelLabel($fee->channel);
        $isCash = $channelLabel === 'Cash';
        $rawTrx = trim((string) ($fee->trxID ?? ''));
        $isPending = (int) ($fee->status ?? 0) === 1;

        return [
            'id' => (int) $fee->id,
            'invoice_no' => 'icbd' . $fee->id,
            'student_id' => (int) $fee->student_id,
            'paidamount' => (float) ($fee->paidamount ?? 0),
            'paymentType' => (int) ($fee->paymentType ?? 1),
            'type_label' => FeeTransactionController::typeLabel($fee->paymentType),
            'paiddate' => $fee->paiddate ?: optional($fee->created_at)->format('Y-m-d'),
            'paidremark' => $fee->paidremark,
            'channel' => (int) ($fee->channel ?? 1),
            'channel_label' => $channelLabel,
            'is_cash' => $isCash,
            'trxID' => $rawTrx !== '' ? $rawTrx : null,
            'display_trx_id' => $rawTrx !== '' ? $rawTrx : ($isCash ? '-' : '-'),
            'status' => (int) ($fee->status ?? 0),
            'status_label' => $isPending ? 'Pending' : 'Paid',
            'created_at' => $fee->created_at,
        ];
    }

    private function buildBatchScheduleList(?object $batch): array
    {
        if (!$batch) {
            return [];
        }

        // Prefer structured batch_routines when defined for this batch
        $customSlots = BatchRoutine::with('instructor:id,name,designation')
            ->where('batch_id', (int) $batch->id)
            ->where('is_active', true)
            ->orderBy('day_of_week')
            ->orderBy('id')
            ->get();

        if ($customSlots->isNotEmpty()) {
            return $customSlots->map(function (BatchRoutine $slot) {
                $num = (int) $slot->day_of_week;
                $meta = self::BATCH_DAYS[$num] ?? ['en' => 'Day ' . $num, 'bn' => 'দিন ' . $num, 'short' => 'D' . $num];
                return [
                    'id' => (int) $slot->id,
                    'day_num' => $num,
                    'day_en' => $meta['en'],
                    'day_bn' => $meta['bn'],
                    'day_short' => $meta['short'],
                    'time' => $slot->time_slot,
                    'subject' => $slot->subject,
                    'instructor_name' => $slot->instructor?->name,
                    'room' => $slot->room,
                    'source' => 'routine',
                ];
            })->values()->all();
        }

        // Legacy fallback: batchs.day1..day7 & schedule1..schedule7
        $rows = [];
        foreach (self::BATCH_DAYS as $num => $meta) {
            $dayCol = 'day' . $num;
            $schedCol = 'schedule' . $num;
            $active = (int) ($batch->{$dayCol} ?? 0) === 1;
            $time = trim((string) ($batch->{$schedCol} ?? ''));
            if ($active || $time !== '') {
                $rows[] = [
                    'day_num' => $num,
                    'day_en' => $meta['en'],
                    'day_bn' => $meta['bn'],
                    'day_short' => $meta['short'],
                    'time' => $time !== '' ? $time : 'Scheduled',
                    'subject' => null,
                    'instructor_name' => null,
                    'room' => null,
                    'source' => 'legacy',
                ];
            }
        }
        return $rows;
    }

    private function computeUnreadMessagesCount(Students $student): int
    {
        $enrolledCourseIds = $this->enrolledCourseIds($student);
        $ownedBatchIds = $this->ownedBatchIds($student);

        $adminMsgIds = PortalMessage::whereNull('deleted_at')
            ->where('sender_type', 'admin')
            ->where(function ($q) use ($student, $enrolledCourseIds, $ownedBatchIds) {
                $q->where(function ($sq) use ($student) {
                    $sq->where('target_type', 'student')->where('target_id', $student->id);
                });
                if (!empty($enrolledCourseIds)) {
                    $q->orWhere(function ($cq) use ($enrolledCourseIds) {
                        $cq->where('target_type', 'course')->whereIn('target_id', $enrolledCourseIds);
                    });
                }
                if (!empty($ownedBatchIds)) {
                    $q->orWhere(function ($bq) use ($ownedBatchIds) {
                        $bq->where('target_type', 'batch')->whereIn('target_id', $ownedBatchIds);
                    });
                }
            })
            ->pluck('id')
            ->all();

        if (empty($adminMsgIds)) {
            return 0;
        }

        $readCount = PortalMessageRead::where('student_id', $student->id)
            ->whereIn('message_id', $adminMsgIds)
            ->count();

        return max(0, count($adminMsgIds) - $readCount);
    }

    private function computeAttendanceSummary(Students $student): array
    {
        $rows = StudentAttendance::where('student_id', $student->id)->get(['status']);
        $total = $rows->count();
        $present = $rows->where('status', 'present')->count();
        $late = $rows->where('status', 'late')->count();
        $absent = $rows->where('status', 'absent')->count();
        $pct = $total > 0 ? round((($present + $late) / $total) * 100, 1) : 0.0;

        return [
            'total' => $total,
            'present' => $present,
            'late' => $late,
            'absent' => $absent,
            'percentage' => $pct,
        ];
    }

    private function resolveBatchInstructor(?object $batch, ?object $course = null): ?array
    {
        $teacherId = $batch && !empty($batch->stuff_id)
            ? (int) $batch->stuff_id
            : ($course && !empty($course->Instructor) && ctype_digit((string) $course->Instructor) ? (int) $course->Instructor : 0);

        if ($teacherId <= 0) {
            return null;
        }

        $t = DB::table('teachers')
            ->where('id', $teacherId)
            ->whereNull('deleted_at')
            ->first(['id', 'name', 'designation', 'phone', 'email', 'subject']);
        if (!$t) {
            return null;
        }
        return [
            'id' => (int) $t->id,
            'name' => $t->name,
            'designation' => $t->designation,
            'phone' => $t->phone,
            'subject' => $t->subject,
        ];
    }

    private function enrolledCourseIds(Students $student): array
    {
        // Legacy student_course_enrollments retired (P11 Phase D): reads strictly from student_enrollments
        $ids = DB::table('student_enrollments')
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->whereIn('status', ['active', 'completed'])
            ->pluck('course_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        if (empty($ids) && !empty($student->course_id)) {
            $ids[] = (int) $student->course_id;
        }

        return array_values(array_unique(array_filter($ids)));
    }

    private function ownedBatchIds(Students $student): array
    {
        // Legacy student_course_enrollments retired (P11 Phase D): reads strictly from student_enrollments
        $ids = DB::table('student_enrollments')
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->whereIn('status', ['active', 'completed'])
            ->whereNotNull('batch_id')
            ->pluck('batch_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        if (empty($ids) && !empty($student->batch_id)) {
            $ids[] = (int) $student->batch_id;
        }
        return array_values(array_unique(array_filter($ids)));
    }

    private function getActiveStudentNotices(Students $student): array
    {
        $enrolledCourseIds = $this->enrolledCourseIds($student);
        $ownedBatchIds = $this->ownedBatchIds($student);
        $now = now();

        $notices = StudentNotice::query()
            ->whereNull('deleted_at')
            ->where('is_active', true)
            ->where(function ($q) use ($now) {
                $q->whereNull('published_at')->orWhere('published_at', '<=', $now);
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>=', $now);
            })
            ->where(function ($q) use ($enrolledCourseIds, $ownedBatchIds) {
                $q->where('target_type', 'all');
                if (!empty($enrolledCourseIds)) {
                    $q->orWhere(function ($cq) use ($enrolledCourseIds) {
                        $cq->where('target_type', 'course')->whereIn('target_id', $enrolledCourseIds);
                    });
                }
                if (!empty($ownedBatchIds)) {
                    $q->orWhere(function ($bq) use ($ownedBatchIds) {
                        $bq->where('target_type', 'batch')->whereIn('target_id', $ownedBatchIds);
                    });
                }
            })
            ->orderByRaw("CASE priority WHEN 'urgent' THEN 1 WHEN 'important' THEN 2 ELSE 3 END")
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->limit(20)
            ->get();

        return $notices->map(fn (StudentNotice $n) => [
            'id' => (int) $n->id,
            'title' => $n->title,
            'body' => $n->body,
            'target_type' => $n->target_type,
            'target_id' => $n->target_id,
            'priority' => $n->priority,
            'published_at' => optional($n->published_at ?? $n->created_at)->toIso8601String(),
            'expires_at' => optional($n->expires_at)->toIso8601String(),
        ])->values()->all();
    }

    public function dashboard(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $user = $this->resolveUser($request);
        $student = $this->resolveStudent($request);
        $todayDhaka = Carbon::now('Asia/Dhaka')->toDateString();

        $upcomingSeminars = DB::table('seminors')
            ->whereNull('deleted_at')
            ->where('IsActive', '!=', 0)
            ->whereDate('date', '>=', $todayDhaka)
            ->orderBy('date')
            ->limit(5)
            ->get(['id', 'title', 'date', 'time', 'address', 'type'])
            ->values()
            ->all();

        $latestBlogs = DB::table('blogs')
            ->whereNull('deleted_at')
            ->where('IsActive', '!=', 0)
            ->orderByDesc('id')
            ->limit(4)
            ->get(['id', 'heading', 'writerName', 'postDate', 'views'])
            ->values()
            ->all();

        if (!$student) {
            return $this->apiSuccess([
                'user' => $user,
                'student' => null,
                'course' => null,
                'batch' => null,
                'instructor' => null,
                'schedule_days' => [],
                'financial' => null,
                'recent_fees' => [],
                'upcoming_seminars' => $upcomingSeminars,
                'student_notices' => [],
                'latest_blogs' => $latestBlogs,
                'today_dhaka' => $todayDhaka,
            ], 'User dashboard fetched.');
        }

        $course = $student->course_id
            ? DB::table('courses')->where('id', $student->course_id)->whereNull('deleted_at')
                ->first(['id', 'name', 'courseduration', 'totalmoduls', 'coursefee', 'Discount', 'Instructor'])
            : null;
        $batch = $student->batch_id
            ? DB::table('batchs')->where('id', $student->batch_id)->whereNull('deleted_at')->first()
            : null;
        $instructor = $this->resolveBatchInstructor($batch, $course);
        $scheduleDays = $this->buildBatchScheduleList($batch);

        // Today's classes (Asia/Dhaka day-of-week -> Innova 1=Fri..7=Thu)
        $dhakaNow = Carbon::now('Asia/Dhaka');
        $phpDowToBatch = [5 => 1, 6 => 2, 0 => 3, 1 => 4, 2 => 5, 3 => 6, 4 => 7];
        $todayBatchDay = $phpDowToBatch[(int) $dhakaNow->dayOfWeek] ?? 3;
        $todayClasses = array_values(array_filter($scheduleDays, fn ($d) => (int) ($d['day_num'] ?? 0) === $todayBatchDay));

        $fin = $this->computeFinancialSummary($student);
        $allFees = $fin['course_fees']->merge($fin['reg_fees'])->sortByDesc('id')->take(5)->values();
        $recentFees = $allFees->map(fn (FeesTransections $f) => $this->formatFeeRow($f))->all();
        $notices = $this->getActiveStudentNotices($student);
        $unreadMessages = $this->computeUnreadMessagesCount($student);
        $attendanceSummary = $this->computeAttendanceSummary($student);

        return $this->apiSuccess([
            'user' => $user,
            'student' => $student,
            'course' => $course,
            'batch' => $batch ? [
                'id' => (int) $batch->id,
                'batchnum' => $batch->batchnum,
                'startdate' => $batch->startdate,
                'enddate' => $batch->enddate,
                'IsActive' => (int) ($batch->IsActive ?? 1),
            ] : null,
            'instructor' => $instructor,
            'schedule_days' => $scheduleDays,
            'today_classes' => $todayClasses,
            'today_day_num' => $todayBatchDay,
            'attendance_summary' => $attendanceSummary,
            'unread_messages_count' => $unreadMessages,
            'financial' => [
                'course_fee' => $fin['course_fee'],
                'discount_pct' => $fin['discount_pct'],
                'discount_amount' => $fin['discount_amount'],
                'course_payable' => $fin['course_payable'],
                'course_paid' => $fin['course_paid'],
                'course_due' => $fin['course_due'],
                'reg_total' => $fin['reg_total'],
                'reg_paid' => $fin['reg_paid'],
                'reg_due' => $fin['reg_due'],
                'total_payable' => $fin['total_payable'],
                'total_paid' => $fin['total_paid'],
                'total_due' => $fin['total_due'],
                'reg_status' => $fin['reg_status'],
            ],
            'recent_fees' => $recentFees,
            'upcoming_seminars' => $upcomingSeminars,
            'student_notices' => $notices,
            'latest_blogs' => $latestBlogs,
            'today_dhaka' => $todayDhaka,
        ], 'User dashboard fetched.');
    }

    public function profile(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $user = $this->resolveUser($request);
        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $course = $student->course_id
            ? DB::table('courses')->where('id', $student->course_id)->whereNull('deleted_at')
                ->first(['id', 'name', 'courseduration', 'totalmoduls', 'coursefee', 'Discount', 'Instructor'])
            : null;
        $batch = $student->batch_id
            ? DB::table('batchs')->where('id', $student->batch_id)->whereNull('deleted_at')->first()
            : null;
        $instructor = $this->resolveBatchInstructor($batch, $course);
        $fin = $this->computeFinancialSummary($student);

        // Return ONLY this student's own course & batch (never dump all 65 batches / 31 courses)
        return $this->apiSuccess([
            'user' => [
                'id' => (int) $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'must_change_password' => (bool) ($user->must_change_password ?? false),
            ],
            'student' => $student,
            'course' => $course,
            'batch' => $batch ? [
                'id' => (int) $batch->id,
                'batchnum' => $batch->batchnum,
                'startdate' => $batch->startdate,
                'enddate' => $batch->enddate,
                'schedule_days' => $this->buildBatchScheduleList($batch),
            ] : null,
            'instructor' => $instructor,
            'financial' => [
                'course_payable' => $fin['course_payable'],
                'course_paid' => $fin['course_paid'],
                'course_due' => $fin['course_due'],
                'reg_total' => $fin['reg_total'],
                'reg_paid' => $fin['reg_paid'],
                'reg_due' => $fin['reg_due'],
                'total_due' => $fin['total_due'],
            ],
        ], 'Student profile fetched.');
    }

    public function updateProfile(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $validated = $request->validate([
            'phone' => ['required', 'string', 'max:30', 'regex:/^(?:\+?88)?01[3-9]\d{8}$/'],
            'address' => 'nullable|string|max:500',
            'g_phone' => ['nullable', 'string', 'max:30', 'regex:/^(?:\+?88)?01[3-9]\d{8}$/'],
            'photo' => 'nullable|file|max:5120',
        ], [
            'phone.regex' => 'Phone must be a valid 11-digit Bangladesh mobile number (starting with 01).',
            'g_phone.regex' => 'Guardian phone must be a valid 11-digit Bangladesh mobile number (starting with 01).',
        ]);

        // Only allow editing safe personal contact fields + photo (never student_id/balance/status/approvals)
        $student->phone = trim($validated['phone']);
        if (array_key_exists('address', $validated)) {
            $student->address = trim(strip_tags((string) ($validated['address'] ?? '')));
        }
        if (array_key_exists('g_phone', $validated) && trim((string) ($validated['g_phone'] ?? '')) !== '') {
            $student->g_phone = trim((string) $validated['g_phone']);
        }

        if ($request->hasFile('photo')) {
            $oldRaw = (string) $student->getRawOriginal('image');
            $student->image = StudentMediaService::storePrivateStudentPhoto($request->file('photo'), $oldRaw, 'photo');
        }

        $student->save();

        return $this->apiSuccess([
            'student' => $student->fresh(),
        ], 'Profile updated successfully.');
    }

    public function ownPhoto(Request $request): BinaryFileResponse|JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $absPath = StudentMediaService::resolveStudentPhotoPath((string) $student->getRawOriginal('image'));
        if (!$absPath) {
            return $this->apiError('Student photo not found.', 404);
        }

        $mime = @mime_content_type($absPath) ?: 'image/jpeg';
        return response()->file($absPath, [
            'Content-Type' => $mime,
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function paymentHistory(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $fin = $this->computeFinancialSummary($student);
        $batch = $student->batch_id
            ? DB::table('batchs')->where('id', $student->batch_id)->whereNull('deleted_at')->first(['id', 'batchnum', 'startdate', 'enddate'])
            : null;

        return $this->apiSuccess([
            'student' => $student,
            'fees' => $fin['course_fees']->map(fn (FeesTransections $f) => $this->formatFeeRow($f))->values(),
            'course_fee' => $fin['course_fee'],
            'discount_pct' => $fin['discount_pct'],
            'discount_amount' => $fin['discount_amount'],
            'payable' => $fin['course_payable'],
            'paid' => $fin['course_paid'],
            'due_amount' => $fin['course_due'],
            'registration' => $fin['registration'],
            'reg_status' => $fin['reg_status'],
            'reg_fees' => $fin['reg_fees']->map(fn (FeesTransections $f) => $this->formatFeeRow($f))->values(),
            'reg_total' => $fin['reg_total'],
            'reg_paid' => $fin['reg_paid'],
            'reg_due_amount' => $fin['reg_due'],
            'total_payable' => $fin['total_payable'],
            'total_paid' => $fin['total_paid'],
            'total_due' => $fin['total_due'],
            'schedule_reference' => [
                'admission_date' => $student->admission_date,
                'batch_start_date' => $batch?->startdate,
                'batch_end_date' => $batch?->enddate,
            ],
        ], 'Payment history fetched.');
    }

    public function feePayslip(Request $request, int|string $id, PrintDataController $printCtrl): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        // Strict session-scoped ownership check (IDOR protection)
        $fee = FeesTransections::whereNull('deleted_at')
            ->where('id', $id)
            ->where('student_id', $student->id)
            ->first();

        if (!$fee) {
            return $this->apiError('Fee transaction not found.', 404);
        }

        $ctx = $printCtrl->buildPortalPayslipContext($fee);
        return $this->apiSuccess($ctx, 'Student payslip data fetched.');
    }

    public function feePayslipDownload(Request $request, int|string $id, PrintDataController $printCtrl): Response|JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $fee = FeesTransections::whereNull('deleted_at')
            ->where('id', $id)
            ->where('student_id', $student->id)
            ->first();

        if (!$fee) {
            return $this->apiError('Fee transaction not found.', 404);
        }

        $ctx = $printCtrl->buildPortalPayslipContext($fee);
        return $printCtrl->renderPayslipPdfResponse($ctx, (int) $fee->id);
    }

    public function registrationCreate(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $user = $this->resolveUser($request);
        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $fin = $this->computeFinancialSummary($student);
        $sessionsMap = DB::table('sessions')->whereNull('deleted_at')->pluck('sessionName', 'id')->all();

        $registrations = DB::table('registrations')
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->where(function ($q) {
                $q->whereNull('ExamBoard')->orWhere('ExamBoard', '!=', 'NSDA');
            })
            ->orderByDesc('id')
            ->get()
            ->map(function ($r) use ($fin, $sessionsMap) {
                $arr = (array) $r;
                $isLatest = $fin['registration'] && (int) $fin['registration']->id === (int) $r->id;
                $regDue = $isLatest ? $fin['bteb_reg_due'] : max(0.0, (float) ($r->balance ?? 0) - $fin['bteb_reg_paid']);
                $arr['authority'] = 'BTEB';
                $arr['exam_name_label'] = self::decodeExamName($r->ExamName ?? '');
                $arr['exam_board_label'] = self::decodeExamBoard($r->ExamBoard ?? '');
                $arr['session_name'] = $sessionsMap[$r->session_id] ?? null;
                $arr['reg_due'] = $regDue;
                $arr['unified_status'] = self::computeRegistrationUnifiedState($r, $regDue);
                return $arr;
            })
            ->values();

        $nsdaCoursesMap = DB::table('courses')
            ->whereNull('deleted_at')
            ->whereIn('id', \App\Models\NsdaRegistration::LEVEL_COURSE_IDS)
            ->orderBy('id')
            ->get(['id', 'name', 'courseduration'])
            ->map(function ($c) {
                return [
                    'id' => (int) $c->id,
                    'name' => $c->name,
                    'level' => \App\Models\NsdaRegistration::extractLevel($c->name),
                    'courseduration' => $c->courseduration,
                ];
            })
            ->values();

        $courseNameById = DB::table('courses')->pluck('name', 'id')->all();
        $batchNameById = DB::table('batchs')->pluck('batchnum', 'id')->all();
        $nsdaCertsByReg = DB::table('nsda_certificates')
            ->whereNull('deleted_at')
            ->where('student_id', $student->id)
            ->get()
            ->keyBy('nsda_registration_id');

        $nsdaDefaultFee = \App\Models\NsdaRegistration::defaultFee();
        $btebDefaultFee = (float) (\App\Models\Setting::where('key', 'bteb_reg_fee_default')->value('value') ?: 1500);

        $nsdaRegistrations = DB::table('nsda_registrations')
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->orderByDesc('id')
            ->get()
            ->map(function ($nr) use ($courseNameById, $batchNameById, $fin, $nsdaDefaultFee, $nsdaCertsByReg) {
                $arr = (array) $nr;
                $cName = $nr->course_id ? ($courseNameById[$nr->course_id] ?? null) : null;
                $assignedFee = $nr->reg_fee !== null ? (float) $nr->reg_fee : null;
                $cert = $nsdaCertsByReg->get($nr->id);
                $arr['authority'] = 'NSDA';
                $arr['course_name'] = $cName;
                $arr['level'] = \App\Models\NsdaRegistration::extractLevel($cName);
                $arr['batch_name'] = $nr->batch_id ? ($batchNameById[$nr->batch_id] ?? null) : null;
                $arr['default_fee'] = $nsdaDefaultFee;
                $arr['reg_paid'] = $fin['nsda_reg_paid'];
                $arr['reg_due'] = $assignedFee !== null ? max(0.0, round($assignedFee - $fin['nsda_reg_paid'], 2)) : 0.0;
                $arr['status_label'] = match ((int) ($nr->status ?? 2)) {
                    1 => 'Approved',
                    3 => 'Rejected',
                    default => 'Pending',
                };
                $arr['certificate_no'] = $cert?->certificate_no;
                $arr['certificate_status'] = $cert ? (int) $cert->is_active : null;
                return $arr;
            })
            ->values();

        // Only Running/Upcoming batches, deduplicated by batchnum
        $activeBatches = DB::table('batchs')
            ->whereNull('deleted_at')
            ->whereIn('IsActive', [1, 2])
            ->orderByDesc('id')
            ->get(['id', 'batchnum', 'startdate', 'enddate', 'IsActive'])
            ->unique(fn ($b) => strtoupper(trim((string) ($b->batchnum ?? ''))))
            ->values();

        $genderMap = [1 => 'Male', 2 => 'Female', 3 => 'Other'];
        $religionMap = [1 => 'Islam', 2 => 'Hindu', 3 => 'Buddhist', 4 => 'Christian'];

        return $this->apiSuccess([
            'student' => $student,
            'prefill' => [
                'trainee_name_en' => (string) ($student->sname ?? ''),
                'contact_number' => (string) ($student->phone ?? ''),
                'email' => (string) ($user->email ?? ''),
                'dob' => $student->dob && $student->dob !== '0000-00-00' ? substr((string) $student->dob, 0, 10) : '',
                'sex' => $genderMap[(int) ($student->gender ?? 1)] ?? 'Male',
                'religion' => $religionMap[(int) ($student->religion ?? 1)] ?? 'Islam',
                'identification_no' => (string) ($student->nid ?? ''),
                'father_name_en' => (string) ($student->f_name ?? ''),
                'mother_name_en' => (string) ($student->m_name ?? ''),
                'emergency_contact' => (string) ($student->g_phone ?? $student->f_phone ?? ''),
                'perm_address' => (string) ($student->address ?? ''),
                'batch_id' => $student->batch_id ? (string) $student->batch_id : '',
            ],
            'sessions' => DB::table('sessions')->whereNull('deleted_at')->where('IsActive', 1)->get(['id', 'sessionName']),
            'batches' => $activeBatches,
            'nsda_courses' => $nsdaCoursesMap,
            'nsda_reg_fee_default' => $nsdaDefaultFee,
            'bteb_reg_fee_default' => $btebDefaultFee,
            'registrations' => $registrations,
            'nsda_registrations' => $nsdaRegistrations,
            'reg_summary' => [
                'reg_total' => $fin['reg_total'],
                'reg_paid' => $fin['reg_paid'],
                'reg_due' => $fin['reg_due'],
                'reg_status' => $fin['reg_status'],
            ],
        ], 'Registration form metadata fetched.');
    }

    public function registrationStore(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $regType = $request->input('reg_type', 'BTEB');

        if ($regType === 'NSDA') {
            $validated = $request->validate([
                'course_id' => ['required', 'integer', \Illuminate\Validation\Rule::in(\App\Models\NsdaRegistration::LEVEL_COURSE_IDS)],
                'enrollment_date' => 'required|date',
                'batch_id' => 'nullable|integer|exists:batchs,id',
                'trainee_name_en' => 'required|string|max:150',
                'trainee_name_bn' => 'required|string|max:150',
                'dob' => 'required|date',
                'identification_type' => 'required|string|max:50',
                'identification_no' => 'nullable|string|max:100',
                'sex' => 'required|string|max:20',
                'pwd' => 'required|string|max:10',
                'contact_number' => 'required|string|max:30',
                'email' => 'nullable|email|max:150',
                'photo_file' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:3072',
                'nid_file' => 'nullable|file|mimes:jpg,jpeg,png,webp,pdf|max:3072',
                'signature_file' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:3072',
                'perm_division' => 'required|string|max:100',
                'perm_district' => 'required|string|max:100',
                'perm_upazila' => 'required|string|max:100',
                'perm_address' => 'required|string|max:500',
                'area_type' => 'required|string|max:30',
                'pres_division' => 'required|string|max:100',
                'pres_district' => 'required|string|max:100',
                'pres_upazila' => 'required|string|max:100',
                'pres_address' => 'required|string|max:500',
                'religion' => 'required|string|max:50',
                'ethnicity' => 'required|string|max:50',
                'education' => 'required|string|max:100',
                'marital_status' => 'required|string|max:50',
                'father_name_en' => 'required|string|max:150',
                'father_name_bn' => 'required|string|max:150',
                'mother_name_en' => 'required|string|max:150',
                'mother_name_bn' => 'required|string|max:150',
                'emergency_contact' => 'nullable|string|max:30',
                'household_members' => 'nullable|integer|min:1',
                'income_source' => 'nullable|string|max:150',
                'monthly_household_income' => 'nullable|numeric|min:0',
                'income_per_person_day' => 'nullable|numeric|min:0',
                'has_bank_account' => 'nullable|string|max:10',
                'past_skills_training' => 'required|string|max:10',
                'employment_status_before' => 'required|string|max:80',
                'monthly_cash_income' => 'required|numeric|min:0',
                'referral_source' => 'nullable|string|max:100',
            ]);

            $photoPath = $request->hasFile('photo_file')
                ? StudentMediaService::storePrivateNsdaFile($request->file('photo_file'), 'nsda', false, 'photo', 3145728, 'photo_file')
                : null;
            $nidPath = $request->hasFile('nid_file')
                ? StudentMediaService::storePrivateNsdaFile($request->file('nid_file'), 'nsda', true, 'nid', 3145728, 'nid_file')
                : null;
            $sigPath = $request->hasFile('signature_file')
                ? StudentMediaService::storePrivateNsdaFile($request->file('signature_file'), 'nsda', false, 'sig', 3145728, 'signature_file')
                : null;

            $nsdaId = DB::table('nsda_registrations')->insertGetId([
                'student_id' => $student->id,
                'course_id' => (int) $validated['course_id'],
                'batch_id' => !empty($validated['batch_id']) ? (int) $validated['batch_id'] : $student->batch_id,
                'enrollment_date' => $validated['enrollment_date'],
                'trainee_name_en' => trim(strip_tags($validated['trainee_name_en'])),
                'trainee_name_bn' => trim(strip_tags($validated['trainee_name_bn'])),
                'dob' => $validated['dob'],
                'identification_type' => $validated['identification_type'],
                'identification_no' => $validated['identification_no'] ?? null,
                'sex' => $validated['sex'],
                'pwd' => $validated['pwd'],
                'contact_number' => trim($validated['contact_number']),
                'email' => $validated['email'] ?? null,
                'photo_path' => $photoPath,
                'nid_file_path' => $nidPath,
                'signature_path' => $sigPath,
                'perm_division' => trim(strip_tags($validated['perm_division'])),
                'perm_district' => trim(strip_tags($validated['perm_district'])),
                'perm_upazila' => trim(strip_tags($validated['perm_upazila'])),
                'perm_address' => trim(strip_tags($validated['perm_address'])),
                'area_type' => $validated['area_type'],
                'pres_division' => trim(strip_tags($validated['pres_division'])),
                'pres_district' => trim(strip_tags($validated['pres_district'])),
                'pres_upazila' => trim(strip_tags($validated['pres_upazila'])),
                'pres_address' => trim(strip_tags($validated['pres_address'])),
                'religion' => $validated['religion'],
                'ethnicity' => $validated['ethnicity'],
                'education' => $validated['education'],
                'marital_status' => $validated['marital_status'],
                'father_name_en' => trim(strip_tags($validated['father_name_en'])),
                'father_name_bn' => trim(strip_tags($validated['father_name_bn'])),
                'mother_name_en' => trim(strip_tags($validated['mother_name_en'])),
                'mother_name_bn' => trim(strip_tags($validated['mother_name_bn'])),
                'emergency_contact' => $validated['emergency_contact'] ?? null,
                'household_members' => $validated['household_members'] ?? null,
                'income_source' => $validated['income_source'] ?? null,
                'monthly_household_income' => $validated['monthly_household_income'] ?? null,
                'income_per_person_day' => $validated['income_per_person_day'] ?? null,
                'has_bank_account' => $validated['has_bank_account'] ?? null,
                'past_skills_training' => $validated['past_skills_training'],
                'employment_status_before' => $validated['employment_status_before'],
                'monthly_cash_income' => $validated['monthly_cash_income'],
                'referral_source' => $validated['referral_source'] ?? null,
                'status' => 2,
                'reg_fee' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            // P9: No dual-write to BTEB registrations table — NSDA lives strictly in nsda_registrations
            $student->update(['IsRegister' => 2]);

            return $this->apiSuccess(DB::table('nsda_registrations')->find($nsdaId), 'NSDA Trainee registration submitted successfully.', 201);
        }

        $validated = $request->validate([
            'reg_type' => 'nullable|in:BTEB,NSDA',
            'session_id' => 'required|integer|exists:sessions,id',
            'ExamName' => 'required|string|max:150',
            'ExamBoard' => 'required|string|max:150',
            'ExamSession' => 'required|string|max:100',
            'ExamRoll' => 'required|string|max:100',
            'ExamReg' => 'required|string|max:100',
            'PassYear' => 'required|string|max:20',
            'Result' => 'nullable|string|max:50',
            'regDate' => 'required|date',
        ]);

        $registration = new Registration();
        $registration->student_id = $student->id;
        $registration->session_id = (int) $validated['session_id'];
        $registration->ExamName = trim(strip_tags($validated['ExamName']));
        $registration->ExamBoard = trim(strip_tags($validated['ExamBoard']));
        $registration->ExamSession = trim(strip_tags($validated['ExamSession']));
        $registration->ExamRoll = trim(strip_tags($validated['ExamRoll']));
        $registration->ExamReg = trim(strip_tags($validated['ExamReg']));
        $registration->PassYear = trim(strip_tags($validated['PassYear']));
        $registration->Result = isset($validated['Result']) ? trim(strip_tags($validated['Result'])) : null;
        $btebDefaultFee = (string) (\App\Models\Setting::where('key', 'bteb_reg_fee_default')->value('value') ?: '1500');
        $registration->balance = $btebDefaultFee;
        $registration->IsActive = '2';
        $registration->regDate = $validated['regDate'];
        $registration->save();

        $student->update(['IsRegister' => 2]);

        return $this->apiSuccess($registration, 'BTEB registration submitted successfully.', 201);
    }

    /**
     * Disabled: students may not self-record approved fee transactions.
     */
    public function payFee(Request $request): JsonResponse
    {
        return $this->apiError(
            'Direct self-payment recording is disabled. Please pay via bKash checkout or at the institute office.',
            403
        );
    }

    public function regPayment(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $fin = $this->computeFinancialSummary($student);
        if (!$fin['registration']) {
            return $this->apiError('Registration record not found.', 404);
        }

        return $this->apiSuccess([
            'student' => $student,
            'registration' => $fin['registration'],
            'reg_status' => $fin['reg_status'],
            'fees' => $fin['reg_fees']->map(fn (FeesTransections $f) => $this->formatFeeRow($f))->values(),
            'paid' => $fin['reg_paid'],
            'due_amount' => $fin['reg_due'],
        ], 'Registration payment details fetched.');
    }

    public function bkashCreate(Request $request, BkashController $bkash): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $type = (int) $request->input('payment_type', 1);
        $fin = $this->computeFinancialSummary($student);
        $dueAmount = $type === 1 ? $fin['course_due'] : $fin['reg_due'];

        if ($dueAmount <= 0) {
            return $this->apiError('No due amount available for payment.', 422);
        }

        if (!$bkash->isConfigured()) {
            return $this->apiError('Online bKash checkout is temporarily unavailable. Please pay at the institute office.', 422);
        }

        try {
            session([
                'student_id' => $student->id,
                'due_amount' => $dueAmount,
                'payment_type' => $type,
            ]);

            $rawResponse = $bkash->create($request);
            $parsed = json_decode((string) $rawResponse, true);
            if (!is_array($parsed) || empty($parsed['paymentID'])) {
                return $this->apiError('Unable to initiate bKash payment right now. Please try again later.', 422);
            }

            Cache::put('bkash_ctx_' . $parsed['paymentID'], [
                'token' => session('bkash_token'),
                'student_id' => (int) $student->id,
                'user_id' => (int) $request->user()->id,
                'payment_type' => $type,
            ], now()->addMinutes(20));

            return $this->apiSuccess($parsed, 'bKash payment created.');
        } catch (\Throwable $e) {
            return $this->apiError('Unable to connect to bKash gateway. Please try again later.', 422);
        }
    }

    public function bkashExecute(Request $request, BkashController $bkash): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $paymentID = trim((string) $request->input('paymentID', ''));
        if ($paymentID === '') {
            return $this->apiError('paymentID is required.', 422);
        }

        // Strict session-scoped check: reject foreign or missing paymentID context (IDOR fix)
        $ctx = Cache::get('bkash_ctx_' . $paymentID);
        if (!is_array($ctx) || (int) ($ctx['student_id'] ?? 0) !== (int) $student->id) {
            return $this->apiError('Forbidden: payment session does not belong to your account or has expired.', 403);
        }

        try {
            if (!empty($ctx['token'])) {
                session(['bkash_token' => $ctx['token'], 'paymentID' => $paymentID]);
            } else {
                session(['paymentID' => $paymentID]);
            }

            $rawResponse = $bkash->execute();
            $parsed = json_decode((string) $rawResponse, true);

            if (is_array($parsed) && !empty($parsed['trxID'])) {
                $exists = FeesTransections::where('trxID', $parsed['trxID'])->whereNull('deleted_at')->exists();
                if (!$exists) {
                    $syncService = app(\App\Services\FeeIncomeSyncService::class);
                    $resolvedEnrollmentId = \App\Models\StudentEnrollment::resolveForRecord((int) $student->id);
                    $mappedBranchId = $syncService->defaultBranchForStudent((int) $student->id, $resolvedEnrollmentId);
                    $fee = new FeesTransections();
                    $fee->forceFill([
                        'user_id' => $request->user()->id,
                        'student_id' => $student->id,
                        'enrollment_id' => $resolvedEnrollmentId,
                        'branch_id' => $mappedBranchId,
                        'paidamount' => (float) ($parsed['amount'] ?? 0),
                        'paymentType' => (int) ($ctx['payment_type'] ?? 1),
                        'paiddate' => now()->toDateString(),
                        'paidremark' => 'bKash Checkout',
                        'channel' => 2,
                        'trxID' => $parsed['trxID'],
                        'paymentID' => $parsed['paymentID'] ?? $paymentID,
                        'status' => 0,
                    ])->save();
                    $syncService->syncFee($fee, (int) $request->user()->id);
                }
                Cache::forget('bkash_ctx_' . $paymentID);

                return $this->apiSuccess([
                    'trxID' => $parsed['trxID'],
                    'amount' => $parsed['amount'] ?? null,
                    'status' => 'Completed',
                ], 'bKash payment completed.');
            }

            return $this->apiError('bKash payment could not be completed. Please verify your balance and try again.', 422);
        } catch (\Throwable $e) {
            return $this->apiError('bKash execution failed. Please try again later.', 422);
        }
    }

    public function bkashSearchTransaction(Request $request, BkashController $bkash): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $validated = $request->validate([
            'trxID' => 'required|alpha_num|max:50',
        ]);
        $trxId = trim($validated['trxID']);

        // 1. Check this student's own recorded transactions first (strictly session-scoped)
        $local = FeesTransections::where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->where('trxID', $trxId)
            ->first();

        if ($local) {
            return $this->apiSuccess([
                'found' => true,
                'source' => 'portal',
                'trx_id' => $local->trxID,
                'invoice_no' => 'icbd' . $local->id,
                'amount' => (float) $local->paidamount,
                'currency' => 'BDT',
                'status' => (int) ($local->status ?? 0) === 1 ? 'Pending Verification' : 'Completed',
                'date' => $local->paiddate ?: optional($local->created_at)->format('Y-m-d'),
                'channel' => self::portalChannelLabel($local->channel),
                'fee_type' => FeeTransactionController::typeLabel($local->paymentType),
            ], 'Transaction found in your payment history.');
        }

        // 2. Fallback to bKash API if credentials exist, sanitizing error fields
        if (!$bkash->hasCredentials()) {
            return $this->apiError('Transaction not found — please check the TrxID and try again.', 404);
        }

        try {
            $token = $bkash->grant();
            session(['bkash_token' => $token]);
            $raw = $bkash->curlWithoutBody('/checkout/payment/search/' . urlencode($trxId), $bkash->authHeaders(), 'GET');
            $parsed = json_decode((string) $raw, true);

            if (!is_array($parsed) || !empty($parsed['errorCode']) || !empty($parsed['errorMessage']) || empty($parsed['trxID'])) {
                return $this->apiError('Transaction not found — please check the TrxID and try again.', 404);
            }

            return $this->apiSuccess([
                'found' => true,
                'source' => 'bkash',
                'trx_id' => (string) $parsed['trxID'],
                'amount' => isset($parsed['amount']) ? (float) $parsed['amount'] : null,
                'currency' => (string) ($parsed['currency'] ?? 'BDT'),
                'status' => (string) ($parsed['transactionStatus'] ?? 'Completed'),
                'date' => (string) ($parsed['completedTime'] ?? $parsed['initiationTime'] ?? '-'),
                'channel' => 'bKash',
            ], 'bKash transaction verified.');
        } catch (\Throwable $e) {
            return $this->apiError('Transaction not found — please check the TrxID and try again.', 404);
        }
    }

    public function nagadCreate(Request $request, \App\Services\NagadService $nagad): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        if (!$nagad->isApiConfigured()) {
            return $this->apiError('Online Nagad checkout is not configured yet.', 422);
        }

        $type = (int) $request->input('payment_type', 1);
        $fin = $this->computeFinancialSummary($student);
        $dueAmount = $type === 1 ? $fin['course_due'] : $fin['reg_due'];

        if ($dueAmount <= 0) {
            return $this->apiError('No due amount available for payment.', 422);
        }

        $orderId = 'ICBD' . $student->id . 'T' . time() . random_int(10, 99);
        $callbackUrl = url('/api/v1/nagad/callback');

        try {
            $init = $nagad->createCheckout($orderId, (float) $dueAmount, $callbackUrl, (string) $request->ip());

            Cache::put('nagad_ctx_' . $orderId, [
                'student_id' => (int) $student->id,
                'user_id' => (int) $request->user()->id,
                'payment_type' => $type,
                'amount' => (float) $dueAmount,
                'payment_ref_id' => $init['paymentRefId'],
            ], now()->addMinutes(25));

            return $this->apiSuccess($init, 'Nagad payment initiated.');
        } catch (\Throwable $e) {
            return $this->apiError('Unable to initiate Nagad payment right now. Please try again later.', 422);
        }
    }

    public function nagadSubmitManual(Request $request, \App\Services\NagadService $nagad): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        if (!$nagad->isManualConfigured()) {
            return $this->apiError('Nagad manual payment is currently disabled.', 422);
        }

        $validated = $request->validate([
            'payment_type' => 'required|in:1,2',
            'sender_number' => ['required', 'string', 'regex:/^01\d{9}$/'],
            'trx_id' => ['required', 'string', 'min:5', 'max:50', 'regex:/^[A-Za-z0-9]+$/'],
        ], [
            'sender_number.regex' => 'Enter a valid 11-digit Nagad mobile number (01XXXXXXXXX).',
            'trx_id.regex' => 'TrxID may only contain letters and numbers.',
        ]);

        $trxId = strtoupper(trim($validated['trx_id']));
        $dup = FeesTransections::where('trxID', $trxId)->whereNull('deleted_at')->exists();
        if ($dup) {
            return $this->apiError('This Nagad TrxID has already been submitted.', 422, [
                'trx_id' => ['This TrxID has already been submitted.'],
            ]);
        }

        $type = (int) $validated['payment_type'];
        $fin = $this->computeFinancialSummary($student);
        $dueAmount = $type === 1 ? $fin['course_due'] : $fin['reg_due'];

        if ($dueAmount <= 0) {
            return $this->apiError('No due amount available for payment.', 422);
        }

        $syncService = app(\App\Services\FeeIncomeSyncService::class);
        $resolvedEnrollmentId = \App\Models\StudentEnrollment::resolveForRecord((int) $student->id);
        $mappedBranchId = $syncService->defaultBranchForStudent((int) $student->id, $resolvedEnrollmentId);

        $fee = new FeesTransections();
        $fee->forceFill([
            'user_id' => $request->user()->id,
            'student_id' => $student->id,
            'enrollment_id' => $resolvedEnrollmentId,
            'branch_id' => $mappedBranchId,
            'paidamount' => (float) $dueAmount,
            'paymentType' => $type,
            'paiddate' => now('Asia/Dhaka')->toDateString(),
            'paidremark' => 'Nagad Manual Payment (Sender: ' . $validated['sender_number'] . ') — Pending Admin Verification',
            'channel' => 4,
            'trxID' => $trxId,
            'paymentID' => $validated['sender_number'],
            'status' => 1, // Pending verification by admin
        ])->save();

        return $this->apiSuccess([
            'id' => (int) $fee->id,
            'invoice_no' => 'icbd' . $fee->id,
            'trx_id' => $trxId,
            'amount' => (float) $dueAmount,
            'status' => 'Pending Verification',
        ], 'Nagad payment submitted! It will appear as Paid once verified by the admin.', 201);
    }

    /**
     * P11 Phase D: Per-enrollment portal view (student-self ONLY — IDOR-safe).
     * Returns course/batch, modules + trainer + progress, attendance % while Active,
     * fee due/paid per enrollment, and published exam results only.
     */
    public function enrollments(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $requestedStudentId = $request->query('student_id');
        if ($requestedStudentId !== null && (int) $requestedStudentId !== (int) $student->id) {
            return $this->apiError('Forbidden: you may only view your own enrollments.', 403);
        }

        $rows = \App\Models\StudentEnrollment::with([
            'course:id,name,courseduration,image',
            'batch:id,batchnum,startdate,enddate,status',
            'branch:id,bname',
        ])
            ->where('student_id', $student->id)
            ->orderByDesc('id')
            ->get();

        $totalDueAll = 0.0;
        $totalPaidAll = 0.0;
        $totalPayableAll = 0.0;

        $items = $rows->map(function (\App\Models\StudentEnrollment $enr) use ($student, &$totalDueAll, &$totalPaidAll, &$totalPayableAll) {
            $payable = $enr->netPayable();
            $paid = (float) DB::table('fees_transections')
                ->whereNull('deleted_at')
                ->where('student_id', $student->id)
                ->where('paymentType', 1)
                ->where(fn ($q) => $q->where('status', 0)->orWhereNull('status'))
                ->where('enrollment_id', $enr->id)
                ->sum('paidamount');
            $due = in_array($enr->status, ['active', 'completed'], true) ? max(0.0, round($payable - $paid, 2)) : 0.0;

            if (in_array($enr->status, ['active', 'completed'], true)) {
                $totalPayableAll += $payable;
                $totalPaidAll += $paid;
                $totalDueAll += $due;
            }

            // Batch modules + trainer + progress
            $modules = \App\Models\BatchModule::with('trainer:id,name,designation')
                ->where('batch_id', $enr->batch_id)
                ->orderBy('sequence')
                ->orderBy('id')
                ->get()
                ->map(fn ($m) => [
                    'id' => (int) $m->id,
                    'sequence' => (int) $m->sequence,
                    'code' => $m->code,
                    'title' => $m->title,
                    'type' => $m->type,
                    'status' => $m->status,
                    'trainer_name' => $m->trainer?->name,
                    'planned_start' => $m->planned_start ? $m->planned_start->format('Y-m-d') : null,
                    'planned_end' => $m->planned_end ? $m->planned_end->format('Y-m-d') : null,
                ])->values();

            $modTotal = $modules->count();
            $modDone = $modules->where('status', 'completed')->count();

            // Attendance % scoped to batch sessions held while enrollment was Active (trap guard)
            $attQuery = DB::table('student_attendances')
                ->where('batch_id', $enr->batch_id)
                ->where('student_id', $student->id);
            if ($enr->enrollment_date) {
                $attQuery->where('attendance_date', '>=', $enr->enrollment_date->format('Y-m-d'));
            }
            if ($enr->status !== 'active' && $enr->completed_date) {
                $attQuery->where('attendance_date', '<=', $enr->completed_date->format('Y-m-d'));
            } elseif ($enr->status === 'dropped' || $enr->status === 'transferred') {
                $attQuery->where('attendance_date', '<=', $enr->updated_at ? $enr->updated_at->format('Y-m-d') : date('Y-m-d'));
            }
            $attRecords = $attQuery->get(['status']);
            $attTotal = $attRecords->count();
            $attPresent = $attRecords->filter(fn ($a) => in_array((string) $a->status, ['present', 'late'], true))->count();
            $attPct = $attTotal > 0 ? round(($attPresent / $attTotal) * 100, 1) : null;

            // Published results ONLY (unpublished stay hidden in API & UI — P5 rule)
            $results = DB::table('student_exam_results as r')
                ->join('student_exams as ex', 'ex.id', '=', 'r.exam_id')
                ->where('r.student_id', $student->id)
                ->where('ex.batch_id', $enr->batch_id)
                ->where('ex.is_published', 1)
                ->orderByDesc('ex.exam_date')
                ->get(['r.id', 'ex.title as exam_title', 'ex.exam_date', 'ex.total_marks', 'ex.pass_marks', 'r.marks_obtained', 'r.grade', 'r.remarks']);

            return [
                'id' => (int) $enr->id,
                'status' => $enr->status,
                'is_shared_class' => (bool) $enr->is_shared_class,
                'enrollment_date' => $enr->enrollment_date ? $enr->enrollment_date->format('Y-m-d') : null,
                'completed_date' => $enr->completed_date ? $enr->completed_date->format('Y-m-d') : null,
                'course_id' => (int) $enr->course_id,
                'course_name' => $enr->course?->name,
                'batch_id' => (int) $enr->batch_id,
                'batch_name' => $enr->batch?->batchnum,
                'branch_name' => $enr->branch?->bname,
                'modules' => $modules,
                'module_progress' => [
                    'total' => $modTotal,
                    'completed' => $modDone,
                    'percent' => $modTotal > 0 ? round(($modDone / $modTotal) * 100) : 0,
                ],
                'attendance' => [
                    'sessions' => $attTotal,
                    'present' => $attPresent,
                    'percent' => $attPct,
                ],
                'fees' => [
                    'course_fee' => (float) $enr->course_fee,
                    'discount_pct' => (float) $enr->discount,
                    'net_payable' => $payable,
                    'paid' => $paid,
                    'due' => $due,
                ],
                'results' => $results,
            ];
        })->values();

        return $this->apiSuccess([
            'enrollments' => $items,
            'totals' => [
                'payable' => round($totalPayableAll, 2),
                'paid' => round($totalPaidAll, 2),
                'due' => round($totalDueAll, 2),
            ],
        ], 'Student enrollments fetched.');
    }

    public function enrollmentShow(Request $request, int|string $id): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }
        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }
        $exists = \App\Models\StudentEnrollment::where('id', $id)->first();
        if (!$exists) {
            return $this->apiError('Enrollment not found.', 404);
        }
        if ((int) $exists->student_id !== (int) $student->id) {
            return $this->apiError('Forbidden: you may only view your own enrollment.', 403);
        }
        $all = $this->enrollments($request)->getData(true);
        $matched = collect($all['data']['enrollments'] ?? [])->firstWhere('id', (int) $id);
        return $this->apiSuccess($matched, 'Enrollment fetched.');
    }

    public function courses(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $enrolledIds = $this->enrolledCourseIds($student);
        // Legacy student_course_enrollments retired (P11 Phase D): reads strictly from student_enrollments
        $enrollmentRows = DB::table('student_enrollments')
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->whereIn('status', ['active', 'completed'])
            ->get()
            ->keyBy('course_id');

        $ownedBatchIds = $this->ownedBatchIds($student);
        $batchMap = empty($ownedBatchIds)
            ? collect()
            : DB::table('batchs')->whereIn('id', $ownedBatchIds)->whereNull('deleted_at')->get()->keyBy('id');

        $enrolledCourses = empty($enrolledIds)
            ? collect()
            : DB::table('courses')->whereNull('deleted_at')->whereIn('id', $enrolledIds)->get()
                ->map(function ($c) use ($student, $enrollmentRows, $batchMap) {
                    $enroll = $enrollmentRows->get($c->id);
                    $batchId = $enroll && !empty($enroll->batch_id) ? (int) $enroll->batch_id : (int) ($student->batch_id ?? 0);
                    $batch = $batchId > 0 ? $batchMap->get($batchId) : null;
                    $instructor = $this->resolveBatchInstructor($batch, $c);
                    $scheduleDays = $this->buildBatchScheduleList($batch);

                    $totalClasses = DB::table('course_training_classes')
                        ->where('course_id', $c->id)
                        ->where('is_active', 1)
                        ->count();
                    $completedClasses = ($batchId > 0 && $totalClasses > 0)
                        ? DB::table('batch_class_completions')
                            ->where('batch_id', $batchId)
                            ->where('course_id', $c->id)
                            ->where('is_completed', 1)
                            ->count()
                        : 0;

                    return [
                        'id' => (int) $c->id,
                        'name' => $c->name,
                        'image' => $c->image,
                        'courseduration' => $c->courseduration,
                        'totalmoduls' => $c->totalmoduls,
                        'coursefee' => (float) ($c->coursefee ?? 0),
                        'Discount' => $c->Discount !== null ? (float) $c->Discount : 0,
                        'batch' => $batch ? [
                            'id' => (int) $batch->id,
                            'batchnum' => $batch->batchnum,
                            'startdate' => $batch->startdate,
                            'enddate' => $batch->enddate,
                            'IsActive' => (int) ($batch->IsActive ?? 1),
                            'schedule_days' => $scheduleDays,
                        ] : null,
                        'instructor' => $instructor,
                        'enrolled_at' => $enroll->enrolled_at ?? $student->admission_date,
                        'total_classes' => $totalClasses,
                        'completed_classes' => $completedClasses,
                    ];
                })->values();

        // Available catalog:
        // - Hide Computer Basic Skill #20 duplicate in student catalog only (owner-approved)
        // - Keep MS Office #1 & #2 as separate tiers with explicit duration suffix
        // - Show struck-through regular fee + net fee; #9 (fee 0) = "Contact Office"
        $rawAvailable = DB::table('courses')
            ->whereNull('deleted_at')
            ->where('IsActive', '!=', 0)
            ->where('id', '!=', 20)
            ->when(!empty($enrolledIds), fn ($q) => $q->whereNotIn('id', $enrolledIds))
            ->orderBy('id')
            ->get(['id', 'name', 'image', 'courseduration', 'totalmoduls', 'coursefee', 'Discount']);

        $nameCounts = $rawAvailable->groupBy(fn ($c) => mb_strtolower(trim((string) $c->name)))
            ->map(fn ($g) => $g->count());

        $pricing = app(\App\Services\PricingService::class);
        $nowDhaka = \App\Services\PricingService::nowDhaka();
        $availableCourses = $rawAvailable->map(function ($c) use ($nameCounts, $pricing, $nowDhaka) {
            $fee = (float) ($c->coursefee ?? 0);
            $discount = (float) ($c->Discount ?? 0);
            $netFee = max(0.0, $fee - $discount);
            $q = $fee > 0 ? $pricing->quote((int) $c->id, null, null, $nowDhaka, null, null, null, true) : null;
            $hasCampaign = $q && $q['discount_source'] === 'campaign' && $q['applied_discount'] > 0;
            if ($hasCampaign) {
                $netFee = (float) $q['final_fee'];
            }
            $lowerName = mb_strtolower(trim((string) $c->name));
            $isDuplicateTier = ($nameCounts[$lowerName] ?? 0) > 1;
            $durStr = $c->courseduration ? ($c->courseduration . ' Months') : '';
            $displayName = $isDuplicateTier && $durStr !== ''
                ? ($c->name . ' (' . $durStr . ' Tier)')
                : $c->name;

            return [
                'id' => (int) $c->id,
                'name' => $c->name,
                'display_name' => $displayName,
                'tier_label' => $isDuplicateTier && $durStr !== '' ? ($durStr . ' Tier') : null,
                'image' => $c->image,
                'courseduration' => $c->courseduration,
                'totalmoduls' => $c->totalmoduls,
                'coursefee' => $fee,
                'Discount' => $discount,
                'net_fee' => $netFee,
                'pricing' => $q ? [
                    'base_fee' => $q['base_fee'],
                    'campaign_discount' => $q['campaign_discount'],
                    'final_fee' => $q['final_fee'],
                    'campaign_name' => $q['campaign_name'],
                    'campaign_badge' => $q['campaign_badge'],
                    'ends_at' => $q['campaign_ends_at'],
                    'server_now' => $q['server_now'],
                    'has_campaign' => $hasCampaign,
                ] : null,
                'is_contact_office' => $fee <= 0,
            ];
        })->values();

        // Running (1) and Upcoming (2) batches ONLY, deduplicated by batchnum
        $batches = DB::table('batchs')
            ->whereNull('deleted_at')
            ->whereIn('IsActive', [1, 2])
            ->orderByDesc('id')
            ->get(['id', 'batchnum', 'startdate', 'enddate', 'IsActive'])
            ->unique(fn ($b) => strtoupper(trim((string) ($b->batchnum ?? ''))))
            ->values();

        return $this->apiSuccess([
            'student' => $student,
            'enrolled_courses' => $enrolledCourses,
            'available_courses' => $availableCourses,
            'batches' => $batches,
        ], 'Student courses fetched.');
    }

    public function enrollCourse(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $validated = $request->validate([
            'course_id' => 'required|integer|exists:courses,id',
            'batch_id' => 'nullable|integer',
        ]);

        $courseId = (int) $validated['course_id'];
        $enrolledIds = $this->enrolledCourseIds($student);
        if (in_array($courseId, $enrolledIds, true)) {
            return $this->apiError('You are already enrolled in this course.', 422);
        }

        $course = DB::table('courses')->whereNull('deleted_at')->where('IsActive', '!=', 0)->where('id', $courseId)->first();
        if (!$course) {
            return $this->apiError('Course not found.', 404);
        }

        $batchId = $student->batch_id;
        if (!empty($validated['batch_id'])) {
            $batchRow = DB::table('batchs')
                ->where('id', (int) $validated['batch_id'])
                ->whereNull('deleted_at')
                ->whereIn('IsActive', [1, 2])
                ->first();
            if (!$batchRow) {
                return $this->apiError('Selected batch is not open for enrollment.', 422);
            }
            $batchId = (int) $batchRow->id;
        }

        // P11 Phase D + P18: write strictly to student_enrollments & snapshot campaign/coupon via PricingService
        $batchRowForEnroll = $batchId ? DB::table('batchs')->where('id', $batchId)->first() : null;
        if ($batchRowForEnroll && !empty($batchRowForEnroll->totalseat)) {
            $activeCnt = DB::table('student_enrollments')->whereNull('deleted_at')->where('batch_id', $batchId)->where('status', 'active')->count();
            if ($activeCnt >= (int) $batchRowForEnroll->totalseat) {
                return $this->apiError("Batch full ({$activeCnt}/{$batchRowForEnroll->totalseat}).", 422);
            }
        }
        $couponCode = $request->filled('coupon_code') ? strtoupper(trim((string) $request->input('coupon_code'))) : null;
        $pricing = app(\App\Services\PricingService::class);
        try {
            $netFee = DB::transaction(function () use ($student, $courseId, $batchId, $batchRowForEnroll, $course, $pricing, $couponCode) {
                $enrollment = \App\Models\StudentEnrollment::create([
                    'student_id' => $student->id,
                    'course_id' => $courseId,
                    'batch_id' => (int) ($batchId ?: 0),
                    'branch_id' => (int) ($batchRowForEnroll?->branch_id ?: ($student->branch_id ?: 1)),
                    'enrollment_date' => \App\Services\PricingService::nowDhaka()->toDateString(),
                    'course_fee' => (float) ($course->coursefee ?? 0),
                    'base_course_fee' => (float) ($course->coursefee ?? 0),
                    'discount' => 0.0,
                    'status' => 'active',
                    'is_shared_class' => ($batchRowForEnroll && $batchRowForEnroll->course_id && (int) $batchRowForEnroll->course_id !== $courseId) ? 1 : 0,
                ]);
                $applied = $pricing->applyAndLockForEnrollment($enrollment, $couponCode, (string) ($student->phone ?? ''), null, null, null, null, null);
                $final = (float) ($applied['quote']['final_fee'] ?? $course->coursefee ?? 0);
                if ($final > 0) {
                    $student->balance = (float) $student->balance + $final;
                    $student->save();
                }
                return $final;
            });
        } catch (\Throwable $e) {
            return $this->apiError($e->getMessage(), 422);
        }

        \App\Services\PricingService::bumpCacheVersion();

        return $this->apiSuccess([
            'course' => $course,
            'net_fee' => $netFee,
            'new_balance' => $student->balance,
        ], 'Enrolled in course successfully.', 201);
    }

    public function questionBank(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $enrolledIds = $this->enrolledCourseIds($student);
        $enrolledCourses = empty($enrolledIds)
            ? collect()
            : DB::table('courses')->whereNull('deleted_at')->whereIn('id', $enrolledIds)->get(['id', 'name']);

        $filterCourseId = $request->query('course_id');
        $filterType = $request->query('type');
        $filterDifficulty = $request->query('difficulty');
        $filterCategory = trim((string) $request->query('category', ''));

        $targetCourseIds = $enrolledIds;
        if ($filterCourseId !== null && $filterCourseId !== '' && $filterCourseId !== 'all') {
            $cid = (int) $filterCourseId;
            if (!in_array($cid, $enrolledIds, true)) {
                return $this->apiError('Forbidden: you are not enrolled in this course.', 403);
            }
            $targetCourseIds = [$cid];
        }

        $questions = empty($targetCourseIds)
            ? collect()
            : DB::table('course_questions')
                ->whereIn('course_id', $targetCourseIds)
                ->where('is_active', 1)
                ->when(in_array($filterType, ['mcq', 'sq'], true), fn ($q) => $q->where('type', $filterType))
                ->when(in_array($filterDifficulty, ['easy', 'medium', 'hard'], true), fn ($q) => $q->where('difficulty', $filterDifficulty))
                ->when($filterCategory !== '', fn ($q) => $q->where('category', $filterCategory))
                ->orderBy('course_id')
                ->orderBy('id')
                ->get();

        $categories = empty($enrolledIds)
            ? []
            : DB::table('course_questions')
                ->whereIn('course_id', $enrolledIds)
                ->where('is_active', 1)
                ->whereNotNull('category')
                ->where('category', '!=', '')
                ->distinct()
                ->orderBy('category')
                ->pluck('category')
                ->values()
                ->all();

        $countsByCourse = empty($enrolledIds)
            ? collect()
            : DB::table('course_questions')
                ->selectRaw("course_id, SUM(CASE WHEN type='mcq' THEN 1 ELSE 0 END) as mcq_count, SUM(CASE WHEN type='sq' THEN 1 ELSE 0 END) as sq_count")
                ->whereIn('course_id', $enrolledIds)
                ->where('is_active', 1)
                ->groupBy('course_id')
                ->get()
                ->keyBy('course_id');

        $enrolledWithCounts = $enrolledCourses->map(function ($c) use ($countsByCourse) {
            $stats = $countsByCourse->get($c->id);
            $c->mcq_count = $stats ? (int) $stats->mcq_count : 0;
            $c->sq_count = $stats ? (int) $stats->sq_count : 0;
            return $c;
        });

        return $this->apiSuccess([
            'enrolled_courses' => $enrolledWithCounts,
            'questions' => $questions,
            'categories' => $categories,
            'difficulties' => ['easy', 'medium', 'hard'],
            'counts' => [
                'total' => $questions->count(),
                'mcq' => $questions->where('type', 'mcq')->count(),
                'sq' => $questions->where('type', 'sq')->count(),
            ],
        ], 'Question bank fetched.');
    }

    private function evaluateDocumentsState(Students $student, PrintDataController $printCtrl, Request $request): array
    {
        $fin = $this->computeFinancialSummary($student);
        $studentActiveStatus = (int) ($student->IsActive ?? 1); // 1=Regular,2=Irregular,3=Complete,4=Restricted,5=Postponed

        $icbdCert = Certificate_icbd::with(['student', 'batch', 'course'])
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->where(function ($q) {
                $q->whereNull('is_active')->orWhere('is_active', '!=', 4);
            })
            ->orderByDesc('id')
            ->first();

        $btebCert = Certificates::where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->orderByDesc('id')
            ->first();

        $requests = StudentDocumentRequest::where('student_id', $student->id)
            ->orderByDesc('id')
            ->get();

        $latestReq = fn (string $type) => $requests->firstWhere('doc_type', $type);
        $formatReq = fn (?StudentDocumentRequest $r) => $r ? [
            'id' => (int) $r->id,
            'doc_type' => $r->doc_type,
            'status' => $r->status,
            'note' => $r->note,
            'admin_note' => $r->admin_note,
            'requested_at' => optional($r->requested_at ?? $r->created_at)->toIso8601String(),
            'reviewed_at' => optional($r->reviewed_at)->toIso8601String(),
        ] : null;

        $icbdDelivered = $icbdCert && (
            (int) ($icbdCert->is_active ?? 3) === 1
            || (!empty($icbdCert->delivery_date) && (string) $icbdCert->delivery_date !== '0000-00-00')
        );
        $btebDelivered = $btebCert && (
            (int) ($btebCert->IsActive ?? 0) === 1
            || (!empty($btebCert->dDate) && (string) $btebCert->dDate !== '0000-00-00')
        );

        // 1. ID CARD STATE
        $idCardReq = $latestReq('id_card');
        $idCardBlockers = [];
        if ($studentActiveStatus === 4) {
            $idCardBlockers[] = 'Student account is currently Restricted.';
        } elseif ($studentActiveStatus === 5) {
            $idCardBlockers[] = 'Student enrollment is currently Postponed.';
        }

        // Existing approved flag, approved request, OR complete+clear student with existing delivered cert counts as approved
        $idCardApproved = empty($idCardBlockers) && (
            (bool) ($student->id_card_approved ?? false)
            || ($idCardReq && $idCardReq->status === 'approved')
            || ($studentActiveStatus === 3 && $fin['total_due'] <= 0 && ($icbdDelivered || $btebDelivered))
        );

        $idCardReasons = $idCardBlockers;
        if (!$idCardApproved && empty($idCardBlockers)) {
            if ($idCardReq && $idCardReq->status === 'pending') {
                $idCardReasons[] = 'Your ID card request is pending admin approval.';
            } elseif ($idCardReq && $idCardReq->status === 'rejected') {
                $idCardReasons[] = 'Previous request was rejected' . ($idCardReq->admin_note ? ': ' . $idCardReq->admin_note : '.');
            } else {
                $idCardReasons[] = 'ID card requires admin approval before download. You can request it below.';
            }
        }

        $idCardPayload = null;
        if ($idCardApproved) {
            $idCardResp = $printCtrl->studentIdCard($request, $student->id);
            $decoded = $idCardResp->getData(true);
            $idCardPayload = $decoded['data'] ?? null;
        }

        // 2. ICBD CERTIFICATE STATE
        $icbdReq = $latestReq('icbd_certificate');
        $icbdBlockers = [];
        if ($studentActiveStatus !== 3) {
            $icbdBlockers[] = 'Course completion status is not marked Complete yet.';
        }
        if ($fin['course_due'] > 0) {
            $icbdBlockers[] = 'Course fee due: ৳' . number_format($fin['course_due'], 0) . ' must be cleared.';
        }
        if ($fin['reg_status']['blocks_certificate']) {
            $icbdBlockers[] = 'Registration fee due (৳' . number_format($fin['reg_due'], 0) . ') must be cleared before certificate release.';
        }

        $icbdEligible = empty($icbdBlockers);
        $icbdApproved = $icbdEligible && $icbdCert !== null && (
            $icbdDelivered
            || (bool) ($student->certificate_approved ?? false)
            || ($icbdReq && $icbdReq->status === 'approved')
        );

        $icbdReasons = $icbdBlockers;
        if ($icbdEligible && !$icbdApproved) {
            if ($icbdReq && $icbdReq->status === 'pending') {
                $icbdReasons[] = 'Your ICBD certificate request is pending admin review.';
            } elseif ($icbdReq && $icbdReq->status === 'rejected') {
                $icbdReasons[] = 'Previous request was rejected' . ($icbdReq->admin_note ? ': ' . $icbdReq->admin_note : '.');
            } elseif ($icbdCert) {
                $icbdReasons[] = 'Certificate ' . ($icbdCert->certificate_no ?: ('#' . $icbdCert->id)) . ' is in printing queue and awaiting admin release approval.';
            } else {
                $icbdReasons[] = 'You are eligible! Request your ICBD certificate from admin.';
            }
        }

        $icbdPrintPayload = null;
        if ($icbdApproved && $icbdCert) {
            $icbdResp = $printCtrl->certificateIcbdPrint($request, $icbdCert->id);
            $decoded = $icbdResp->getData(true);
            $icbdPrintPayload = $decoded['data'] ?? null;
        }

        // 3. BTEB CERTIFICATE STATE
        $btebReq = $latestReq('bteb_certificate');
        $btebBlockers = [];
        if (!$fin['registration'] && !$btebCert) {
            $btebBlockers[] = 'No BTEB registration found on your account.';
        }
        if ($studentActiveStatus !== 3) {
            $btebBlockers[] = 'Course completion status is not marked Complete yet.';
        }
        if ($fin['course_due'] > 0) {
            $btebBlockers[] = 'Course fee due: ৳' . number_format($fin['course_due'], 0) . ' must be cleared.';
        }
        if ($fin['reg_status']['blocks_certificate']) {
            $btebBlockers[] = 'Registration fee due (৳' . number_format($fin['reg_due'], 0) . ') must be cleared before certificate release.';
        }

        $btebEligible = empty($btebBlockers);
        $btebApproved = $btebEligible && $btebCert !== null && (
            $btebDelivered
            || (bool) ($student->certificate_approved ?? false)
            || ($btebReq && $btebReq->status === 'approved')
        );

        $btebReasons = $btebBlockers;
        if ($btebEligible && !$btebApproved) {
            if ($btebReq && $btebReq->status === 'pending') {
                $btebReasons[] = 'Your BTEB certificate request is pending admin review.';
            } elseif ($btebReq && $btebReq->status === 'rejected') {
                $btebReasons[] = 'Previous request was rejected' . ($btebReq->admin_note ? ': ' . $btebReq->admin_note : '.');
            } elseif (!$btebCert) {
                $btebReasons[] = 'BTEB board certificate has not been issued yet. You may submit a request below.';
            } else {
                $btebReasons[] = 'BTEB certificate is recorded and awaiting admin release approval.';
            }
        }

        $btebData = null;
        if ($btebApproved && $btebCert) {
            $sessionName = $btebCert->session_id
                ? DB::table('sessions')->where('id', $btebCert->session_id)->value('sessionName')
                : null;
            $btebData = [
                'id' => (int) $btebCert->id,
                'cno' => $btebCert->cno,
                'regNo' => $btebCert->regNo,
                'Result' => $btebCert->Result,
                'pDate' => $btebCert->pDate,
                'dDate' => $btebCert->dDate,
                'session_name' => $sessionName,
                'cimage_url' => StudentMediaService::signedBtebCertImageUrl((int) $btebCert->id, $btebCert->cimage),
                'verify_url' => '/certificate-verify',
            ];
        }

        // 4. NSDA CERTIFICATE STATE (P9)
        $nsdaReg = \App\Models\NsdaRegistration::with(['course:id,name', 'batch:id,batchnum'])
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->orderByDesc('id')
            ->first();
        $nsdaCert = \App\Models\NsdaCertificate::with(['course:id,name', 'batch:id,batchnum'])
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->orderByDesc('id')
            ->first();
        $nsdaReq = $latestReq('nsda_certificate');
        $nsdaBlockers = [];
        if (!$nsdaReg) {
            $nsdaBlockers[] = 'No NSDA registration found on your account.';
        } else {
            if ((int) $nsdaReg->status !== \App\Models\NsdaRegistration::STATUS_APPROVED) {
                $nsdaBlockers[] = 'NSDA registration is not approved yet.';
            }
            if (strtolower((string) $nsdaReg->assessment_result) !== 'competent') {
                $nsdaBlockers[] = 'NSDA assessment result is not marked Competent yet.';
            }
        }
        if ($fin['course_due'] > 0) {
            $nsdaBlockers[] = 'Course fee due: ৳' . number_format($fin['course_due'], 0) . ' must be cleared.';
        }
        if ($fin['nsda_reg_due'] > 0) {
            $nsdaBlockers[] = 'NSDA registration fee due: ৳' . number_format($fin['nsda_reg_due'], 0) . ' must be cleared.';
        }
        $nsdaEligible = empty($nsdaBlockers);
        $nsdaDelivered = $nsdaCert !== null && (int) $nsdaCert->is_active === \App\Models\NsdaCertificate::STATUS_DELIVERED;
        $nsdaApproved = $nsdaCert !== null && $nsdaDelivered;
        $nsdaReasons = $nsdaBlockers;
        if ($nsdaEligible && !$nsdaApproved) {
            if ($nsdaReq && $nsdaReq->status === 'pending') {
                $nsdaReasons[] = 'Your NSDA certificate request is pending admin review.';
            } elseif ($nsdaReq && $nsdaReq->status === 'rejected') {
                $nsdaReasons[] = 'Previous request was rejected' . ($nsdaReq->admin_note ? ': ' . $nsdaReq->admin_note : '.');
            } elseif (!$nsdaCert) {
                $nsdaReasons[] = 'You are eligible! NSDA certificate has not been issued yet.';
            } else {
                $nsdaReasons[] = 'NSDA certificate is in delivery workflow (' . ((int) $nsdaCert->is_active === 2 ? 'Waiting' : 'Printing Queue') . ').';
            }
        }
        $nsdaData = null;
        if ($nsdaApproved && $nsdaCert) {
            $nsdaData = [
                'id' => (int) $nsdaCert->id,
                'certificate_no' => $nsdaCert->certificate_no,
                'course_name' => $nsdaCert->course?->name,
                'level' => \App\Models\NsdaRegistration::extractLevel($nsdaCert->course?->name),
                'batch_name' => $nsdaCert->batch?->batchnum,
                'result' => $nsdaCert->result ?: 'Competent',
                'assessor_name' => $nsdaCert->assessor_name,
                'issue_date' => $nsdaCert->issue_date ? $nsdaCert->issue_date->format('Y-m-d') : null,
                'delivery_date' => $nsdaCert->delivery_date ? $nsdaCert->delivery_date->format('Y-m-d') : null,
                'certificate_receiver' => $nsdaCert->certificate_receiver,
                'certificate_image_url' => StudentMediaService::signedNsdaCertImageUrl((int) $nsdaCert->id, $nsdaCert->certificate_image),
                'download_url' => ($rawUrl = StudentMediaService::signedNsdaCertImageUrl((int) $nsdaCert->id, $nsdaCert->certificate_image))
                    ? ($rawUrl . (str_contains($rawUrl, '?') ? '&' : '?') . 'download=1')
                    : null,
                'verify_url' => '/certificate-verify',
            ];
        }

        return [
            'financial' => [
                'course_due' => $fin['course_due'],
                'bteb_reg_due' => $fin['bteb_reg_due'],
                'nsda_reg_due' => $fin['nsda_reg_due'],
                'reg_due' => $fin['reg_due'],
                'total_due' => $fin['total_due'],
                'reg_status' => $fin['reg_status'],
            ],
            'id_card' => [
                'status' => $idCardApproved ? 'approved' : (!empty($idCardBlockers) ? 'ineligible' : ($idCardReq?->status === 'pending' ? 'requested' : 'not_approved')),
                'eligible' => empty($idCardBlockers),
                'approved' => $idCardApproved,
                'can_request' => empty($idCardBlockers) && !$idCardApproved && ($idCardReq?->status !== 'pending'),
                'reasons' => $idCardReasons,
                'latest_request' => $formatReq($idCardReq),
                'data' => $idCardPayload,
            ],
            'icbd_certificate' => [
                'status' => $icbdApproved ? 'approved' : (!$icbdEligible ? 'ineligible' : ($icbdReq?->status === 'pending' ? 'requested' : 'not_approved')),
                'eligible' => $icbdEligible,
                'approved' => $icbdApproved,
                'has_record' => $icbdCert !== null,
                'certificate_id' => $icbdCert ? (int) $icbdCert->id : null,
                'certificate_no' => $icbdCert?->certificate_no,
                'can_request' => $icbdEligible && !$icbdApproved && ($icbdReq?->status !== 'pending'),
                'reasons' => $icbdReasons,
                'latest_request' => $formatReq($icbdReq),
                'data' => $icbdPrintPayload,
            ],
            'bteb_certificate' => [
                'status' => $btebApproved ? 'approved' : (!$btebEligible ? 'ineligible' : ($btebReq?->status === 'pending' ? 'requested' : 'not_approved')),
                'eligible' => $btebEligible,
                'approved' => $btebApproved,
                'has_record' => $btebCert !== null,
                'certificate_id' => $btebCert ? (int) $btebCert->id : null,
                'certificate_no' => $btebCert?->cno,
                'can_request' => $btebEligible && !$btebApproved && ($btebReq?->status !== 'pending'),
                'reasons' => $btebReasons,
                'latest_request' => $formatReq($btebReq),
                'data' => $btebData,
            ],
            'nsda_certificate' => [
                'status' => $nsdaApproved ? 'approved' : (!$nsdaEligible ? 'ineligible' : ($nsdaReq?->status === 'pending' ? 'requested' : 'not_approved')),
                'eligible' => $nsdaEligible,
                'approved' => $nsdaApproved,
                'has_record' => $nsdaCert !== null,
                'certificate_id' => $nsdaCert ? (int) $nsdaCert->id : null,
                'certificate_no' => $nsdaCert?->certificate_no,
                'can_request' => $nsdaEligible && !$nsdaApproved && ($nsdaReq?->status !== 'pending'),
                'reasons' => $nsdaReasons,
                'latest_request' => $formatReq($nsdaReq),
                'checklist' => [
                    ['label' => 'NSDA Registration Approved', 'passed' => $nsdaReg && (int) $nsdaReg->status === 1],
                    ['label' => 'Assessment Result: Competent', 'passed' => $nsdaReg && strtolower((string) $nsdaReg->assessment_result) === 'competent'],
                    ['label' => 'Course Fee Cleared', 'passed' => $fin['course_due'] <= 0],
                    ['label' => 'NSDA Registration Fee Cleared', 'passed' => $fin['nsda_reg_due'] <= 0],
                    ['label' => 'Certificate Delivered', 'passed' => $nsdaDelivered],
                ],
                'data' => $nsdaData,
            ],
            // Backward-compatible booleans
            'id_card_approved' => $idCardApproved,
            'certificate_approved' => $icbdApproved || $btebApproved || $nsdaApproved,
        ];
    }

    public function documents(Request $request, PrintDataController $printCtrl): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        return $this->apiSuccess(
            $this->evaluateDocumentsState($student, $printCtrl, $request),
            'Student documents status fetched.'
        );
    }

    public function requestDocument(Request $request, PrintDataController $printCtrl): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $validated = $request->validate([
            'doc_type' => 'required|in:id_card,icbd_certificate,bteb_certificate,nsda_certificate',
            'note' => 'nullable|string|max:500',
        ]);

        $docType = $validated['doc_type'];
        $state = $this->evaluateDocumentsState($student, $printCtrl, $request);
        $section = $state[$docType] ?? null;

        if (!$section) {
            return $this->apiError('Invalid document type.', 422);
        }
        if ($section['approved']) {
            return $this->apiError('This document is already approved and available for download.', 422);
        }
        if (!$section['eligible']) {
            $reasonText = implode(' ', $section['reasons'] ?? ['You are not currently eligible to request this document.']);
            return $this->apiError($reasonText, 422);
        }

        $existingPending = StudentDocumentRequest::where('student_id', $student->id)
            ->where('doc_type', $docType)
            ->where('status', 'pending')
            ->first();
        if ($existingPending) {
            return $this->apiError('You already have a pending request for this document.', 422);
        }

        $req = StudentDocumentRequest::create([
            'student_id' => $student->id,
            'doc_type' => $docType,
            'status' => 'pending',
            'note' => isset($validated['note']) ? trim(strip_tags($validated['note'])) : null,
            'requested_at' => now(),
        ]);

        return $this->apiSuccess($req, 'Document request submitted to admin.', 201);
    }

    public function downloadOwnIdCard(Request $request, PrintDataController $printCtrl): Response|JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $state = $this->evaluateDocumentsState($student, $printCtrl, $request);
        if (!$state['id_card']['approved']) {
            return $this->apiError('ID card is not approved for download yet.', 403);
        }

        return $printCtrl->studentIdCardDownload($request, $student->id);
    }

    public function icbdCertificateShow(Request $request, int|string $id, PrintDataController $printCtrl): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        // Strict session-scoped IDOR check
        $cert = Certificate_icbd::whereNull('deleted_at')
            ->where('id', $id)
            ->where('student_id', $student->id)
            ->first();

        if (!$cert) {
            return $this->apiError('Certificate not found.', 404);
        }

        $state = $this->evaluateDocumentsState($student, $printCtrl, $request);
        if (!$state['icbd_certificate']['approved']) {
            return $this->apiError('Certificate is not released for download yet.', 403);
        }

        return $printCtrl->certificateIcbdPrint($request, $cert->id);
    }

    public function btebCertificateShow(Request $request, int|string $id, PrintDataController $printCtrl): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $cert = Certificates::whereNull('deleted_at')
            ->where('id', $id)
            ->where('student_id', $student->id)
            ->first();

        if (!$cert) {
            return $this->apiError('BTEB certificate not found.', 404);
        }

        $state = $this->evaluateDocumentsState($student, $printCtrl, $request);
        if (!$state['bteb_certificate']['approved']) {
            return $this->apiError('BTEB certificate is not released for download yet.', 403);
        }

        $sessionName = $cert->session_id
            ? DB::table('sessions')->where('id', $cert->session_id)->value('sessionName')
            : null;

        return $this->apiSuccess([
            'id' => (int) $cert->id,
            'cno' => $cert->cno,
            'regNo' => $cert->regNo,
            'Result' => $cert->Result,
            'pDate' => $cert->pDate,
            'dDate' => $cert->dDate,
            'session_name' => $sessionName,
            'cimage_url' => StudentMediaService::signedBtebCertImageUrl((int) $cert->id, $cert->cimage),
        ], 'BTEB certificate fetched.');
    }

    public function trainingMaterials(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $enrolledIds = $this->enrolledCourseIds($student);
        $ownedBatchIds = $this->ownedBatchIds($student);

        // Strict IDOR enforcement on course_id and batch_id query params
        $requestedCourseId = (int) $request->query('course_id', 0);
        if ($requestedCourseId > 0 && !in_array($requestedCourseId, $enrolledIds, true)) {
            return $this->apiError('Forbidden: you are not enrolled in the requested course.', 403);
        }

        $requestedBatchId = (int) $request->query('batch_id', 0);
        if ($requestedBatchId > 0 && !in_array($requestedBatchId, $ownedBatchIds, true)) {
            return $this->apiError('Forbidden: you do not belong to the requested batch.', 403);
        }

        $enrolledCourses = empty($enrolledIds)
            ? collect()
            : DB::table('courses')->whereIn('id', $enrolledIds)->whereNull('deleted_at')->get(['id', 'name']);

        $countsByCourse = empty($enrolledIds)
            ? collect()
            : DB::table('course_training_classes')
                ->selectRaw('course_id, COUNT(*) as class_count')
                ->whereIn('course_id', $enrolledIds)
                ->where('is_active', 1)
                ->groupBy('course_id')
                ->get()
                ->keyBy('course_id');

        $enrolledWithCounts = $enrolledCourses->map(function ($c) use ($countsByCourse) {
            $stats = $countsByCourse->get($c->id);
            $c->class_count = $stats ? (int) $stats->class_count : 0;
            return $c;
        });

        $selectedCourseId = $requestedCourseId > 0
            ? $requestedCourseId
            : (int) ($enrolledWithCounts->firstWhere('class_count', '>', 0)->id ?? ($enrolledIds[0] ?? 0));

        $batchId = $requestedBatchId > 0 ? $requestedBatchId : (int) ($student->batch_id ?? 0);
        $ownedBatches = empty($ownedBatchIds)
            ? collect()
            : DB::table('batchs')->whereIn('id', $ownedBatchIds)->whereNull('deleted_at')
                ->get(['id', 'batchnum', 'startdate', 'enddate']);
        $selectedBatch = $batchId > 0 ? $ownedBatches->firstWhere('id', $batchId) : null;

        $rawClasses = $selectedCourseId > 0
            ? DB::table('course_training_classes')
                ->where('course_id', $selectedCourseId)
                ->where('is_active', 1)
                ->where(function ($q) use ($batchId) {
                    $q->whereNull('batch_id');
                    if ($batchId > 0) {
                        $q->orWhere('batch_id', $batchId);
                    }
                })
                ->orderBy('class_number')
                ->orderBy('id')
                ->get()
            : collect();

        $completions = ($batchId > 0 && $rawClasses->isNotEmpty())
            ? DB::table('batch_class_completions')
                ->where('batch_id', $batchId)
                ->whereIn('training_class_id', $rawClasses->pluck('id')->all())
                ->get()
                ->keyBy('training_class_id')
            : collect();

        $classes = $rawClasses->map(function ($cls) use ($completions) {
            $comp = $completions->get($cls->id);
            $cls->is_completed = $comp ? (bool) $comp->is_completed : false;
            $cls->completed_date = $comp ? $comp->completed_date : null;
            $cls->remarks = $comp ? $comp->remarks : null;
            $cls->has_file = !empty($cls->file_path);
            unset($cls->file_path); // Never leak internal disk path to student
            return $cls;
        });

        $total = $classes->count();
        $completed = $classes->where('is_completed', true)->count();

        return $this->apiSuccess([
            'enrolled_courses' => $enrolledWithCounts,
            'batches' => $ownedBatches,
            'selected_course_id' => $selectedCourseId,
            'selected_batch_id' => $batchId,
            'selected_batch' => $selectedBatch,
            'classes' => $classes,
            'summary' => [
                'total' => $total,
                'completed' => $completed,
                'remaining' => max(0, $total - $completed),
                'pct' => $total > 0 ? (int) round(($completed / $total) * 100) : 0,
            ],
        ], 'Training materials fetched.');
    }

    /**
     * Authenticated enrolled-only file download for a training material.
     * Non-enrolled students or students from another batch receive 403.
     */
    public function downloadTrainingMaterial(Request $request, int|string $id): BinaryFileResponse|JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $row = DB::table('course_training_classes')
            ->where('id', $id)
            ->where('is_active', 1)
            ->first();

        if (!$row) {
            return $this->apiError('Training material not found.', 404);
        }

        $enrolledCourseIds = $this->enrolledCourseIds($student);
        if (!in_array((int) $row->course_id, $enrolledCourseIds, true)) {
            return $this->apiError('Forbidden: you are not enrolled in this course.', 403);
        }

        if (!empty($row->batch_id)) {
            $ownedBatchIds = $this->ownedBatchIds($student);
            if (!in_array((int) $row->batch_id, $ownedBatchIds, true)) {
                return $this->apiError('Forbidden: this material is restricted to another batch.', 403);
            }
        }

        if (empty($row->file_path)) {
            return $this->apiError('No downloadable file attached to this material.', 404);
        }

        $abs = storage_path('app/private/' . ltrim((string) $row->file_path, '/'));
        if (!is_file($abs)) {
            return $this->apiError('Material file not found on server.', 404);
        }

        return response()->download($abs, $row->file_name ?: basename($abs), [
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function routine(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $ownedBatchIds = $this->ownedBatchIds($student);
        $enrolledIds = $this->enrolledCourseIds($student);

        $batches = empty($ownedBatchIds)
            ? collect()
            : DB::table('batchs')->whereIn('id', $ownedBatchIds)->whereNull('deleted_at')->get();

        $primaryCourse = $student->course_id
            ? DB::table('courses')->where('id', $student->course_id)->whereNull('deleted_at')->first(['id', 'name', 'courseduration', 'Instructor'])
            : null;

        $routines = $batches->map(function ($b) use ($primaryCourse, $student) {
            // Legacy student_course_enrollments retired (P11 Phase D): reads strictly from student_enrollments
            $enrollCourseId = DB::table('student_enrollments')
                ->where('student_id', $student->id)
                ->where('batch_id', $b->id)
                ->whereNull('deleted_at')
                ->orderByDesc('id')
                ->value('course_id');
            $course = $enrollCourseId
                ? DB::table('courses')->where('id', $enrollCourseId)->whereNull('deleted_at')->first(['id', 'name', 'courseduration', 'Instructor'])
                : $primaryCourse;

            $customSlots = BatchRoutine::with('instructor:id,name,designation')
                ->where('batch_id', (int) $b->id)
                ->where('is_active', true)
                ->orderBy('day_of_week')
                ->orderBy('id')
                ->get()
                ->groupBy('day_of_week');

            $hasCustomRoutine = $customSlots->isNotEmpty();
            $days = [];
            foreach (self::BATCH_DAYS as $num => $meta) {
                if ($hasCustomRoutine) {
                    $daySlots = ($customSlots->get($num) ?? collect())->map(fn (BatchRoutine $slot) => [
                        'id' => (int) $slot->id,
                        'time' => $slot->time_slot,
                        'subject' => $slot->subject,
                        'instructor_name' => $slot->instructor?->name,
                        'room' => $slot->room,
                    ])->values()->all();
                    $days[] = [
                        'day_num' => $num,
                        'day_en' => $meta['en'],
                        'day_bn' => $meta['bn'],
                        'day_short' => $meta['short'],
                        'has_class' => count($daySlots) > 0,
                        'time' => count($daySlots) > 0 ? implode(' / ', array_column($daySlots, 'time')) : null,
                        'slots' => $daySlots,
                    ];
                } else {
                    $active = (int) ($b->{'day' . $num} ?? 0) === 1;
                    $time = trim((string) ($b->{'schedule' . $num} ?? ''));
                    $hasClass = $active || $time !== '';
                    $timeText = $hasClass ? ($time !== '' ? $time : 'Scheduled') : null;
                    $days[] = [
                        'day_num' => $num,
                        'day_en' => $meta['en'],
                        'day_bn' => $meta['bn'],
                        'day_short' => $meta['short'],
                        'has_class' => $hasClass,
                        'time' => $timeText,
                        'slots' => $hasClass ? [[
                            'time' => $timeText,
                            'subject' => $course?->name ?? 'Regular Class',
                            'instructor_name' => $this->resolveBatchInstructor($b, $course)['name'] ?? null,
                            'room' => null,
                        ]] : [],
                    ];
                }
            }

            $totalClasses = $course
                ? DB::table('course_training_classes')->where('course_id', $course->id)->where('is_active', 1)->count()
                : 0;
            $completedClasses = ($course && $totalClasses > 0)
                ? DB::table('batch_class_completions')->where('batch_id', $b->id)->where('course_id', $course->id)->where('is_completed', 1)->count()
                : 0;

            return [
                'batch_id' => (int) $b->id,
                'batchnum' => $b->batchnum,
                'startdate' => $b->startdate,
                'enddate' => $b->enddate,
                'IsActive' => (int) ($b->IsActive ?? 1),
                'course_name' => $course?->name ?? '-',
                'course_id' => $course ? (int) $course->id : null,
                'instructor' => $this->resolveBatchInstructor($b, $course),
                'days' => $days,
                'has_any_schedule' => collect($days)->contains('has_class', true),
                'total_classes' => $totalClasses,
                'completed_classes' => $completedClasses,
            ];
        })->values();

        return $this->apiSuccess([
            'routines' => $routines,
            'enrolled_course_count' => count($enrolledIds),
        ], 'Class routine fetched.');
    }

    public function results(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $icbdResults = Certificate_icbd::with(['course:id,name', 'batch:id,batchnum'])
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->where(function ($q) {
                $q->whereNull('is_active')->orWhere('is_active', '!=', 4);
            })
            ->orderByDesc('id')
            ->get()
            ->map(fn ($c) => [
                'id' => (int) $c->id,
                'type' => 'ICBD',
                'certificate_no' => $c->certificate_no,
                'course_name' => optional($c->course)->name ?: '-',
                'batch_name' => optional($c->batch)->batchnum ?: '-',
                'result' => $c->result ?: 'Pending',
                'theory_hours' => (int) ($c->theory_hours ?? 0),
                'practical_hours' => (int) ($c->practical_hours ?? 0),
                'intern_hours' => (int) ($c->intern_hours ?? 0),
                'issue_date' => $c->issue_date,
                'delivery_status' => (int) ($c->is_active ?? 3) === 1 ? 'Delivered' : 'In Queue',
            ])->values();

        $sessionsMap = DB::table('sessions')->whereNull('deleted_at')->pluck('sessionName', 'id')->all();

        $btebResults = Certificates::where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn ($c) => [
                'id' => (int) $c->id,
                'type' => 'BTEB',
                'certificate_no' => $c->cno ?: '-',
                'reg_no' => $c->regNo ?: '-',
                'session_name' => $sessionsMap[$c->session_id] ?? '-',
                'result' => $c->Result ?: 'Pending',
                'publish_date' => $c->pDate,
                'delivery_date' => $c->dDate && $c->dDate !== '0000-00-00' ? $c->dDate : null,
            ])->values();

        $registrationRecords = DB::table('registrations')
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'session_name' => $sessionsMap[$r->session_id] ?? '-',
                'exam_name' => self::decodeExamName($r->ExamName ?? ''),
                'exam_board' => self::decodeExamBoard($r->ExamBoard ?? ''),
                'exam_session' => $r->ExamSession ?: '-',
                'pass_year' => ($r->PassYear && $r->PassYear !== '0000-00-00') ? $r->PassYear : '-',
                'gpa' => $r->Result ?: '-',
            ])->values();

        // Published exam results only (unpublished exams NEVER shown to students)
        $examResults = StudentExamResult::query()
            ->join('student_exams as se', 'se.id', '=', 'student_exam_results.exam_id')
            ->leftJoin('courses as c', 'c.id', '=', 'se.course_id')
            ->leftJoin('batchs as b', 'b.id', '=', 'se.batch_id')
            ->where('student_exam_results.student_id', $student->id)
            ->whereNull('se.deleted_at')
            ->where('se.is_published', 1)
            ->orderByDesc('se.exam_date')
            ->orderByDesc('se.id')
            ->select([
                'student_exam_results.id',
                'se.id as exam_id',
                'se.title as exam_title',
                'se.exam_date',
                'se.total_marks',
                'se.pass_marks',
                'c.name as course_name',
                'b.batchnum as batch_name',
                'student_exam_results.marks_obtained',
                'student_exam_results.grade',
                'student_exam_results.remarks',
            ])
            ->get()
            ->map(function ($row) {
                $marks = $row->marks_obtained !== null ? (float) $row->marks_obtained : null;
                $total = (float) ($row->total_marks ?? 100);
                $pass = (float) ($row->pass_marks ?? 40);
                return [
                    'id' => (int) $row->id,
                    'exam_id' => (int) $row->exam_id,
                    'exam_title' => $row->exam_title,
                    'exam_date' => $row->exam_date,
                    'course_name' => $row->course_name ?: '-',
                    'batch_name' => $row->batch_name ?: '-',
                    'marks_obtained' => $marks,
                    'total_marks' => $total,
                    'pass_marks' => $pass,
                    'percentage' => ($marks !== null && $total > 0) ? round(($marks / $total) * 100, 1) : null,
                    'passed' => $marks !== null ? $marks >= $pass : null,
                    'grade' => $row->grade ?: '-',
                    'remarks' => $row->remarks,
                ];
            })->values();

        $nsdaResults = \App\Models\NsdaRegistration::with(['course:id,name', 'batch:id,batchnum', 'certificate:id,nsda_registration_id,certificate_no,issue_date,delivery_date,is_active'])
            ->where('student_id', $student->id)
            ->whereNull('deleted_at')
            ->orderByDesc('id')
            ->get()
            ->map(function ($nr) {
                $cert = $nr->certificate;
                return [
                    'id' => (int) $nr->id,
                    'course_name' => $nr->course?->name ?: '-',
                    'level' => \App\Models\NsdaRegistration::extractLevel($nr->course?->name),
                    'batch_name' => $nr->batch?->batchnum ?: '-',
                    'registration_status' => match ((int) $nr->status) {
                        1 => 'Approved',
                        3 => 'Rejected',
                        default => 'Pending',
                    },
                    'assessment_result' => $nr->assessment_result
                        ? ($nr->assessment_result === 'competent' ? 'Competent' : 'Not Yet Competent')
                        : 'Pending',
                    'assessor_name' => $nr->assessor_name ?: '-',
                    'assessment_date' => $nr->assessment_date ? $nr->assessment_date->format('Y-m-d') : null,
                    'certificate_no' => $cert?->certificate_no,
                    'delivery_status' => $cert ? match ((int) $cert->is_active) {
                        1 => 'Delivered',
                        2 => 'Waiting',
                        4 => 'Cancelled',
                        default => 'Printing Queue',
                    } : 'Not Issued',
                ];
            })
            ->values();

        return $this->apiSuccess([
            'exam_results' => $examResults,
            'icbd_results' => $icbdResults,
            'bteb_results' => $btebResults,
            'nsda_results' => $nsdaResults,
            'academic_records' => $registrationRecords,
        ], 'Student results fetched.');
    }

    /**
     * Student's own attendance history + summary percentage.
     */
    public function attendance(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $records = StudentAttendance::with('batch:id,batchnum')
            ->where('student_id', $student->id)
            ->orderByDesc('attendance_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn (StudentAttendance $a) => [
                'id' => (int) $a->id,
                'batch_id' => (int) $a->batch_id,
                'batch_name' => $a->batch?->batchnum ?: '-',
                'attendance_date' => $a->attendance_date,
                'check_in_time' => $a->check_in_time ? substr((string) $a->check_in_time, 0, 5) : null,
                'check_out_time' => $a->check_out_time ? substr((string) $a->check_out_time, 0, 5) : null,
                'status' => $a->status,
                'source' => $a->source ?: 'manual',
                'verify_mode' => $a->verify_mode ?: null,
                'remarks' => $a->remarks,
            ])->values();

        return $this->apiSuccess([
            'summary' => $this->computeAttendanceSummary($student),
            'records' => $records,
        ], 'Student attendance fetched.');
    }

    /**
     * Student Portal self check-in via rotating Classroom QR code or 6-char short code.
     * Strictly verifies active session, expiration, and student enrollment in that batch.
     */
    public function qrCheckin(Request $request, AttendanceProcessorService $processor): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $validated = $request->validate([
            'code' => 'required|string|max:255',
        ]);

        $raw = trim((string) $validated['code']);
        // Accept "INNOVA-QR:{token}", URL containing ?qr={token}, raw token, or 6-char short code
        $extracted = $raw;
        if (str_starts_with(strtoupper($raw), 'INNOVA-QR:')) {
            $extracted = trim(substr($raw, 10));
        } elseif (preg_match('/[?&](?:qr|token)=([A-Za-z0-9]+)/i', $raw, $m)) {
            $extracted = $m[1];
        }

        $session = QrAttendanceSession::with('batch:id,batchnum')
            ->where(function ($q) use ($extracted) {
                $q->where('token', $extracted)
                  ->orWhereRaw('UPPER(short_code) = ?', [strtoupper($extracted)]);
            })
            ->orderByDesc('id')
            ->first();

        if (!$session) {
            return $this->apiError('Invalid QR code or session code. Please ask your instructor for the active class QR.', 404);
        }

        if (!$session->isCurrentlyValid()) {
            return $this->apiError('This classroom QR session has expired or been closed. Please scan the latest QR.', 422);
        }

        $ownedBatches = $this->ownedBatchIds($student);
        if (!in_array((int) $session->batch_id, $ownedBatches, true)) {
            return $this->apiError('You are not enrolled in this batch and cannot check in to this session.', 403);
        }

        $nowDhaka = now('Asia/Dhaka');
        $punchTime = \Carbon\Carbon::parse($session->attendance_date . ' ' . $nowDhaka->format('H:i:s'), 'Asia/Dhaka');
        $lateAfter = $session->late_after_time ? substr((string) $session->late_after_time, 0, 5) : null;

        $applied = $processor->applyStudentPunch(
            $student,
            $punchTime,
            'qr_session',
            'qr',
            null,
            $lateAfter,
            'auto',
            null,
            (int) $session->batch_id
        );

        /** @var StudentAttendance $rec */
        $rec = $applied['record'];

        return $this->apiSuccess([
            'action' => $applied['action'],
            'record' => [
                'id' => (int) $rec->id,
                'batch_id' => (int) $rec->batch_id,
                'batch_name' => $session->batch?->batchnum ?: '-',
                'attendance_date' => $rec->attendance_date,
                'check_in_time' => $rec->check_in_time ? substr((string) $rec->check_in_time, 0, 5) : null,
                'check_out_time' => $rec->check_out_time ? substr((string) $rec->check_out_time, 0, 5) : null,
                'status' => $rec->status,
                'source' => $rec->source,
                'verify_mode' => $rec->verify_mode,
            ],
            'summary' => $this->computeAttendanceSummary($student),
        ], $applied['action'] === 'checked_out'
            ? "Checked OUT for {$session->batch?->batchnum} ({$rec->attendance_date})."
            : "Attendance recorded (" . ucfirst($rec->status) . ") for {$session->batch?->batchnum}.");
    }

    private function messageTargetsStudent(PortalMessage $msg, Students $student): bool
    {
        if ($msg->target_type === 'student') {
            return (int) $msg->target_id === (int) $student->id;
        }
        if ($msg->target_type === 'course') {
            return in_array((int) $msg->target_id, $this->enrolledCourseIds($student), true);
        }
        if ($msg->target_type === 'batch') {
            return in_array((int) $msg->target_id, $this->ownedBatchIds($student), true);
        }
        return false;
    }

    /**
     * List admin-initiated message threads targeting this student / enrolled course / owned batch.
     * Students cannot message other students.
     */
    public function messages(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $enrolledCourseIds = $this->enrolledCourseIds($student);
        $ownedBatchIds = $this->ownedBatchIds($student);

        $threads = PortalMessage::whereNull('deleted_at')
            ->whereNull('parent_id')
            ->where(function ($q) use ($student, $enrolledCourseIds, $ownedBatchIds) {
                $q->where(function ($sq) use ($student) {
                    $sq->where('target_type', 'student')->where('target_id', $student->id);
                });
                if (!empty($enrolledCourseIds)) {
                    $q->orWhere(function ($cq) use ($enrolledCourseIds) {
                        $cq->where('target_type', 'course')->whereIn('target_id', $enrolledCourseIds);
                    });
                }
                if (!empty($ownedBatchIds)) {
                    $q->orWhere(function ($bq) use ($ownedBatchIds) {
                        $bq->where('target_type', 'batch')->whereIn('target_id', $ownedBatchIds);
                    });
                }
            })
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->get();

        $threadIds = $threads->pluck('id')->all();
        $allThreadAdminMsgs = empty($threadIds)
            ? collect()
            : PortalMessage::whereNull('deleted_at')
                ->where('sender_type', 'admin')
                ->where(function ($q) use ($threadIds) {
                    $q->whereIn('id', $threadIds)->orWhereIn('parent_id', $threadIds);
                })
                ->get(['id', 'parent_id']);

        $readMap = $allThreadAdminMsgs->isEmpty()
            ? []
            : PortalMessageRead::where('student_id', $student->id)
                ->whereIn('message_id', $allThreadAdminMsgs->pluck('id')->all())
                ->pluck('read_at', 'message_id')
                ->all();

        // Count only replies visible to this student (admin replies + student's own replies)
        $visibleRepliesCount = empty($threadIds)
            ? []
            : PortalMessage::whereNull('deleted_at')
                ->whereIn('parent_id', $threadIds)
                ->where(function ($q) use ($student) {
                    $q->where('sender_type', 'admin')
                        ->orWhere(function ($sq) use ($student) {
                            $sq->where('sender_type', 'student')->where('sender_id', $student->id);
                        });
                })
                ->selectRaw('parent_id, COUNT(*) as cnt')
                ->groupBy('parent_id')
                ->pluck('cnt', 'parent_id')
                ->all();

        $adminsMap = Admin::pluck('name', 'id')->all();
        $totalUnread = 0;

        $formatted = $threads->map(function (PortalMessage $t) use ($allThreadAdminMsgs, $readMap, $visibleRepliesCount, $adminsMap, &$totalUnread) {
            $msgsInThread = $allThreadAdminMsgs->filter(fn ($m) => (int) $m->id === (int) $t->id || (int) $m->parent_id === (int) $t->id);
            $unreadInThread = $msgsInThread->filter(fn ($m) => !isset($readMap[$m->id]))->count();
            $totalUnread += $unreadInThread;

            return [
                'id' => (int) $t->id,
                'subject' => $t->subject,
                'body' => $t->body,
                'target_type' => $t->target_type,
                'target_id' => (int) $t->target_id,
                'sender_name' => $adminsMap[$t->sender_id] ?? 'Institute Office',
                'replies_count' => (int) ($visibleRepliesCount[$t->id] ?? 0),
                'unread_count' => $unreadInThread,
                'created_at' => optional($t->created_at)->toIso8601String(),
                'updated_at' => optional($t->updated_at)->toIso8601String(),
            ];
        })->values();

        return $this->apiSuccess([
            'threads' => $formatted,
            'unread_count' => $totalUnread,
        ], 'Student messages fetched.');
    }

    /**
     * View a single message thread + replies (marks admin messages as read for this student).
     * Strict isolation: returns 403 if thread does not target this student, and never reveals other students' replies.
     */
    public function messageShow(Request $request, int|string $id): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $root = PortalMessage::whereNull('deleted_at')->whereNull('parent_id')->find($id);
        if (!$root) {
            return $this->apiError('Message thread not found.', 404);
        }
        if (!$this->messageTargetsStudent($root, $student)) {
            return $this->apiError('Forbidden: you do not have access to this message thread.', 403);
        }

        $replies = PortalMessage::whereNull('deleted_at')
            ->where('parent_id', $root->id)
            ->where(function ($q) use ($student) {
                $q->where('sender_type', 'admin')
                    ->orWhere(function ($sq) use ($student) {
                        $sq->where('sender_type', 'student')->where('sender_id', $student->id);
                    });
            })
            ->orderBy('id')
            ->get();

        // Mark all admin messages in this thread as read by this student
        $adminMsgIds = collect([$root])->merge($replies)
            ->where('sender_type', 'admin')
            ->pluck('id')
            ->all();
        foreach ($adminMsgIds as $mid) {
            PortalMessageRead::firstOrCreate(
                ['message_id' => (int) $mid, 'student_id' => (int) $student->id],
                ['read_at' => now()]
            );
        }

        $adminsMap = Admin::pluck('name', 'id')->all();
        $hydrate = fn (PortalMessage $m) => [
            'id' => (int) $m->id,
            'sender_type' => $m->sender_type,
            'sender_name' => $m->sender_type === 'admin'
                ? ($adminsMap[$m->sender_id] ?? 'Institute Office')
                : ($student->sname ?: 'You'),
            'subject' => $m->subject,
            'body' => $m->body,
            'created_at' => optional($m->created_at)->toIso8601String(),
        ];

        $rootData = $hydrate($root);
        $rootData['target_type'] = $root->target_type;
        $rootData['target_id'] = (int) $root->target_id;
        $rootData['replies'] = $replies->map($hydrate)->values();

        return $this->apiSuccess($rootData, 'Message thread fetched.');
    }

    /**
     * Reply to an admin message thread targeting this student.
     */
    public function messageReply(Request $request, int|string $id): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $root = PortalMessage::whereNull('deleted_at')->whereNull('parent_id')->find($id);
        if (!$root) {
            return $this->apiError('Message thread not found.', 404);
        }
        if (!$this->messageTargetsStudent($root, $student)) {
            return $this->apiError('Forbidden: you cannot reply to a message outside your account/batch/course.', 403);
        }

        $validated = $request->validate([
            'body' => 'required|string|max:5000',
        ]);

        $reply = PortalMessage::create([
            'parent_id' => $root->id,
            'sender_type' => 'student',
            'sender_id' => (int) $student->id,
            'target_type' => $root->target_type,
            'target_id' => (int) $root->target_id,
            'subject' => 'Re: ' . $root->subject,
            'body' => trim(strip_tags($validated['body'])),
            'admin_read_at' => null,
        ]);

        $root->touch();

        return $this->apiSuccess([
            'id' => (int) $reply->id,
            'sender_type' => 'student',
            'sender_name' => $student->sname ?: 'You',
            'body' => $reply->body,
            'created_at' => optional($reply->created_at)->toIso8601String(),
        ], 'Reply sent to institute office.', 201);
    }

    public function notifications(Request $request): JsonResponse
    {
        if ($err = $this->rejectIfLockedOrNotUser($request)) {
            return $err;
        }

        $user = $this->resolveUser($request);
        $student = $this->resolveStudent($request);
        if (!$student) {
            return $this->apiError('Student profile not found.', 404);
        }

        $fin = $this->computeFinancialSummary($student);
        $alerts = [];

        if ($user->must_change_password) {
            $alerts[] = [
                'id' => 'sys-must-change-pw',
                'category' => 'security',
                'priority' => 'urgent',
                'title' => 'Password Change Required',
                'title_bn' => 'পাসওয়ার্ড পরিবর্তন করা প্রয়োজন',
                'message' => 'Your password was reset by an administrator. Please update it in My Profile.',
                'message_bn' => 'অ্যাডমিন আপনার পাসওয়ার্ড রিসেট করেছেন। অনুগ্রহ করে প্রোফাইল থেকে নতুন পাসওয়ার্ড সেট করুন।',
                'href' => '/portal/profile',
                'date' => now()->toIso8601String(),
            ];
        }

        if ($fin['course_due'] > 0) {
            $alerts[] = [
                'id' => 'sys-course-due',
                'category' => 'fees',
                'priority' => 'important',
                'title' => 'Course Fee Due: ৳' . number_format($fin['course_due'], 0),
                'title_bn' => 'বকেয়া কোর্স ফি: ৳' . number_format($fin['course_due'], 0),
                'message' => 'You have an outstanding course fee balance. View breakdown or pay online in Fees & Payments.',
                'message_bn' => 'আপনার কোর্স ফি বকেয়া রয়েছে। বিস্তারিত দেখতে ও পরিশোধ করতে ফি ও পেমেন্ট পেজে যান।',
                'href' => '/portal/payments',
                'date' => now()->toIso8601String(),
            ];
        }

        if ($fin['reg_due'] > 0) {
            $alerts[] = [
                'id' => 'sys-reg-due',
                'category' => 'registration',
                'priority' => 'important',
                'title' => 'Registration Fee Due: ৳' . number_format($fin['reg_due'], 0),
                'title_bn' => 'রেজিস্ট্রেশন ফি বকেয়া: ৳' . number_format($fin['reg_due'], 0),
                'message' => 'Status: ' . $fin['reg_status']['label'] . '. Clear registration fee to unlock certificate release.',
                'message_bn' => 'স্ট্যাটাস: ' . $fin['reg_status']['label_bn'] . '। সার্টিফিকেট পেতে রেজিস্ট্রেশন ফি পরিশোধ করুন।',
                'href' => '/portal/payments',
                'date' => now()->toIso8601String(),
            ];
        }

        $docReqs = StudentDocumentRequest::where('student_id', $student->id)
            ->orderByDesc('updated_at')
            ->limit(5)
            ->get();
        foreach ($docReqs as $dr) {
            $docLabel = match ($dr->doc_type) {
                'id_card' => 'Student ID Card',
                'icbd_certificate' => 'ICBD Certificate',
                'bteb_certificate' => 'BTEB Certificate',
                default => $dr->doc_type,
            };
            $alerts[] = [
                'id' => 'doc-req-' . $dr->id,
                'category' => 'documents',
                'priority' => $dr->status === 'rejected' ? 'important' : 'normal',
                'title' => $docLabel . ' Request: ' . ucfirst($dr->status),
                'title_bn' => $docLabel . ' আবেদন: ' . ($dr->status === 'approved' ? 'অনুমোদিত' : ($dr->status === 'rejected' ? 'বাতিল' : 'অপেক্ষমাণ')),
                'message' => $dr->admin_note ?: ($dr->status === 'approved' ? 'Your document is now ready in ID & Certificate.' : 'Submitted and under review.'),
                'message_bn' => $dr->admin_note ?: ($dr->status === 'approved' ? 'আপনার ডকুমেন্ট এখন ডাউনলোডের জন্য প্রস্তুত।' : 'আবেদনটি যাচাই করা হচ্ছে।'),
                'href' => '/portal/documents',
                'date' => optional($dr->reviewed_at ?? $dr->requested_at ?? $dr->created_at)->toIso8601String(),
            ];
        }

        $notices = $this->getActiveStudentNotices($student);
        $unreadMessages = $this->computeUnreadMessagesCount($student);

        return $this->apiSuccess([
            'notices' => $notices,
            'alerts' => $alerts,
            'unread_messages_count' => $unreadMessages,
            'total_count' => count($notices) + count($alerts),
        ], 'Notifications fetched.');
    }
}
