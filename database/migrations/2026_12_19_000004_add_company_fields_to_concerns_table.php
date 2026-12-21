<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('concerns', function (Blueprint $table) {
            if (!Schema::hasColumn('concerns', 'type')) {
                $table->string('type', 32)->default('value')->after('icon');
            }
            if (!Schema::hasColumn('concerns', 'website_url')) {
                $table->string('website_url', 255)->nullable()->after('type');
            }
            if (!Schema::hasColumn('concerns', 'services')) {
                $table->text('services')->nullable()->after('website_url');
            }
        });
    }

    public function down(): void
    {
        Schema::table('concerns', function (Blueprint $table) {
            $cols = array_values(array_filter(
                ['type', 'website_url', 'services'],
                fn (string $c) => Schema::hasColumn('concerns', $c)
            ));
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
