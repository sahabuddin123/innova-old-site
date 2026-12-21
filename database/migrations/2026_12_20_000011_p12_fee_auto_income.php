<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('fees_transections') && !Schema::hasColumn('fees_transections', 'branch_id')) {
            Schema::table('fees_transections', function (Blueprint $table) {
                $table->unsignedBigInteger('branch_id')->nullable()->after('enrollment_id')->index('fees_transections_branch_id_idx');
            });
        }

        if (Schema::hasTable('incomes')) {
            Schema::table('incomes', function (Blueprint $table) {
                if (!Schema::hasColumn('incomes', 'linked_fee_id')) {
                    $table->unsignedBigInteger('linked_fee_id')->nullable()->after('user_id')->unique('incomes_linked_fee_id_unique');
                }
                if (!Schema::hasColumn('incomes', 'manual_override_reason')) {
                    $table->string('manual_override_reason', 500)->nullable()->after('description');
                }
            });
        }

        // Ensure NSDA registration fee category exists for Khaserhat Office (#3)
        $nsdaCat3 = DB::table('income_categoris')
            ->whereNull('deleted_at')
            ->where('branch_id', 3)
            ->where('categoris', 'like', '%NSDA%')
            ->first();

        if (!$nsdaCat3) {
            $nsdaCat3Id = DB::table('income_categoris')->insertGetId([
                'branch_id' => 3,
                'categoris' => 'NSDA রেজিস্ট্রেশন ফি',
                'IsActive' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        } else {
            $nsdaCat3Id = (int) $nsdaCat3->id;
        }

        $categoryMap = [
            '1' => [
                '1' => 1,   // HO: কোর্স ফি
                '2' => 40,  // HO: রেজিস্টেশন ফি
                '3' => 72,  // HO: NSDA
            ],
            '3' => [
                '1' => 42,          // Khaserhat: কোর্স ফি
                '2' => 45,          // Khaserhat: রেজিস্টেশন ফি
                '3' => $nsdaCat3Id, // Khaserhat: NSDA রেজিস্ট্রেশন ফি
            ],
        ];

        $defaults = [
            'fee_auto_income_enabled' => '1',
            'fee_auto_income_effective_date' => '2026-12-20',
            'fee_auto_income_branch_map' => json_encode(['1' => 1, '2' => 3]),
            'fee_auto_income_category_map' => json_encode($categoryMap),
            'fee_collection_branch_ids' => json_encode([1, 3]),
        ];

        foreach ($defaults as $key => $value) {
            $exists = DB::table('settings')->where('key', $key)->exists();
            if (!$exists) {
                DB::table('settings')->insert([
                    'key' => $key,
                    'value' => $value,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('incomes')) {
            Schema::table('incomes', function (Blueprint $table) {
                if (Schema::hasColumn('incomes', 'linked_fee_id')) {
                    $table->dropUnique('incomes_linked_fee_id_unique');
                    $table->dropColumn('linked_fee_id');
                }
                if (Schema::hasColumn('incomes', 'manual_override_reason')) {
                    $table->dropColumn('manual_override_reason');
                }
            });
        }

        if (Schema::hasTable('fees_transections') && Schema::hasColumn('fees_transections', 'branch_id')) {
            Schema::table('fees_transections', function (Blueprint $table) {
                $table->dropIndex('fees_transections_branch_id_idx');
                $table->dropColumn('branch_id');
            });
        }
    }
};
