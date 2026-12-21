<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            if (!Schema::hasColumn('students', 'id_card_approved')) {
                $table->boolean('id_card_approved')->default(false)->after('IsActive');
            }
            if (!Schema::hasColumn('students', 'certificate_approved')) {
                $table->boolean('certificate_approved')->default(false)->after('id_card_approved');
            }
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            if (Schema::hasColumn('students', 'certificate_approved')) {
                $table->dropColumn('certificate_approved');
            }
            if (Schema::hasColumn('students', 'id_card_approved')) {
                $table->dropColumn('id_card_approved');
            }
        });
    }
};
