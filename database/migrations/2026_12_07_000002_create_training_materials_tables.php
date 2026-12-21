<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('course_training_classes')) {
            Schema::create('course_training_classes', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('course_id')->index();
                $table->unsignedInteger('class_number');
                $table->string('module_name');
                $table->string('module_name_en')->nullable();
                $table->string('title');
                $table->string('title_en')->nullable();
                $table->string('class_type')->default('তাত্ত্বিক আলোচনা + প্রদর্শন + ব্যবহারিক');
                $table->text('learning_outcomes')->nullable();
                $table->text('theory_topics')->nullable();
                $table->text('practical_tasks')->nullable();
                $table->text('oral_questions')->nullable();
                $table->text('checklist')->nullable();
                $table->string('drive_file_url', 500)->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();

                $table->unique(['course_id', 'class_number']);
            });
        }

        if (!Schema::hasTable('batch_class_completions')) {
            Schema::create('batch_class_completions', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('batch_id')->index();
                $table->unsignedBigInteger('course_id')->index();
                $table->unsignedBigInteger('training_class_id')->index();
                $table->boolean('is_completed')->default(false);
                $table->date('completed_date')->nullable();
                $table->string('remarks')->nullable();
                $table->unsignedBigInteger('updated_by')->nullable();
                $table->timestamps();

                $table->unique(['batch_id', 'training_class_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('batch_class_completions');
        Schema::dropIfExists('course_training_classes');
    }
};
