<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bank_loans', function (Blueprint $table) {
            if (!Schema::hasColumn('bank_loans', 'interest_method')) {
                $table->string('interest_method', 24)->default('flat')->after('interest_rate');
            }
            if (!Schema::hasColumn('bank_loans', 'branch_id')) {
                $table->unsignedBigInteger('branch_id')->nullable()->default(1)->index()->after('shareholder_id');
            }
            if (!Schema::hasColumn('bank_loans', 'settled_at')) {
                $table->timestamp('settled_at')->nullable()->after('status');
            }
        });

        Schema::table('emi_installments', function (Blueprint $table) {
            if (!Schema::hasColumn('emi_installments', 'billing_month')) {
                $table->char('billing_month', 7)->nullable()->index()->after('shareholder_id');
            }
            if (!Schema::hasColumn('emi_installments', 'due_date')) {
                $table->date('due_date')->nullable()->index()->after('billing_month');
            }
            if (!Schema::hasColumn('emi_installments', 'approval_status')) {
                $table->string('approval_status', 24)->default('approved')->index()->after('status');
            }
            if (!Schema::hasColumn('emi_installments', 'is_auto_generated')) {
                $table->boolean('is_auto_generated')->default(false)->after('approval_status');
            }
            if (!Schema::hasColumn('emi_installments', 'approved_by')) {
                $table->unsignedBigInteger('approved_by')->nullable()->after('is_auto_generated');
            }
            if (!Schema::hasColumn('emi_installments', 'approved_at')) {
                $table->timestamp('approved_at')->nullable()->after('approved_by');
            }
            if (!Schema::hasColumn('emi_installments', 'rejected_reason')) {
                $table->string('rejected_reason', 500)->nullable()->after('approved_at');
            }
            if (!Schema::hasColumn('emi_installments', 'linked_expense_id')) {
                $table->unsignedBigInteger('linked_expense_id')->nullable()->index()->after('rejected_reason');
            }
        });
    }

    public function down(): void
    {
        Schema::table('emi_installments', function (Blueprint $table) {
            foreach (['billing_month', 'due_date', 'approval_status', 'is_auto_generated', 'approved_by', 'approved_at', 'rejected_reason', 'linked_expense_id'] as $col) {
                if (Schema::hasColumn('emi_installments', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('bank_loans', function (Blueprint $table) {
            foreach (['interest_method', 'branch_id', 'settled_at'] as $col) {
                if (Schema::hasColumn('bank_loans', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
