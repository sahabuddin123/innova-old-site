<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('nsda_registrations')) {
            Schema::create('nsda_registrations', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('student_id')->index();
                $table->unsignedBigInteger('batch_id')->nullable();
                $table->date('enrollment_date');
                $table->string('trainee_name_en', 150);
                $table->string('trainee_name_bn', 150);
                $table->date('dob');
                $table->string('identification_type', 50);
                $table->string('identification_no', 100)->nullable();
                $table->string('sex', 20);
                $table->string('pwd', 10);
                $table->string('contact_number', 30);
                $table->string('email', 150)->nullable();
                $table->string('photo_path')->nullable();
                $table->string('nid_file_path')->nullable();
                $table->string('signature_path')->nullable();

                $table->string('perm_division', 100);
                $table->string('perm_district', 100);
                $table->string('perm_upazila', 100);
                $table->text('perm_address');
                $table->string('area_type', 30);

                $table->string('pres_division', 100);
                $table->string('pres_district', 100);
                $table->string('pres_upazila', 100);
                $table->text('pres_address');
                $table->string('religion', 50);
                $table->string('ethnicity', 50);
                $table->string('education', 100);
                $table->string('marital_status', 50);

                $table->string('father_name_en', 150);
                $table->string('father_name_bn', 150);
                $table->string('mother_name_en', 150);
                $table->string('mother_name_bn', 150);
                $table->string('emergency_contact', 30)->nullable();
                $table->integer('household_members')->nullable();
                $table->string('income_source', 150)->nullable();
                $table->decimal('monthly_household_income', 12, 2)->nullable();
                $table->decimal('income_per_person_day', 12, 2)->nullable();
                $table->string('has_bank_account', 10)->nullable();

                $table->string('past_skills_training', 10);
                $table->string('employment_status_before', 80);
                $table->decimal('monthly_cash_income', 12, 2)->default(0);
                $table->string('referral_source', 100)->nullable();
                $table->tinyInteger('status')->default(2);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('nsda_registrations');
    }
};
