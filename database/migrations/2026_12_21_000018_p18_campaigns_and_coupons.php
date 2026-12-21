<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        // Convert student_enrollments to InnoDB so atomic transactions + row locks work reliably.
        if (Schema::hasTable('student_enrollments')) {
            $engine = DB::selectOne("SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'student_enrollments'");
            if ($engine && strtoupper((string) $engine->ENGINE) !== 'INNODB') {
                DB::statement('ALTER TABLE student_enrollments ENGINE = InnoDB');
            }
        }

        // 1. campaigns
        if (!Schema::hasTable('campaigns')) {
            Schema::create('campaigns', function (Blueprint $table) {
                $table->id();
                $table->string('name', 150);
                $table->string('slug', 160)->unique();
                $table->string('headline', 255)->nullable();
                $table->text('subtext')->nullable();
                $table->string('banner_image', 255)->nullable();
                $table->enum('discount_type', ['percent', 'fixed'])->default('percent');
                $table->decimal('discount_value', 12, 2)->default(0);
                $table->decimal('max_discount_amount', 12, 2)->nullable();
                $table->dateTime('starts_at');
                $table->dateTime('ends_at');
                $table->enum('status', ['draft', 'active', 'paused', 'ended'])->default('draft');
                $table->unsignedInteger('usage_limit')->nullable();
                $table->integer('priority')->default(0);
                $table->boolean('is_public')->default(true);
                $table->string('applies_to', 32)->default('new_enrollments'); // new_enrollments | all_new
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
                $table->softDeletes();

                $table->index(['status', 'starts_at', 'ends_at'], 'campaigns_active_window_idx');
                $table->index(['is_public', 'status'], 'campaigns_public_idx');
            });
        }

        // 2. campaign_targets
        if (!Schema::hasTable('campaign_targets')) {
            Schema::create('campaign_targets', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('campaign_id');
                $table->unsignedBigInteger('course_id');
                $table->unsignedBigInteger('batch_id')->nullable();
                $table->unsignedBigInteger('branch_id')->nullable();
                $table->timestamps();

                $table->index(['campaign_id', 'course_id'], 'campaign_targets_camp_course_idx');
                $table->index(['course_id', 'batch_id', 'branch_id'], 'campaign_targets_lookup_idx');
            });
        }

        // 3. coupons
        if (!Schema::hasTable('coupons')) {
            Schema::create('coupons', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('campaign_id')->nullable();
                $table->string('code', 64)->unique();
                $table->enum('discount_type', ['percent', 'fixed'])->default('percent');
                $table->decimal('discount_value', 12, 2)->default(0);
                $table->decimal('max_discount_amount', 12, 2)->nullable();
                $table->unsignedBigInteger('course_id')->nullable();
                $table->dateTime('starts_at');
                $table->dateTime('ends_at');
                $table->unsignedInteger('usage_limit')->nullable();
                $table->unsignedInteger('per_phone_limit')->default(1);
                $table->enum('status', ['active', 'paused', 'ended'])->default('active');
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
                $table->softDeletes();

                $table->index(['status', 'starts_at', 'ends_at'], 'coupons_window_idx');
                $table->index(['campaign_id'], 'coupons_campaign_idx');
                $table->index(['course_id'], 'coupons_course_idx');
            });
        }

        // 4. coupon_redemptions
        if (!Schema::hasTable('coupon_redemptions')) {
            Schema::create('coupon_redemptions', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('coupon_id');
                $table->unsignedBigInteger('enrollment_id')->unique();
                $table->unsignedBigInteger('student_id')->nullable();
                $table->string('phone', 20)->nullable();
                $table->decimal('discount_amount', 12, 2)->default(0);
                $table->dateTime('redeemed_at');
                $table->timestamps();

                $table->index(['coupon_id', 'phone'], 'coupon_redemptions_phone_idx');
                $table->index(['coupon_id', 'student_id'], 'coupon_redemptions_student_idx');
            });
        }

        // 5. pricing_audit_logs (additive audit log for manual overrides & price snapshots)
        if (!Schema::hasTable('pricing_audit_logs')) {
            Schema::create('pricing_audit_logs', function (Blueprint $table) {
                $table->id();
                $table->string('entity_type', 40); // enrollment | admission | campaign | coupon
                $table->unsignedBigInteger('entity_id');
                $table->string('action', 50); // snapshot | manual_override | lead_lock | status_change
                $table->unsignedBigInteger('admin_id')->nullable();
                $table->unsignedBigInteger('student_id')->nullable();
                $table->decimal('quoted_base_fee', 12, 2)->nullable();
                $table->decimal('quoted_final_fee', 12, 2)->nullable();
                $table->decimal('applied_final_fee', 12, 2)->nullable();
                $table->string('discount_source', 32)->nullable();
                $table->string('reason', 500)->nullable();
                $table->json('payload')->nullable();
                $table->timestamps();

                $table->index(['entity_type', 'entity_id'], 'pricing_audit_entity_idx');
            });
        }

        // 6. admissions additive columns (online lead price lock + UTM/fbclid)
        Schema::table('admissions', function (Blueprint $table) {
            if (!Schema::hasColumn('admissions', 'campaign_id')) {
                $table->unsignedBigInteger('campaign_id')->nullable()->after('courseType');
                $table->index('campaign_id', 'admissions_campaign_idx');
            }
            if (!Schema::hasColumn('admissions', 'coupon_code')) {
                $table->string('coupon_code', 64)->nullable()->after('campaign_id');
            }
            if (!Schema::hasColumn('admissions', 'quoted_base_fee')) {
                $table->decimal('quoted_base_fee', 12, 2)->nullable()->after('coupon_code');
            }
            if (!Schema::hasColumn('admissions', 'quoted_discount_amount')) {
                $table->decimal('quoted_discount_amount', 12, 2)->nullable()->after('quoted_base_fee');
            }
            if (!Schema::hasColumn('admissions', 'quoted_final_fee')) {
                $table->decimal('quoted_final_fee', 12, 2)->nullable()->after('quoted_discount_amount');
            }
            if (!Schema::hasColumn('admissions', 'price_locked_until')) {
                $table->dateTime('price_locked_until')->nullable()->after('quoted_final_fee');
            }
            if (!Schema::hasColumn('admissions', 'converted_enrollment_id')) {
                $table->unsignedBigInteger('converted_enrollment_id')->nullable()->after('price_locked_until');
            }
            if (!Schema::hasColumn('admissions', 'utm_source')) {
                $table->string('utm_source', 120)->nullable()->after('converted_enrollment_id');
            }
            if (!Schema::hasColumn('admissions', 'utm_medium')) {
                $table->string('utm_medium', 120)->nullable()->after('utm_source');
            }
            if (!Schema::hasColumn('admissions', 'utm_campaign')) {
                $table->string('utm_campaign', 160)->nullable()->after('utm_medium');
            }
            if (!Schema::hasColumn('admissions', 'fbclid')) {
                $table->string('fbclid', 255)->nullable()->after('utm_campaign');
            }
        });

        // 7. student_enrollments additive snapshot columns
        Schema::table('student_enrollments', function (Blueprint $table) {
            if (!Schema::hasColumn('student_enrollments', 'base_course_fee')) {
                $table->decimal('base_course_fee', 12, 2)->nullable()->after('course_fee');
            }
            if (!Schema::hasColumn('student_enrollments', 'campaign_id')) {
                $table->unsignedBigInteger('campaign_id')->nullable()->after('base_course_fee');
                $table->index('campaign_id', 'se_campaign_idx');
            }
            if (!Schema::hasColumn('student_enrollments', 'coupon_id')) {
                $table->unsignedBigInteger('coupon_id')->nullable()->after('campaign_id');
                $table->index('coupon_id', 'se_coupon_idx');
            }
            if (!Schema::hasColumn('student_enrollments', 'campaign_discount_amount')) {
                $table->decimal('campaign_discount_amount', 12, 2)->default(0)->after('coupon_id');
            }
            if (!Schema::hasColumn('student_enrollments', 'coupon_discount_amount')) {
                $table->decimal('coupon_discount_amount', 12, 2)->default(0)->after('campaign_discount_amount');
            }
            if (!Schema::hasColumn('student_enrollments', 'discount_source')) {
                $table->enum('discount_source', ['none', 'campaign', 'coupon', 'manual_override'])->default('none')->after('coupon_discount_amount');
            }
            if (!Schema::hasColumn('student_enrollments', 'price_locked_at')) {
                $table->dateTime('price_locked_at')->nullable()->after('discount_source');
            }
            if (!Schema::hasColumn('student_enrollments', 'lead_id')) {
                $table->unsignedBigInteger('lead_id')->nullable()->after('price_locked_at');
                $table->index('lead_id', 'se_lead_idx');
            }
        });

        // Compatible backfill for existing rows (base = course_fee; manual_override when discount > 0 or fee_override_reason exists)
        DB::statement("
            UPDATE student_enrollments
            SET
                base_course_fee = COALESCE(base_course_fee, course_fee),
                discount_source = CASE
                    WHEN discount_source = 'none' AND (COALESCE(discount, 0) > 0 OR (fee_override_reason IS NOT NULL AND TRIM(fee_override_reason) != ''))
                        THEN 'manual_override'
                    ELSE discount_source
                END
            WHERE base_course_fee IS NULL
        ");

        // 8. Permissions (exact owner-specified names: 9 new permissions -> 245 + 9 = 254)
        $newPerms = [
            'campaigns.view',
            'campaigns.create',
            'campaigns.edit',
            'campaigns.delete',
            'coupons.view',
            'coupons.create',
            'coupons.edit',
            'coupons.delete',
            'campaign-reports.view',
        ];

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $created = [];
        foreach ($newPerms as $permName) {
            $created[] = Permission::firstOrCreate([
                'name' => $permName,
                'guard_name' => 'admin',
            ]);
        }

        foreach (['Super Admin', 'Admin'] as $roleName) {
            $role = Role::where('name', $roleName)->where('guard_name', 'admin')->first();
            if ($role) {
                $role->givePermissionTo($created);
            }
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        // Additive migration rollback
        Schema::table('student_enrollments', function (Blueprint $table) {
            foreach (['lead_id', 'price_locked_at', 'discount_source', 'coupon_discount_amount', 'campaign_discount_amount', 'coupon_id', 'campaign_id', 'base_course_fee'] as $col) {
                if (Schema::hasColumn('student_enrollments', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('admissions', function (Blueprint $table) {
            foreach (['fbclid', 'utm_campaign', 'utm_medium', 'utm_source', 'converted_enrollment_id', 'price_locked_until', 'quoted_final_fee', 'quoted_discount_amount', 'quoted_base_fee', 'coupon_code', 'campaign_id'] as $col) {
                if (Schema::hasColumn('admissions', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::dropIfExists('pricing_audit_logs');
        Schema::dropIfExists('coupon_redemptions');
        Schema::dropIfExists('coupons');
        Schema::dropIfExists('campaign_targets');
        Schema::dropIfExists('campaigns');

        $perms = [
            'campaigns.view', 'campaigns.create', 'campaigns.edit', 'campaigns.delete',
            'coupons.view', 'coupons.create', 'coupons.edit', 'coupons.delete',
            'campaign-reports.view',
        ];
        Permission::where('guard_name', 'admin')->whereIn('name', $perms)->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
