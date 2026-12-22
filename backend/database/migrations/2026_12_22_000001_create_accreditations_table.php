<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('accreditations')) {
            Schema::create('accreditations', function (Blueprint $table) {
                $table->id();
                $table->string('name_en', 191);
                $table->string('name_bn', 191);
                $table->string('label_en', 120);
                $table->string('label_bn', 120);
                $table->string('description_bn', 500)->nullable();
                $table->string('identifier', 120)->nullable();
                $table->string('credential_type', 40)->default('credential'); // credential | membership
                $table->string('recognized_by', 191)->nullable();
                $table->string('icon', 80)->nullable();
                $table->string('logo', 255)->nullable();
                $table->string('external_url', 255)->nullable();
                $table->integer('sort_order')->default(0);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        $now = now();
        $rows = [
            [
                'name_en' => 'NSDA Approved Skills Training Provider (STP)',
                'name_bn' => 'NSDA অনুমোদিত স্কিলস ট্রেনিং প্রোভাইডার (STP)',
                'label_en' => 'NSDA Approved STP',
                'label_bn' => 'NSDA অনুমোদিত STP',
                'description_bn' => 'সরকারি দক্ষতা প্রশিক্ষণের অনুমোদিত প্রতিষ্ঠান',
                'identifier' => 'STP-NOA-002119',
                'credential_type' => 'credential',
                'recognized_by' => 'National Skills Development Authority (NSDA)',
                'icon' => 'fa-certificate',
                'logo' => null,
                'external_url' => null,
                'sort_order' => 1,
                'is_active' => 1,
            ],
            [
                'name_en' => 'NSDA Assessment Center',
                'name_bn' => 'NSDA অ্যাসেসমেন্ট সেন্টার',
                'label_en' => 'NSDA Assessment Center',
                'label_bn' => 'NSDA অ্যাসেসমেন্ট সেন্টার',
                'description_bn' => 'NSDA লেভেল মূল্যায়ন ও সার্টিফিকেশন কেন্দ্র',
                'identifier' => null,
                'credential_type' => 'credential',
                'recognized_by' => 'National Skills Development Authority (NSDA)',
                'icon' => 'fa-clipboard-check',
                'logo' => null,
                'external_url' => null,
                'sort_order' => 2,
                'is_active' => 1,
            ],
            [
                'name_en' => 'Bangladesh Association of Software and Information Services (BASIS)',
                'name_bn' => 'বাংলাদেশ অ্যাসোসিয়েশন অব সফটওয়্যার অ্যান্ড ইনফরমেশন সার্ভিসেস (BASIS)',
                'label_en' => 'BASIS Member',
                'label_bn' => 'BASIS সদস্য',
                'description_bn' => 'বাংলাদেশের সফটওয়্যার ও আইটি শিল্পের জাতীয় সংগঠনের সদস্য',
                'identifier' => null,
                'credential_type' => 'membership',
                'recognized_by' => 'BASIS',
                'icon' => 'fa-laptop-code',
                'logo' => null,
                'external_url' => null,
                'sort_order' => 3,
                'is_active' => 1,
            ],
            [
                'name_en' => 'Bangladesh Association of Contact Center & Outsourcing (BACCO)',
                'name_bn' => 'বাংলাদেশ অ্যাসোসিয়েশন অব কন্টাক্ট সেন্টার অ্যান্ড আউটসোর্সিং (BACCO)',
                'label_en' => 'BACCO Member',
                'label_bn' => 'BACCO সদস্য',
                'description_bn' => 'কন্টাক্ট সেন্টার ও আউটসোর্সিং শিল্পের জাতীয় সংগঠনের সদস্য',
                'identifier' => null,
                'credential_type' => 'membership',
                'recognized_by' => 'BACCO',
                'icon' => 'fa-headset',
                'logo' => null,
                'external_url' => null,
                'sort_order' => 4,
                'is_active' => 1,
            ],
        ];

        foreach ($rows as $row) {
            $exists = DB::table('accreditations')->where('name_en', $row['name_en'])->exists();
            if (!$exists) {
                DB::table('accreditations')->insert(array_merge($row, [
                    'created_at' => $now,
                    'updated_at' => $now,
                ]));
            }
        }

        // Workflow step 4: include NSDA certificate alongside ICBD and BTEB
        if (Schema::hasTable('workflows')) {
            DB::table('workflows')
                ->where('step', 4)
                ->update([
                    'description' => 'সফলভাবে মূল্যায়ন ও পরীক্ষা সম্পন্ন করে ভেরিফায়েড ICBD, BTEB ও NSDA সার্টিফিকেট অর্জন করুন।',
                    'updated_at' => $now,
                ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('accreditations');
    }
};
