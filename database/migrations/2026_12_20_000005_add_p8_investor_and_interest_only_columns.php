<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('invesments') && !Schema::hasColumn('invesments', 'linked_income_id')) {
            Schema::table('invesments', function (Blueprint $table) {
                $table->unsignedBigInteger('linked_income_id')->nullable()->index()->after('isActive');
            });
        }

        if (Schema::hasTable('investment_withdraws')) {
            Schema::table('investment_withdraws', function (Blueprint $table) {
                if (!Schema::hasColumn('investment_withdraws', 'linked_expense_id')) {
                    $table->unsignedBigInteger('linked_expense_id')->nullable()->index()->after('attachment');
                }
                if (!Schema::hasColumn('investment_withdraws', 'charge_amount')) {
                    $table->decimal('charge_amount', 12, 2)->default(0.00)->after('amount');
                }
            });
        }

        if (Schema::hasTable('dividend_withdraws')) {
            Schema::table('dividend_withdraws', function (Blueprint $table) {
                if (!Schema::hasColumn('dividend_withdraws', 'linked_expense_id')) {
                    $table->unsignedBigInteger('linked_expense_id')->nullable()->index()->after('attachment');
                }
                if (!Schema::hasColumn('dividend_withdraws', 'charge_amount')) {
                    $table->decimal('charge_amount', 12, 2)->default(0.00)->after('amount');
                }
            });
        }

        if (Schema::hasTable('bank_loans') && !Schema::hasColumn('bank_loans', 'is_interest_only')) {
            Schema::table('bank_loans', function (Blueprint $table) {
                $table->boolean('is_interest_only')->default(false)->after('interest_method');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('invesments') && Schema::hasColumn('invesments', 'linked_income_id')) {
            Schema::table('invesments', function (Blueprint $table) {
                $table->dropColumn('linked_income_id');
            });
        }
        if (Schema::hasTable('investment_withdraws')) {
            Schema::table('investment_withdraws', function (Blueprint $table) {
                if (Schema::hasColumn('investment_withdraws', 'linked_expense_id')) {
                    $table->dropColumn('linked_expense_id');
                }
                if (Schema::hasColumn('investment_withdraws', 'charge_amount')) {
                    $table->dropColumn('charge_amount');
                }
            });
        }
        if (Schema::hasTable('dividend_withdraws')) {
            Schema::table('dividend_withdraws', function (Blueprint $table) {
                if (Schema::hasColumn('dividend_withdraws', 'linked_expense_id')) {
                    $table->dropColumn('linked_expense_id');
                }
                if (Schema::hasColumn('dividend_withdraws', 'charge_amount')) {
                    $table->dropColumn('charge_amount');
                }
            });
        }
        if (Schema::hasTable('bank_loans') && Schema::hasColumn('bank_loans', 'is_interest_only')) {
            Schema::table('bank_loans', function (Blueprint $table) {
                $table->dropColumn('is_interest_only');
            });
        }
    }
};
