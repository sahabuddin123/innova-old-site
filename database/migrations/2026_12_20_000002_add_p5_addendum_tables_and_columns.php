<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('student_attendances')) {
            Schema::create('student_attendances', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('batch_id')->index();
                $table->unsignedBigInteger('student_id')->index();
                $table->date('attendance_date')->index();
                $table->string('status', 16)->default('present'); // present | absent | late
                $table->string('remarks', 255)->nullable();
                $table->unsignedBigInteger('marked_by')->nullable();
                $table->timestamps();
                $table->unique(['batch_id', 'student_id', 'attendance_date'], 'uniq_batch_student_att_date');
            });
        }

        if (!Schema::hasTable('student_exams')) {
            Schema::create('student_exams', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('course_id')->index();
                $table->unsignedBigInteger('batch_id')->nullable()->index();
                $table->string('title', 191);
                $table->date('exam_date')->index();
                $table->decimal('total_marks', 6, 2)->default(100);
                $table->decimal('pass_marks', 6, 2)->default(40);
                $table->boolean('is_published')->default(false)->index();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->softDeletes();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('student_exam_results')) {
            Schema::create('student_exam_results', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('exam_id')->index();
                $table->unsignedBigInteger('student_id')->index();
                $table->decimal('marks_obtained', 6, 2)->nullable();
                $table->string('grade', 16)->nullable();
                $table->string('remarks', 255)->nullable();
                $table->unsignedBigInteger('entered_by')->nullable();
                $table->timestamps();
                $table->unique(['exam_id', 'student_id'], 'uniq_exam_student_res');
            });
        }

        if (!Schema::hasTable('batch_routines')) {
            Schema::create('batch_routines', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('batch_id')->index();
                $table->unsignedTinyInteger('day_of_week')->index(); // 1=Fri, 2=Sat, 3=Sun, 4=Mon, 5=Tue, 6=Wed, 7=Thu
                $table->string('time_slot', 64);
                $table->string('subject', 191);
                $table->unsignedBigInteger('instructor_id')->nullable()->index();
                $table->string('room', 64)->nullable();
                $table->boolean('is_active')->default(true)->index();
                $table->timestamps();
            });
        }

        Schema::table('course_training_classes', function (Blueprint $table) {
            if (!Schema::hasColumn('course_training_classes', 'batch_id')) {
                $table->unsignedBigInteger('batch_id')->nullable()->index()->after('course_id');
            }
            if (!Schema::hasColumn('course_training_classes', 'class_date')) {
                $table->date('class_date')->nullable()->after('class_type');
            }
            if (!Schema::hasColumn('course_training_classes', 'file_path')) {
                $table->string('file_path', 255)->nullable()->after('drive_file_url');
            }
            if (!Schema::hasColumn('course_training_classes', 'file_name')) {
                $table->string('file_name', 191)->nullable()->after('file_path');
            }
            if (!Schema::hasColumn('course_training_classes', 'file_mime')) {
                $table->string('file_mime', 100)->nullable()->after('file_name');
            }
            if (!Schema::hasColumn('course_training_classes', 'file_size')) {
                $table->unsignedBigInteger('file_size')->nullable()->after('file_mime');
            }
        });

        Schema::table('course_questions', function (Blueprint $table) {
            if (!Schema::hasColumn('course_questions', 'difficulty')) {
                $table->string('difficulty', 16)->nullable()->default('medium')->index()->after('marks');
            }
            if (!Schema::hasColumn('course_questions', 'category')) {
                $table->string('category', 120)->nullable()->index()->after('difficulty');
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'last_login_at')) {
                $table->timestamp('last_login_at')->nullable()->after('locked_reason');
            }
        });

        if (!Schema::hasTable('portal_messages')) {
            Schema::create('portal_messages', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('parent_id')->nullable()->index();
                $table->string('sender_type', 16)->index(); // admin | student
                $table->unsignedBigInteger('sender_id')->index();
                $table->string('target_type', 16)->index(); // student | course | batch
                $table->unsignedBigInteger('target_id')->index();
                $table->string('subject', 191)->nullable();
                $table->text('body');
                $table->timestamp('admin_read_at')->nullable();
                $table->softDeletes();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('portal_message_reads')) {
            Schema::create('portal_message_reads', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('message_id')->index();
                $table->unsignedBigInteger('student_id')->index();
                $table->timestamp('read_at')->nullable();
                $table->timestamps();
                $table->unique(['message_id', 'student_id'], 'uniq_portal_msg_read');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('portal_message_reads');
        Schema::dropIfExists('portal_messages');
        Schema::dropIfExists('batch_routines');
        Schema::dropIfExists('student_exam_results');
        Schema::dropIfExists('student_exams');
        Schema::dropIfExists('student_attendances');

        Schema::table('course_training_classes', function (Blueprint $table) {
            foreach (['batch_id', 'class_date', 'file_path', 'file_name', 'file_mime', 'file_size'] as $col) {
                if (Schema::hasColumn('course_training_classes', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('course_questions', function (Blueprint $table) {
            foreach (['difficulty', 'category'] as $col) {
                if (Schema::hasColumn('course_questions', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'last_login_at')) {
                $table->dropColumn('last_login_at');
            }
        });
    }
};
