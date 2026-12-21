<?php

namespace App\Support;

class AdminPermissionRegistry
{
    public const GUARD = 'admin';
    public const SUPER_ADMIN_ROLE = 'Super Admin';
    public const ADMIN_ROLE = 'Admin';
    public const INVESTOR_ROLE = 'Investor';

    /**
     * Read-only permission set for the permanent Investor role (§14 acceptance).
     *
     * @return array<int, string>
     */
    public static function investorPermissions(): array
    {
        return [
            'shareholder-list',
            'shareholder-view',
            'investment-list',
            'investment-view',
            'investment-withdraw-list',
            'dividend-withdraw-list',
            'report-list',
        ];
    }

    /**
     * Complete grouped permission catalog for the admin guard.
     * Preserves all 55 legacy permission names untouched and fills every missing module/action.
     *
     * @return array<int, array{key: string, label: string, section: string, permissions: array<int, string>}>
     */
    public static function groups(): array
    {
        return [
            // Admins Management & Investors
            [
                'key' => 'admin',
                'label' => 'Admins',
                'section' => 'Admins Management',
                'permissions' => ['admin-list', 'admin-view', 'admin-create', 'admin-edit', 'admin-delete'],
            ],
            [
                'key' => 'role',
                'label' => 'Roles & Permissions',
                'section' => 'Admins Management',
                'permissions' => ['role-list', 'role-view', 'role-create', 'role-edit', 'role-delete'],
            ],
            [
                'key' => 'user',
                'label' => 'Users (Student Accounts)',
                'section' => 'Admins Management',
                'permissions' => ['user-list', 'user-view', 'user-create', 'user-edit', 'user-delete'],
            ],
            [
                'key' => 'shareholder',
                'label' => 'Investors / Shareholders',
                'section' => 'Admins Management',
                'permissions' => ['shareholder-list', 'shareholder-view', 'shareholder-create', 'shareholder-edit', 'shareholder-delete'],
            ],
            [
                'key' => 'investment',
                'label' => 'Investment Logs',
                'section' => 'Admins Management',
                'permissions' => ['investment-list', 'investment-view', 'investment-create', 'investment-edit', 'investment-delete'],
            ],
            [
                'key' => 'investment-withdraw',
                'label' => 'Investment Withdraws',
                'section' => 'Admins Management',
                'permissions' => ['investment-withdraw-list', 'investment-withdraw-create', 'investment-withdraw-edit', 'investment-withdraw-delete'],
            ],
            [
                'key' => 'dividend-withdraw',
                'label' => 'Dividend Withdraws',
                'section' => 'Admins Management',
                'permissions' => ['dividend-withdraw-list', 'dividend-withdraw-create', 'dividend-withdraw-edit', 'dividend-withdraw-delete'],
            ],

            // Academics & Admission
            [
                'key' => 'course-category',
                'label' => 'Course Categories',
                'section' => 'Course & Batch',
                'permissions' => ['course-category-list', 'course-category-view', 'course-category-create', 'course-category-edit', 'course-category-delete'],
            ],
            [
                'key' => 'course',
                'label' => 'Courses',
                'section' => 'Course & Batch',
                'permissions' => ['course-list', 'course-view', 'course-create', 'course-edit', 'course-delete'],
            ],
            [
                'key' => 'batch',
                'label' => 'Batches',
                'section' => 'Course & Batch',
                'permissions' => ['batch-list', 'batch-view', 'batch-create', 'batch-edit', 'batch-delete', 'module-manage', 'trainer-assign', 'capacity-override'],
            ],
            [
                'key' => 'student',
                'label' => 'Students',
                'section' => 'Admission',
                'permissions' => ['student-list', 'student-view', 'student-create', 'student-edit', 'student-delete', 'enrollment-assign', 'enrollment-transfer', 'enrollment-drop'],
            ],
            [
                'key' => 'admission',
                'label' => 'Online Admissions',
                'section' => 'Admission',
                'permissions' => ['admission-list', 'admission-view', 'admission-create', 'admission-edit', 'admission-delete'],
            ],

            // BTEB & Certificates
            [
                'key' => 'session',
                'label' => 'BTEB Sessions',
                'section' => 'BTEB Registration',
                'permissions' => ['session-list', 'session-view', 'session-create', 'session-edit', 'session-delete'],
            ],
            [
                'key' => 'registration',
                'label' => 'BTEB Registrations',
                'section' => 'BTEB Registration',
                'permissions' => ['registration-list', 'registration-view', 'registration-create', 'registration-edit', 'registration-delete'],
            ],
            [
                'key' => 'certificate',
                'label' => 'BTEB Certificates',
                'section' => 'BTEB Registration',
                'permissions' => ['certificate-list', 'certificate-view', 'certificate-create', 'certificate-edit', 'certificate-delete'],
            ],
            [
                'key' => 'certificate-icbd',
                'label' => 'ICBD Certificates',
                'section' => 'BTEB Registration',
                'permissions' => ['certificate-icbd-list', 'certificate-icbd-view', 'certificate-icbd-create', 'certificate-icbd-edit', 'certificate-icbd-delete'],
            ],
            [
                'key' => 'nsda-registration',
                'label' => 'NSDA Registrations',
                'section' => 'NSDA Registration',
                'permissions' => ['nsda-registration-list', 'nsda-registration-view', 'nsda-registration-create', 'nsda-registration-edit', 'nsda-registration-approve', 'nsda-registration-delete'],
            ],
            [
                'key' => 'nsda-certificate',
                'label' => 'NSDA Certificates',
                'section' => 'NSDA Registration',
                'permissions' => ['nsda-certificate-list', 'nsda-certificate-view', 'nsda-certificate-create', 'nsda-certificate-edit', 'nsda-certificate-deliver', 'nsda-certificate-delete'],
            ],

            // Payments, HRMS & Accounting
            [
                'key' => 'fees',
                'label' => 'Fees Collection',
                'section' => 'Payments & Accounting',
                'permissions' => ['fees-list', 'fees-log', 'fees-view', 'fees-create', 'fees-edit', 'fees-approve', 'fees-delete'],
            ],
            [
                'key' => 'stuff',
                'label' => 'Staff (HRMS)',
                'section' => 'HRMS',
                'permissions' => ['stuff-list', 'stuff-view', 'stuff-create', 'stuff-edit', 'stuff-delete'],
            ],
            [
                'key' => 'branch',
                'label' => 'Branches',
                'section' => 'Income & Expense',
                'permissions' => ['branch-list', 'branch-create', 'branch-edit', 'branch-delete'],
            ],
            [
                'key' => 'income-category',
                'label' => 'Income Categories',
                'section' => 'Income & Expense',
                'permissions' => ['income-category-list', 'income-category-create', 'income-category-edit', 'income-category-delete'],
            ],
            [
                'key' => 'income',
                'label' => 'Income',
                'section' => 'Income & Expense',
                'permissions' => ['income-list', 'income-view', 'income-create', 'income-edit', 'income-delete'],
            ],
            [
                'key' => 'expanse-categoris',
                'label' => 'Expense Categories',
                'section' => 'Income & Expense',
                'permissions' => ['expanse-categoris-list', 'expanse-categoris-create', 'expanse-categoris-edit', 'expanse-categoris-delete'],
            ],
            [
                'key' => 'expanse',
                'label' => 'Expenses',
                'section' => 'Income & Expense',
                'permissions' => ['expanse-list', 'expanse-view', 'expanse-create', 'expanse-edit', 'expanse-delete'],
            ],
            [
                'key' => 'report',
                'label' => 'Financial Reports',
                'section' => 'Income & Expense',
                'permissions' => ['report-list'],
            ],
            [
                'key' => 'campaigns',
                'label' => 'Campaigns',
                'section' => 'Income & Expense',
                'permissions' => ['campaigns.view', 'campaigns.create', 'campaigns.edit', 'campaigns.delete'],
            ],
            [
                'key' => 'coupons',
                'label' => 'Coupons',
                'section' => 'Income & Expense',
                'permissions' => ['coupons.view', 'coupons.create', 'coupons.edit', 'coupons.delete'],
            ],
            [
                'key' => 'campaign-reports',
                'label' => 'Campaign Reports',
                'section' => 'Income & Expense',
                'permissions' => ['campaign-reports.view'],
            ],

            // Banking & Loans
            [
                'key' => 'bank-loan',
                'label' => 'Bank Loans',
                'section' => 'Banking & Loans',
                'permissions' => ['bank-loan-list', 'bank-loan-view', 'bank-loan-create', 'bank-loan-edit', 'bank-loan-delete'],
            ],
            [
                'key' => 'emi-installment',
                'label' => 'EMI Installments',
                'section' => 'Banking & Loans',
                'permissions' => [
                    'emi-installment-list',
                    'emi-installment-view',
                    'emi-installment-create',
                    'emi-installment-edit',
                    'emi-installment-delete',
                    'installment-generate',
                    'installment-approve',
                    'installment-pay',
                ],
            ],

            // Frontend CMS
            [
                'key' => 'slider',
                'label' => 'CMS Sliders',
                'section' => 'Frontend CMS',
                'permissions' => ['slider-list', 'slider-create', 'slider-edit', 'slider-delete'],
            ],
            [
                'key' => 'success-story',
                'label' => 'CMS Success Stories',
                'section' => 'Frontend CMS',
                'permissions' => ['success-story-list', 'success-story-create', 'success-story-edit', 'success-story-delete'],
            ],
            [
                'key' => 'review',
                'label' => 'CMS Reviews',
                'section' => 'Frontend CMS',
                'permissions' => ['review-list', 'review-create', 'review-edit', 'review-delete'],
            ],
            [
                'key' => 'blog-category',
                'label' => 'CMS Blog Categories',
                'section' => 'Frontend CMS',
                'permissions' => ['blog-category-list', 'blog-category-create', 'blog-category-edit', 'blog-category-delete'],
            ],
            [
                'key' => 'blog',
                'label' => 'CMS Blogs',
                'section' => 'Frontend CMS',
                'permissions' => ['blog-list', 'blog-view', 'blog-create', 'blog-edit', 'blog-delete'],
            ],
            [
                'key' => 'cms-about',
                'label' => 'CMS About',
                'section' => 'Frontend CMS',
                'permissions' => ['cms-about-list', 'cms-about-create', 'cms-about-edit', 'cms-about-delete'],
            ],
            [
                'key' => 'seminar',
                'label' => 'CMS Seminars',
                'section' => 'Frontend CMS',
                'permissions' => ['seminar-list', 'seminar-create', 'seminar-edit', 'seminar-delete'],
            ],
            [
                'key' => 'seminar-registration',
                'label' => 'Seminar Registrations',
                'section' => 'Frontend CMS',
                'permissions' => ['seminar-registration-list', 'seminar-registration-create', 'seminar-registration-edit', 'seminar-registration-delete'],
            ],
            [
                'key' => 'gallery',
                'label' => 'CMS Gallery',
                'section' => 'Frontend CMS',
                'permissions' => ['gallery-list', 'gallery-create', 'gallery-edit', 'gallery-delete'],
            ],
            [
                'key' => 'service',
                'label' => 'CMS Services',
                'section' => 'Frontend CMS',
                'permissions' => ['service-list', 'service-view', 'service-create', 'service-edit', 'service-delete'],
            ],
            [
                'key' => 'product',
                'label' => 'CMS Products',
                'section' => 'Frontend CMS',
                'permissions' => ['product-list', 'product-view', 'product-create', 'product-edit', 'product-delete'],
            ],
            [
                'key' => 'concern',
                'label' => 'CMS Concerns',
                'section' => 'Frontend CMS',
                'permissions' => ['concern-list', 'concern-view', 'concern-create', 'concern-edit', 'concern-delete'],
            ],
            [
                'key' => 'workflow',
                'label' => 'CMS Workflow',
                'section' => 'Frontend CMS',
                'permissions' => ['workflow-list', 'workflow-view', 'workflow-create', 'workflow-edit', 'workflow-delete'],
            ],
            [
                'key' => 'client',
                'label' => 'CMS Clients',
                'section' => 'Frontend CMS',
                'permissions' => ['client-list', 'client-create', 'client-edit', 'client-delete'],
            ],
            [
                'key' => 'technology',
                'label' => 'CMS Technologies',
                'section' => 'Frontend CMS',
                'permissions' => ['technology-list', 'technology-create', 'technology-edit', 'technology-delete'],
            ],
            [
                'key' => 'team',
                'label' => 'CMS Team',
                'section' => 'Frontend CMS',
                'permissions' => ['team-list', 'team-create', 'team-edit', 'team-delete'],
            ],

            // Student Portal Counterparts (P5 Addendum)
            [
                'key' => 'document',
                'label' => 'Student Document Queue',
                'section' => 'Student Portal',
                'permissions' => ['document-list', 'document-approve'],
            ],
            [
                'key' => 'notice',
                'label' => 'Student Notices',
                'section' => 'Student Portal',
                'permissions' => ['notice-list', 'notice-create', 'notice-edit', 'notice-delete'],
            ],
            [
                'key' => 'training-material',
                'label' => 'Training Materials',
                'section' => 'Student Portal',
                'permissions' => ['training-material-list', 'training-material-create', 'training-material-edit', 'training-material-delete'],
            ],
            [
                'key' => 'question',
                'label' => 'Question Bank',
                'section' => 'Student Portal',
                'permissions' => ['question-list', 'question-create', 'question-edit', 'question-delete'],
            ],
            [
                'key' => 'attendance',
                'label' => 'Student Attendance',
                'section' => 'Student Portal',
                'permissions' => ['attendance-list', 'attendance-create', 'attendance-edit'],
            ],
            [
                'key' => 'result',
                'label' => 'Exam Results',
                'section' => 'Student Portal',
                'permissions' => ['result-list', 'result-create', 'result-edit', 'result-delete'],
            ],
            [
                'key' => 'message',
                'label' => 'Student Messaging',
                'section' => 'Student Portal',
                'permissions' => ['message-list', 'message-create', 'message-delete'],
            ],

            // Settings & Notifications
            [
                'key' => 'template',
                'label' => 'Templates (Certificates & ID Cards)',
                'section' => 'System',
                'permissions' => ['template-list', 'template-view', 'template-create', 'template-edit', 'template-delete'],
            ],
            [
                'key' => 'setting',
                'label' => 'Settings & System',
                'section' => 'System',
                'permissions' => ['setting-list', 'setting-edit'],
            ],
            [
                'key' => 'sms',
                'label' => 'SMS Notifications',
                'section' => 'Communications',
                'permissions' => ['sms-send'],
            ],
        ];
    }

    /**
     * Flat deduplicated list of all defined admin permission names.
     *
     * @return array<int, string>
     */
    public static function allPermissionNames(): array
    {
        $names = [];
        foreach (self::groups() as $group) {
            foreach ($group['permissions'] as $perm) {
                $names[$perm] = $perm;
            }
        }
        return array_values($names);
    }
}
