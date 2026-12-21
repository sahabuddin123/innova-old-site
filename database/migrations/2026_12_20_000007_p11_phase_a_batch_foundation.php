<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('batchs')) {
            Schema::table('batchs', function (Blueprint $table) {
                if (!Schema::hasColumn('batchs', 'course_id')) {
                    $table->unsignedBigInteger('course_id')->nullable()->after('id')->index();
                }
                if (!Schema::hasColumn('batchs', 'branch_id')) {
                    $table->unsignedBigInteger('branch_id')->nullable()->after('course_id')->index();
                }
                if (!Schema::hasColumn('batchs', 'status')) {
                    $table->string('status', 20)->default('running')->after('IsActive')->index();
                }
                if (!Schema::hasColumn('batchs', 'capacity_override_reason')) {
                    $table->string('capacity_override_reason', 255)->nullable()->after('totalseat');
                }
            });
        }

        if (!Schema::hasTable('batch_capacity_logs')) {
            Schema::create('batch_capacity_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('batch_id')->index();
                $table->integer('old_capacity');
                $table->integer('new_capacity');
                $table->string('reason', 500);
                $table->unsignedBigInteger('changed_by')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('batch_capacity_logs');

        if (Schema::hasTable('batchs')) {
            Schema::table('batchs', function (Blueprint $table) {
                foreach (['course_id', 'branch_id', 'status', 'capacity_override_reason'] as $col) {
                    if (Schema::hasColumn('batchs', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
