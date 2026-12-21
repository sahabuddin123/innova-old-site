<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('shareholders', function (Blueprint $table) {
            if (!Schema::hasColumn('shareholders', 'dob')) {
                $table->date('dob')->nullable()->after('address');
            }
            if (!Schema::hasColumn('shareholders', 'gender')) {
                $table->string('gender', 20)->nullable()->after('dob');
            }
            if (!Schema::hasColumn('shareholders', 'bank_name')) {
                $table->string('bank_name', 191)->nullable()->after('gender');
            }
            if (!Schema::hasColumn('shareholders', 'bank_account_name')) {
                $table->string('bank_account_name', 191)->nullable()->after('bank_name');
            }
            if (!Schema::hasColumn('shareholders', 'bank_account_number')) {
                $table->string('bank_account_number', 100)->nullable()->after('bank_account_name');
            }
            if (!Schema::hasColumn('shareholders', 'bank_branch')) {
                $table->string('bank_branch', 191)->nullable()->after('bank_account_number');
            }
            if (!Schema::hasColumn('shareholders', 'bank_routing_number')) {
                $table->string('bank_routing_number', 50)->nullable()->after('bank_branch');
            }
            if (!Schema::hasColumn('shareholders', 'nominee_name')) {
                $table->string('nominee_name', 191)->nullable()->after('bank_routing_number');
            }
            if (!Schema::hasColumn('shareholders', 'nominee_relation')) {
                $table->string('nominee_relation', 100)->nullable()->after('nominee_name');
            }
            if (!Schema::hasColumn('shareholders', 'nominee_phone')) {
                $table->string('nominee_phone', 50)->nullable()->after('nominee_relation');
            }
            if (!Schema::hasColumn('shareholders', 'nominee_photo')) {
                $table->string('nominee_photo', 191)->nullable()->after('nominee_phone');
            }
            if (!Schema::hasColumn('shareholders', 'nid_back')) {
                $table->string('nid_back', 191)->nullable()->after('nid');
            }
        });
    }

    public function down(): void
    {
        Schema::table('shareholders', function (Blueprint $table) {
            $cols = [
                'dob',
                'gender',
                'bank_name',
                'bank_account_name',
                'bank_account_number',
                'bank_branch',
                'bank_routing_number',
                'nominee_name',
                'nominee_relation',
                'nominee_phone',
                'nominee_photo',
                'nid_back',
            ];
            $existing = array_values(array_filter($cols, fn ($c) => Schema::hasColumn('shareholders', $c)));
            if (!empty($existing)) {
                $table->dropColumn($existing);
            }
        });
    }
};
