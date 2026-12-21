<?php

namespace Database\Seeders;

use App\Models\DocumentTemplate;
use App\Support\AdminPermissionRegistry;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class DefaultTemplatesSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Seed 5 template-* RBAC permissions on guard 'admin' and sync to Super Admin + Admin only
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $templatePerms = [
            'template-list',
            'template-view',
            'template-create',
            'template-edit',
            'template-delete',
        ];

        foreach ($templatePerms as $permName) {
            Permission::firstOrCreate([
                'name' => $permName,
                'guard_name' => AdminPermissionRegistry::GUARD,
            ]);
        }

        $allAdminPerms = Permission::where('guard_name', AdminPermissionRegistry::GUARD)->pluck('name')->all();
        foreach (['Super Admin', 'Admin'] as $roleName) {
            $role = Role::where('name', $roleName)->where('guard_name', AdminPermissionRegistry::GUARD)->first();
            if ($role) {
                $role->syncPermissions($allAdminPerms);
            }
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        // 2. Seed 4 default templates idempotently (skip if a default already exists for that type)
        $defaults = [
            [
                'type' => DocumentTemplate::TYPE_STUDENT_CERTIFICATE,
                'name' => 'ICBD Live Certificate (Default)',
                'is_default' => true,
                'status' => true,
                'title' => "COMPUTER COURSE COMPLETE\nCERTIFICATION",
                'subtitle' => 'This is to acknowledge that',
                'body' => 'This certification is issued in recognition of the successful completion of the course, training, and examination necessary to perform the duties of a {course}.',
                'hours_line' => 'CLASSROOM: {theory_hours} HOURS, PRACTICAL: {practical_hours} HOURS, INTERNSHIP: {intern_hours} HOURS.',
                'footer_note' => 'We wish you all the best for your future.',
                'terms_text' => null,
                'accent_color' => '#1e3a8a',
                'secondary_color' => '#e11d48',
                'logo_path' => null,
                'signature_image' => null,
                'signature_name' => 'Sahab Uddin',
                'signature_title' => 'Executive Director',
                'validity_mode' => DocumentTemplate::VALIDITY_COURSE_DURATION,
                'validity_months' => null,
                'validity_fixed_date' => null,
                'background_style' => 'innova_live',
            ],
            [
                'type' => DocumentTemplate::TYPE_STAFF_CERTIFICATE,
                'name' => 'ICBD Staff Service Certificate (Default)',
                'is_default' => true,
                'status' => true,
                'title' => "CERTIFICATE OF APPRECIATION\n& SERVICE",
                'subtitle' => 'This is to proudly certify that',
                'body' => 'has served diligently as {designation} (Employee ID: {id_no}) at {institute_name} since {joining_date}, demonstrating outstanding professionalism, dedication, and commitment to excellence.',
                'hours_line' => 'EMPLOYEE ID: {id_no} | DESIGNATION: {designation} | JOINED: {joining_date}',
                'footer_note' => 'We wish you continued success in all future endeavors.',
                'terms_text' => null,
                'accent_color' => '#1e3a8a',
                'secondary_color' => '#0ea5e9',
                'logo_path' => null,
                'signature_image' => null,
                'signature_name' => 'Sahab Uddin',
                'signature_title' => 'Executive Director',
                'validity_mode' => DocumentTemplate::VALIDITY_MONTHS,
                'validity_months' => 12,
                'validity_fixed_date' => null,
                'background_style' => 'innova_live',
            ],
            [
                'type' => DocumentTemplate::TYPE_STUDENT_ID_CARD,
                'name' => 'ICBD Student ID Card (Default)',
                'is_default' => true,
                'status' => true,
                'title' => 'Student Identity Card',
                'subtitle' => 'Terms & Conditions',
                'body' => null,
                'hours_line' => null,
                'footer_note' => 'Helpline: {phone}',
                'terms_text' => implode("\n", [
                    '1. This card is the property of {institute_name} and must be returned upon request or course completion.',
                    '2. This ID card is non-transferable and valid only for the named student.',
                    '3. Keep this card safe. If found, please return it to the institute office below.',
                ]),
                'accent_color' => '#1e3a8a',
                'secondary_color' => '#0ea5e9',
                'logo_path' => null,
                'signature_image' => null,
                'signature_name' => 'Sahab Uddin',
                'signature_title' => 'Authorized Signature',
                'validity_mode' => DocumentTemplate::VALIDITY_COURSE_DURATION,
                'validity_months' => null,
                'validity_fixed_date' => null,
                'background_style' => 'cr80_student',
            ],
            [
                'type' => DocumentTemplate::TYPE_STAFF_ID_CARD,
                'name' => 'ICBD Staff ID Card (Default)',
                'is_default' => true,
                'status' => true,
                'title' => 'Staff Identity Card',
                'subtitle' => 'TERMS & CONDITIONS',
                'body' => null,
                'hours_line' => null,
                'footer_note' => 'Emergency Call',
                'terms_text' => implode("\n", [
                    'Ownership: This ID Card is the property of {institute_name} and must be returned upon leaving the company.',
                    'Personal Use Only: The ID Card is non-transferable and should only be used by you.',
                    'Card Care: Keep your ID Card secure; avoid bending, defacing, or exposing it to heat.',
                    'Reporting Issues: Report lost, stolen, or damaged cards to administration immediately.',
                    'Policy Updates: {institute_name} may update these terms as needed.',
                ]),
                'accent_color' => '#4262AC',
                'secondary_color' => '#F15F59',
                'logo_path' => null,
                'signature_image' => null,
                'signature_name' => 'Sahab Uddin',
                'signature_title' => 'Authorised Signature',
                'validity_mode' => DocumentTemplate::VALIDITY_MONTHS,
                'validity_months' => 12,
                'validity_fixed_date' => null,
                'background_style' => 'cr80_staff_live',
            ],
        ];

        foreach ($defaults as $tpl) {
            $exists = DocumentTemplate::withTrashed()
                ->where('type', $tpl['type'])
                ->where('name', $tpl['name'])
                ->first();

            if (!$exists) {
                // Only mark is_default = true if no active default already exists for this type
                $hasDefault = DocumentTemplate::whereNull('deleted_at')
                    ->where('type', $tpl['type'])
                    ->where('is_default', true)
                    ->exists();
                $tpl['is_default'] = !$hasDefault;
                DocumentTemplate::create($tpl);
            }
        }
    }
}
