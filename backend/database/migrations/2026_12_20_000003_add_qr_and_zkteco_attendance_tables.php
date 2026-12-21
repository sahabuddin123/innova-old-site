<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Additive columns on existing student_attendances table
        Schema::table('student_attendances', function (Blueprint $table) {
            if (!Schema::hasColumn('student_attendances', 'check_in_time')) {
                $table->time('check_in_time')->nullable()->after('attendance_date');
            }
            if (!Schema::hasColumn('student_attendances', 'check_out_time')) {
                $table->time('check_out_time')->nullable()->after('check_in_time');
            }
            if (!Schema::hasColumn('student_attendances', 'source')) {
                $table->string('source', 24)->default('manual')->index()->after('status');
            }
            if (!Schema::hasColumn('student_attendances', 'device_id')) {
                $table->unsignedBigInteger('device_id')->nullable()->index()->after('source');
            }
            if (!Schema::hasColumn('student_attendances', 'verify_mode')) {
                $table->string('verify_mode', 32)->nullable()->after('device_id');
            }
        });

        // 2. Staff Attendance table
        if (!Schema::hasTable('staff_attendances')) {
            Schema::create('staff_attendances', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('staff_id')->index();
                $table->unsignedBigInteger('branch_id')->nullable()->index();
                $table->date('attendance_date')->index();
                $table->time('check_in_time')->nullable();
                $table->time('check_out_time')->nullable();
                $table->string('status', 16)->default('present')->index(); // present | late | absent | half_day | leave
                $table->string('source', 24)->default('manual')->index();  // manual | qr_card | zkteco_push | zkteco_pull | zkteco_import
                $table->unsignedBigInteger('device_id')->nullable()->index();
                $table->string('verify_mode', 32)->nullable();
                $table->string('remarks', 255)->nullable();
                $table->unsignedBigInteger('marked_by')->nullable();
                $table->timestamps();
                $table->unique(['staff_id', 'attendance_date'], 'uniq_staff_att_date');
            });
        }

        // 3. Classroom Dynamic QR Attendance Sessions
        if (!Schema::hasTable('qr_attendance_sessions')) {
            Schema::create('qr_attendance_sessions', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('batch_id')->index();
                $table->date('attendance_date')->index();
                $table->string('token', 80)->unique();
                $table->string('short_code', 12)->index();
                $table->time('late_after_time')->nullable();
                $table->timestamp('expires_at')->index();
                $table->boolean('is_active')->default(true)->index();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }

        // 4. ZKTeco Biometric Devices
        if (!Schema::hasTable('biometric_devices')) {
            Schema::create('biometric_devices', function (Blueprint $table) {
                $table->id();
                $table->string('name', 120);
                $table->string('serial_number', 100)->unique();
                $table->unsignedBigInteger('branch_id')->nullable()->index();
                $table->string('connection_mode', 24)->default('adms_push'); // adms_push | lan_tcp | lan_udp
                $table->string('ip_address', 64)->nullable();
                $table->unsignedSmallInteger('port')->default(4370);
                $table->text('comm_key')->nullable();    // encrypted at rest
                $table->text('push_secret')->nullable(); // encrypted at rest
                $table->time('late_threshold_time')->nullable()->default('09:15:00');
                $table->string('default_target', 16)->default('auto'); // auto | student | staff
                $table->boolean('auto_match_id')->default(true);
                $table->boolean('is_active')->default(true)->index();
                $table->timestamp('last_sync_at')->nullable();
                $table->timestamp('last_heartbeat_at')->nullable();
                $table->string('last_status', 32)->nullable();
                $table->string('last_error', 500)->nullable();
                $table->json('device_info')->nullable();
                $table->timestamps();
            });
        }

        // 5. Biometric User PIN Mappings (ZKTeco PIN -> Student or Staff)
        if (!Schema::hasTable('biometric_user_mappings')) {
            Schema::create('biometric_user_mappings', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('device_id')->nullable()->index();
                $table->string('device_scope_key', 32)->default('global'); // 'global' or (string)device_id
                $table->string('biometric_pin', 64)->index();
                $table->string('person_type', 16)->index(); // student | staff
                $table->unsignedBigInteger('person_id')->index();
                $table->string('card_no', 64)->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
                $table->unique(['device_scope_key', 'biometric_pin'], 'uniq_bio_scope_pin');
                $table->index(['person_type', 'person_id'], 'idx_bio_person');
            });
        }

        // 6. Immutable Raw Biometric Punch Logs
        if (!Schema::hasTable('biometric_attendance_logs')) {
            Schema::create('biometric_attendance_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('device_id')->nullable()->index();
                $table->string('device_sn', 100)->default('MANUAL')->index();
                $table->string('biometric_pin', 64)->index();
                $table->dateTime('punch_time')->index();
                $table->unsignedTinyInteger('punch_state')->default(0); // 0=CheckIn,1=CheckOut,2=BreakOut,3=BreakIn,4=OTIn,5=OTOut
                $table->unsignedTinyInteger('verify_mode')->default(1); // 0=Pwd,1=Fingerprint,3=PIN,4=RFID,15=Face
                $table->string('person_type', 16)->nullable()->index();
                $table->unsignedBigInteger('person_id')->nullable()->index();
                $table->string('sync_source', 24)->default('adms_push')->index(); // adms_push | lan_pull | file_import
                $table->boolean('processed')->default(false)->index();
                $table->string('process_note', 255)->nullable();
                $table->text('raw_payload')->nullable();
                $table->timestamps();
                $table->unique(['device_sn', 'biometric_pin', 'punch_time'], 'uniq_bio_sn_pin_time');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('biometric_attendance_logs');
        Schema::dropIfExists('biometric_user_mappings');
        Schema::dropIfExists('biometric_devices');
        Schema::dropIfExists('qr_attendance_sessions');
        Schema::dropIfExists('staff_attendances');

        Schema::table('student_attendances', function (Blueprint $table) {
            foreach (['check_in_time', 'check_out_time', 'source', 'device_id', 'verify_mode'] as $col) {
                if (Schema::hasColumn('student_attendances', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
