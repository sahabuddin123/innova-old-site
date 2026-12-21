<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('student_enrollments')) {
            Schema::create('student_enrollments', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('student_id')->index();
                $table->unsignedBigInteger('batch_id')->index();
                $table->unsignedBigInteger('course_id')->index();
                $table->unsignedBigInteger('branch_id')->index();
                $table->date('enrollment_date')->nullable();
                $table->decimal('course_fee', 10, 2)->default(0);
                $table->string('fee_override_reason', 255)->nullable();
                $table->decimal('discount', 5, 2)->default(0);
                $table->string('status', 20)->default('active')->index(); // active | completed | dropped | transferred
                $table->tinyInteger('is_shared_class')->default(0);
                $table->unsignedBigInteger('transferred_from_id')->nullable()->index();
                $table->date('completed_date')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('student_enrollments');
    }
};
