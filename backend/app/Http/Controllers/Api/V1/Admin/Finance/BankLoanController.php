<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Controller;
use App\Models\BankLoan;
use App\Models\EmiInstallment;
use App\Models\Shareholder;
use App\Services\Finance\BankLoanService;
use App\Traits\ApiResponseTrait;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class BankLoanController extends Controller
{
    use ApiResponseTrait;

    public function __construct(
        private readonly BankLoanService $service
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $this->service->maybeRunLazyGeneration();

        $query = BankLoan::with(['shareholder:id,name,phone', 'branch:id,bname'])
            ->whereNull('deleted_at')
            ->orderByDesc('id');

        $search = trim((string) $request->get('search', ''));
        if ($search !== '') {
            $shIds = Shareholder::whereNull('deleted_at')
                ->where('name', 'LIKE', "%{$search}%")
                ->pluck('id')
                ->all();
            $query->where(function ($q) use ($search, $shIds) {
                $q->where('bank_name', 'LIKE', "%{$search}%")
                  ->orWhere('remarks', 'LIKE', "%{$search}%");
                if (ctype_digit($search)) {
                    $q->orWhere('id', (int) $search);
                }
                if (!empty($shIds)) {
                    $q->orWhereIn('shareholder_id', $shIds);
                }
            });
        }

        $allLoans = $query->get();
        $emisByLoan = EmiInstallment::whereNull('deleted_at')
            ->whereIn('bank_loan_id', $allLoans->pluck('id')->all())
            ->get()
            ->groupBy('bank_loan_id');

        $today = now('Asia/Dhaka');
        $enriched = $allLoans->map(function (BankLoan $loan) use ($emisByLoan, $today) {
            return $this->formatLoanRow($loan, $emisByLoan->get($loan->id, collect()), $today);
        });

        $statusFilter = strtolower(trim((string) $request->get('status', '')));
        if ($statusFilter !== '' && in_array($statusFilter, ['active', 'overdue', 'settled'], true)) {
            $enriched = $enriched->filter(fn (array $row) => $row['computed_status'] === $statusFilter)->values();
        } else {
            $enriched = $enriched->values();
        }

        $total = $enriched->count();
        $perPage = max(1, min(100, (int) $request->get('per_page', 15)));
        $page = max(1, (int) $request->get('page', 1));
        $lastPage = max(1, (int) ceil($total / $perPage));
        $page = min($page, $lastPage);
        $offset = ($page - 1) * $perPage;
        $pageItems = $enriched->slice($offset, $perPage)->values();

        return $this->apiSuccess($pageItems, 'Bank loans fetched successfully.', 200, [
            'current_page' => $page,
            'last_page' => $lastPage,
            'per_page' => $perPage,
            'total' => $total,
            'from' => $total > 0 ? $offset + 1 : 0,
            'to' => $total > 0 ? $offset + $pageItems->count() : 0,
            'portfolio' => $this->service->portfolioSummary($today),
        ]);
    }

    public function show(int|string $id): JsonResponse
    {
        $loan = BankLoan::with(['shareholder:id,name,phone,email,address', 'branch:id,bname', 'creator:id,name'])
            ->whereNull('deleted_at')
            ->find($id);

        if (!$loan) {
            return $this->apiError('Bank Loan not found.', 404);
        }

        $today = now('Asia/Dhaka');
        $emis = EmiInstallment::with(['approvedByUser:id,name', 'paidByUser:id,name', 'receivedByUser:id,name'])
            ->whereNull('deleted_at')
            ->where('bank_loan_id', $loan->id)
            ->orderByRaw('COALESCE(due_date, payment_date) ASC')
            ->orderBy('id')
            ->get();

        $formattedLoan = $this->formatLoanRow($loan, $emis, $today);
        $formattedLoan['installments'] = $emis->values()->map(function (EmiInstallment $e, int $idx) use ($today) {
            $disp = $this->service->computeInstallmentDisplay($e, $today);
            return array_merge([
                'sl' => $idx + 1,
                'id' => (int) $e->id,
                'bank_loan_id' => (int) $e->bank_loan_id,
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
                'approved_by_name' => $e->approvedByUser?->name,
                'paid_by_name' => $e->paidByUser?->name,
                'rejected_reason' => $e->rejected_reason,
                'linked_expense_id' => $e->linked_expense_id,
                'remarks' => $e->remarks,
            ], $disp);
        })->values();

        return $this->apiSuccess($formattedLoan, 'Bank loan fetched successfully.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'shareholder_id' => 'nullable|integer|exists:shareholders,id',
            'branch_id' => 'nullable|integer|exists:branches,id',
            'bank_name' => 'required|string|max:191',
            'loan_amount' => 'required|numeric|gt:0',
            'interest_rate' => 'required|numeric|min:0|max:200',
            'interest_method' => 'nullable|in:flat,reducing',
            'loan_term_months' => 'required|integer|min:1|max:360',
            'loan_date' => 'required|date',
            'maturity_date' => 'nullable|date|after_or_equal:loan_date',
            'emi_amount' => 'nullable|numeric|gt:0',
            'installment_count' => 'nullable|numeric|gt:0',
            'savings_amount' => 'nullable|numeric|min:0',
            'status' => 'nullable|in:active,overdue,settled,closed',
            'remarks' => 'nullable|string|max:1000',
        ]);

        $method = (string) ($validated['interest_method'] ?? 'flat');
        $principal = (float) $validated['loan_amount'];
        $rate = (float) $validated['interest_rate'];
        $term = (int) $validated['loan_term_months'];

        // Allow editable EMI override; otherwise auto-calculate via Flat/Reducing calculator
        $emiOverride = $validated['emi_amount'] ?? $validated['installment_count'] ?? null;
        $emiAmount = ($emiOverride !== null && (float) $emiOverride > 0)
            ? round((float) $emiOverride, 2)
            : $this->service->calculateEmi($principal, $rate, $term, $method);

        $maturityDate = !empty($validated['maturity_date'])
            ? Carbon::parse((string) $validated['maturity_date'])->toDateString()
            : $this->service->deriveMaturityDate((string) $validated['loan_date'], $term);

        $loan = BankLoan::create([
            'shareholder_id' => $validated['shareholder_id'] ?? null,
            'branch_id' => $validated['branch_id'] ?? 1,
            'bank_name' => trim($validated['bank_name']),
            'loan_amount' => $principal,
            'interest_rate' => $rate,
            'interest_method' => $method,
            'loan_term_months' => $term,
            'loan_date' => Carbon::parse((string) $validated['loan_date'])->toDateString(),
            'maturity_date' => $maturityDate,
            'installment_count' => (int) round($emiAmount), // DB column is INT; store rounded EMI amount
            'savings_amount' => (float) ($validated['savings_amount'] ?? 0),
            'status' => $validated['status'] ?? BankLoanService::STATUS_ACTIVE,
            'remarks' => isset($validated['remarks']) ? (trim(strip_tags((string) $validated['remarks'])) ?: null) : null,
            'created_by' => $request->user()?->id,
        ]);

        $loan->load(['shareholder:id,name,phone', 'branch:id,bname']);

        return $this->apiSuccess(
            $this->formatLoanRow($loan, collect()),
            'Bank loan created successfully.',
            201
        );
    }

    public function update(Request $request, int|string $id): JsonResponse
    {
        $loan = BankLoan::whereNull('deleted_at')->find($id);
        if (!$loan) {
            return $this->apiError('Bank Loan not found.', 404);
        }

        $validated = $request->validate([
            'shareholder_id' => 'nullable|integer|exists:shareholders,id',
            'branch_id' => 'nullable|integer|exists:branches,id',
            'bank_name' => 'sometimes|required|string|max:191',
            'loan_amount' => 'sometimes|required|numeric|gt:0',
            'interest_rate' => 'sometimes|required|numeric|min:0|max:200',
            'interest_method' => 'nullable|in:flat,reducing',
            'loan_term_months' => 'sometimes|required|integer|min:1|max:360',
            'loan_date' => 'sometimes|required|date',
            'maturity_date' => 'nullable|date',
            'emi_amount' => 'nullable|numeric|gt:0',
            'installment_count' => 'nullable|numeric|gt:0',
            'savings_amount' => 'nullable|numeric|min:0',
            'status' => 'nullable|in:active,overdue,settled,closed',
            'remarks' => 'nullable|string|max:1000',
        ]);

        // NEVER auto-recalculate existing loans' EMI; only update if explicitly supplied
        $updates = [];
        foreach (['shareholder_id', 'branch_id', 'bank_name', 'loan_amount', 'interest_rate', 'interest_method', 'loan_term_months', 'loan_date', 'maturity_date', 'savings_amount', 'status'] as $f) {
            if (array_key_exists($f, $validated)) {
                $updates[$f] = is_string($validated[$f]) ? trim($validated[$f]) : $validated[$f];
            }
        }
        if (array_key_exists('emi_amount', $validated) && $validated['emi_amount'] !== null) {
            $updates['installment_count'] = (int) round((float) $validated['emi_amount']);
        } elseif (array_key_exists('installment_count', $validated) && $validated['installment_count'] !== null) {
            $updates['installment_count'] = (int) round((float) $validated['installment_count']);
        }
        if (array_key_exists('remarks', $validated)) {
            $updates['remarks'] = trim(strip_tags((string) ($validated['remarks'] ?? ''))) ?: null;
        }

        $loan->update($updates);
        $loan = $this->service->refreshLoanStatus($loan);
        $loan->load(['shareholder:id,name,phone', 'branch:id,bname']);

        return $this->apiSuccess(
            $this->formatLoanRow($loan),
            'Bank loan updated successfully.'
        );
    }

    /**
     * Build deletion impact summary (active installments + linked active expenses)
     * so the confirmation modal shows exact counts and total amount before cascading.
     */
    private function computeDeleteImpact(BankLoan $loan): array
    {
        $activeEmis = EmiInstallment::where('bank_loan_id', $loan->id)
            ->whereNull('deleted_at')
            ->get(['id', 'status', 'linked_expense_id']);

        $allExpenseIds = EmiInstallment::withTrashed()
            ->where('bank_loan_id', $loan->id)
            ->whereNotNull('linked_expense_id')
            ->pluck('linked_expense_id')
            ->map(fn ($v) => (int) $v)
            ->filter(fn ($v) => $v > 0)
            ->unique()
            ->values()
            ->all();

        // Guard: exclude any expense still referenced by another active loan's active installment
        $sharedWithOtherLoans = [];
        if (!empty($allExpenseIds)) {
            $sharedWithOtherLoans = DB::table('emi_installments as e')
                ->join('bank_loans as l', 'l.id', '=', 'e.bank_loan_id')
                ->whereNull('e.deleted_at')
                ->whereNull('l.deleted_at')
                ->where('e.bank_loan_id', '!=', $loan->id)
                ->whereIn('e.linked_expense_id', $allExpenseIds)
                ->pluck('e.linked_expense_id')
                ->map(fn ($v) => (int) $v)
                ->unique()
                ->all();
        }

        $cascadeExpenseIds = array_values(array_diff($allExpenseIds, $sharedWithOtherLoans));

        $linkedExpenses = empty($cascadeExpenseIds)
            ? collect()
            : DB::table('expanses')
                ->whereNull('deleted_at')
                ->whereIn('id', $cascadeExpenseIds)
                ->get(['id', 'amount', 'title', 'invoiceDate']);

        $totalExpenseAmount = (float) $linkedExpenses->sum(fn ($e) => (float) ($e->amount ?? 0));

        return [
            'id' => (int) $loan->id,
            'bank_name' => $loan->bank_name,
            'installments_count' => $activeEmis->count(),
            'paid_installments_count' => $activeEmis->where('status', 'paid')->count(),
            'linked_expenses_count' => $linkedExpenses->count(),
            'linked_expenses_total' => round($totalExpenseAmount, 2),
            'linked_expense_ids' => $linkedExpenses->pluck('id')->map(fn ($v) => (int) $v)->values()->all(),
            'shared_expenses_skipped' => count($sharedWithOtherLoans),
        ];
    }

    public function deletePreview(int|string $id): JsonResponse
    {
        $loan = BankLoan::whereNull('deleted_at')->find($id);
        if (!$loan) {
            return $this->apiError('Bank Loan not found.', 404);
        }

        return $this->apiSuccess(
            $this->computeDeleteImpact($loan),
            'Loan delete impact fetched.'
        );
    }

    public function destroy(int|string $id): JsonResponse
    {
        $loan = BankLoan::whereNull('deleted_at')->find($id);
        if (!$loan) {
            return $this->apiError('Bank Loan not found.', 404);
        }

        $impact = $this->computeDeleteImpact($loan);
        $now = now();

        // 1. Cascade soft-delete linked EMI expenses first so Reports reflect deletion immediately
        $deletedExpensesCount = 0;
        if (!empty($impact['linked_expense_ids'])) {
            $deletedExpensesCount = DB::table('expanses')
                ->whereNull('deleted_at')
                ->whereIn('id', $impact['linked_expense_ids'])
                ->update(['deleted_at' => $now, 'updated_at' => $now]);
        }

        // 2. Cascade soft-delete all active installments belonging to this loan
        $deletedInstallmentsCount = DB::table('emi_installments')
            ->where('bank_loan_id', $loan->id)
            ->whereNull('deleted_at')
            ->update(['deleted_at' => $now, 'updated_at' => $now]);

        // 3. Soft-delete the loan itself
        $loan->deleted_at = $now;
        $loan->save();

        Cache::forget('home_page_data_v1');

        return $this->apiSuccess([
            'deleted_id' => (int) $id,
            'bank_name' => $loan->bank_name,
            'deleted_installments' => (int) $deletedInstallmentsCount,
            'deleted_expenses' => (int) $deletedExpensesCount,
            'deleted_expenses_total' => (float) $impact['linked_expenses_total'],
            'deleted_expense_ids' => $impact['linked_expense_ids'],
        ], 'Bank loan, its installments, and linked EMI expenses deleted successfully.');
    }

    private function formatLoanRow(BankLoan $loan, ?\Illuminate\Support\Collection $emis = null, ?Carbon $today = null): array
    {
        $summary = $this->service->computeLoanSummary($loan, $emis, $today);
        $expCat = $this->service->resolveExpenseCategory($loan);

        return array_merge([
            'id' => (int) $loan->id,
            'shareholder_id' => $loan->shareholder_id ? (int) $loan->shareholder_id : null,
            'shareholder_name' => $loan->shareholder?->name ?: '-',
            'shareholder_phone' => $loan->shareholder?->phone ?: null,
            'branch_id' => $loan->branch_id ? (int) $loan->branch_id : 1,
            'branch_name' => $loan->branch?->bname ?: 'হেড অফিস',
            'bank_name' => $loan->bank_name,
            'loan_amount' => (float) $loan->loan_amount,
            'interest_rate' => (float) $loan->interest_rate,
            'interest_method' => $loan->interest_method ?: 'flat',
            'is_interest_only' => (bool) ($loan->is_interest_only ?? false),
            'loan_term_months' => (int) $loan->loan_term_months,
            'loan_date' => $loan->loan_date,
            'maturity_date' => $loan->maturity_date,
            'installment_count' => (float) $loan->installment_count,
            'savings_amount' => (float) ($loan->savings_amount ?? 0),
            'status' => $loan->status,
            'settled_at' => $loan->settled_at?->setTimezone('Asia/Dhaka')->toDateTimeString(),
            'remarks' => $loan->remarks,
            'expense_category_name' => $expCat['category_name'],
            'created_by_name' => $loan->relationLoaded('creator') ? ($loan->creator?->name ?: null) : null,
            'created_at' => $loan->created_at?->setTimezone('Asia/Dhaka')->toDateTimeString(),
        ], $summary);
    }
}
