<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('templates')) {
            return;
        }

        Schema::create('templates', function (Blueprint $table) {
            $table->id();
            $table->string('name', 150);
            $table->string('type', 40)->index(); // student_certificate | staff_certificate | student_id_card | staff_id_card
            $table->boolean('is_default')->default(false)->index();
            $table->boolean('status')->default(true)->index();

            $table->string('title', 255)->nullable();
            $table->string('subtitle', 255)->nullable();
            $table->text('body')->nullable();
            $table->string('hours_line', 255)->nullable();
            $table->string('footer_note', 255)->nullable();
            $table->text('terms_text')->nullable();

            $table->string('accent_color', 20)->nullable();
            $table->string('secondary_color', 20)->nullable();
            $table->string('logo_path', 255)->nullable();
            $table->string('signature_image', 255)->nullable();
            $table->string('signature_name', 150)->nullable();
            $table->string('signature_title', 150)->nullable();

            $table->string('validity_mode', 30)->default('months'); // course_duration | months | fixed_date
            $table->unsignedInteger('validity_months')->nullable();
            $table->date('validity_fixed_date')->nullable();
            $table->string('background_style', 40)->default('default');

            $table->softDeletes();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('templates');
    }
};
