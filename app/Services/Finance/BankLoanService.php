<?php

namespace App\Services\Finance;

use App\Models\BankLoan;
use App\Models\EmiInstallment;
use App\Models\Expanse;
use App\Models\ExpanseCategoris;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BankLoanService
{
    public const STATUS_ACTIVE = 'active';
    public const STATUS_OVERDUE = 'overdue';
    public const STATUS_SETTLED = 'settled';

    public const APPROVAL_PENDING = 'pending_approval';
    public const APPROVAL_APPROVED = 'approved';
    public const APPROVAL_REJECTED = 'rejected';

    /**
     * EMI Calculator for NEW loans only (never mutates existing loans).
     */
    public function calculateEmi(float $principal, float $annualRatePct, int $termMonths, string $method = 'flat'): float
    {
        if ($principal <= 0 || $termMonths <= 0) {
            return 0.0;
        }
        $method = strtolower(trim($method)) === 'reducing' ? 'reducing' : 'flat';

        if ($method === 'reducing') {
            if ($annualRatePct <= 0) {
                return round($principal / $termMonths, 2);
            }
            $r = ($annualRatePct / 100.0) / 12.0;
            $factor = pow(1 + $r, $termMonths);
            return round($principal * $r * $factor / ($factor - 1), 2);
        }

        // Flat rate: Total Interest = P * (rate/100) * (term/12)
        $totalInterest = $principal * ($annualRatePct / 100.0) * ($termMonths / 12.0);
        return round(($principal + $totalInterest) / $termMonths, 2);
    }

    /**
     * Auto-derive maturity date = last day of month (termMonths - 1) months after loan_date.
     */
    public function deriveMaturityDate(string $loanDate, int $termMonths): string
    {
        $start = Carbon::parse($loanDate, 'Asia/Dhaka');
        return $start->copy()->addMonths(max(0, $termMonths - 1))->endOfMonth()->toDateString();
    }

    /**
     * Compute authoritative display status & overdue metrics for one installment.
     */
    public function computeInstallmentDisplay(EmiInstallment $emi, ?Carbon $today = null): array
    {
        $today = ($today ?: now('Asia/Dhaka'))->copy()->startOfDay();
        $approval = (string) ($emi->approval_status ?: self::APPROVAL_APPROVED);
        $status = strtolower((string) ($emi->status ?: 'pending'));
        $dueRaw = $emi->due_date ?: $emi->payment_date;
        $dueDate = $dueRaw ? Carbon::parse((string) $dueRaw, 'Asia/Dhaka')->startOfDay() : null;

        if ($status === 'paid') {
            $isSavingsAdj = stripos((string) ($emi->payment_method ?? ''), 'savings adjustment') !== false;
            return [
                'display_status' => 'paid',
                'display_label' => $isSavingsAdj ? 'Paid (Savings Adj)' : 'Paid',
                'is_savings_adjusted' => $isSavingsAdj,
                'days_overdue' => 0,
                'can_approve' => false,
                'can_reject' => false,
                'can_mark_paid' => false,
                'can_revert' => true,
            ];
        }

        if (in_array($status, ['void', 'adjusted'], true)) {
            return [
                'display_status' => 'void',
                'display_label' => 'Void / Adjusted',
                'is_savings_adjusted' => false,
                'days_overdue' => 0,
                'can_approve' => false,
                'can_reject' => false,
                'can_mark_paid' => false,
                'can_revert' => false,
            ];
        }

        if ($approval === self::APPROVAL_REJECTED || $status === 'rejected') {
            return [
                'display_status' => 'rejected',
                'display_label' => 'Rejected',
                'days_overdue' => 0,
                'can_approve' => false,
                'can_reject' => false,
                'can_mark_paid' => false,
                'can_revert' => false,
            ];
        }

        if ($approval === self::APPROVAL_PENDING) {
            return [
                'display_status' => 'pending_approval',
                'display_label' => 'Generated — Pending Approval',
                'days_overdue' => 0,
                'can_approve' => true,
                'can_reject' => true,
                'can_mark_paid' => false,
                'can_revert' => false,
            ];
        }

        // Approved & Unpaid
        $daysOverdue = 0;
        if ($dueDate && $dueDate->lt($today)) {
            $daysOverdue = (int) $dueDate->diffInDays($today);
            return [
                'display_status' => 'overdue',
                'display_label' => 'Overdue',
                'days_overdue' => $daysOverdue,
                'can_approve' => false,
                'can_reject' => false,
                'can_mark_paid' => true,
                'can_revert' => false,
            ];
        }

        return [
            'display_status' => 'approved',
            'display_label' => 'Approved (Due)',
            'days_overdue' => 0,
            'can_approve' => false,
            'can_reject' => false,
            'can_mark_paid' => true,
            'can_revert' => false,
        ];
    }

    /**
     * Compute complete financial summary for a BankLoan without mutating legacy EMI rates.
     */
    public function computeLoanSummary(BankLoan $loan, ?Collection $emis = null, ?Carbon $today = null): array
    {
        $today = ($today ?: now('Asia/Dhaka'))->copy()->startOfDay();
        $todayYm = $today->format('Y-m');

        $allEmis = $emis ?? EmiInstallment::whereNull('deleted_at')
            ->where('bank_loan_id', $loan->id)
            ->get();

        $activeEmis = $allEmis->filter(
            fn (EmiInstallment $e) => ($e->approval_status ?: self::APPROVAL_APPROVED) !== self::APPROVAL_REJECTED
                && !in_array(strtolower((string) $e->status), ['rejected', 'void', 'adjusted'], true)
        );

        $isInterestOnly = (bool) ($loan->is_interest_only ?? false);
        $emiAmount = (float) ($loan->installment_count ?? 0);
        $termMonths = (int) ($loan->loan_term_months ?? 0);
        $principalAmount = round((float) ($loan->loan_amount ?? 0), 2);
        $contractPayable = round($emiAmount * $termMonths, 2);
        $scheduledPayable = round((float) $activeEmis->sum('emi_amount'), 2);
        $totalPayable = $isInterestOnly
            ? $principalAmount
            : ($contractPayable > 0 ? $contractPayable : $scheduledPayable);

        $paidEmis = $activeEmis->filter(fn (EmiInstallment $e) => strtolower((string) $e->status) === 'paid');
        $savingsAdjEmis = $paidEmis->filter(fn (EmiInstallment $e) => stripos((string) ($e->payment_method ?? ''), 'savings adjustment') !== false);
        $cashPaidEmis = $paidEmis->reject(fn (EmiInstallment $e) => stripos((string) ($e->payment_method ?? ''), 'savings adjustment') !== false);

        $cashPaid = round((float) $cashPaidEmis->sum('emi_amount'), 2);
        $savingsAdjustedPaid = round((float) $savingsAdjEmis->sum('emi_amount'), 2);
        $totalPaid = round($cashPaid + $savingsAdjustedPaid, 2);

        $storedStatusCheck = strtolower((string) ($loan->status ?: self::STATUS_ACTIVE));
        $isSettledEarly = $isInterestOnly
            ? in_array($storedStatusCheck, ['settled', 'closed', 'completed'], true)
            : (in_array($storedStatusCheck, ['settled', 'closed', 'completed'], true)
                || ($totalPayable > 0 && $totalPaid >= ($totalPayable - 0.01)));

        $settlementAdjustment = ($isSettledEarly && !$isInterestOnly)
            ? round(max(0.0, $totalPayable - $totalPaid), 2)
            : 0.0;
        $outstanding = $isInterestOnly
            ? ($isSettledEarly ? 0.0 : $principalAmount)
            : ($isSettledEarly ? 0.0 : round(max(0.0, $totalPayable - $totalPaid), 2));

        $initialSavings = round((float) ($loan->savings_amount ?? 0), 2);
        $emiSavings = round((float) $activeEmis->sum('savings_amount'), 2);
        $paidEmiSavings = round((float) $paidEmis->sum('savings_amount'), 2);
        $totalSavings = round($initialSavings + $emiSavings, 2);

        $pendingApprovalCount = 0;
        $approvedDueCount = 0;
        $overdueCount = 0;
        $overdueAmount = 0.0;
        $dueThisMonthCount = 0;
        $dueThisMonthAmount = 0.0;

        foreach ($activeEmis as $e) {
            $disp = $this->computeInstallmentDisplay($e, $today);
            if ($disp['display_status'] === 'pending_approval') {
                $pendingApprovalCount++;
            } elseif ($disp['display_status'] === 'overdue') {
                $overdueCount++;
                $overdueAmount += (float) $e->emi_amount;
            } elseif ($disp['display_status'] === 'approved') {
                $approvedDueCount++;
            }

            // Due this month = unpaid non-rejected installment whose billing_month/due_date is current month
            if (strtolower((string) $e->status) !== 'paid') {
                $ym = $e->billing_month ?: ($e->due_date ? substr((string) $e->due_date, 0, 7) : ($e->payment_date ? substr((string) $e->payment_date, 0, 7) : null));
                if ($ym === $todayYm) {
                    $dueThisMonthCount++;
                    $dueThisMonthAmount += (float) $e->emi_amount;
                }
            }
        }

        // Determine computed loan status: Settled -> Overdue (past maturity with outstanding) -> Active
        $storedStatus = strtolower((string) ($loan->status ?: self::STATUS_ACTIVE));
        $isSettled = $isInterestOnly
            ? in_array($storedStatus, ['settled', 'closed', 'completed'], true)
            : (($totalPayable > 0 && $totalPaid >= ($totalPayable - 0.01))
                || in_array($storedStatus, ['settled', 'closed', 'completed'], true));

        $maturityPast = !empty($loan->maturity_date)
            && Carbon::parse((string) $loan->maturity_date, 'Asia/Dhaka')->startOfDay()->lt($today);

        if ($isSettled) {
            $computedStatus = self::STATUS_SETTLED;
        } elseif ($maturityPast && $outstanding > 0.01) {
            $computedStatus = self::STATUS_OVERDUE;
        } else {
            $computedStatus = self::STATUS_ACTIVE;
        }

        return [
            'emi_amount' => $emiAmount,
            'term_months' => $termMonths,
            'is_interest_only' => $isInterestOnly,
            'total_payable' => $totalPayable,
            'scheduled_payable' => $scheduledPayable,
            'scheduled_count' => $activeEmis->count(),
            'future_remaining_count' => max(0, $termMonths - $activeEmis->count()),
            'total_paid' => $totalPaid,
            'cash_paid' => $cashPaid,
            'savings_adjusted_paid' => $savingsAdjustedPaid,
            'settlement_adjustment' => $settlementAdjustment,
            'paid_count' => $paidEmis->count(),
            'cash_paid_count' => $cashPaidEmis->count(),
            'savings_adj_count' => $savingsAdjEmis->count(),
            'outstanding' => $outstanding,
            'initial_savings' => $initialSavings,
            'emi_savings' => $emiSavings,
            'paid_emi_savings' => $paidEmiSavings,
            'total_savings' => $totalSavings,
            'pending_approval_count' => $pendingApprovalCount,
            'approved_due_count' => $approvedDueCount,
            'overdue_count' => $overdueCount,
            'overdue_amount' => round($overdueAmount, 2),
            'due_this_month_count' => $dueThisMonthCount,
            'due_this_month_amount' => round($dueThisMonthAmount, 2),
            'pending_interest_amount' => $isInterestOnly
                ? round((float) $activeEmis->filter(fn (EmiInstallment $e) => strtolower((string) $e->status) !== 'paid')->sum('emi_amount'), 2)
                : 0.0,
            'annual_interest_amount' => $isInterestOnly
                ? round($principalAmount * ((float) ($loan->interest_rate ?? 0) / 100.0), 2)
                : 0.0,
            'next_interest_month' => $isInterestOnly ? (function () use ($activeEmis, $today) {
                $maxYm = $activeEmis->map(fn (EmiInstallment $e) => $e->billing_month ?: ($e->due_date ? substr((string) $e->due_date, 0, 7) : null))->filter()->max();
                $yr = $maxYm ? ((int) substr($maxYm, 0, 4) + 1) : ((int) $today->year + 1);
                return "Dec {$yr}";
            })() : null,
            'computed_status' => $computedStatus,
            'is_settled' => $isSettled,
        ];
    }

    /**
     * Synchronize stored bank_loans.status & settled_at with paid totals and maturity.
     */
    public function refreshLoanStatus(BankLoan $loan): BankLoan
    {
        $summary = $this->computeLoanSummary($loan);
        $targetStatus = $summary['computed_status'];

        $dirty = false;
        if ($loan->status !== $targetStatus) {
            $loan->status = $targetStatus;
            $dirty = true;
        }
        if ($targetStatus === self::STATUS_SETTLED && !$loan->settled_at) {
            $loan->settled_at = now();
            $dirty = true;
        } elseif ($targetStatus !== self::STATUS_SETTLED && $loan->settled_at !== null) {
            $loan->settled_at = null;
            $dirty = true;
        }
        if ($dirty) {
            $loan->save();
        }
        return $loan;
    }

    /**
     * Auto-generate monthly installments in the last 7 days of each month (due date = last day of month).
     * Idempotent per (bank_loan_id, billing_month). Never generates for Settled/Closed loans.
     */
    public function generateMonthlyInstallments(?Carbon $asOf = null, bool $forceWindow = false, ?int $loanId = null): array
    {
        $asOf = ($asOf ?: now('Asia/Dhaka'))->copy()->setTimezone('Asia/Dhaka');
        $dueDate = $asOf->copy()->endOfMonth();
        $windowStart = $dueDate->copy()->subDays(7);
        $billingMonth = $asOf->format('Y-m');
        $withinWindow = $asOf->toDateString() >= $windowStart->toDateString();

        if (!$forceWindow && !$withinWindow) {
            return [
                'within_window' => false,
                'billing_month' => $billingMonth,
                'due_date' => $dueDate->toDateString(),
                'window_start' => $windowStart->toDateString(),
                'generated' => 0,
                'skipped' => 0,
                'settled_skipped' => 0,
                'items' => [],
                'message' => "Auto-generation window for {$billingMonth} opens on {$windowStart->toDateString()} (7 days before {$dueDate->toDateString()}).",
            ];
        }

        $query = BankLoan::whereNull('deleted_at')->orderBy('id');
        if ($loanId) {
            $query->where('id', $loanId);
        }
        $loans = $query->get();

        $generated = 0;
        $skipped = 0;
        $settledSkipped = 0;
        $createdItems = [];

        foreach ($loans as $loan) {
            $summary = $this->computeLoanSummary($loan, null, $asOf);
            if ($summary['is_settled']) {
                $this->refreshLoanStatus($loan);
                $settledSkipped++;
                continue;
            }

            // Skip closed/settled stored statuses explicitly
            if (in_array(strtolower((string) $loan->status), ['settled', 'closed', 'completed'], true)) {
                $settledSkipped++;
                continue;
            }

            $isInterestOnlyLoan = (bool) ($loan->is_interest_only ?? false);

            // Interest-only / CC revolving loans: generate ONE annual interest installment in December only
            if ($isInterestOnlyLoan && (int) $asOf->month !== 12) {
                $skipped++;
                continue;
            }

            $emiAmt = $isInterestOnlyLoan
                ? round((float) $loan->loan_amount * ((float) ($loan->interest_rate ?? 0) / 100.0), 2)
                : (float) ($loan->installment_count ?? 0);
            $term = (int) ($loan->loan_term_months ?? 0);
            if ($emiAmt <= 0 || (!$isInterestOnlyLoan && $term <= 0)) {
                $skipped++;
                continue;
            }

            // Check loan active date range (startMonth .. endMonth)
            $startMonth = $loan->loan_date ? Carbon::parse((string) $loan->loan_date, 'Asia/Dhaka')->format('Y-m') : null;
            $derivedEndMonth = (!$isInterestOnlyLoan && $loan->loan_date && $term > 0)
                ? Carbon::parse((string) $loan->loan_date, 'Asia/Dhaka')->addMonths(max(0, $term - 1))->format('Y-m')
                : null;
            $maturityMonth = $loan->maturity_date ? Carbon::parse((string) $loan->maturity_date, 'Asia/Dhaka')->format('Y-m') : null;
            $maxMonth = ($maturityMonth && $derivedEndMonth)
                ? max($maturityMonth, $derivedEndMonth)
                : ($maturityMonth ?: $derivedEndMonth);

            if ($startMonth && $billingMonth < $startMonth) {
                $skipped++;
                continue;
            }
            if (!$isInterestOnlyLoan && $maxMonth && $billingMonth > $maxMonth) {
                $skipped++;
                continue;
            }

            // Cap non-rejected active installments at loan_term_months (skip cap for interest-only loans)
            if (!$isInterestOnlyLoan && $summary['scheduled_count'] >= $term) {
                $skipped++;
                continue;
            }

            // Idempotency: skip if any active non-rejected installment already exists for this loan + month
            $alreadyExists = EmiInstallment::whereNull('deleted_at')
                ->where('bank_loan_id', $loan->id)
                ->where('billing_month', $billingMonth)
                ->where('approval_status', '!=', self::APPROVAL_REJECTED)
                ->exists();

            if ($alreadyExists) {
                $skipped++;
                continue;
            }

            $emi = EmiInstallment::create([
                'bank_loan_id' => $loan->id,
                'shareholder_id' => $loan->shareholder_id,
                'billing_month' => $billingMonth,
                'due_date' => $dueDate->toDateString(),
                'payment_date' => $dueDate->toDateString(),
                'emi_amount' => $emiAmt,
                'savings_amount' => 0.00,
                'payment_method' => null,
                'status' => 'pending',
                'approval_status' => self::APPROVAL_PENDING,
                'is_auto_generated' => true,
                'remarks' => $isInterestOnlyLoan
                    ? "Annual CC interest ({$loan->interest_rate}% × ৳" . number_format((float) $loan->loan_amount, 2) . ") — due {$dueDate->toDateString()}"
                    : "Auto-generated monthly EMI ({$billingMonth})",
            ]);

            $generated++;
            $createdItems[] = [
                'id' => (int) $emi->id,
                'bank_loan_id' => (int) $loan->id,
                'bank_name' => $loan->bank_name,
                'billing_month' => $billingMonth,
                'due_date' => $dueDate->toDateString(),
                'emi_amount' => $emiAmt,
                'approval_status' => self::APPROVAL_PENDING,
            ];
        }

        return [
            'within_window' => $withinWindow,
            'forced' => $forceWindow,
            'billing_month' => $billingMonth,
            'due_date' => $dueDate->toDateString(),
            'window_start' => $windowStart->toDateString(),
            'generated' => $generated,
            'skipped' => $skipped,
            'settled_skipped' => $settledSkipped,
            'items' => $createdItems,
            'message' => $generated > 0
                ? "Generated {$generated} installment(s) for {$billingMonth} (Pending Approval)."
                : "No new installments needed for {$billingMonth} ({$skipped} already scheduled/outside cycle, {$settledSkipped} settled).",
        ];
    }

    /**
     * Lightweight hourly lazy trigger so auto-generation runs on page load even without OS cron.
     */
    public function maybeRunLazyGeneration(): void
    {
        $now = now('Asia/Dhaka');
        $cacheKey = 'p6_loan_lazy_autogen_' . $now->format('Y-m-d_H');
        if (Cache::has($cacheKey)) {
            return;
        }
        Cache::put($cacheKey, 1, 3600);
        try {
            $this->generateMonthlyInstallments($now, false);
        } catch (\Throwable) {
            // Never break page loads
        }
    }

    /**
     * Approve a generated installment (Pending Approval -> Approved / Payable Due). Approve != Paid.
     */
    public function approveInstallment(EmiInstallment $emi, int $adminId): EmiInstallment
    {
        if (strtolower((string) $emi->status) === 'paid') {
            throw ValidationException::withMessages(['status' => ['Paid installments cannot be re-approved.']]);
        }
        if ($emi->approval_status === self::APPROVAL_APPROVED) {
            throw ValidationException::withMessages(['approval_status' => ['This installment is already approved.']]);
        }
        if ($emi->approval_status === self::APPROVAL_REJECTED) {
            throw ValidationException::withMessages(['approval_status' => ['Rejected installments are void. Regenerate or create a new installment instead.']]);
        }

        $emi->update([
            'approval_status' => self::APPROVAL_APPROVED,
            'status' => 'pending',
            'approved_by' => $adminId,
            'approved_at' => now(),
            'rejected_reason' => null,
        ]);

        return $emi->fresh();
    }

    /**
     * Reject a generated installment with mandatory reason (marks void so month can be regenerated).
     */
    public function rejectInstallment(EmiInstallment $emi, int $adminId, string $reason): EmiInstallment
    {
        $reason = trim(strip_tags($reason));
        if (mb_strlen($reason) < 3) {
            throw ValidationException::withMessages(['rejected_reason' => ['Rejection reason is required (minimum 3 characters).']]);
        }
        if (strtolower((string) $emi->status) === 'paid') {
            throw ValidationException::withMessages(['status' => ['Cannot reject a Paid installment. Revert it to Pending first.']]);
        }
        if ($emi->approval_status === self::APPROVAL_REJECTED) {
            throw ValidationException::withMessages(['approval_status' => ['This installment is already rejected.']]);
        }

        $emi->update([
            'approval_status' => self::APPROVAL_REJECTED,
            'status' => 'rejected',
            'approved_by' => $adminId,
            'approved_at' => now(),
            'rejected_reason' => substr($reason, 0, 500),
        ]);

        return $emi->fresh();
    }

    /**
     * Resolve Expense category (branch + category) for a paid loan EMI (forward-only).
     * Owner rule: bank_name contains "Bank" -> #18 ব্যাংক লোন; otherwise -> #17 এনজিও লোন.
     */
    public function resolveExpenseCategory(BankLoan $loan): array
    {
        $branchId = (int) ($loan->branch_id ?: 1);
        $isBank = stripos((string) $loan->bank_name, 'bank') !== false;

        if ($isBank) {
            $cat = ExpanseCategoris::whereNull('deleted_at')
                ->where('branch_id', $branchId)
                ->where('categoris', 'LIKE', '%ব্যাংক লোন%')
                ->first();
            if (!$cat) {
                $cat = ExpanseCategoris::whereNull('deleted_at')->find(18);
            }
            return [
                'branch_id' => $cat ? (int) $cat->branch_id : 1,
                'category_id' => $cat ? (int) $cat->id : 18,
                'category_name' => $cat ? (string) $cat->categoris : 'ব্যাংক লোন',
            ];
        }

        $cat = ExpanseCategoris::whereNull('deleted_at')
            ->where('branch_id', $branchId)
            ->where(function ($q) {
                $q->where('categoris', 'LIKE', '%এনজিও লোন%')
                  ->orWhere('categoris', 'LIKE', '%NGO লোন%');
            })
            ->first();
        if (!$cat) {
            $cat = ExpanseCategoris::whereNull('deleted_at')->find(17);
        }

        return [
            'branch_id' => $cat ? (int) $cat->branch_id : 1,
            'category_id' => $cat ? (int) $cat->id : 17,
            'category_name' => $cat ? (string) $cat->categoris : 'এনজিও লোন',
        ];
    }

    /**
     * Mark an Approved installment as Paid, post forward-only linked Expense, and auto-settle loan if paid in full.
     */
    public function markPaid(EmiInstallment $emi, array $data, int $adminId, string $adminName = 'Admin'): array
    {
        if (strtolower((string) $emi->status) === 'paid') {
            throw ValidationException::withMessages(['status' => ['This installment is already marked as Paid.']]);
        }
        if (($emi->approval_status ?: self::APPROVAL_APPROVED) !== self::APPROVAL_APPROVED) {
            throw ValidationException::withMessages([
                'approval_status' => ['Only Approved installments can be marked Paid. Please approve this installment first.'],
            ]);
        }

        $loan = BankLoan::whereNull('deleted_at')->find($emi->bank_loan_id);
        if (!$loan) {
            throw ValidationException::withMessages(['bank_loan_id' => ['Parent bank loan not found.']]);
        }

        return DB::transaction(function () use ($emi, $loan, $data, $adminId, $adminName) {
            $amount = isset($data['emi_amount']) && is_numeric($data['emi_amount'])
                ? (float) $data['emi_amount']
                : (float) $emi->emi_amount;
            $savings = array_key_exists('savings_amount', $data) && $data['savings_amount'] !== null && $data['savings_amount'] !== ''
                ? (float) $data['savings_amount']
                : (float) ($emi->savings_amount ?? 0);
            $payDate = !empty($data['payment_date'])
                ? Carbon::parse((string) $data['payment_date'], 'Asia/Dhaka')->toDateString()
                : now('Asia/Dhaka')->toDateString();
            $method = !empty($data['payment_method']) ? trim((string) $data['payment_method']) : 'Cash';
            $remarks = array_key_exists('remarks', $data)
                ? (trim(strip_tags((string) ($data['remarks'] ?? ''))) ?: $emi->remarks)
                : $emi->remarks;

            // Create linked Expense (forward-only)
            $catInfo = $this->resolveExpenseCategory($loan);
            $monthLabel = $emi->billing_month ?: substr($payDate, 0, 7);

            $expense = Expanse::create([
                'user_id' => $adminId,
                'branch_id' => $catInfo['branch_id'],
                'categoris_id' => $catInfo['category_id'],
                'invoiceID' => 'EMI-' . $emi->id,
                'invoiceDate' => $payDate,
                'title' => "Loan EMI - {$loan->bank_name} ({$monthLabel})",
                'seller' => $adminName,
                'recever' => $loan->bank_name,
                'description' => "Auto-posted from Bank Loan #{$loan->id} EMI #{$emi->id} ({$method})" . ($remarks ? " — {$remarks}" : ''),
                'amount' => (string) round($amount, 2),
                'createDate' => now('Asia/Dhaka')->toDateString(),
                'IsActive' => 2, // Accept (counted in financial reports)
            ]);

            $emi->update([
                'emi_amount' => $amount,
                'savings_amount' => $savings,
                'payment_date' => $payDate,
                'payment_method' => $method,
                'paid_by' => $adminId,
                'received_by' => $emi->received_by ?: $adminId,
                'paid_at' => now('Asia/Dhaka'),
                'status' => 'paid',
                'linked_expense_id' => $expense->id,
                'remarks' => $remarks,
            ]);

            $loan = $this->refreshLoanStatus($loan);

            return [
                'installment' => $emi->fresh(),
                'expense' => $expense,
                'expense_category' => $catInfo,
                'loan_status' => $loan->status,
                'loan_settled' => $loan->status === self::STATUS_SETTLED,
            ];
        });
    }

    /**
     * Revert a Paid installment back to Approved/Pending, clear paid_at, remove linked Expense, and re-evaluate loan status.
     */
    public function revertToPending(EmiInstallment $emi): array
    {
        if (strtolower((string) $emi->status) !== 'paid') {
            throw ValidationException::withMessages(['status' => ['Only Paid installments can be reverted to Pending.']]);
        }

        return DB::transaction(function () use ($emi) {
            $removedExpenseId = null;
            if ($emi->linked_expense_id) {
                $exp = Expanse::withTrashed()->find($emi->linked_expense_id);
                if ($exp) {
                    $removedExpenseId = (int) $exp->id;
                    $exp->forceDelete();
                }
            }

            $emi->update([
                'status' => 'pending',
                'approval_status' => self::APPROVAL_APPROVED,
                'paid_at' => null,
                'linked_expense_id' => null,
            ]);

            $loan = BankLoan::whereNull('deleted_at')->find($emi->bank_loan_id);
            if ($loan) {
                $loan = $this->refreshLoanStatus($loan);
            }

            return [
                'installment' => $emi->fresh(),
                'removed_expense_id' => $removedExpenseId,
                'loan_status' => $loan?->status,
            ];
        });
    }

    /**
     * Portfolio-wide totals for Bank Loans page and Admin Dashboard widget + approval/overdue badge.
     */
    public function portfolioSummary(?Carbon $today = null): array
    {
        $today = ($today ?: now('Asia/Dhaka'))->copy()->startOfDay();
        $loans = BankLoan::whereNull('deleted_at')->orderBy('id')->get();
        $emisByLoan = EmiInstallment::whereNull('deleted_at')
            ->whereIn('bank_loan_id', $loans->pluck('id')->all())
            ->get()
            ->groupBy('bank_loan_id');

        $totalPrincipal = 0.0;
        $totalPayable = 0.0;
        $totalScheduled = 0.0;
        $totalPaid = 0.0;
        $totalOutstanding = 0.0;
        $dueThisMonth = 0.0;
        $dueThisMonthCount = 0;
        $overdueAmount = 0.0;
        $overdueCount = 0;
        $pendingApprovalCount = 0;
        $activeLoans = 0;
        $overdueLoans = 0;
        $settledLoans = 0;

        foreach ($loans as $loan) {
            $s = $this->computeLoanSummary($loan, $emisByLoan->get($loan->id, collect()), $today);
            $totalPrincipal += (float) $loan->loan_amount;
            $totalPayable += $s['total_payable'];
            $totalScheduled += $s['scheduled_payable'];
            $totalPaid += $s['total_paid'];
            $totalOutstanding += $s['outstanding'];
            $dueThisMonth += $s['due_this_month_amount'];
            $dueThisMonthCount += $s['due_this_month_count'];
            $overdueAmount += $s['overdue_amount'];
            $overdueCount += $s['overdue_count'];
            $pendingApprovalCount += $s['pending_approval_count'];

            if ($s['computed_status'] === self::STATUS_SETTLED) {
                $settledLoans++;
            } elseif ($s['computed_status'] === self::STATUS_OVERDUE) {
                $overdueLoans++;
            } else {
                $activeLoans++;
            }
        }

        return [
            'total_loans' => $loans->count(),
            'active_loans' => $activeLoans,
            'overdue_loans' => $overdueLoans,
            'settled_loans' => $settledLoans,
            'total_principal' => round($totalPrincipal, 2),
            'total_payable' => round($totalPayable, 2),
            'total_scheduled' => round($totalScheduled, 2),
            'total_paid' => round($totalPaid, 2),
            'total_outstanding' => round($totalOutstanding, 2),
            'due_this_month' => round($dueThisMonth, 2),
            'due_this_month_count' => $dueThisMonthCount,
            'overdue_amount' => round($overdueAmount, 2),
            'overdue_count' => $overdueCount,
            'pending_approval_count' => $pendingApprovalCount,
        ];
    }
}
