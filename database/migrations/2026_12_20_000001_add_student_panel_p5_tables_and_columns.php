<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('student_document_requests')) {
            Schema::create('student_document_requests', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('student_id')->index();
                $table->string('doc_type', 32)->index(); // id_card | icbd_certificate | bteb_certificate
                $table->string('status', 20)->default('pending')->index(); // pending | approved | rejected
                $table->text('note')->nullable();
                $table->text('admin_note')->nullable();
                $table->timestamp('requested_at')->nullable();
                $table->timestamp('reviewed_at')->nullable();
                $table->unsignedBigInteger('reviewed_by')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('student_notices')) {
            Schema::create('student_notices', function (Blueprint $table) {
                $table->id();
                $table->string('title', 255);
                $table->text('body');
                $table->string('target_type', 20)->default('all')->index(); // all | course | batch
                $table->unsignedBigInteger('target_id')->nullable()->index();
                $table->string('priority', 20)->default('normal'); // normal | important | urgent
                $table->boolean('is_active')->default(true)->index();
                $table->timestamp('published_at')->nullable();
                $table->timestamp('expires_at')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->softDeletes();
                $table->timestamps();
            });
        }

        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'must_change_password')) {
                $table->boolean('must_change_password')->default(false)->after('password');
            }
            if (!Schema::hasColumn('users', 'is_locked')) {
                $table->boolean('is_locked')->default(false)->after('must_change_password');
            }
            if (!Schema::hasColumn('users', 'locked_reason')) {
                $table->string('locked_reason', 255)->nullable()->after('is_locked');
            }
        });

        Schema::table('registrations', function (Blueprint $table) {
            if (!Schema::hasColumn('registrations', 'fee_override_reason')) {
                $table->string('fee_override_reason', 255)->nullable()->after('IsActive');
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('student_document_requests');
        Schema::dropIfExists('student_notices');

        Schema::table('users', function (Blueprint $table) {
            foreach (['must_change_password', 'is_locked', 'locked_reason'] as $col) {
                if (Schema::hasColumn('users', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('registrations', function (Blueprint $table) {
            if (Schema::hasColumn('registrations', 'fee_override_reason')) {
                $table->dropColumn('fee_override_reason');
            }
        });
    }
};
