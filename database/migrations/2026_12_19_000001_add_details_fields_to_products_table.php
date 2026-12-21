<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            if (!Schema::hasColumn('products', 'price')) {
                $table->decimal('price', 12, 2)->nullable()->after('description');
            }
            if (!Schema::hasColumn('products', 'discount_price')) {
                $table->decimal('discount_price', 12, 2)->nullable()->after('price');
            }
            if (!Schema::hasColumn('products', 'image')) {
                $table->string('image', 255)->nullable()->after('discount_price');
            }
            if (!Schema::hasColumn('products', 'gallery')) {
                $table->text('gallery')->nullable()->after('image');
            }
            if (!Schema::hasColumn('products', 'features')) {
                $table->text('features')->nullable()->after('gallery');
            }
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            foreach (['features', 'gallery', 'image', 'discount_price', 'price'] as $col) {
                if (Schema::hasColumn('products', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
