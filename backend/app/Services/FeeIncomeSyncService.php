<?php

namespace App\Services;

use App\Models\FeesTransections;
use App\Models\Income;
use App\Models\IncomeCategoris;
use App\Models\Setting;
use App\Models\StudentEnrollment;
use App\Models\Students;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class FeeIncomeSyncService
{
    public const DEFAULT_COLLECTION_BRANCHES = [1, 3];
    public const DEFAULT_BRANCH_MAP = [1 => 1, 2 => 3];
    public const DEFAULT_EFFECTIVE_DATE = '2026-12-20';

    public function isEnabled(): bool
    {
        $val = Setting::where('key', 'fee_auto_income_enabled')->value('value');
        return $val === null ? true : in_array(strtolower(trim((string) $val)), ['1', 'true', 'yes', 'on'], true);
    }

    public function effectiveDate(): string
    {
        $val = trim((string) (Setting::where('key', 'fee_auto_income_effective_date')->value('value') ?? ''));
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $val) ? $val : self::DEFAULT_EFFECTIVE_DATE;
    }

    /**
     * Map from student/enrollment branch_id -> accounting branches.id.
     * @return array<int, int>
     */
    public function branchMap(): array
    {
        $raw = Setting::where('key', 'fee_auto_income_branch_map')->value('value');
        $decoded = $raw ? json_decode((string) $raw, true) : null;
        if (!is_array($decoded) || empty($decoded)) {
            return self::DEFAULT_BRANCH_MAP;
        }
        $out = [];
        foreach ($decoded as $k => $v) {
            if (is_numeric($k) && is_numeric($v)) {
                $out[(int) $k] = (int) $v;
            }
        }
        return !empty($out) ? $out : self::DEFAULT_BRANCH_MAP;
    }

    /**
     * Allowed accounting branch IDs where course/registration fees can be collected.
     * @return array<int, int>
     */
    public function allowedCollectionBranches(): array
    {
        $raw = Setting::where('key', 'fee_collection_branch_ids')->value('value');
        $decoded = $raw ? json_decode((string) $raw, true) : null;
        if (is_array($decoded) && !empty($decoded)) {
            $ids = array_values(array_unique(array_map('intval', array_filter($decoded, 'is_numeric'))));
            if (!empty($ids)) {
                return $ids;
            }
        }
        return self::DEFAULT_COLLECTION_BRANCHES;
    }

    /**
     * @return array<string, array<string, int>>
     */
    public function categoryMap(): array
    {
        $raw = Setting::where('key', 'fee_auto_income_category_map')->value('value');
        $decoded = $raw ? json_decode((string) $raw, true) : null;
        if (!is_array($decoded)) {
            return [];
        }
        $out = [];
        foreach ($decoded as $br => $types) {
            if (is_array($types)) {
                $out[(string) ((int) $br)] = [];
                foreach ($types as $t => $cid) {
                    if (is_numeric($cid)) {
                        $out[(string) ((int) $br)][(string) ((int) $t)] = (int) $cid;
                    }
                }
            }
        }
        return $out;
    }

    /**
     * All income_categoris IDs configured as fee categories (for double-count warning).
     * @return array<int, int>
     */
    public function allFeeCategoryIds(): array
    {
        $ids = [];
        foreach ($this->categoryMap() as $types) {
            foreach ($types as $cid) {
                $ids[] = (int) $cid;
            }
        }
        return array_values(array_unique(array_filter($ids)));
    }

    public function isFeeCategory(int $categoryId): bool
    {
        return in_array($categoryId, $this->allFeeCategoryIds(), true);
    }

    public function mapEnrollmentBranch(?int $enrBranchId): int
    {
        $map = $this->branchMap();
        $allowed = $this->allowedCollectionBranches();
        $candidate = $enrBranchId && isset($map[$enrBranchId]) ? (int) $map[$enrBranchId] : (int) ($enrBranchId ?: 1);
        return in_array($candidate, $allowed, true) ? $candidate : $allowed[0];
    }

    public function defaultBranchForStudent(int $studentId, ?int $enrollmentId = null): int
    {
        $enrBranch = null;
        if ($enrollmentId) {
            $enrBranch = DB::table('student_enrollments')->where('id', $enrollmentId)->value('branch_id');
        }
        if ($enrBranch === null) {
            $enr = DB::table('student_enrollments')
                ->whereNull('deleted_at')
                ->where('student_id', $studentId)
                ->orderByRaw("CASE WHEN status = 'active' THEN 0 ELSE 1 END")
                ->orderByDesc('id')
                ->first(['branch_id']);
            $enrBranch = $enr->branch_id ?? null;
        }
        if ($enrBranch === null) {
            $stu = DB::table('students')->where('id', $studentId)->first(['branch_id', 'batch_id']);
            $enrBranch = $stu->branch_id ?? null;
            if ($enrBranch === null && !empty($stu->batch_id)) {
                $enrBranch = DB::table('batchs')->where('id', $stu->batch_id)->value('branch_id');
            }
        }
        return $this->mapEnrollmentBranch($enrBranch !== null ? (int) $enrBranch : null);
    }

    public function effectiveBranchForFee(FeesTransections $fee): int
    {
        $allowed = $this->allowedCollectionBranches();
        if (!empty($fee->branch_id) && in_array((int) $fee->branch_id, $allowed, true)) {
            return (int) $fee->branch_id;
        }
        return $this->defaultBranchForStudent((int) $fee->student_id, $fee->enrollment_id ? (int) $fee->enrollment_id : null);
    }

    public function resolveCategoryId(int $branchId, int|string $paymentType): int
    {
        $typeKey = (string) ((int) $paymentType ?: 1);
        $branchKey = (string) $branchId;
        $map = $this->categoryMap();

        if (!empty($map[$branchKey][$typeKey])) {
            $cat = IncomeCategoris::whereNull('deleted_at')
                ->where('id', (int) $map[$branchKey][$typeKey])
                ->where('branch_id', $branchId)
                ->first();
            if ($cat) {
                return (int) $cat->id;
            }
        }

        // Keyword fallback in the target branch
        $keywords = match ($typeKey) {
            '2' => ['রেজিস্টেশন', 'রেজিস্ট্রেশন', 'BTEB'],
            '3' => ['NSDA'],
            default => ['কোর্স ফি'],
        };

        foreach ($keywords as $kw) {
            $cat = IncomeCategoris::whereNull('deleted_at')
                ->where('branch_id', $branchId)
                ->where('categoris', 'LIKE', '%' . $kw . '%')
                ->orderBy('id')
                ->first();
            if ($cat) {
                return (int) $cat->id;
            }
        }

        // Create missing category safely
        $label = match ($typeKey) {
            '2' => 'BTEB রেজিস্ট্রেশন ফি',
            '3' => 'NSDA রেজিস্ট্রেশন ফি',
            default => 'কোর্স ফি',
        };
        $newId = DB::table('income_categoris')->insertGetId([
            'branch_id' => $branchId,
            'categoris' => $label,
            'IsActive' => 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        // Persist in category map so future lookups stay fast and consistent
        $map[$branchKey][$typeKey] = (int) $newId;
        DB::table('settings')->updateOrInsert(
            ['key' => 'fee_auto_income_category_map'],
            ['value' => json_encode($map), 'updated_at' => now()]
        );

        return (int) $newId;
    }

    public function channelLabel(mixed $channel): string
    {
        return match ((int) $channel) {
            2 => 'bKash / Mobile Banking',
            3 => 'Bank Transfer',
            default => 'Cash',
        };
    }

    public function paymentTypeLabel(mixed $paymentType): string
    {
        return match ((string) $paymentType) {
            '2' => 'BTEB Reg Fee',
            '3' => 'NSDA Reg Fee',
            default => 'Course Fee',
        };
    }

    /**
     * Synchronize the linked income row for a fee transaction.
     * - Approved (status=0) + not deleted -> create/restore/update linked income
     *   (initial create and restore require fee_auto_income_enabled=1 and paiddate >= effective_date).
     * - Pending/Reverted (status!=0) or deleted -> soft-delete linked income.
     */
    public function syncFee(FeesTransections $fee, ?int $actorUserId = null): ?Income
    {
        $existing = Income::withTrashed()->where('linked_fee_id', $fee->id)->first();
        $isDeleted = !empty($fee->deleted_at);
        $isApproved = ((int) ($fee->status ?? 0)) === 0;

        if ($isDeleted || !$isApproved) {
            if ($existing && !$existing->trashed()) {
                $existing->deleted_at = now();
                $existing->save();
                Cache::forget('home_page_data_v1');
            }
            return null;
        }

        $paidDate = substr((string) ($fee->paiddate ?? ''), 0, 10);
        $effectiveDate = $this->effectiveDate();
        $qualifiesForNewPost = $this->isEnabled() && $paidDate !== '' && $paidDate >= $effectiveDate;

        // If no active row yet, enforce forward-only go-live guard
        if ((!$existing || $existing->trashed()) && !$qualifiesForNewPost) {
            return null;
        }

        $branchId = $this->effectiveBranchForFee($fee);
        $categoryId = $this->resolveCategoryId($branchId, (int) ($fee->paymentType ?: 1));

        $student = Students::find($fee->student_id);
        $studentName = trim((string) ($student?->sname ?? '')) ?: ("Student #{$fee->student_id}");

        $courseName = 'N/A';
        if (!empty($fee->enrollment_id)) {
            $cName = DB::table('student_enrollments as e')
                ->leftJoin('courses as c', 'c.id', '=', 'e.course_id')
                ->where('e.id', $fee->enrollment_id)
                ->value('c.name');
            if ($cName) {
                $courseName = (string) $cName;
            }
        } elseif (!empty($student?->course_id)) {
            $cName = DB::table('courses')->where('id', $student->course_id)->value('name');
            if ($cName) {
                $courseName = (string) $cName;
            }
        }

        $typeLabel = $this->paymentTypeLabel($fee->paymentType);
        $channelLabel = $this->channelLabel($fee->channel);
        $invoiceCode = 'icbd' . $fee->id;

        $title = Str::limit("{$typeLabel} — {$studentName} ({$courseName}) [{$invoiceCode}]", 191, '');
        $descParts = [
            "Auto-posted from Fee #{$fee->id} ({$invoiceCode})",
            'Enrollment: ' . ($fee->enrollment_id ? "#{$fee->enrollment_id}" : 'N/A'),
            "Course: {$courseName}",
            "Channel: {$channelLabel}",
        ];
        if (!empty($fee->trxID)) {
            $descParts[] = "TrxID: {$fee->trxID}";
        }
        if (!empty($fee->paymentID)) {
            $descParts[] = "PaymentID: {$fee->paymentID}";
        }
        if (!empty($fee->paidremark)) {
            $descParts[] = "Remark: {$fee->paidremark}";
        }
        $description = implode(' | ', $descParts);

        $amount = number_format((float) $fee->paidamount, 2, '.', '');
        // Trim trailing .00 to match existing string style cleanly (e.g. "1500" or "1500.50")
        if (str_ends_with($amount, '.00')) {
            $amount = substr($amount, 0, -3);
        }

        $income = $existing ?? new Income();
        $income->forceFill([
            'user_id' => $actorUserId ?? $fee->user_id,
            'linked_fee_id' => (int) $fee->id,
            'branch_id' => $branchId,
            'categoris_id' => $categoryId,
            'invoiceID' => $invoiceCode,
            'invoiceDate' => $paidDate !== '' ? $paidDate : now()->toDateString(),
            'createDate' => $paidDate !== '' ? $paidDate : now()->toDateString(),
            'title' => $title,
            'recever' => Str::limit($studentName, 191, ''),
            'seller' => $channelLabel,
            'description' => $description,
            'amount' => $amount,
            'IsActive' => 2, // Accept
            'deleted_at' => null,
        ]);
        $income->save();

        Cache::forget('home_page_data_v1');

        return $income;
    }

    public function removeLinkedIncome(int $feeId): bool
    {
        $existing = Income::whereNull('deleted_at')->where('linked_fee_id', $feeId)->first();
        if (!$existing) {
            return false;
        }
        $existing->deleted_at = now();
        $existing->save();
        Cache::forget('home_page_data_v1');
        return true;
    }
}
