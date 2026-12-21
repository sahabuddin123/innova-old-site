<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class EmiInstallment extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'bank_loan_id',
        'shareholder_id',
        'billing_month',
        'due_date',
        'emi_amount',
        'savings_amount',
        'payment_date',
        'payment_method',
        'paid_by',
        'received_by',
        'paid_at',
        'status',
        'approval_status',
        'is_auto_generated',
        'approved_by',
        'approved_at',
        'rejected_reason',
        'linked_expense_id',
        'remarks'
    ];

    protected $casts = [
        'bank_loan_id' => 'integer',
        'shareholder_id' => 'integer',
        'emi_amount' => 'float',
        'savings_amount' => 'float',
        'is_auto_generated' => 'boolean',
        'approved_by' => 'integer',
        'approved_at' => 'datetime',
        'paid_at' => 'datetime',
        'linked_expense_id' => 'integer',
    ];

    public function approvedByUser()
    {
        return $this->belongsTo(\App\Models\Admin::class, 'approved_by');
    }

    public function linkedExpense()
    {
        return $this->belongsTo(Expanse::class, 'linked_expense_id');
    }

    public function bankLoan()
    {
        return $this->belongsTo(BankLoan::class, 'bank_loan_id');
    }

    public function shareholder()
    {
        return $this->belongsTo(Shareholder::class, 'shareholder_id');
    }

    public function paidByUser()
    {
        return $this->belongsTo(\App\Models\Admin::class, 'paid_by');
    }

    public function receivedByUser()
    {
        return $this->belongsTo(\App\Models\Admin::class, 'received_by');
    }
}
