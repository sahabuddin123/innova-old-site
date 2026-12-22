<?php

use App\Http\Controllers\Api\V1\Admin\Academic\AdmissionController as AdminAdmissionController;
use App\Http\Controllers\Api\V1\Admin\Academic\AttendanceController as AdminAttendanceController;
use App\Http\Controllers\Api\V1\Admin\Academic\BatchController as AdminBatchController;
use App\Http\Controllers\Api\V1\Admin\Academic\BatchModuleController as AdminBatchModuleController;
use App\Http\Controllers\Api\V1\Admin\Academic\CourseModuleController as AdminCourseModuleController;
use App\Http\Controllers\Api\V1\Admin\Academic\CertificateController as AdminCertificateController;
use App\Http\Controllers\Api\V1\Admin\Academic\CertificateIcbdController as AdminCertificateIcbdController;
use App\Http\Controllers\Api\V1\Admin\Academic\NsdaCertificateController as AdminNsdaCertificateController;
use App\Http\Controllers\Api\V1\Admin\Academic\NsdaRegistrationController as AdminNsdaRegistrationController;
use App\Http\Controllers\Api\V1\Admin\Academic\CourseCategoryController as AdminCourseCategoryController;
use App\Http\Controllers\Api\V1\Admin\Academic\CourseController as AdminCourseController;
use App\Http\Controllers\Api\V1\Admin\Academic\ExamResultController as AdminExamResultController;
use App\Http\Controllers\Api\V1\Admin\Academic\QrAttendanceController as AdminQrAttendanceController;
use App\Http\Controllers\Api\V1\Admin\Academic\QuestionBankController as AdminQuestionBankController;
use App\Http\Controllers\Api\V1\Admin\Academic\RegistrationController as AdminRegistrationController;
use App\Http\Controllers\Api\V1\Admin\Academic\SessionController as AdminSessionController;
use App\Http\Controllers\Api\V1\Admin\Academic\StudentController as AdminStudentController;
use App\Http\Controllers\Api\V1\Admin\Academic\StudentEnrollmentController as AdminStudentEnrollmentController;
use App\Http\Controllers\Api\V1\Admin\Academic\StudentDocumentRequestController as AdminDocumentRequestController;
use App\Http\Controllers\Api\V1\Admin\Academic\TrainingMaterialController as AdminTrainingMaterialController;
use App\Http\Controllers\Api\V1\Admin\Access\AdminUserController as AdminAccessUserController;
use App\Http\Controllers\Api\V1\Admin\Access\PermissionController as AdminPermissionController;
use App\Http\Controllers\Api\V1\Admin\Access\RoleController as AdminRoleController;
use App\Http\Controllers\Api\V1\Admin\Access\UserController as AdminSiteUserController;
use App\Http\Controllers\Api\V1\Admin\AdminAuthController;
use App\Http\Controllers\Api\V1\Admin\AdminDashboardController;
use App\Http\Controllers\Api\V1\Admin\MediaController as AdminMediaController;
use App\Http\Controllers\Api\V1\Admin\Cms\BlogCategoryController as AdminBlogCategoryController;
use App\Http\Controllers\Api\V1\Admin\Cms\BlogController as AdminBlogController;
use App\Http\Controllers\Api\V1\Admin\Cms\ClientController as AdminClientController;
use App\Http\Controllers\Api\V1\Admin\Cms\CmsAboutController as AdminCmsAboutController;
use App\Http\Controllers\Api\V1\Admin\Cms\ConcernController as AdminConcernController;
use App\Http\Controllers\Api\V1\Admin\Cms\GalleryController as AdminGalleryController;
use App\Http\Controllers\Api\V1\Admin\Cms\PortalMessageController as AdminPortalMessageController;
use App\Http\Controllers\Api\V1\Admin\Cms\ProductController as AdminProductController;
use App\Http\Controllers\Api\V1\Admin\Cms\ReviewController as AdminReviewController;
use App\Http\Controllers\Api\V1\Admin\Cms\SeminarController as AdminSeminarController;
use App\Http\Controllers\Api\V1\Admin\Cms\SeminarRegistrationController as AdminSeminarRegistrationController;
use App\Http\Controllers\Api\V1\Admin\Cms\SeoPageController as AdminSeoPageController;
use App\Http\Controllers\Api\V1\Admin\Cms\ServiceController as AdminServiceController;
use App\Http\Controllers\Api\V1\Admin\Cms\SettingController as AdminSettingController;
use App\Http\Controllers\Api\V1\Admin\Cms\SliderController as AdminSliderController;
use App\Http\Controllers\Api\V1\Admin\Cms\AccreditationController as AdminAccreditationController;
use App\Http\Controllers\Api\V1\Admin\Cms\StudentNoticeController as AdminStudentNoticeController;
use App\Http\Controllers\Api\V1\Admin\Cms\SuccessStoryController as AdminSuccessStoryController;
use App\Http\Controllers\Api\V1\Admin\Cms\TeamController as AdminTeamController;
use App\Http\Controllers\Api\V1\Admin\Cms\TechnologyController as AdminTechnologyController;
use App\Http\Controllers\Api\V1\Admin\Cms\WorkflowController as AdminWorkflowController;
use App\Http\Controllers\Api\V1\Admin\Finance\BankLoanController as AdminBankLoanController;
use App\Http\Controllers\Api\V1\Admin\Finance\BkashRefundController as AdminBkashRefundController;
use App\Http\Controllers\Api\V1\Admin\Finance\CampaignController as AdminCampaignController;
use App\Http\Controllers\Api\V1\Admin\Finance\CouponController as AdminCouponController;
use App\Http\Controllers\Api\V1\Admin\Finance\DividendWithdrawController as AdminDividendWithdrawController;
use App\Http\Controllers\Api\V1\Admin\Finance\EmiInstallmentController as AdminEmiInstallmentController;
use App\Http\Controllers\Api\V1\Admin\Finance\ExpenseCategoryController as AdminExpenseCategoryController;
use App\Http\Controllers\Api\V1\Admin\Finance\ExpenseController as AdminExpenseController;
use App\Http\Controllers\Api\V1\Admin\Finance\FeeTransactionController as AdminFeeTransactionController;
use App\Http\Controllers\Api\V1\Admin\Finance\IncomeCategoryController as AdminIncomeCategoryController;
use App\Http\Controllers\Api\V1\Admin\Finance\IncomeController as AdminIncomeController;
use App\Http\Controllers\Api\V1\Admin\Finance\InvestmentController as AdminInvestmentController;
use App\Http\Controllers\Api\V1\Admin\Finance\InvestmentWithdrawController as AdminInvestmentWithdrawController;
use App\Http\Controllers\Api\V1\Admin\Finance\ReportController as AdminReportController;
use App\Http\Controllers\Api\V1\Admin\Finance\ShareholderController as AdminShareholderController;
use App\Http\Controllers\Api\V1\Admin\Hr\BiometricAttendanceController as AdminBiometricAttendanceController;
use App\Http\Controllers\Api\V1\Admin\Hr\BranchController as AdminBranchController;
use App\Http\Controllers\Api\V1\Admin\Hr\StaffAttendanceController as AdminStaffAttendanceController;
use App\Http\Controllers\Api\V1\Admin\Hr\StaffController as AdminStaffController;
use App\Http\Controllers\IclockController;
use App\Http\Controllers\Api\V1\Admin\System\TemplateController as AdminTemplateController;
use App\Http\Controllers\Api\V1\Admin\Utility\PrintDataController as AdminPrintDataController;
use App\Http\Controllers\Api\V1\Admin\Utility\SmsController as AdminSmsController;
use App\Http\Controllers\Api\V1\Admin\Utility\SystemUtilityController as AdminSystemUtilityController;
use App\Http\Controllers\Api\V1\MediaController as PublicMediaController;
use App\Http\Controllers\Api\V1\PricingQuoteController;
use App\Http\Controllers\Api\V1\PublicController;
use App\Http\Controllers\Api\V1\UserAuthController;
use App\Http\Controllers\Api\V1\UserPortalController;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    return response()->json([
        'success' => true,
        'message' => 'API v1 is running.',
        'data' => [
            'version' => 'v1',
            'status' => 'ok',
        ],
    ]);
})->name('api.v1.health');

// Signed private/protected media routes (signature verified inside controller)
Route::get('/media/student-photo/{student}', [PublicMediaController::class, 'studentPhoto'])
    ->whereNumber('student')
    ->name('api.v1.media.student-photo');
Route::get('/media/bteb-cert-image/{certificate}', [PublicMediaController::class, 'btebCertImage'])
    ->whereNumber('certificate')
    ->name('api.v1.media.bteb-cert-image');
Route::get('/media/nsda-reg-file/{registration}/{field}', [PublicMediaController::class, 'nsdaRegFile'])
    ->whereNumber('registration')
    ->name('api.v1.media.nsda-reg-file');
Route::get('/media/nsda-cert-image/{certificate}', [PublicMediaController::class, 'nsdaCertImage'])
    ->whereNumber('certificate')
    ->name('api.v1.media.nsda-cert-image');

// ZKTeco ADMS / iClock HTTP Push API mirror (stateless, no auth, device SN + optional push_secret checked)
Route::prefix('iclock')->middleware('throttle:600,1')->group(function () {
    Route::get('cdata', [IclockController::class, 'handshake']);
    Route::get('cdata.aspx', [IclockController::class, 'handshake']);
    Route::post('cdata', [IclockController::class, 'receiveData']);
    Route::post('cdata.aspx', [IclockController::class, 'receiveData']);
    Route::get('getrequest', [IclockController::class, 'getRequest']);
    Route::get('getrequest.aspx', [IclockController::class, 'getRequest']);
    Route::post('devicecmd', [IclockController::class, 'deviceCmd']);
    Route::post('devicecmd.aspx', [IclockController::class, 'deviceCmd']);
});

// Stage 1 - Step 1.2: Public GET routes from web.php
Route::get('/home', [PublicController::class, 'home'])->name('api.v1.home');
Route::get('/settings', [PublicController::class, 'settings'])->name('api.v1.settings');
Route::get('/seo-manifest', [PublicController::class, 'seoManifest'])->name('api.v1.seo.manifest');
Route::get('/seo-resolve', [PublicController::class, 'seoResolve'])->name('api.v1.seo.resolve');
Route::get('/about', [PublicController::class, 'about'])->name('api.v1.about');
Route::get('/team', [PublicController::class, 'team'])->name('api.v1.team');
Route::get('/contact-info', [PublicController::class, 'contactInfo'])->name('api.v1.contact.info');
Route::get('/emp/{id}', [PublicController::class, 'employeePublic'])->name('api.v1.emp.info');
Route::get('/std/{id}', [PublicController::class, 'studentPublic'])->name('api.v1.std.info');

Route::get('/course-categories', [PublicController::class, 'courseCategories'])->name('api.v1.course.categories');
Route::get('/courses', [PublicController::class, 'courses'])->name('api.v1.courses');
Route::get('/courses/{id}', [PublicController::class, 'coursesByCategory'])->whereNumber('id')->name('api.v1.courses.category');
Route::get('/course-details/{id}', [PublicController::class, 'courseDetails'])->whereNumber('id')->name('api.v1.course.details');

Route::get('/blogs', [PublicController::class, 'blogs'])->name('api.v1.blogs');
Route::get('/blogs/{id}', [PublicController::class, 'blogShow'])->whereNumber('id')->name('api.v1.blogs.show');

Route::get('/seminars', [PublicController::class, 'seminars'])->name('api.v1.seminars');
Route::get('/seminars/{id}', [PublicController::class, 'seminarShow'])->whereNumber('id')->name('api.v1.seminars.show');

Route::get('/instructors', [PublicController::class, 'instructors'])->name('api.v1.instructors');
Route::get('/instructors/{id}', [PublicController::class, 'instructorDetails'])->whereNumber('id')->name('api.v1.instructors.show');

Route::get('/success-stories', [PublicController::class, 'successStories'])->name('api.v1.success-stories');
Route::get('/freelancing', [PublicController::class, 'freelancing'])->name('api.v1.freelancing');
Route::get('/gallery', [PublicController::class, 'gallery'])->name('api.v1.gallery');
Route::get('/faq', [PublicController::class, 'faq'])->name('api.v1.faq');

Route::get('/services', [PublicController::class, 'services'])->name('api.v1.services');
Route::get('/services/{id}', [PublicController::class, 'serviceShow'])->whereNumber('id')->name('api.v1.services.show');
Route::get('/products', [PublicController::class, 'products'])->name('api.v1.products');
Route::get('/products/{id}', [PublicController::class, 'productShow'])->whereNumber('id')->name('api.v1.products.show');
Route::get('/concerns', [PublicController::class, 'concerns'])->name('api.v1.concerns');
Route::get('/workflow', [PublicController::class, 'workflow'])->name('api.v1.workflow');
Route::get('/accreditations', [PublicController::class, 'accreditations'])->name('api.v1.accreditations');

Route::get('/certificate-verify/{slnum}', [PublicController::class, 'certificateVerify'])->middleware('throttle:15,1,pub_cert_icbd')->name('api.v1.certificate.verify');
Route::get('/sessions/{id}', [PublicController::class, 'sessions'])->whereNumber('id')->middleware('throttle:20,1,pub_sessions')->name('api.v1.sessions');
Route::get('/registrations/{id}', [PublicController::class, 'registrationDetails'])->whereNumber('id')->name('api.v1.registrations.show');
Route::get('/privacy-policy', [PublicController::class, 'privacyPolicy'])->name('api.v1.privacy-policy');
Route::get('/terms-conditions', [PublicController::class, 'termsConditions'])->name('api.v1.terms-conditions');
Route::get('/courses/{id}/admission-info', [PublicController::class, 'courseAdmissionInfo'])->whereNumber('id')->name('api.v1.courses.admission-info');
Route::get('/seminars/{id}/registration-info', [PublicController::class, 'seminarRegistrationInfo'])->whereNumber('id')->name('api.v1.seminars.registration-info');
Route::get('/campaigns/active', [PricingQuoteController::class, 'publicActiveCampaigns'])->name('api.v1.campaigns.active');
Route::post('/pricing/quote', [PricingQuoteController::class, 'publicQuote'])->middleware('throttle:30,1,pub_pricing_quote')->name('api.v1.pricing.quote');

// Stage 1 - Step 1.3: Public POST routes from web.php (dedicated rate-limit buckets so normal browsing never triggers 429)
Route::post('/admissions', [PublicController::class, 'storeAdmission'])->middleware('throttle:10,10,pub_admissions')->name('api.v1.admissions.store');
Route::post('/contact', [PublicController::class, 'storeContact'])->middleware('throttle:5,10,pub_contact')->name('api.v1.contact.store');
Route::post('/seminars/register', [PublicController::class, 'registerSeminar'])->middleware('throttle:5,10,pub_seminars')->name('api.v1.seminars.register');
Route::get('/nagad/callback', [PublicController::class, 'nagadCallback'])->name('api.v1.nagad.callback');
Route::post('/certificate-verify-bteb', [PublicController::class, 'certificateVerifyBteb'])->middleware('throttle:15,1,pub_cert_bteb')->name('api.v1.certificate.verify.bteb');
Route::post('/certificate-verify-nsda', [PublicController::class, 'certificateVerifyNsda'])->middleware('throttle:15,1,pub_cert_nsda')->name('api.v1.certificate.verify.nsda');
Route::post('/blogs/search', [PublicController::class, 'searchBlogs'])->middleware('throttle:15,1,pub_blogs_search')->name('api.v1.blogs.search');

// Stage 1 - Step 1.4: User Auth, Portal & bKash routes from web.php
Route::prefix('auth')->group(function () {
    Route::post('/login', [UserAuthController::class, 'login'])->middleware('throttle:10,1,student_login')->name('api.v1.auth.login');
    Route::post('/register', [UserAuthController::class, 'register'])->middleware('throttle:5,10,student_register')->name('api.v1.auth.register');
    Route::post('/forgot-password', [UserAuthController::class, 'forgotPassword'])->middleware('throttle:5,10,student_forgot')->name('api.v1.auth.forgot-password');
    Route::post('/reset-password', [UserAuthController::class, 'resetPassword'])->middleware('throttle:10,10,student_reset')->name('api.v1.auth.reset-password');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [UserAuthController::class, 'me'])->name('api.v1.auth.me');
        Route::post('/change-password', [UserAuthController::class, 'changePassword'])->name('api.v1.auth.change-password');
        Route::post('/logout', [UserAuthController::class, 'logout'])->name('api.v1.auth.logout');
    });
});

Route::middleware('auth:sanctum')->group(function () {
    Route::prefix('user')->group(function () {
        Route::get('/dashboard', [UserPortalController::class, 'dashboard'])->name('api.v1.user.dashboard');
        Route::get('/profile', [UserPortalController::class, 'profile'])->name('api.v1.user.profile');
        Route::post('/profile', [UserPortalController::class, 'updateProfile'])->name('api.v1.user.profile.update');
        Route::get('/photo', [UserPortalController::class, 'ownPhoto'])->name('api.v1.user.photo');
        Route::get('/payment-history', [UserPortalController::class, 'paymentHistory'])->name('api.v1.user.payment.history');
        Route::get('/fees/{id}/payslip', [UserPortalController::class, 'feePayslip'])->whereNumber('id')->name('api.v1.user.fees.payslip');
        Route::get('/fees/{id}/payslip/download', [UserPortalController::class, 'feePayslipDownload'])->whereNumber('id')->name('api.v1.user.fees.payslip.download');
        Route::post('/pay-fee', [UserPortalController::class, 'payFee'])->name('api.v1.user.pay.fee');
        Route::get('/courses', [UserPortalController::class, 'courses'])->name('api.v1.user.courses');
        Route::get('/enrollments', [UserPortalController::class, 'enrollments'])->name('api.v1.user.enrollments');
        Route::get('/enrollments/{id}', [UserPortalController::class, 'enrollmentShow'])->whereNumber('id')->name('api.v1.user.enrollments.show');
        Route::post('/enroll-course', [UserPortalController::class, 'enrollCourse'])->name('api.v1.user.enroll.course');
        Route::get('/question-bank', [UserPortalController::class, 'questionBank'])->name('api.v1.user.question.bank');
        Route::get('/documents', [UserPortalController::class, 'documents'])->name('api.v1.user.documents');
        Route::post('/documents/request', [UserPortalController::class, 'requestDocument'])->name('api.v1.user.documents.request');
        Route::get('/documents/id-card/download', [UserPortalController::class, 'downloadOwnIdCard'])->name('api.v1.user.documents.id-card.download');
        Route::get('/documents/icbd/{id}', [UserPortalController::class, 'icbdCertificateShow'])->whereNumber('id')->name('api.v1.user.documents.icbd.show');
        Route::get('/documents/bteb/{id}', [UserPortalController::class, 'btebCertificateShow'])->whereNumber('id')->name('api.v1.user.documents.bteb.show');
        Route::get('/training-materials', [UserPortalController::class, 'trainingMaterials'])->name('api.v1.user.training.materials');
        Route::get('/training-materials/{id}/download', [UserPortalController::class, 'downloadTrainingMaterial'])->whereNumber('id')->name('api.v1.user.training.materials.download');
        Route::get('/routine', [UserPortalController::class, 'routine'])->name('api.v1.user.routine');
        Route::get('/attendance', [UserPortalController::class, 'attendance'])->name('api.v1.user.attendance');
        Route::post('/attendance/qr-checkin', [UserPortalController::class, 'qrCheckin'])->middleware('throttle:30,1')->name('api.v1.user.attendance.qr-checkin');
        Route::get('/results', [UserPortalController::class, 'results'])->name('api.v1.user.results');
        Route::get('/notifications', [UserPortalController::class, 'notifications'])->name('api.v1.user.notifications');
        Route::get('/messages', [UserPortalController::class, 'messages'])->name('api.v1.user.messages');
        Route::get('/messages/{id}', [UserPortalController::class, 'messageShow'])->whereNumber('id')->name('api.v1.user.messages.show');
        Route::post('/messages/{id}/reply', [UserPortalController::class, 'messageReply'])->whereNumber('id')->name('api.v1.user.messages.reply');

        Route::post('/bkash/create', [UserPortalController::class, 'bkashCreate'])->name('api.v1.user.bkash.create');
        Route::post('/bkash/execute', [UserPortalController::class, 'bkashExecute'])->name('api.v1.user.bkash.execute');
        Route::post('/bkash/search-transaction', [UserPortalController::class, 'bkashSearchTransaction'])->name('api.v1.user.bkash.search');
        Route::post('/nagad/create', [UserPortalController::class, 'nagadCreate'])->name('api.v1.user.nagad.create');
        Route::post('/nagad/submit-manual', [UserPortalController::class, 'nagadSubmitManual'])->name('api.v1.user.nagad.submit-manual');
    });

    Route::prefix('registration')->group(function () {
        Route::get('/create', [UserPortalController::class, 'registrationCreate'])->name('api.v1.registration.create');
        Route::post('/store', [UserPortalController::class, 'registrationStore'])->name('api.v1.registration.store');
        Route::get('/req-payment', [UserPortalController::class, 'regPayment'])->name('api.v1.registration.payment');
    });
});

// Stage 2 - Step 2.1: Admin Auth & Dashboard API
Route::prefix('admin')->group(function () {
    Route::post('/auth/login', [AdminAuthController::class, 'login'])->middleware('throttle:10,5,admin_login_ip')->name('api.v1.admin.auth.login');

    Route::middleware(['auth:sanctum', 'admin.api'])->group(function () {
        Route::get('/auth/me', [AdminAuthController::class, 'me'])->name('api.v1.admin.auth.me');
        Route::post('/auth/logout', [AdminAuthController::class, 'logout'])->name('api.v1.admin.auth.logout');
        Route::post('/auth/change-password', [AdminAuthController::class, 'changePassword'])->name('api.v1.admin.auth.change-password');

        // Dashboard is accessible to every authenticated admin (no dashboard-view permission)
        Route::get('/dashboard', [AdminDashboardController::class, 'index'])->name('api.v1.admin.dashboard');

        Route::post('/media/upload', [AdminMediaController::class, 'upload'])
            ->middleware('admin.perm:course-create|course-edit|blog-create|blog-edit|cms-about-create|cms-about-edit|success-story-create|success-story-edit|service-create|service-edit|product-create|product-edit|concern-create|concern-edit|setting-edit')
            ->name('api.v1.admin.media.upload');

        $permCrud = function (
            string $uri,
            string $controller,
            string $namePrefix,
            string $permPrefix,
            bool $hasViewPerm = true,
            ?string $indexPermOverride = null
        ) {
            $listPerm = $indexPermOverride ?? "{$permPrefix}-list";
            $viewPerm = $hasViewPerm ? "{$permPrefix}-view|{$permPrefix}-list" : "{$permPrefix}-list";

            Route::get($uri, [$controller, 'index'])->middleware("admin.perm:{$listPerm}")->name("{$namePrefix}.index");
            Route::post($uri, [$controller, 'store'])->middleware("admin.perm:{$permPrefix}-create")->name("{$namePrefix}.store");
            Route::get("{$uri}/{id}", [$controller, 'show'])->middleware("admin.perm:{$viewPerm}")->name("{$namePrefix}.show");
            Route::match(['put', 'patch'], "{$uri}/{id}", [$controller, 'update'])->middleware("admin.perm:{$permPrefix}-edit")->name("{$namePrefix}.update");
            Route::delete("{$uri}/{id}", [$controller, 'destroy'])->middleware("admin.perm:{$permPrefix}-delete")->name("{$namePrefix}.destroy");
        };

        // Stage 2 - Step 2.2: Academic & Student Management APIs
        $permCrud('course-categories', AdminCourseCategoryController::class, 'api.v1.admin.course-categories', 'course-category', true);
        $permCrud('courses', AdminCourseController::class, 'api.v1.admin.courses', 'course', true);
        $permCrud('batches', AdminBatchController::class, 'api.v1.admin.batches', 'batch', true);
        Route::post('batches/{id}/capacity', [AdminBatchController::class, 'updateCapacity'])
            ->whereNumber('id')
            ->middleware('admin.perm:capacity-override')
            ->name('api.v1.admin.batches.capacity');

        // P11 Phase B: Course Modules Template & Batch Modules / Trainers
        Route::get('courses/{courseId}/modules', [AdminCourseModuleController::class, 'index'])
            ->whereNumber('courseId')
            ->middleware('admin.perm:course-view|course-list|module-manage')
            ->name('api.v1.admin.courses.modules.index');
        Route::post('courses/{courseId}/modules', [AdminCourseModuleController::class, 'store'])
            ->whereNumber('courseId')
            ->middleware('admin.perm:module-manage')
            ->name('api.v1.admin.courses.modules.store');
        Route::match(['put', 'patch'], 'courses/{courseId}/modules/{moduleId}', [AdminCourseModuleController::class, 'update'])
            ->whereNumber(['courseId', 'moduleId'])
            ->middleware('admin.perm:module-manage')
            ->name('api.v1.admin.courses.modules.update');
        Route::delete('courses/{courseId}/modules/{moduleId}', [AdminCourseModuleController::class, 'destroy'])
            ->whereNumber(['courseId', 'moduleId'])
            ->middleware('admin.perm:module-manage')
            ->name('api.v1.admin.courses.modules.destroy');

        Route::get('batches/{batchId}/modules', [AdminBatchModuleController::class, 'index'])
            ->whereNumber('batchId')
            ->middleware('admin.perm:batch-view|batch-list|module-manage|trainer-assign')
            ->name('api.v1.admin.batches.modules.index');
        Route::post('batches/{batchId}/modules/sync', [AdminBatchModuleController::class, 'syncFromTemplate'])
            ->whereNumber('batchId')
            ->middleware('admin.perm:module-manage')
            ->name('api.v1.admin.batches.modules.sync');
        Route::post('batches/{batchId}/modules', [AdminBatchModuleController::class, 'store'])
            ->whereNumber('batchId')
            ->middleware('admin.perm:module-manage')
            ->name('api.v1.admin.batches.modules.store');
        Route::match(['put', 'patch'], 'batches/{batchId}/modules/{moduleId}', [AdminBatchModuleController::class, 'update'])
            ->whereNumber(['batchId', 'moduleId'])
            ->middleware('admin.perm:module-manage|trainer-assign')
            ->name('api.v1.admin.batches.modules.update');
        Route::delete('batches/{batchId}/modules/{moduleId}', [AdminBatchModuleController::class, 'destroy'])
            ->whereNumber(['batchId', 'moduleId'])
            ->middleware('admin.perm:module-manage')
            ->name('api.v1.admin.batches.modules.destroy');
        Route::get('batches/{id}/routines', [AdminBatchController::class, 'routines'])
            ->middleware('admin.perm:batch-view|batch-list')
            ->name('api.v1.admin.batches.routines.index');
        Route::post('batches/{id}/routines', [AdminBatchController::class, 'storeRoutine'])
            ->middleware('admin.perm:batch-edit')
            ->name('api.v1.admin.batches.routines.store');
        Route::match(['put', 'patch'], 'batches/{id}/routines/{routineId}', [AdminBatchController::class, 'updateRoutine'])
            ->middleware('admin.perm:batch-edit')
            ->name('api.v1.admin.batches.routines.update');
        Route::delete('batches/{id}/routines/{routineId}', [AdminBatchController::class, 'destroyRoutine'])
            ->middleware('admin.perm:batch-edit')
            ->name('api.v1.admin.batches.routines.destroy');
        $permCrud('sessions', AdminSessionController::class, 'api.v1.admin.sessions', 'session', true);
        $permCrud('students', AdminStudentController::class, 'api.v1.admin.students', 'student', true);

        // P11 Phase C: Student Enrollments (2-step Admission, Add Course, Transfer, Drop, Complete)
        Route::get('enrollments/lookup', [AdminStudentEnrollmentController::class, 'lookup'])
            ->middleware('admin.perm:student-list|student-create|enrollment-assign')
            ->name('api.v1.admin.enrollments.lookup');
        Route::get('enrollments/batches', [AdminStudentEnrollmentController::class, 'availableBatches'])
            ->middleware('admin.perm:student-list|student-create|enrollment-assign|enrollment-transfer')
            ->name('api.v1.admin.enrollments.batches');
        Route::get('enrollments', [AdminStudentEnrollmentController::class, 'index'])
            ->middleware('admin.perm:student-list|student-view|enrollment-assign')
            ->name('api.v1.admin.enrollments.index');
        Route::post('enrollments', [AdminStudentEnrollmentController::class, 'store'])
            ->middleware('admin.perm:enrollment-assign')
            ->name('api.v1.admin.enrollments.store');
        Route::post('enrollments/{id}/transfer', [AdminStudentEnrollmentController::class, 'transfer'])
            ->whereNumber('id')
            ->middleware('admin.perm:enrollment-transfer')
            ->name('api.v1.admin.enrollments.transfer');
        Route::post('enrollments/{id}/drop', [AdminStudentEnrollmentController::class, 'drop'])
            ->whereNumber('id')
            ->middleware('admin.perm:enrollment-drop')
            ->name('api.v1.admin.enrollments.drop');
        Route::post('enrollments/{id}/complete', [AdminStudentEnrollmentController::class, 'complete'])
            ->whereNumber('id')
            ->middleware('admin.perm:enrollment-assign|student-edit')
            ->name('api.v1.admin.enrollments.complete');
        $permCrud('admissions', AdminAdmissionController::class, 'api.v1.admin.admissions', 'admission', true);
        Route::patch('admissions/{id}/status', [AdminAdmissionController::class, 'updateStatus'])
            ->middleware('admin.perm:admission-edit')
            ->name('api.v1.admin.admissions.status');
        $permCrud('registrations', AdminRegistrationController::class, 'api.v1.admin.registrations', 'registration', true);
        Route::post('registrations/{id}/approve', [AdminRegistrationController::class, 'approve'])
            ->middleware('admin.perm:registration-edit')
            ->name('api.v1.admin.registrations.approve');
        $permCrud('certificates', AdminCertificateController::class, 'api.v1.admin.certificates', 'certificate', true);
        $permCrud('certificates-icbd', AdminCertificateIcbdController::class, 'api.v1.admin.certificates-icbd', 'certificate-icbd', true);
        Route::patch('certificates-icbd/{id}/status', [AdminCertificateIcbdController::class, 'updateStatus'])
            ->middleware('admin.perm:certificate-icbd-edit')
            ->name('api.v1.admin.certificates-icbd.status');

        // NSDA Registrations & Certificates (P9)
        Route::get('nsda-registrations/meta', [AdminNsdaRegistrationController::class, 'meta'])
            ->middleware('admin.perm:nsda-registration-list|nsda-registration-view|nsda-registration-create|nsda-registration-edit')
            ->name('api.v1.admin.nsda-registrations.meta');
        Route::get('nsda-registrations/assessors', [AdminNsdaRegistrationController::class, 'assessors'])
            ->middleware('admin.perm:nsda-registration-list|nsda-registration-view|nsda-registration-edit|nsda-certificate-create|nsda-certificate-edit')
            ->name('api.v1.admin.nsda-registrations.assessors');
        Route::get('nsda-registrations', [AdminNsdaRegistrationController::class, 'index'])
            ->middleware('admin.perm:nsda-registration-list')
            ->name('api.v1.admin.nsda-registrations.index');
        Route::get('nsda-registrations/{id}', [AdminNsdaRegistrationController::class, 'show'])
            ->whereNumber('id')
            ->middleware('admin.perm:nsda-registration-view|nsda-registration-list')
            ->name('api.v1.admin.nsda-registrations.show');
        Route::post('nsda-registrations', [AdminNsdaRegistrationController::class, 'store'])
            ->middleware('admin.perm:nsda-registration-create')
            ->name('api.v1.admin.nsda-registrations.store');
        Route::match(['put', 'patch'], 'nsda-registrations/{id}', [AdminNsdaRegistrationController::class, 'update'])
            ->whereNumber('id')
            ->middleware('admin.perm:nsda-registration-edit')
            ->name('api.v1.admin.nsda-registrations.update');
        Route::post('nsda-registrations/{id}/approve', [AdminNsdaRegistrationController::class, 'approve'])
            ->whereNumber('id')
            ->middleware('admin.perm:nsda-registration-approve')
            ->name('api.v1.admin.nsda-registrations.approve');
        Route::post('nsda-registrations/{id}/reject', [AdminNsdaRegistrationController::class, 'reject'])
            ->whereNumber('id')
            ->middleware('admin.perm:nsda-registration-approve')
            ->name('api.v1.admin.nsda-registrations.reject');
        Route::post('nsda-registrations/{id}/result', [AdminNsdaRegistrationController::class, 'saveResult'])
            ->whereNumber('id')
            ->middleware('admin.perm:nsda-registration-edit')
            ->name('api.v1.admin.nsda-registrations.result');
        Route::delete('nsda-registrations/{id}', [AdminNsdaRegistrationController::class, 'destroy'])
            ->whereNumber('id')
            ->middleware('admin.perm:nsda-registration-delete')
            ->name('api.v1.admin.nsda-registrations.destroy');

        Route::get('nsda-certificates', [AdminNsdaCertificateController::class, 'index'])
            ->middleware('admin.perm:nsda-certificate-list')
            ->name('api.v1.admin.nsda-certificates.index');
        Route::get('nsda-certificates/{id}', [AdminNsdaCertificateController::class, 'show'])
            ->whereNumber('id')
            ->middleware('admin.perm:nsda-certificate-view|nsda-certificate-list')
            ->name('api.v1.admin.nsda-certificates.show');
        Route::post('nsda-certificates', [AdminNsdaCertificateController::class, 'store'])
            ->middleware('admin.perm:nsda-certificate-create')
            ->name('api.v1.admin.nsda-certificates.store');
        Route::match(['put', 'patch'], 'nsda-certificates/{id}', [AdminNsdaCertificateController::class, 'update'])
            ->whereNumber('id')
            ->middleware('admin.perm:nsda-certificate-edit')
            ->name('api.v1.admin.nsda-certificates.update');
        Route::patch('nsda-certificates/{id}/status', [AdminNsdaCertificateController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('admin.perm:nsda-certificate-deliver|nsda-certificate-edit')
            ->name('api.v1.admin.nsda-certificates.status');
        Route::delete('nsda-certificates/{id}', [AdminNsdaCertificateController::class, 'destroy'])
            ->whereNumber('id')
            ->middleware('admin.perm:nsda-certificate-delete')
            ->name('api.v1.admin.nsda-certificates.destroy');

        // CMS & Website Content
        $permCrud('sliders', AdminSliderController::class, 'api.v1.admin.sliders', 'slider', false);
        $permCrud('blogs', AdminBlogController::class, 'api.v1.admin.blogs', 'blog', true);
        $permCrud('blog-categories', AdminBlogCategoryController::class, 'api.v1.admin.blog-categories', 'blog-category', false);
        $permCrud('seminars', AdminSeminarController::class, 'api.v1.admin.seminars', 'seminar', false);
        $permCrud('seminar-registrations', AdminSeminarRegistrationController::class, 'api.v1.admin.seminar-registrations', 'seminar-registration', false);
        $permCrud('reviews', AdminReviewController::class, 'api.v1.admin.reviews', 'review', false);
        $permCrud('gallery', AdminGalleryController::class, 'api.v1.admin.gallery', 'gallery', false);
        $permCrud('cms-about', AdminCmsAboutController::class, 'api.v1.admin.cms-about', 'cms-about', false);
        $permCrud('success-stories', AdminSuccessStoryController::class, 'api.v1.admin.success-stories', 'success-story', false);
        $permCrud('services', AdminServiceController::class, 'api.v1.admin.services', 'service', true);
        $permCrud('products', AdminProductController::class, 'api.v1.admin.products', 'product', true);
        $permCrud('concerns', AdminConcernController::class, 'api.v1.admin.concerns', 'concern', true);
        $permCrud('workflows', AdminWorkflowController::class, 'api.v1.admin.workflows', 'workflow', true);
        $permCrud('clients', AdminClientController::class, 'api.v1.admin.clients', 'client', false);
        $permCrud('accreditations', AdminAccreditationController::class, 'api.v1.admin.accreditations', 'cms-about', false);
        $permCrud('technologies', AdminTechnologyController::class, 'api.v1.admin.technologies', 'technology', false);
        $permCrud('teams', AdminTeamController::class, 'api.v1.admin.teams', 'team', false);

        // Document Templates (Certificates & ID Cards)
        $permCrud('templates', AdminTemplateController::class, 'api.v1.admin.templates', 'template', true);
        Route::post('templates/{id}', [AdminTemplateController::class, 'update'])
            ->middleware('admin.perm:template-edit')
            ->name('api.v1.admin.templates.update.post');
        Route::patch('templates/{id}/default', [AdminTemplateController::class, 'setDefault'])
            ->middleware('admin.perm:template-edit')
            ->name('api.v1.admin.templates.default');

        Route::get('settings', [AdminSettingController::class, 'index'])
            ->middleware('admin.perm:setting-list|setting-edit')
            ->name('api.v1.admin.settings.index');
        Route::post('settings', [AdminSettingController::class, 'update'])
            ->middleware('admin.perm:setting-edit')
            ->name('api.v1.admin.settings.update');
        Route::match(['put', 'patch'], 'settings', [AdminSettingController::class, 'update'])
            ->middleware('admin.perm:setting-edit');

        // SEO Manager (Per-Page Overrides — reuses setting-list|setting-edit so RBAC anchors stay untouched)
        Route::get('seo-pages', [AdminSeoPageController::class, 'index'])
            ->middleware('admin.perm:setting-list|setting-edit')
            ->name('api.v1.admin.seo-pages.index');
        Route::get('seo-pages/{id}', [AdminSeoPageController::class, 'show'])
            ->middleware('admin.perm:setting-list|setting-edit')
            ->whereNumber('id')
            ->name('api.v1.admin.seo-pages.show');
        Route::post('seo-pages', [AdminSeoPageController::class, 'store'])
            ->middleware('admin.perm:setting-edit')
            ->name('api.v1.admin.seo-pages.store');
        Route::match(['post', 'put', 'patch'], 'seo-pages/{id}', [AdminSeoPageController::class, 'update'])
            ->middleware('admin.perm:setting-edit')
            ->whereNumber('id')
            ->name('api.v1.admin.seo-pages.update');
        Route::delete('seo-pages/{id}', [AdminSeoPageController::class, 'destroy'])
            ->middleware('admin.perm:setting-edit')
            ->whereNumber('id')
            ->name('api.v1.admin.seo-pages.destroy');

        // HR & Branches
        $permCrud('staff', AdminStaffController::class, 'api.v1.admin.staff', 'stuff', true);
        $permCrud('branches', AdminBranchController::class, 'api.v1.admin.branches', 'branch', false);

        // Fees, Income & Expense
        Route::get('fees/collection-branches', [AdminFeeTransactionController::class, 'collectionBranches'])
            ->middleware('admin.perm:fees-list|fees-log|fees-create|fees-approve|fees-edit')
            ->name('api.v1.admin.fees.collection-branches');
        Route::get('fees/student-summary', [AdminFeeTransactionController::class, 'studentSummary'])
            ->middleware('admin.perm:fees-list|fees-log')
            ->name('api.v1.admin.fees.student-summary');
        Route::get('fees/student/{id}', [AdminPrintDataController::class, 'studentFees'])
            ->middleware('admin.perm:fees-view|fees-list|fees-log')
            ->name('api.v1.admin.fees.student');
        Route::get('fees', [AdminFeeTransactionController::class, 'index'])
            ->middleware('admin.perm:fees-list|fees-log')
            ->name('api.v1.admin.fees.index');
        Route::post('fees', [AdminFeeTransactionController::class, 'store'])
            ->middleware('admin.perm:fees-create')
            ->name('api.v1.admin.fees.store');
        Route::get('fees/{id}', [AdminFeeTransactionController::class, 'show'])
            ->middleware('admin.perm:fees-view|fees-list|fees-log')
            ->name('api.v1.admin.fees.show');
        Route::match(['put', 'patch'], 'fees/{id}', [AdminFeeTransactionController::class, 'update'])
            ->middleware('admin.perm:fees-edit')
            ->name('api.v1.admin.fees.update');
        Route::delete('fees/{id}', [AdminFeeTransactionController::class, 'destroy'])
            ->middleware('admin.perm:fees-delete')
            ->name('api.v1.admin.fees.destroy');
        Route::patch('fees/{id}/status', [AdminFeeTransactionController::class, 'updateStatus'])
            ->middleware('admin.perm:fees-approve')
            ->name('api.v1.admin.fees.status');

        $permCrud('income-categories', AdminIncomeCategoryController::class, 'api.v1.admin.income-categories', 'income-category', false);
        Route::get('incomes/fee-category-meta', [AdminIncomeController::class, 'feeCategoryMeta'])
            ->middleware('admin.perm:income-list|income-create|income-edit')
            ->name('api.v1.admin.incomes.fee-category-meta');
        $permCrud('incomes', AdminIncomeController::class, 'api.v1.admin.incomes', 'income', true);
        $permCrud('expense-categories', AdminExpenseCategoryController::class, 'api.v1.admin.expense-categories', 'expanse-categoris', false);
        $permCrud('expenses', AdminExpenseController::class, 'api.v1.admin.expenses', 'expanse', true);

        // Shareholders, Investments & Withdrawals
        $permCrud('shareholders', AdminShareholderController::class, 'api.v1.admin.shareholders', 'shareholder', true);
        $permCrud('investments', AdminInvestmentController::class, 'api.v1.admin.investments', 'investment', true);
        $permCrud('investment-withdraws', AdminInvestmentWithdrawController::class, 'api.v1.admin.investment-withdraws', 'investment-withdraw', false);
        Route::post('investment-withdraws/{id}/approve', [AdminInvestmentWithdrawController::class, 'approve'])
            ->middleware('admin.perm:investment-withdraw-edit')
            ->name('api.v1.admin.investment-withdraws.approve');
        Route::post('investment-withdraws/{id}/reject', [AdminInvestmentWithdrawController::class, 'reject'])
            ->middleware('admin.perm:investment-withdraw-edit')
            ->name('api.v1.admin.investment-withdraws.reject');
        Route::post('investment-withdraws/{id}/mark-paid', [AdminInvestmentWithdrawController::class, 'markPaid'])
            ->middleware('admin.perm:investment-withdraw-edit')
            ->name('api.v1.admin.investment-withdraws.mark-paid');
        $permCrud('dividend-withdraws', AdminDividendWithdrawController::class, 'api.v1.admin.dividend-withdraws', 'dividend-withdraw', false);
        Route::post('dividend-withdraws/{id}/approve', [AdminDividendWithdrawController::class, 'approve'])
            ->middleware('admin.perm:dividend-withdraw-edit')
            ->name('api.v1.admin.dividend-withdraws.approve');
        Route::post('dividend-withdraws/{id}/reject', [AdminDividendWithdrawController::class, 'reject'])
            ->middleware('admin.perm:dividend-withdraw-edit')
            ->name('api.v1.admin.dividend-withdraws.reject');
        Route::post('dividend-withdraws/{id}/mark-paid', [AdminDividendWithdrawController::class, 'markPaid'])
            ->middleware('admin.perm:dividend-withdraw-edit')
            ->name('api.v1.admin.dividend-withdraws.mark-paid');

        // Bank Loans & EMI Installments (P6 full workflow + separate generate/approve/pay permissions)
        $permCrud('bank-loans', AdminBankLoanController::class, 'api.v1.admin.bank-loans', 'bank-loan', true);
        Route::get('bank-loans/{id}/delete-preview', [AdminBankLoanController::class, 'deletePreview'])
            ->whereNumber('id')
            ->middleware('admin.perm:bank-loan-delete|bank-loan-list')
            ->name('api.v1.admin.bank-loans.delete-preview');
        Route::get('emi-installments/loan-options', [AdminEmiInstallmentController::class, 'loanOptions'])
            ->middleware('admin.perm:emi-installment-list|emi-installment-create|emi-installment-edit|bank-loan-list')
            ->name('api.v1.admin.emi-installments.loan-options');
        Route::post('emi-installments/generate', [AdminEmiInstallmentController::class, 'generate'])
            ->middleware('admin.perm:installment-generate')
            ->name('api.v1.admin.emi-installments.generate');
        $permCrud('emi-installments', AdminEmiInstallmentController::class, 'api.v1.admin.emi-installments', 'emi-installment', true);
        Route::post('emi-installments/{id}/approve', [AdminEmiInstallmentController::class, 'approve'])
            ->whereNumber('id')
            ->middleware('admin.perm:installment-approve')
            ->name('api.v1.admin.emi-installments.approve');
        Route::post('emi-installments/{id}/reject', [AdminEmiInstallmentController::class, 'reject'])
            ->whereNumber('id')
            ->middleware('admin.perm:installment-approve')
            ->name('api.v1.admin.emi-installments.reject');
        Route::post('emi-installments/{id}/mark-paid', [AdminEmiInstallmentController::class, 'markPaid'])
            ->whereNumber('id')
            ->middleware('admin.perm:installment-pay')
            ->name('api.v1.admin.emi-installments.mark-paid');
        Route::post('emi-installments/{id}/revert-pending', [AdminEmiInstallmentController::class, 'revertPending'])
            ->whereNumber('id')
            ->middleware('admin.perm:installment-pay|emi-installment-edit')
            ->name('api.v1.admin.emi-installments.revert-pending');

        // P18: Campaigns, Coupons & Pricing Engine
        Route::post('pricing/quote', [PricingQuoteController::class, 'adminQuote'])
            ->middleware('admin.perm:campaigns.view|coupons.view|student-create|student-list|enrollment-assign|admission-list|admission-edit')
            ->name('api.v1.admin.pricing.quote');
        Route::get('campaigns/report', [AdminCampaignController::class, 'report'])
            ->middleware('admin.perm:campaign-reports.view|campaigns.view|report-list')
            ->name('api.v1.admin.campaigns.report');
        Route::get('campaigns', [AdminCampaignController::class, 'index'])
            ->middleware('admin.perm:campaigns.view|campaign-reports.view|coupons.view|student-create|enrollment-assign')
            ->name('api.v1.admin.campaigns.index');
        Route::post('campaigns', [AdminCampaignController::class, 'store'])
            ->middleware('admin.perm:campaigns.create')
            ->name('api.v1.admin.campaigns.store');
        Route::get('campaigns/{id}', [AdminCampaignController::class, 'show'])
            ->whereNumber('id')
            ->middleware('admin.perm:campaigns.view|campaign-reports.view')
            ->name('api.v1.admin.campaigns.show');
        Route::match(['put', 'patch', 'post'], 'campaigns/{id}', [AdminCampaignController::class, 'update'])
            ->whereNumber('id')
            ->middleware('admin.perm:campaigns.edit')
            ->name('api.v1.admin.campaigns.update');
        Route::patch('campaigns/{id}/status', [AdminCampaignController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('admin.perm:campaigns.edit')
            ->name('api.v1.admin.campaigns.status');
        Route::delete('campaigns/{id}', [AdminCampaignController::class, 'destroy'])
            ->whereNumber('id')
            ->middleware('admin.perm:campaigns.delete')
            ->name('api.v1.admin.campaigns.destroy');

        Route::post('coupons/bulk-generate', [AdminCouponController::class, 'bulkGenerate'])
            ->middleware('admin.perm:coupons.create')
            ->name('api.v1.admin.coupons.bulk-generate');
        Route::get('coupons', [AdminCouponController::class, 'index'])
            ->middleware('admin.perm:coupons.view|campaigns.view|campaign-reports.view')
            ->name('api.v1.admin.coupons.index');
        Route::post('coupons', [AdminCouponController::class, 'store'])
            ->middleware('admin.perm:coupons.create')
            ->name('api.v1.admin.coupons.store');
        Route::get('coupons/{id}', [AdminCouponController::class, 'show'])
            ->whereNumber('id')
            ->middleware('admin.perm:coupons.view')
            ->name('api.v1.admin.coupons.show');
        Route::match(['put', 'patch'], 'coupons/{id}', [AdminCouponController::class, 'update'])
            ->whereNumber('id')
            ->middleware('admin.perm:coupons.edit')
            ->name('api.v1.admin.coupons.update');
        Route::delete('coupons/{id}', [AdminCouponController::class, 'destroy'])
            ->whereNumber('id')
            ->middleware('admin.perm:coupons.delete')
            ->name('api.v1.admin.coupons.destroy');
        Route::post('coupons/{id}/restore', [AdminCouponController::class, 'restore'])
            ->whereNumber('id')
            ->middleware('admin.perm:coupons.create|coupons.edit')
            ->name('api.v1.admin.coupons.restore');

        // Financial Reports
        Route::get('reports/filters', [AdminReportController::class, 'filters'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.filters');
        Route::get('reports/summary', [AdminReportController::class, 'summary'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.summary');
        Route::get('reports/incomes', [AdminReportController::class, 'incomes'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.incomes');
        Route::get('reports/expenses', [AdminReportController::class, 'expenses'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.expenses');
        Route::get('reports/seat-utilization', [\App\Http\Controllers\Api\V1\Admin\Finance\BatchReportController::class, 'seatUtilization'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.seat-utilization');
        Route::get('reports/collection-by-batch', [\App\Http\Controllers\Api\V1\Admin\Finance\BatchReportController::class, 'collectionByBatch'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.collection-by-batch');
        Route::get('reports/trainer-load', [\App\Http\Controllers\Api\V1\Admin\Finance\BatchReportController::class, 'trainerLoad'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.trainer-load');
        Route::get('reports/fee-reconciliation', [\App\Http\Controllers\Api\V1\Admin\Finance\FeeReconciliationController::class, 'index'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.fee-reconciliation');
        Route::get('reports/fee-reconciliation/drilldown', [\App\Http\Controllers\Api\V1\Admin\Finance\FeeReconciliationController::class, 'drilldown'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.fee-reconciliation.drilldown');
        Route::get('reports/monthly', [AdminReportController::class, 'monthly'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.monthly');
        Route::get('reports/yearly', [AdminReportController::class, 'yearly'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.yearly');

        // Access Control
        $permCrud('admins', AdminAccessUserController::class, 'api.v1.admin.admins', 'admin', true);
        Route::get('users/student-options', [AdminSiteUserController::class, 'studentOptions'])
            ->middleware('admin.perm:user-create|user-edit')
            ->name('api.v1.admin.users.student-options');
        $permCrud('users', AdminSiteUserController::class, 'api.v1.admin.users', 'user', true);
        $permCrud('roles', AdminRoleController::class, 'api.v1.admin.roles', 'role', true, 'role-list|admin-create|admin-edit');
        Route::get('permissions', [AdminPermissionController::class, 'index'])
            ->middleware('admin.perm:role-list|role-view|role-create|role-edit')
            ->name('api.v1.admin.permissions.index');

        // SMS Balance & Test Endpoints (Admin Settings → SMS Gateway)
        Route::get('sms/balance', [AdminSmsController::class, 'balance'])
            ->middleware('admin.perm:sms-send|setting-edit')
            ->name('api.v1.admin.sms.balance');
        Route::post('sms/test', [AdminSmsController::class, 'sendTest'])
            ->middleware('admin.perm:sms-send|setting-edit')
            ->name('api.v1.admin.sms.test');

        // SMS Notifications (Students & Batch Groups) — strictly gated by sms-send
        Route::middleware('admin.perm:sms-send')->group(function () {
            Route::post('students/{id}/sms/due', [AdminSmsController::class, 'dueSms'])->name('api.v1.admin.students.sms.due');
            Route::post('students/{id}/sms/schedule', [AdminSmsController::class, 'scheduleSms'])->name('api.v1.admin.students.sms.schedule');
            Route::post('students/{id}/sms/reminder', [AdminSmsController::class, 'reminderSms'])->name('api.v1.admin.students.sms.reminder');
            Route::post('students/{id}/sms/today-postponed', [AdminSmsController::class, 'todayPostponed'])->name('api.v1.admin.students.sms.today-postponed');
            Route::post('students/{id}/sms/tomorrow-postponed', [AdminSmsController::class, 'tomorrowPostponed'])->name('api.v1.admin.students.sms.tomorrow-postponed');
            Route::post('batches/{id}/sms/due', [AdminSmsController::class, 'groupDueSms'])->name('api.v1.admin.batches.sms.due');
            Route::post('batches/{id}/sms/today-postponed', [AdminSmsController::class, 'groupTodayPostponed'])->name('api.v1.admin.batches.sms.today-postponed');
            Route::post('batches/{id}/sms/tomorrow-postponed', [AdminSmsController::class, 'groupTomorrowPostponed'])->name('api.v1.admin.batches.sms.tomorrow-postponed');
            Route::post('batches/{id}/sms/today-reminder', [AdminSmsController::class, 'groupTodayReminder'])->name('api.v1.admin.batches.sms.today-reminder');
            Route::post('batches/{id}/sms/new-schedule', [AdminSmsController::class, 'groupNewSchedule'])->name('api.v1.admin.batches.sms.new-schedule');
        });

        // Admin bKash Refund
        Route::post('bkash/refund', [AdminBkashRefundController::class, 'refund'])
            ->middleware('admin.perm:fees-edit|fees-approve')
            ->name('api.v1.admin.bkash.refund');
        Route::post('bkash/refund-status', [AdminBkashRefundController::class, 'refundStatus'])
            ->middleware('admin.perm:fees-view|fees-list|fees-edit')
            ->name('api.v1.admin.bkash.refund-status');

        // Print, ID Card, Payslip & Statement Data
        Route::get('batches/{id}/id-cards', [AdminPrintDataController::class, 'batchIdCards'])
            ->middleware('admin.perm:student-view|student-list|batch-view|batch-list')
            ->name('api.v1.admin.batches.id-cards');
        Route::get('students/{id}/id-card', [AdminPrintDataController::class, 'studentIdCard'])
            ->middleware('admin.perm:student-view|student-list')
            ->name('api.v1.admin.students.id-card');
        Route::get('students/{id}/id-card/download', [AdminPrintDataController::class, 'studentIdCardDownload'])
            ->middleware('admin.perm:student-view|student-list')
            ->name('api.v1.admin.students.id-card.download');
        Route::post('students/{id}/approve-documents', [AdminPrintDataController::class, 'approveStudentDocuments'])
            ->middleware('admin.perm:document-approve|student-edit')
            ->name('api.v1.admin.students.approve-documents');
        Route::get('document-requests', [AdminDocumentRequestController::class, 'index'])
            ->middleware('admin.perm:document-list|document-approve')
            ->name('api.v1.admin.document-requests.index');
        Route::post('document-requests/bulk-approve', [AdminDocumentRequestController::class, 'bulkApprove'])
            ->middleware('admin.perm:document-approve')
            ->name('api.v1.admin.document-requests.bulk-approve');
        Route::post('document-requests/{id}/review', [AdminDocumentRequestController::class, 'review'])
            ->middleware('admin.perm:document-approve')
            ->name('api.v1.admin.document-requests.review');
        Route::post('users/{id}/reset-password', [AdminSiteUserController::class, 'resetPassword'])
            ->middleware('admin.perm:user-edit|student-edit')
            ->name('api.v1.admin.users.reset-password');
        Route::post('users/{id}/toggle-lock', [AdminSiteUserController::class, 'toggleLock'])
            ->middleware('admin.perm:user-edit|student-edit')
            ->name('api.v1.admin.users.toggle-lock');

        // Student Notices CMS (P5 Addendum: notice-*)
        $permCrud('student-notices', AdminStudentNoticeController::class, 'api.v1.admin.student-notices', 'notice', false);

        // Training Materials & Question Bank Admin CRUD (P5 Addendum: training-material-*, question-*)
        $permCrud('training-materials', AdminTrainingMaterialController::class, 'api.v1.admin.training-materials', 'training-material', false);
        Route::post('training-materials/{id}', [AdminTrainingMaterialController::class, 'update'])
            ->middleware('admin.perm:training-material-edit')
            ->name('api.v1.admin.training-materials.update.post');
        Route::get('training-materials/{id}/download', [AdminTrainingMaterialController::class, 'download'])
            ->middleware('admin.perm:training-material-list')
            ->name('api.v1.admin.training-materials.download');
        Route::get('batches/{id}/class-completions', [AdminTrainingMaterialController::class, 'batchCompletions'])
            ->middleware('admin.perm:batch-list|batch-view|training-material-list')
            ->name('api.v1.admin.batches.class-completions');
        $permCrud('question-bank', AdminQuestionBankController::class, 'api.v1.admin.question-bank', 'question', false);

        Route::post('training-materials/toggle-completion', [AdminPrintDataController::class, 'toggleBatchClassCompletion'])
            ->middleware('admin.perm:batch-edit|training-material-edit')
            ->name('api.v1.admin.training-materials.toggle-completion');

        // Student Attendance (P5 Addendum: attendance-*)
        Route::get('attendance', [AdminAttendanceController::class, 'index'])
            ->middleware('admin.perm:attendance-list')
            ->name('api.v1.admin.attendance.index');
        Route::get('attendance/sheet', [AdminAttendanceController::class, 'sheet'])
            ->middleware('admin.perm:attendance-list')
            ->name('api.v1.admin.attendance.sheet');
        Route::post('attendance', [AdminAttendanceController::class, 'save'])
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.attendance.save');
        Route::post('attendance/bulk-present', [AdminAttendanceController::class, 'bulkPresent'])
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.attendance.bulk-present');
        Route::delete('attendance/session', [AdminAttendanceController::class, 'clearSession'])
            ->middleware('admin.perm:attendance-edit')
            ->name('api.v1.admin.attendance.clear-session');
        Route::post('attendance/clear', [AdminAttendanceController::class, 'clearSession'])
            ->middleware('admin.perm:attendance-edit')
            ->name('api.v1.admin.attendance.clear');

        // QR Attendance (Kiosk ID-card Scanner + Classroom Rotating QR Sessions)
        Route::post('attendance/qr/scan', [AdminQrAttendanceController::class, 'scan'])
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.attendance.qr.scan');
        Route::get('attendance/qr/recent', [AdminQrAttendanceController::class, 'recentScans'])
            ->middleware('admin.perm:attendance-list')
            ->name('api.v1.admin.attendance.qr.recent');
        Route::get('attendance/qr/sessions', [AdminQrAttendanceController::class, 'sessions'])
            ->middleware('admin.perm:attendance-list')
            ->name('api.v1.admin.attendance.qr.sessions.index');
        Route::post('attendance/qr/sessions', [AdminQrAttendanceController::class, 'createSession'])
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.attendance.qr.sessions.create');
        Route::post('attendance/qr/sessions/{id}/rotate', [AdminQrAttendanceController::class, 'rotateSession'])
            ->whereNumber('id')
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.attendance.qr.sessions.rotate');
        Route::patch('attendance/qr/sessions/{id}/close', [AdminQrAttendanceController::class, 'closeSession'])
            ->whereNumber('id')
            ->middleware('admin.perm:attendance-edit')
            ->name('api.v1.admin.attendance.qr.sessions.close');

        // Staff Attendance (reuses attendance-* permissions to keep RBAC count stable)
        Route::get('staff-attendance', [AdminStaffAttendanceController::class, 'index'])
            ->middleware('admin.perm:attendance-list')
            ->name('api.v1.admin.staff-attendance.index');
        Route::get('staff-attendance/sheet', [AdminStaffAttendanceController::class, 'sheet'])
            ->middleware('admin.perm:attendance-list')
            ->name('api.v1.admin.staff-attendance.sheet');
        Route::post('staff-attendance', [AdminStaffAttendanceController::class, 'save'])
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.staff-attendance.save');
        Route::post('staff-attendance/bulk-present', [AdminStaffAttendanceController::class, 'bulkPresent'])
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.staff-attendance.bulk-present');
        Route::delete('staff-attendance/session', [AdminStaffAttendanceController::class, 'clearSession'])
            ->middleware('admin.perm:attendance-edit')
            ->name('api.v1.admin.staff-attendance.clear-session');

        // ZKTeco Biometric Attendance (Devices, PIN Mappings, Punch Logs, USB Import)
        Route::get('biometric/devices', [AdminBiometricAttendanceController::class, 'devices'])
            ->middleware('admin.perm:attendance-list')
            ->name('api.v1.admin.biometric.devices.index');
        Route::post('biometric/devices', [AdminBiometricAttendanceController::class, 'storeDevice'])
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.biometric.devices.store');
        Route::match(['put', 'patch'], 'biometric/devices/{id}', [AdminBiometricAttendanceController::class, 'updateDevice'])
            ->whereNumber('id')
            ->middleware('admin.perm:attendance-edit')
            ->name('api.v1.admin.biometric.devices.update');
        Route::delete('biometric/devices/{id}', [AdminBiometricAttendanceController::class, 'destroyDevice'])
            ->whereNumber('id')
            ->middleware('admin.perm:attendance-edit')
            ->name('api.v1.admin.biometric.devices.destroy');
        Route::post('biometric/devices/{id}/test', [AdminBiometricAttendanceController::class, 'testDevice'])
            ->whereNumber('id')
            ->middleware('admin.perm:attendance-list|attendance-edit')
            ->name('api.v1.admin.biometric.devices.test');
        Route::post('biometric/devices/{id}/sync', [AdminBiometricAttendanceController::class, 'syncDevice'])
            ->whereNumber('id')
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.biometric.devices.sync');
        Route::post('biometric/devices/{id}/sync-time', [AdminBiometricAttendanceController::class, 'syncDeviceTime'])
            ->whereNumber('id')
            ->middleware('admin.perm:attendance-edit')
            ->name('api.v1.admin.biometric.devices.sync-time');

        Route::get('biometric/mappings', [AdminBiometricAttendanceController::class, 'mappings'])
            ->middleware('admin.perm:attendance-list')
            ->name('api.v1.admin.biometric.mappings.index');
        Route::get('biometric/person-options', [AdminBiometricAttendanceController::class, 'personOptions'])
            ->middleware('admin.perm:attendance-list|attendance-create|attendance-edit')
            ->name('api.v1.admin.biometric.person-options');
        Route::post('biometric/mappings', [AdminBiometricAttendanceController::class, 'storeMapping'])
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.biometric.mappings.store');
        Route::post('biometric/mappings/auto-generate', [AdminBiometricAttendanceController::class, 'autoGenerateMappings'])
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.biometric.mappings.auto-generate');
        Route::delete('biometric/mappings/{id}', [AdminBiometricAttendanceController::class, 'destroyMapping'])
            ->whereNumber('id')
            ->middleware('admin.perm:attendance-edit')
            ->name('api.v1.admin.biometric.mappings.destroy');

        Route::get('biometric/logs', [AdminBiometricAttendanceController::class, 'logs'])
            ->middleware('admin.perm:attendance-list')
            ->name('api.v1.admin.biometric.logs.index');
        Route::post('biometric/logs/reprocess', [AdminBiometricAttendanceController::class, 'reprocessLogs'])
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.biometric.logs.reprocess');
        Route::post('biometric/import', [AdminBiometricAttendanceController::class, 'importLogs'])
            ->middleware('admin.perm:attendance-create|attendance-edit')
            ->name('api.v1.admin.biometric.import');

        // Exam Results (P5 Addendum: result-*)
        $permCrud('results', AdminExamResultController::class, 'api.v1.admin.results', 'result', false);
        Route::patch('results/{id}/publish', [AdminExamResultController::class, 'togglePublish'])
            ->middleware('admin.perm:result-edit')
            ->name('api.v1.admin.results.publish');
        Route::post('results/{id}/marks', [AdminExamResultController::class, 'saveMarks'])
            ->middleware('admin.perm:result-create|result-edit')
            ->name('api.v1.admin.results.marks');

        // Student Portal Messaging (P5 Addendum: message-*)
        Route::get('messages', [AdminPortalMessageController::class, 'index'])
            ->middleware('admin.perm:message-list')
            ->name('api.v1.admin.messages.index');
        Route::post('messages', [AdminPortalMessageController::class, 'store'])
            ->middleware('admin.perm:message-create')
            ->name('api.v1.admin.messages.store');
        Route::get('messages/{id}', [AdminPortalMessageController::class, 'show'])
            ->middleware('admin.perm:message-list')
            ->name('api.v1.admin.messages.show');
        Route::post('messages/{id}/reply', [AdminPortalMessageController::class, 'reply'])
            ->middleware('admin.perm:message-create')
            ->name('api.v1.admin.messages.reply');
        Route::delete('messages/{id}', [AdminPortalMessageController::class, 'destroy'])
            ->middleware('admin.perm:message-delete')
            ->name('api.v1.admin.messages.destroy');
        Route::get('staff/{id}/id-card', [AdminPrintDataController::class, 'staffIdCard'])
            ->middleware('admin.perm:stuff-view|stuff-list')
            ->name('api.v1.admin.staff.id-card');
        Route::get('staff/{id}/id-card/download', [AdminPrintDataController::class, 'staffIdCardDownload'])
            ->middleware('admin.perm:stuff-view|stuff-list')
            ->name('api.v1.admin.staff.id-card.download');
        Route::get('staff/{id}/certificate', [AdminPrintDataController::class, 'staffCertificate'])
            ->middleware('admin.perm:stuff-view|stuff-list')
            ->name('api.v1.admin.staff.certificate');
        Route::get('fees/{id}/payslip', [AdminPrintDataController::class, 'feePayslip'])
            ->middleware('admin.perm:fees-view|fees-list|fees-log')
            ->name('api.v1.admin.fees.payslip');
        Route::get('fees/{id}/payslip/download', [AdminPrintDataController::class, 'feePayslipDownload'])
            ->middleware('admin.perm:fees-view|fees-list|fees-log')
            ->name('api.v1.admin.fees.payslip.download');
        Route::get('certificates-icbd/{id}/print-data', [AdminPrintDataController::class, 'certificateIcbdPrint'])
            ->middleware('admin.perm:certificate-icbd-view|certificate-icbd-list')
            ->name('api.v1.admin.certificates-icbd.print-data');
        Route::get('bank-loans/{id}/statement', [AdminPrintDataController::class, 'bankLoanStatement'])
            ->middleware('admin.perm:bank-loan-view|bank-loan-list')
            ->name('api.v1.admin.bank-loans.statement');
        Route::get('investments/{id}/statement', [AdminPrintDataController::class, 'investmentStatement'])
            ->middleware('admin.perm:investment-view|investment-list')
            ->name('api.v1.admin.investments.statement');
        Route::get('reports/expense-category/{categoryId}/{branchId?}', [AdminPrintDataController::class, 'expenseCategoryDetails'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.expense-category');
        Route::get('reports/income-category/{categoryId}/{branchId?}', [AdminPrintDataController::class, 'incomeCategoryDetails'])
            ->middleware('admin.perm:report-list')
            ->name('api.v1.admin.reports.income-category');

        // System Utilities
        Route::middleware('admin.perm:setting-edit')->group(function () {
            Route::post('system/optimize-clear', [AdminSystemUtilityController::class, 'optimizeClear'])->name('api.v1.admin.system.optimize-clear');
            Route::post('system/cache-clear', [AdminSystemUtilityController::class, 'cacheClear'])->name('api.v1.admin.system.cache-clear');
            Route::post('system/config-clear', [AdminSystemUtilityController::class, 'configClear'])->name('api.v1.admin.system.config-clear');
            Route::post('system/config-cache', [AdminSystemUtilityController::class, 'configCache'])->name('api.v1.admin.system.config-cache');
            Route::post('system/view-clear', [AdminSystemUtilityController::class, 'viewClear'])->name('api.v1.admin.system.view-clear');
            Route::post('system/storage-link', [AdminSystemUtilityController::class, 'storageLink'])->name('api.v1.admin.system.storage-link');
        });
    });
});
