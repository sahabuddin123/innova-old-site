<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('course_questions') && !Schema::hasColumn('course_questions', 'question_bn')) {
            Schema::table('course_questions', function (Blueprint $table) {
                $table->text('question_bn')->nullable()->after('question');
                $table->string('option_a_bn', 500)->nullable()->after('option_a');
                $table->string('option_b_bn', 500)->nullable()->after('option_b');
                $table->string('option_c_bn', 500)->nullable()->after('option_c');
                $table->string('option_d_bn', 500)->nullable()->after('option_d');
                $table->text('answer_text_bn')->nullable()->after('answer_text');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('course_questions') && Schema::hasColumn('course_questions', 'question_bn')) {
            Schema::table('course_questions', function (Blueprint $table) {
                $table->dropColumn([
                    'question_bn',
                    'option_a_bn',
                    'option_b_bn',
                    'option_c_bn',
                    'option_d_bn',
                    'answer_text_bn',
                ]);
            });
        }
    }
};
