<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Convert nsda_registrations from MyISAM to InnoDB (safe; 0 rows)
        if (Schema::hasTable('nsda_registrations')) {
            $engine = DB::selectOne(
                "SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'nsda_registrations'"
            );
            if ($engine && strtoupper((string) $engine->ENGINE) !== 'INNODB') {
                DB::statement('ALTER TABLE `nsda_registrations` ENGINE = InnoDB');
            }

            Schema::table('nsda_registrations', function (Blueprint $table) {
                if (!Schema::hasColumn('nsda_registrations', 'course_id')) {
                    $table->unsignedBigInteger('course_id')->nullable()->after('student_id')->index();
                }
                if (!Schema::hasColumn('nsda_registrations', 'reg_fee')) {
                    $table->decimal('reg_fee', 10, 2)->nullable()->after('status');
                }
                if (!Schema::hasColumn('nsda_registrations', 'fee_override_reason')) {
                    $table->string('fee_override_reason', 255)->nullable()->after('reg_fee');
                }
                if (!Schema::hasColumn('nsda_registrations', 'rejection_reason')) {
                    $table->text('rejection_reason')->nullable()->after('fee_override_reason');
                }
                if (!Schema::hasColumn('nsda_registrations', 'approved_by')) {
                    $table->unsignedBigInteger('approved_by')->nullable()->after('rejection_reason');
                }
                if (!Schema::hasColumn('nsda_registrations', 'approved_at')) {
                    $table->timestamp('approved_at')->nullable()->after('approved_by');
                }
                if (!Schema::hasColumn('nsda_registrations', 'assessment_result')) {
                    $table->string('assessment_result', 32)->nullable()->after('approved_at');
                }
                if (!Schema::hasColumn('nsda_registrations', 'assessor_name')) {
                    $table->string('assessor_name', 150)->nullable()->after('assessment_result');
                }
                if (!Schema::hasColumn('nsda_registrations', 'assessment_date')) {
                    $table->date('assessment_date')->nullable()->after('assessor_name');
                }
                if (!Schema::hasColumn('nsda_registrations', 'deleted_at')) {
                    $table->softDeletes();
                }
            });
        }

        // 2. Create nsda_certificates table (InnoDB, mirrors certificates_icbd + official scan upload)
        if (!Schema::hasTable('nsda_certificates')) {
            Schema::create('nsda_certificates', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('nsda_registration_id')->unique();
                $table->unsignedBigInteger('student_id')->index();
                $table->unsignedBigInteger('course_id')->nullable()->index();
                $table->unsignedBigInteger('batch_id')->nullable()->index();
                $table->string('certificate_no', 100)->nullable()->unique();
                $table->date('issue_date')->nullable();
                $table->string('result', 50)->nullable();
                $table->string('assessor_name', 150)->nullable();
                $table->string('certificate_image', 255)->nullable();
                $table->string('certificate_receiver', 150)->nullable();
                $table->date('delivery_date')->nullable();
                // 1=Delivered, 2=Waiting, 3=Printing Queue, 4=Cancelled
                $table->tinyInteger('is_active')->default(3)->index();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        // 3. Default fee settings (idempotent)
        $defaults = [
            'nsda_reg_fee_default' => '3500',
            'bteb_reg_fee_default' => '1500',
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
        Schema::dropIfExists('nsda_certificates');

        if (Schema::hasTable('nsda_registrations')) {
            Schema::table('nsda_registrations', function (Blueprint $table) {
                $cols = [
                    'course_id', 'reg_fee', 'fee_override_reason', 'rejection_reason',
                    'approved_by', 'approved_at', 'assessment_result', 'assessor_name',
                    'assessment_date', 'deleted_at',
                ];
                foreach ($cols as $col) {
                    if (Schema::hasColumn('nsda_registrations', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }

        DB::table('settings')->whereIn('key', ['nsda_reg_fee_default', 'bteb_reg_fee_default'])->delete();
    }
};
