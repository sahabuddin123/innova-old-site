<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['fees_transections', 'registrations', 'certificates', 'certificates_icbd', 'nsda_registrations'] as $tbl) {
            if (Schema::hasTable($tbl) && !Schema::hasColumn($tbl, 'enrollment_id')) {
                Schema::table($tbl, function (Blueprint $table) {
                    $table->unsignedBigInteger('enrollment_id')->nullable()->after('student_id')->index();
                });
            }
        }

        foreach (['student_attendances', 'course_training_classes'] as $tbl) {
            if (Schema::hasTable($tbl) && !Schema::hasColumn($tbl, 'batch_module_id')) {
                Schema::table($tbl, function (Blueprint $table) {
                    $table->unsignedBigInteger('batch_module_id')->nullable()->after('batch_id')->index();
                });
            }
        }
    }

    public function down(): void
    {
        foreach (['fees_transections', 'registrations', 'certificates', 'certificates_icbd', 'nsda_registrations'] as $tbl) {
            if (Schema::hasTable($tbl) && Schema::hasColumn($tbl, 'enrollment_id')) {
                Schema::table($tbl, function (Blueprint $table) {
                    $table->dropColumn('enrollment_id');
                });
            }
        }

        foreach (['student_attendances', 'course_training_classes'] as $tbl) {
            if (Schema::hasTable($tbl) && Schema::hasColumn($tbl, 'batch_module_id')) {
                Schema::table($tbl, function (Blueprint $table) {
                    $table->dropColumn('batch_module_id');
                });
            }
        }
    }
};
