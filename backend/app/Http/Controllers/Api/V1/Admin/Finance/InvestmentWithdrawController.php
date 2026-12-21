<?php

namespace App\Http\Controllers\Api\V1\Admin\Finance;

use App\Http\Controllers\Api\V1\Admin\BaseAdminCrudController;
use App\Models\Branch;
use App\Models\Expanse;
use App\Models\ExpanseCategoris;
use App\Models\Invesments;
use App\Models\InvestmentWithdraw;
use App\Models\Shareholder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InvestmentWithdrawController extends BaseAdminCrudController
{
    protected string $model = InvestmentWithdraw::class;
    protected string $resourceName = 'Investment Withdraw';
    protected array $with = ['shareholder:id,name,phone,email'];
    protected array $searchColumns = ['method', 'pay_by', 'branch_name', 'receiver_name', 'account_number', 'status'];
    protected array $imageFields = ['attachment' => 'uploads/withdraws'];

    protected function storeRules(): array
    {
        return [
            'shareholder_id' => 'nullable|integer|exists:shareholders,id',
            'amount' => 'required|numeric|gt:0',
            'charge_amount' => 'nullable|numeric|min:0',
            'withdraw_date' => 'nullable|string|max:50',
            'method' => 'nullable|string|max:100',
            'branch_name' => 'nullable|string|max:191',
            'receiver_name' => 'nullable|string|max:191',
            'pay_by' => 'nullable|string|max:191',
            'account_number' => 'nullable|string|max:191',
            'status' => 'nullable|string|max:50',
            'remarks' => 'nullable|string',
            'attachment' => 'nullable|image|max:5120',
        ];
    }

    protected function updateRules(int|string $id): array
    {
        $rules = $this->storeRules();
        $rules['amount'] = 'sometimes|required|numeric|gt:0';
        return $rules;
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate($this->storeRules());
        $shareholderId = isset($validated['shareholder_id']) ? (int) $validated['shareholder_id'] : null;
        $amount = (float) $validated['amount'];
        $charge = (float) ($validated['charge_amount'] ?? 0);

        if ($shareholderId) {
            $avail = $this->availableCapitalBalance($shareholderId);
            if (($amount + $charge) > ($avail + 0.01)) {
                return $this->apiError(
                    'Capital withdrawal exceeds available balance. Requested: ৳' . number_format($amount + $charge, 2)
                    . ', Available Balance: ৳' . number_format($avail, 2) . '.',
                    422,
                    ['amount' => ['Requested amount + charge exceeds shareholder available capital balance (৳' . number_format($avail, 2) . ').']]
                );
            }
        }

        return parent::store($request);
    }

    public function approve(Request $request, int|string $id): JsonResponse
    {
        return $this->processDecision($request, $id, 'approved');
    }

    public function reject(Request $request, int|string $id): JsonResponse
    {
        return $this->processDecision($request, $id, 'rejected');
    }

    public function markPaid(Request $request, int|string $id): JsonResponse
    {
        $item = InvestmentWithdraw::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }
        if (strtolower((string) $item->status) === 'paid' && $item->linked_expense_id) {
            return $this->apiError('This capital withdrawal is already marked Paid.', 422);
        }

        $validated = $request->validate([
            'withdraw_date' => 'nullable|date',
            'pay_by' => 'nullable|string|max:100',
            'charge_amount' => 'nullable|numeric|min:0',
            'processed_remarks' => 'nullable|string|max:500',
        ]);

        $charge = array_key_exists('charge_amount', $validated) && $validated['charge_amount'] !== null
            ? (float) $validated['charge_amount']
            : (float) ($item->charge_amount ?? 0);
        $amount = (float) $item->amount;

        // Re-verify balance before posting linked Expense
        if ($item->shareholder_id) {
            $avail = $this->availableCapitalBalance((int) $item->shareholder_id, (int) $item->id);
            if (($amount + $charge) > ($avail + 0.01)) {
                return $this->apiError(
                    'Cannot mark Paid: amount + charge (৳' . number_format($amount + $charge, 2)
                    . ') exceeds available capital balance (৳' . number_format($avail, 2) . ').',
                    422
                );
            }
        }

        $result = DB::transaction(function () use ($item, $request, $validated, $amount, $charge) {
            $payDate = $validated['withdraw_date'] ?? $item->withdraw_date ?? now('Asia/Dhaka')->toDateString();
            $payBy = $validated['pay_by'] ?? $item->pay_by ?? 'cash';

            $linkedExpenseId = $item->linked_expense_id;
            if (!$linkedExpenseId) {
                $branchId = $this->resolveBranchId($item->branch_name);
                $cat = ExpanseCategoris::whereNull('deleted_at')
                    ->where('branch_id', $branchId)
                    ->where('categoris', 'LIKE', '%মূলধন উত্তোলন%')
                    ->orderBy('id')
                    ->first()
                    ?? ExpanseCategoris::whereNull('deleted_at')->where('branch_id', $branchId)->where('categoris', 'LIKE', '%বিনিয়োগ উত্তোলন%')->orderBy('id')->first();

                $sh = $item->shareholder_id ? Shareholder::find($item->shareholder_id) : null;
                $totalOut = round($amount + $charge, 2);

                $exp = Expanse::create([
                    'user_id' => $request->user()?->id,
                    'branch_id' => $branchId,
                    'categoris_id' => $cat?->id ?? ($branchId === 2 ? 49 : 72),
                    'invoiceID' => 'IW-' . $item->id,
                    'invoiceDate' => $payDate,
                    'title' => 'Capital Withdraw - ' . ($sh?->name ?: ($item->receiver_name ?: 'Shareholder')),
                    'seller' => $request->user()?->name ?: 'Admin',
                    'recever' => $sh?->name ?: ($item->receiver_name ?: 'Shareholder'),
                    'description' => "Auto-posted from Capital Withdraw #{$item->id} ({$payBy})" . ($charge > 0 ? " incl. charge ৳" . number_format($charge, 2) : ''),
                    'amount' => $totalOut,
                    'createDate' => now('Asia/Dhaka')->toDateString(),
                    'IsActive' => 2, // Accept
                ]);
                $linkedExpenseId = (int) $exp->id;
            }

            $item->forceFill([
                'charge_amount' => $charge,
                'withdraw_date' => $payDate,
                'pay_by' => $payBy,
                'status' => 'paid',
                'linked_expense_id' => $linkedExpenseId,
                'processed_by' => $request->user()?->id,
                'processed_at' => now(),
                'processed_remarks' => $validated['processed_remarks'] ?? $item->processed_remarks,
            ])->save();

            return ['withdraw' => $item->fresh(['shareholder:id,name,phone,email']), 'linked_expense_id' => $linkedExpenseId];
        });

        return $this->apiSuccess($result['withdraw'], "Capital withdraw marked Paid (Expense #{$result['linked_expense_id']}).");
    }

    private function availableCapitalBalance(int $shareholderId, ?int $excludeWithdrawId = null): float
    {
        $invested = (float) Invesments::where('shareholder_id', $shareholderId)->whereNull('deleted_at')->sum(DB::raw('CAST(amount AS DECIMAL(15,2))'));
        $q = InvestmentWithdraw::where('shareholder_id', $shareholderId)
            ->whereNull('deleted_at')
            ->whereIn('status', ['paid', 'approved']);
        if ($excludeWithdrawId) {
            $q->where('id', '!=', $excludeWithdrawId);
        }
        $rows = $q->get(['amount', 'charge_amount']);
        $used = (float) $rows->sum('amount') + (float) $rows->sum('charge_amount');
        return round(max(0.0, $invested - $used), 2);
    }

    private function resolveBranchId(?string $branchName): int
    {
        $bn = trim((string) $branchName);
        if ($bn !== '') {
            $b = Branch::whereNull('deleted_at')->where('bname', 'LIKE', "%{$bn}%")->first();
            if ($b) return (int) $b->id;
            if (stripos($bn, 'shop') !== false || str_contains($bn, 'দোকান')) return 2;
            if (stripos($bn, 'khas') !== false || str_contains($bn, 'খাসেরহাট')) return 3;
        }
        return 1;
    }

    private function processDecision(Request $request, int|string $id, string $status): JsonResponse
    {
        $item = InvestmentWithdraw::whereNull('deleted_at')->find($id);
        if (!$item) {
            return $this->apiError($this->resourceName . ' not found.', 404);
        }

        $validated = $request->validate([
            'processed_remarks' => 'nullable|string',
        ]);

        $item->forceFill([
            'status' => $status,
            'processed_by' => $request->user()?->id,
            'processed_at' => now(),
            'processed_remarks' => $validated['processed_remarks'] ?? $item->processed_remarks,
        ])->save();

        return $this->apiSuccess($item->fresh(), $this->resourceName . ' ' . $status . ' successfully.');
    }
}
