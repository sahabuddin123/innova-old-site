<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('student_course_enrollments')) {
            Schema::create('student_course_enrollments', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('student_id')->index();
                $table->unsignedBigInteger('course_id')->index();
                $table->unsignedBigInteger('batch_id')->nullable();
                $table->date('enrolled_at')->nullable();
                $table->tinyInteger('status')->default(1);
                $table->timestamps();
                $table->unique(['student_id', 'course_id']);
            });
        }

        if (!Schema::hasTable('course_questions')) {
            Schema::create('course_questions', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('course_id')->index();
                $table->enum('type', ['mcq', 'sq'])->index();
                $table->text('question');
                $table->string('option_a', 500)->nullable();
                $table->string('option_b', 500)->nullable();
                $table->string('option_c', 500)->nullable();
                $table->string('option_d', 500)->nullable();
                $table->enum('correct_option', ['A', 'B', 'C', 'D'])->nullable();
                $table->text('answer_text')->nullable();
                $table->integer('marks')->default(1);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('course_questions');
        Schema::dropIfExists('student_course_enrollments');
    }
};
