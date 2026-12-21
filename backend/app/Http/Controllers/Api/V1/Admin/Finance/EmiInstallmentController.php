<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Controller;
use App\Models\BankLoan;
use App\Models\EmiInstallment;
use App\Models\Expanse;
use App\Models\Shareholder;
use App\Services\Finance\BankLoanService;
use App\Traits\ApiResponseTrait;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EmiInstallmentController extends Controller
{
    use ApiResponseTrait;

    public function __construct(
        private readonly BankLoanService $service
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $this->service->maybeRunLazyGeneration();

        $today = now('Asia/Dhaka');
        $baseQuery = EmiInstallment::with([
            'bankLoan:id,bank_name,loan_amount,installment_count,loan_term_months,status',
            'shareholder:id,name,phone',
            'approvedByUser:id,name',
            'paidByUser:id,name',
            'receivedByUser:id,name',
        ])
            ->whereNull('deleted_at')
            ->whereHas('bankLoan', fn ($q) => $q->whereNull('deleted_at'));

        if ($request->filled('bank_loan_id') && ctype_digit((string) $request->get('bank_loan_id'))) {
            $baseQuery->where('bank_loan_id', (int) $request->get('bank_loan_id'));
        }
        if ($request->filled('billing_month') && preg_match('/^\d{4}-\d{2}$/', (string) $request->get('billing_month'))) {
            $baseQuery->where('billing_month', (string) $request->get('billing_month'));
        }
        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $loanIds = BankLoan::whereNull('deleted_at')
                ->where('bank_name', 'LIKE', "%{$search}%")
                ->pluck('id')
                ->all();
            $shIds = Shareholder::whereNull('deleted_at')
                ->where('name', 'LIKE', "%{$search}%")
                ->pluck('id')
                ->all();

            $baseQuery->where(function ($q) use ($search, $loanIds, $shIds) {
                $q->where('payment_method', 'LIKE', "%{$search}%")
                  ->orWhere('billing_month', 'LIKE', "%{$search}%")
                  ->orWhere('remarks', 'LIKE', "%{$search}%");
                if (ctype_digit($search)) {
                    $q->orWhere('id', (int) $search)->orWhere('bank_loan_id', (int) $search);
                }
                if (!empty($loanIds)) {
                    $q->orWhereIn('bank_loan_id', $loanIds);
                }
                if (!empty($shIds)) {
                    $q->orWhereIn('shareholder_id', $shIds);
                }
            });
        }

        $allMatching = $baseQuery
            ->orderByDesc('due_date')
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn (EmiInstallment $e) => $this->formatInstallment($e, $today));

        // Status counts across the filtered loan/search scope
        $counts = [
            'all' => $allMatching->count(),
            'pending_approval' => $allMatching->where('display_status', 'pending_approval')->count(),
            'approved' => $allMatching->where('display_status', 'approved')->count(),
            'overdue' => $allMatching->where('display_status', 'overdue')->count(),
            'paid' => $allMatching->where('display_status', 'paid')->count(),
            'void' => $allMatching->where('display_status', 'void')->count(),
            'rejected' => $allMatching->where('display_status', 'rejected')->count(),
        ];

        $filtered = $allMatching;
        $statusTab = strtolower(trim((string) $request->get('display_status', '')));
        $approvalParam = strtolower(trim((string) $request->get('approval_status', '')));
        $overdueParam = $request->boolean('overdue', false);

        if ($overdueParam) {
            $filtered = $filtered->where('display_status', 'overdue')->values();
        } elseif ($statusTab !== '' && in_array($statusTab, ['pending_approval', 'approved', 'overdue', 'paid', 'void', 'rejected'], true)) {
            $filtered = $filtered->where('display_status', $statusTab)->values();
        } elseif ($approvalParam !== '' && in_array($approvalParam, ['pending_approval', 'approved', 'rejected'], true)) {
            $filtered = $filtered->where('approval_status', $approvalParam)->values();
        } elseif ($request->filled('status')) {
            $st = strtolower((string) $request->get('status'));
            $filtered = $filtered->where('status', $st)->values();
        } else {
            $filtered = $filtered->values();
        }

        $total = $filtered->count();
        $perPage = max(1, min(100, (int) $request->get('per_page', 20)));
        $page = max(1, (int) $request->get('page', 1));
        $lastPage = max(1, (int) ceil($total / $perPage));
        $page = min($page, $lastPage);
        $offset = ($page - 1) * $perPage;
        $pageItems = $filtered->slice($offset, $perPage)->values();

        return $this->apiSuccess($pageItems, 'EMI installments fetched successfully.', 200, [
            'current_page' => $page,
            'last_page' => $lastPage,
            'per_page' => $perPage,
            'total' => $total,
            'from' => $total > 0 ? $offset + 1 : 0,
            'to' => $total > 0 ? $offset + $pageItems->count() : 0,
            'counts' => $counts,
        ]);
    }

    /**
     * Formatted loan options for dropdowns: "#ID — Bank — ৳Amount" with auto-fill EMI + shareholder.
     */
    public function loanOptions(): JsonResponse
    {
        $loans = BankLoan::with('shareholder:id,name')
            ->whereNull('deleted_at')
            ->orderBy('id')
            ->get();

        $options = $loans->map(function (BankLoan $l) {
            $s = $this->service->computeLoanSummary($l);
            $amtFmt = number_format((float) $l->loan_amount, 0);
            return [
                'id' => (int) $l->id,
                'label' => "#{$l->id} — {$l->bank_name} — ৳{$amtFmt}",
                'bank_name' => $l->bank_name,
                'loan_amount' => (float) $l->loan_amount,
                'emi_amount' => (float) $l->installment_count,
                'shareholder_id' => $l->shareholder_id ? (int) $l->shareholder_id : null,
                'shareholder_name' => $l->shareholder?->name ?: '-',
                'computed_status' => $s['computed_status'],
                'outstanding' => $s['outstanding'],
            ];
        })->values();

        return $this->apiSuccess($options, 'Loan options fetched.');
    }

    public function show(int|string $id): JsonResponse
    {
        $emi = EmiInstallment::with([
            'bankLoan:id,bank_name,loan_amount,installment_count,loan_term_months,status',
            'shareholder:id,name,phone',
            'approvedByUser:id,name',
            'paidByUser:id,name',
            'receivedByUser:id,name',
            'linkedExpense:id,invoiceID,invoiceDate,amount,title',
        ])
            ->whereNull('deleted_at')
            ->find($id);

        if (!$emi) {
            return $this->apiError('EMI Installment not found.', 404);
        }

        $row = $this->formatInstallment($emi, now('Asia/Dhaka'));
        $row['linked_expense'] = $emi->linkedExpense ? [
            'id' => (int) $emi->linkedExpense->id,
            'invoiceID' => $emi->linkedExpense->invoiceID,
            'invoiceDate' => $emi->linkedExpense->invoiceDate,
            'amount' => (float) $emi->linkedExpense->amount,
            'title' => $emi->linkedExpense->title,
        ] : null;

        return $this->apiSuccess($row, 'EMI installment fetched successfully.');
    }

    /**
     * Manual installment creation: born Approved (still needs Mark Paid separately).
     * Warns (HTTP 409) if loan+month already has an active non-rejected installment unless confirm_duplicate=true.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'bank_loan_id' => 'required|integer|exists:bank_loans,id',
            'shareholder_id' => 'nullable|integer|exists:shareholders,id',
            'billing_month' => 'nullable|regex:/^\d{4}-\d{2}$/',
            'due_date' => 'nullable|date',
            'payment_date' => 'nullable|date',
            'emi_amount' => 'required|numeric|gt:0',
            'savings_amount' => 'nullable|numeric|min:0',
            'payment_method' => 'nullable|string|max:100',
            'remarks' => 'nullable|string|max:1000',
            'confirm_duplicate' => 'nullable|boolean',
        ]);

        $loan = BankLoan::whereNull('deleted_at')->find((int) $validated['bank_loan_id']);
        if (!$loan) {
            return $this->apiError('Selected bank loan does not exist.', 404);
        }

        $dueRaw = $validated['due_date'] ?? $validated['payment_date'] ?? null;
        if (!$dueRaw && !empty($validated['billing_month'])) {
            $dueDate = Carbon::createFromFormat('Y-m', $validated['billing_month'], 'Asia/Dhaka')->endOfMonth()->toDateString();
        } elseif ($dueRaw) {
            $dueDate = Carbon::parse((string) $dueRaw, 'Asia/Dhaka')->toDateString();
        } else {
            $dueDate = now('Asia/Dhaka')->endOfMonth()->toDateString();
        }

        $billingMonth = !empty($validated['billing_month'])
            ? (string) $validated['billing_month']
            : substr($dueDate, 0, 7);

        // Warn if this loan + billing_month already has a non-rejected installment
        $existing = EmiInstallment::whereNull('deleted_at')
            ->where('bank_loan_id', $loan->id)
            ->where('billing_month', $billingMonth)
            ->where('approval_status', '!=', BankLoanService::APPROVAL_REJECTED)
            ->first();

        if ($existing && !$request->boolean('confirm_duplicate')) {
            return response()->json([
                'success' => false,
                'message' => "Loan #{$loan->id} ({$loan->bank_name}) already has an active installment (#{$existing->id}) for {$billingMonth}. Confirm to create an additional installment.",
                'data' => [
                    'duplicate_warning' => true,
                    'existing_id' => (int) $existing->id,
                    'existing_due_date' => $existing->due_date ?: $existing->payment_date,
                    'existing_status' => $existing->status,
                    'billing_month' => $billingMonth,
                ],
            ], 409);
        }

        $emi = EmiInstallment::create([
            'bank_loan_id' => $loan->id,
            'shareholder_id' => $validated['shareholder_id'] ?? $loan->shareholder_id,
            'billing_month' => $billingMonth,
            'due_date' => $dueDate,
            'payment_date' => $dueDate,
            'emi_amount' => round((float) $validated['emi_amount'], 2),
            'savings_amount' => round((float) ($validated['savings_amount'] ?? 0), 2),
            'payment_method' => !empty($validated['payment_method']) ? trim((string) $validated['payment_method']) : null,
            'status' => 'pending', // Manual create is NEVER born paid
            'approval_status' => BankLoanService::APPROVAL_APPROVED, // Manual create is born Approved
            'is_auto_generated' => false,
            'approved_by' => $request->user()?->id,
            'approved_at' => now(),
            'remarks' => isset($validated['remarks']) ? (trim(strip_tags((string) $validated['remarks'])) ?: null) : null,
        ]);

        $this->service->refreshLoanStatus($loan);
        $emi->load(['bankLoan:id,bank_name,loan_amount', 'shareholder:id,name,phone', 'approvedByUser:id,name']);

        return $this->apiSuccess(
            $this->formatInstallment($emi, now('Asia/Dhaka')),
            'Manual installment created (Approved — ready for Mark Paid).',
            201
        );
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $emi = EmiInstallment::whereNull('deleted_at')->find($id);
        if (!$emi) {
            return $this->apiError('EMI Installment not found.', 404);
        }

        $validated = $request->validate([
            'bank_loan_id' => 'sometimes|required|integer|exists:bank_loans,id',
            'shareholder_id' => 'nullable|integer|exists:shareholders,id',
            'billing_month' => 'nullable|regex:/^\d{4}-\d{2}$/',
            'due_date' => 'nullable|date',
            'payment_date' => 'nullable|date',
            'emi_amount' => 'sometimes|required|numeric|gt:0',
            'savings_amount' => 'nullable|numeric|min:0',
            'payment_method' => 'nullable|string|max:100',
            'remarks' => 'nullable|string|max:1000',
        ]);

        $updates = [];
        foreach (['bank_loan_id', 'shareholder_id', 'billing_month', 'due_date', 'payment_date', 'emi_amount', 'savings_amount', 'payment_method'] as $f) {
            if (array_key_exists($f, $validated)) {
                $updates[$f] = is_string($validated[$f]) ? trim($validated[$f]) : $validated[$f];
            }
        }
        if (array_key_exists('due_date', $updates) && empty($updates['billing_month']) && !empty($updates['due_date'])) {
            $updates['billing_month'] = substr((string) $updates['due_date'], 0, 7);
        }
        if (array_key_exists('remarks', $validated)) {
            $updates['remarks'] = trim(strip_tags((string) ($validated['remarks'] ?? ''))) ?: null;
        }
        if (strtolower((string) $emi->status) !== 'paid') {
            $updates['paid_at'] = null;
        }

        $emi->update($updates);

        // Sync linked expense amount/date if paid
        if (strtolower((string) $emi->status) === 'paid' && $emi->linked_expense_id) {
            $exp = Expanse::find($emi->linked_expense_id);
            if ($exp) {
                $exp->update([
                    'amount' => (string) round((float) $emi->emi_amount, 2),
                    'invoiceDate' => $emi->payment_date ?: $exp->invoiceDate,
                ]);
            }
        }

        $loan = BankLoan::whereNull('deleted_at')->find($emi->bank_loan_id);
        if ($loan) {
            $this->service->refreshLoanStatus($loan);
        }

        $emi->load(['bankLoan:id,bank_name,loan_amount', 'shareholder:id,name,phone', 'approvedByUser:id,name', 'paidByUser:id,name']);
        return $this->apiSuccess($this->formatInstallment($emi, now('Asia/Dhaka')), 'EMI installment updated.');
    }

    public function destroy(int|string $id): JsonResponse
    {
        $emi = EmiInstallment::whereNull('deleted_at')->find($id);
        if (!$emi) {
            return $this->apiError('EMI Installment not found.', 404);
        }

        if ($emi->linked_expense_id) {
            $exp = Expanse::withTrashed()->find($emi->linked_expense_id);
            if ($exp) {
                $exp->forceDelete();
            }
        }

        $loanId = $emi->bank_loan_id;
        $emi->delete();

        $loan = BankLoan::whereNull('deleted_at')->find($loanId);
        if ($loan) {
            $this->service->refreshLoanStatus($loan);
        }

        return $this->apiSuccess(['deleted_id' => (int) $id], 'EMI installment deleted.');
    }

    /**
     * Trigger monthly installment auto-generation ("Generate Now").
     * Gated by installment-generate.
     */
    public function generate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date' => 'nullable|date',
            'billing_month' => 'nullable|regex:/^\d{4}-\d{2}$/',
            'bank_loan_id' => 'nullable|integer|exists:bank_loans,id',
            'force' => 'nullable|boolean',
        ]);

        if (!empty($validated['date'])) {
            $asOf = Carbon::parse((string) $validated['date'], 'Asia/Dhaka');
        } elseif (!empty($validated['billing_month'])) {
            $asOf = Carbon::createFromFormat('Y-m', (string) $validated['billing_month'], 'Asia/Dhaka')->endOfMonth();
        } else {
            $asOf = now('Asia/Dhaka');
        }

        $force = $request->boolean('force', false);
        $loanId = !empty($validated['bank_loan_id']) ? (int) $validated['bank_loan_id'] : null;

        $res = $this->service->generateMonthlyInstallments($asOf, $force, $loanId);

        return $this->apiSuccess($res, $res['message']);
    }

    /**
     * Approve a Generated installment (Pending Approval -> Approved). Approve != Paid.
     * Gated by installment-approve.
     */
    public function approve(Request $request, int|string $id): JsonResponse
    {
        $emi = EmiInstallment::whereNull('deleted_at')->find($id);
        if (!$emi) {
            return $this->apiError('EMI Installment not found.', 404);
        }

        $updated = $this->service->approveInstallment($emi, (int) $request->user()->id);
        $updated->load(['bankLoan:id,bank_name,loan_amount', 'shareholder:id,name,phone', 'approvedByUser:id,name']);

        return $this->apiSuccess(
            $this->formatInstallment($updated, now('Asia/Dhaka')),
            "Installment #{$updated->id} approved and ready for payment."
        );
    }

    /**
     * Reject a Generated installment with mandatory reason (void; allows regeneration).
     * Gated by installment-approve.
     */
    public function reject(Request $request, int|string $id): JsonResponse
    {
        $emi = EmiInstallment::whereNull('deleted_at')->find($id);
        if (!$emi) {
            return $this->apiError('EMI Installment not found.', 404);
        }

        $validated = $request->validate([
            'rejected_reason' => 'required|string|min:3|max:500',
        ]);

        $updated = $this->service->rejectInstallment($emi, (int) $request->user()->id, (string) $validated['rejected_reason']);
        $updated->load(['bankLoan:id,bank_name,loan_amount', 'shareholder:id,name,phone', 'approvedByUser:id,name']);

        return $this->apiSuccess(
            $this->formatInstallment($updated, now('Asia/Dhaka')),
            "Installment #{$updated->id} rejected (voided)."
        );
    }

    /**
     * Mark an Approved installment Paid, create forward-only linked Expense, and settle loan if complete.
     * Gated by installment-pay.
     */
    public function markPaid(Request $request, int|string $id): JsonResponse
    {
        $emi = EmiInstallment::whereNull('deleted_at')->find($id);
        if (!$emi) {
            return $this->apiError('EMI Installment not found.', 404);
        }

        $validated = $request->validate([
            'emi_amount' => 'nullable|numeric|gt:0',
            'savings_amount' => 'nullable|numeric|min:0',
            'payment_date' => 'required|date',
            'payment_method' => 'required|string|max:100',
            'remarks' => 'nullable|string|max:1000',
        ]);

        $admin = $request->user();
        $res = $this->service->markPaid($emi, $validated, (int) $admin->id, (string) ($admin->name ?: 'Admin'));

        /** @var EmiInstallment $paidEmi */
        $paidEmi = $res['installment'];
        $paidEmi->load(['bankLoan:id,bank_name,loan_amount', 'shareholder:id,name,phone', 'approvedByUser:id,name', 'paidByUser:id,name']);

        $msg = "Installment #{$paidEmi->id} marked Paid and linked to Expense #{$res['expense']->id} ({$res['expense_category']['category_name']}).";
        if ($res['loan_settled']) {
            $msg .= ' Loan is now fully Settled!';
        }

        return $this->apiSuccess([
            'installment' => $this->formatInstallment($paidEmi, now('Asia/Dhaka')),
            'linked_expense_id' => (int) $res['expense']->id,
            'expense_category' => $res['expense_category'],
            'loan_status' => $res['loan_status'],
            'loan_settled' => $res['loan_settled'],
        ], $msg);
    }

    /**
     * Revert a Paid installment back to Approved/Pending, clear paid_at, and remove linked Expense.
     * Gated by installment-pay|emi-installment-edit.
     */
    public function revertPending(int|string $id): JsonResponse
    {
        $emi = EmiInstallment::whereNull('deleted_at')->find($id);
        if (!$emi) {
            return $this->apiError('EMI Installment not found.', 404);
        }

        $res = $this->service->revertToPending($emi);
        /** @var EmiInstallment $rev */
        $rev = $res['installment'];
        $rev->load(['bankLoan:id,bank_name,loan_amount', 'shareholder:id,name,phone', 'approvedByUser:id,name']);

        $msg = "Installment #{$rev->id} reverted to Approved (Pending Payment) and paid_at cleared.";
        if ($res['removed_expense_id']) {
            $msg .= " Linked Expense #{$res['removed_expense_id']} removed.";
        }

        return $this->apiSuccess([
            'installment' => $this->formatInstallment($rev, now('Asia/Dhaka')),
            'removed_expense_id' => $res['removed_expense_id'],
            'loan_status' => $res['loan_status'],
        ], $msg);
    }

    private function formatInstallment(EmiInstallment $e, Carbon $today): array
    {
        $disp = $this->service->computeInstallmentDisplay($e, $today);
        $loanAmt = $e->bankLoan ? number_format((float) $e->bankLoan->loan_amount, 0) : '0';

        return array_merge([
            'id' => (int) $e->id,
            'bank_loan_id' => (int) $e->bank_loan_id,
            'bank_name' => $e->bankLoan?->bank_name ?: ('Loan #' . $e->bank_loan_id),
            'loan_label' => $e->bankLoan
                ? "#{$e->bank_loan_id} — {$e->bankLoan->bank_name} — ৳{$loanAmt}"
                : "Loan #{$e->bank_loan_id}",
            'shareholder_id' => $e->shareholder_id ? (int) $e->shareholder_id : null,
            'shareholder_name' => $e->shareholder?->name ?: '-',
            'billing_month' => $e->billing_month ?: ($e->due_date ? substr((string) $e->due_date, 0, 7) : ($e->payment_date ? substr((string) $e->payment_date, 0, 7) : null)),
            'due_date' => $e->due_date ?: $e->payment_date,
            'payment_date' => $e->payment_date,
            'emi_amount' => (float) $e->emi_amount,
            'savings_amount' => (float) ($e->savings_amount ?? 0),
            'payment_method' => $e->payment_method,
            'status' => $e->status,
            'approval_status' => $e->approval_status ?: 'approved',
            'is_auto_generated' => (bool) $e->is_auto_generated,
            'paid_at' => $e->paid_at?->setTimezone('Asia/Dhaka')->toDateTimeString(),
            'approved_at' => $e->approved_at?->setTimezone('Asia/Dhaka')->toDateTimeString(),
            'approved_by_name' => $e->relationLoaded('approvedByUser') ? ($e->approvedByUser?->name ?: null) : null,
            'paid_by_name' => $e->relationLoaded('paidByUser') ? ($e->paidByUser?->name ?: null) : null,
            'received_by_name' => $e->relationLoaded('receivedByUser') ? ($e->receivedByUser?->name ?: null) : null,
            'rejected_reason' => $e->rejected_reason,
            'linked_expense_id' => $e->linked_expense_id ? (int) $e->linked_expense_id : null,
            'remarks' => $e->remarks,
        ], $disp);
    }
}
