<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Minor fix (2): convert nsda_certificates from MyISAM -> InnoDB (0 rows)
        if (Schema::hasTable('nsda_certificates')) {
            $engine = DB::selectOne(
                "SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'nsda_certificates'"
            );
            if ($engine && strtoupper((string) $engine->ENGINE) !== 'INNODB') {
                DB::statement('ALTER TABLE `nsda_certificates` ENGINE = InnoDB');
            }
        }

        // Course module / Unit-of-Competency template
        if (!Schema::hasTable('course_modules')) {
            Schema::create('course_modules', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('course_id')->index();
                $table->string('title', 200);
                $table->string('code', 60)->nullable();
                $table->integer('nominal_hours')->nullable();
                $table->integer('sessions')->nullable();
                $table->string('type', 24)->default('occupation'); // common | occupation | attachment
                $table->integer('sequence')->default(1);
                $table->timestamps();
                $table->softDeletes();
            });
        }

        // Per-batch snapshot of modules with trainer assignment, dates, status & conflict override log
        if (!Schema::hasTable('batch_modules')) {
            Schema::create('batch_modules', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('batch_id')->index();
                $table->unsignedBigInteger('course_module_id')->nullable()->index();
                $table->string('title', 200);
                $table->string('code', 60)->nullable();
                $table->integer('nominal_hours')->nullable();
                $table->integer('sessions')->nullable();
                $table->string('type', 24)->default('occupation'); // common | occupation | attachment
                $table->integer('sequence')->default(1);
                $table->unsignedBigInteger('trainer_id')->nullable()->index(); // stuff / teachers id
                $table->date('planned_start')->nullable();
                $table->date('planned_end')->nullable();
                $table->string('status', 24)->default('not_started'); // not_started | running | completed
                $table->string('conflict_override_reason', 255)->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('batch_modules');
        Schema::dropIfExists('course_modules');
    }
};
