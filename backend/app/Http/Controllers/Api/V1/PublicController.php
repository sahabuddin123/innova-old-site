<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Accreditation;
use App\Models\Admission;
use App\Models\Batchs;
use App\Models\Blog;
use App\Models\blogCategoris;
use App\Models\Branch;
use App\Models\Certificate_icbd;
use App\Models\Certificates;
use App\Models\Client;
use App\Models\cmsAbout;
use App\Models\Concern;
use App\Models\Contact;
use App\Models\CourseCategory;
use App\Models\Courses;
use App\Models\Gallery;
use App\Models\Product;
use App\Models\Registration;
use App\Models\Review;
use App\Models\Seminor;
use App\Models\SeminorRegistration;
use App\Models\Service;
use App\Models\Session;
use App\Models\Setting;
use App\Models\Slider;
use App\Models\Students;
use App\Models\SuccessStory;
use App\Models\Teachers;
use App\Models\Team;
use App\Models\Technology;
use App\Models\Workflow;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class PublicController extends Controller
{
    use ApiResponseTrait;

    /**
     * Normalize MySQL TIMESTAMP `postDate` into Asia/Dhaka so dates never shift backward
     * when MySQL runs under a non-Dhaka OS timezone (e.g. EST UTC-5).
     */
    private function normalizeBlogCollection($blogs)
    {
        $ids = collect($blogs)->pluck('id')->filter()->values()->all();
        $tsMap = !empty($ids)
            ? DB::table('blogs')
                ->whereIn('id', $ids)
                ->selectRaw('id, UNIX_TIMESTAMP(postDate) as post_ts')
                ->pluck('post_ts', 'id')
                ->all()
            : [];

        return collect($blogs)->map(function ($b) use ($tsMap) {
            $ts = isset($tsMap[$b->id]) ? (int) $tsMap[$b->id] : 0;
            if ($ts > 0) {
                $dt = Carbon::createFromTimestamp($ts, 'Asia/Dhaka');
                $b->postDate = $dt->format('Y-m-d H:i:s');
                $b->post_date_dhaka = $dt->toIso8601String();
            }
            return $b;
        })->values();
    }

    public function home(): JsonResponse
    {
        $pricing = app(\App\Services\PricingService::class);
        $cacheKey = 'home_page_data_v1_' . \App\Services\PricingService::cacheVersion();
        $data = Cache::remember($cacheKey, 60, function () {
            return [
                'sessions' => Session::whereNull('deleted_at')->get(),
                'FeaturecourseCategory' => CourseCategory::whereNull('deleted_at')->where('isFeature', '!=', 0)->where('IsActive', '!=', 0)->get(),
                'courseCategory' => CourseCategory::whereNull('deleted_at')->where('IsActive', '!=', 0)->get(),
                'EnglishCourses' => Courses::whereNull('deleted_at')->where('category_id', 7)->where('IsActive', '!=', 0)->where('featured', '!=', 0)->get(),
                'BasicCourses' => Courses::whereNull('deleted_at')->where('category_id', 8)->where('IsActive', '!=', 0)->where('featured', '!=', 0)->get(),
                'digitalCourses' => Courses::whereNull('deleted_at')->where('category_id', 2)->where('IsActive', '!=', 0)->where('featured', '!=', 0)->get(),
                'GraphicCourses' => Courses::whereNull('deleted_at')->where('category_id', 10)->where('IsActive', '!=', 0)->where('featured', '!=', 0)->get(),
                'Webcourses' => Courses::whereNull('deleted_at')->where('category_id', 1)->where('IsActive', '!=', 0)->where('featured', '!=', 0)->get(),
                'courses' => Courses::whereNull('deleted_at')->where('IsActive', '!=', 0)->where('featured', '!=', 0)->get(),
                'teacher' => Teachers::whereNull('deleted_at')->where('IsActive', '!=', 3)->where('IsFeatured', '!=', 1)->where('isTeacher', '!=', 1)->orderBy('stuffid', 'asc')->get(),
                'blogs' => $this->normalizeBlogCollection(
                    Blog::with('BlogCategory')->whereNull('deleted_at')->where('IsActive', '!=', 0)->where('featured', '!=', 0)->orderBy('id', 'desc')->get()
                ),
                'slider' => Slider::whereNull('deleted_at')->where('IsActive', '!=', 0)->get()->map(function ($s) {
                    $ids = array_filter(array_map('trim', explode(',', (string) ($s->sucesStdId ?? ''))));
                    $s->enrolled_students = !empty($ids) ? Students::whereIn('id', $ids)->get(['id', 'sname', 'image']) : [];
                    return $s;
                }),
                'story' => SuccessStory::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'asc')->first(),
                'cmsAbout' => cmsAbout::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'desc')->get()->map(function ($c) {
                    $ids = array_filter(array_map('trim', explode(',', (string) ($c->stdId ?? ''))));
                    $c->enrolled_students = !empty($ids) ? Students::whereIn('id', $ids)->get(['id', 'sname', 'image']) : [];
                    return $c;
                }),
                'Review' => Review::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'desc')->get(),
                'services' => Service::where('status', 1)->orderBy('id', 'asc')->get(),
                'products' => Product::where('status', 1)->orderBy('id', 'asc')->get(),
                'concerns' => Concern::where('status', 1)->orderBy('id', 'asc')->get(),
                'workflows' => Workflow::where('status', 1)->orderBy('step', 'asc')->orderBy('id', 'asc')->get(),
                'clients' => Client::where('is_active', 1)->orderBy('id', 'asc')->get(),
                'technologies' => Technology::where('is_active', 1)->orderBy('id', 'asc')->get(),
                'accreditations' => Accreditation::where('is_active', 1)->orderBy('sort_order', 'asc')->orderBy('id', 'asc')->get(),
            ];
        });

        // Always compute live campaign quotes & active banners using server Asia/Dhaka time (never stale after ends_at)
        foreach (['EnglishCourses', 'BasicCourses', 'digitalCourses', 'GraphicCourses', 'Webcourses', 'courses'] as $listKey) {
            if (!empty($data[$listKey])) {
                $data[$listKey] = $pricing->decorateCoursesWithQuotes($data[$listKey], true);
            }
        }
        $data['active_campaigns'] = $pricing->activePublicCampaigns();
        $data['server_now'] = \App\Services\PricingService::nowDhaka()->toIso8601String();

        return $this->apiSuccess($data, 'Home data fetched.');
    }

    public function settings(): JsonResponse
    {
        $map = Setting::pluck('value', 'key')->all();
        $logo = trim((string) ($map['site_logo'] ?? ''));
        $favicon = trim((string) ($map['site_favicon'] ?? ''));
        $ogImage = trim((string) ($map['seo_og_image'] ?? ''));

        return $this->apiSuccess([
            'site_name' => $map['site_name'] ?? '',
            'site_title' => $map['site_title'] ?? '',
            'site_logo' => $logo !== '' ? storage_asset($logo) : null,
            'site_favicon' => $favicon !== '' ? storage_asset($favicon) : null,
            'default_email_address' => $map['default_email_address'] ?? '',
            'site_phone' => $map['site_phone'] ?? '',
            'site_address' => $map['site_address'] ?? '',
            'short_about' => $map['short_about'] ?? '',
            'footer_copyright_text' => $map['footer_copyright_text'] ?? '',
            'seo_meta_title' => $map['seo_meta_title'] ?? '',
            'seo_meta_description' => $map['seo_meta_description'] ?? '',
            'seo_meta_keywords' => $map['seo_meta_keywords'] ?? '',
            'seo_og_image' => $ogImage !== '' ? storage_asset($ogImage) : null,
            'seo_og_title' => $map['seo_og_title'] ?? '',
            'seo_og_description' => $map['seo_og_description'] ?? '',
            'seo_twitter_handle' => $map['seo_twitter_handle'] ?? '',
            'seo_author' => $map['seo_author'] ?? '',
            'seo_robots' => $map['seo_robots'] ?? 'index, follow',
            'seo_theme_color' => $map['seo_theme_color'] ?? '#2E7CF6',
            'seo_geo_region' => $map['seo_geo_region'] ?? '',
            'seo_geo_placename' => $map['seo_geo_placename'] ?? '',
            'seo_geo_position' => $map['seo_geo_position'] ?? '',
            'seo_knows_about' => $map['seo_knows_about'] ?? '',
            'social_facebook' => $map['social_facebook'] ?? '',
            'social_twitter' => $map['social_twitter'] ?? '',
            'social_instagram' => $map['social_instagram'] ?? '',
            'social_linkedin' => $map['social_linkedin'] ?? '',
            'google_analytics' => $map['google_analytics'] ?? '',
            'google_tag_manager' => $map['google_tag_manager'] ?? '',
            'google_site_verification' => $map['google_site_verification'] ?? '',
            'bing_site_verification' => $map['bing_site_verification'] ?? '',
            'yandex_site_verification' => $map['yandex_site_verification'] ?? '',
            'facebook_pixels' => $map['facebook_pixels'] ?? '',
            'meta_domain_verification' => $map['meta_domain_verification'] ?? '',
            'meta_events_enabled' => array_key_exists('meta_events_enabled', $map) ? (string) $map['meta_events_enabled'] : '1',
            'meta_catalog_id' => $map['meta_catalog_id'] ?? '',
            'google_merchant_id' => $map['google_merchant_id'] ?? '',
            'turnstile_enabled' => ((string) ($map['turnstile_enabled'] ?? '0')) === '1' && trim((string) ($map['turnstile_site_key'] ?? '')) !== '' && trim((string) ($map['turnstile_secret_key'] ?? '')) !== '' ? '1' : '0',
            'turnstile_site_key' => ((string) ($map['turnstile_enabled'] ?? '0')) === '1' ? trim((string) ($map['turnstile_site_key'] ?? '')) : '',
            'turnstile_on_admission' => (string) ($map['turnstile_on_admission'] ?? '1'),
            'turnstile_on_contact' => (string) ($map['turnstile_on_contact'] ?? '1'),
            'turnstile_on_seminar' => (string) ($map['turnstile_on_seminar'] ?? '1'),
            'turnstile_on_portal_login' => (string) ($map['turnstile_on_portal_login'] ?? '1'),
            'turnstile_on_portal_register' => (string) ($map['turnstile_on_portal_register'] ?? '1'),
            'turnstile_on_admin_login' => (string) ($map['turnstile_on_admin_login'] ?? '0'),
            'bkash_enabled' => app(\App\Http\Controllers\BkashController::class)->isEnabled() ? '1' : '0',
            'bkash_configured' => app(\App\Http\Controllers\BkashController::class)->isConfigured() ? '1' : '0',
            'bkash_mode' => app(\App\Http\Controllers\BkashController::class)->getMode(),
            'bkash_merchant_number' => $map['bkash_merchant_number'] ?? '',
            'bkash_instructions' => $map['bkash_instructions'] ?? '',
            'nagad_enabled' => ((string) ($map['nagad_enabled'] ?? '0')) === '1' ? '1' : '0',
            'nagad_mode' => ((string) ($map['nagad_mode'] ?? 'sandbox')) === 'live' ? 'live' : 'sandbox',
            'nagad_integration_type' => ((string) ($map['nagad_integration_type'] ?? 'manual')) === 'api' ? 'api' : 'manual',
            'nagad_merchant_number' => $map['nagad_merchant_number'] ?? '',
            'nagad_instructions' => $map['nagad_instructions'] ?? '',
            'nagad_configured' => (app(\App\Services\NagadService::class)->isApiConfigured() || app(\App\Services\NagadService::class)->isManualConfigured()) ? '1' : '0',
            'currency_code' => $map['currency_code'] ?? '',
            'currency_symbol' => $map['currency_symbol'] ?? '',
            'accreditations' => Accreditation::where('is_active', 1)->orderBy('sort_order', 'asc')->orderBy('id', 'asc')->get()->values(),
        ], 'Public settings fetched.');
    }

    public function seoResolve(Request $request): JsonResponse
    {
        $rawPath = (string) $request->query('path', '/');
        $path = \App\Models\PageSeo::normalizePath($rawPath);

        $map = Setting::pluck('value', 'key')->all();
        $ogImg = trim((string) ($map['seo_og_image'] ?? ''));

        $global = [
            'site_name' => $map['site_name'] ?? 'INNOVA Computers BD',
            'seo_meta_title' => $map['seo_meta_title'] ?? '',
            'seo_meta_description' => $map['seo_meta_description'] ?? '',
            'seo_meta_keywords' => $map['seo_meta_keywords'] ?? '',
            'seo_og_image' => $ogImg !== '' ? storage_asset($ogImg) : null,
            'seo_og_title' => $map['seo_og_title'] ?? '',
            'seo_og_description' => $map['seo_og_description'] ?? '',
            'seo_twitter_handle' => $map['seo_twitter_handle'] ?? '',
            'seo_author' => $map['seo_author'] ?? '',
            'seo_robots' => $map['seo_robots'] ?? 'index, follow',
            'seo_theme_color' => $map['seo_theme_color'] ?? '#2E7CF6',
            'seo_geo_region' => $map['seo_geo_region'] ?? '',
            'seo_geo_placename' => $map['seo_geo_placename'] ?? '',
            'seo_geo_position' => $map['seo_geo_position'] ?? '',
            'seo_knows_about' => $map['seo_knows_about'] ?? '',
        ];

        $page = Cache::remember('seo_page_' . md5($path), 60, function () use ($path) {
            $row = \App\Models\PageSeo::where('path', $path)->where('is_active', true)->first();
            if (!$row) {
                return null;
            }
            $arr = $row->toArray();
            $arr['og_image_url'] = $row->og_image ? storage_asset($row->og_image) : null;
            return $arr;
        });

        return $this->apiSuccess([
            'path' => $path,
            'global' => $global,
            'page' => $page,
        ], 'SEO metadata resolved.');
    }

    public function about(): JsonResponse
    {
        return $this->apiSuccess([
            'teachers' => Teachers::whereNull('deleted_at')->where('IsActive', '!=', 3)->where('IsFeatured', '!=', 1)->where('isTeacher', '!=', 1)->orderBy('stuffid', 'asc')->get(),
            'cms_about' => cmsAbout::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'desc')->get(),
            'reviews' => Review::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'desc')->get(),
        ], 'About data fetched.');
    }

    public function team(): JsonResponse
    {
        return $this->apiSuccess(Team::orderBy('order')->get(), 'Team members fetched.');
    }

    public function contactInfo(): JsonResponse
    {
        return $this->apiSuccess([
            'courses' => Courses::whereNull('deleted_at')->where('IsActive', '!=', 0)->get(['id', 'name']),
            'branches' => Branch::whereNull('deleted_at')->where('IsActive', 1)->get(['id', 'bname', 'baddress']),
            'cms_about' => cmsAbout::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'desc')->get(),
        ], 'Contact page data fetched.');
    }

    public function employeePublic(string $id): JsonResponse
    {
        $employee = Teachers::whereNull('deleted_at')->where('IsActive', '!=', 0)->where('stuffid', $id)->first();
        if (!$employee) {
            return $this->apiError('Employee not found.', 404);
        }

        return $this->apiSuccess([
            'id' => $employee->id,
            'stuffid' => $employee->stuffid,
            'name' => $employee->name,
            'designation' => $employee->designation ?? null,
            'department' => $employee->department ?? null,
            'subject' => $employee->subject ?? null,
            'exprience' => $employee->exprience ?? null,
            'contactType' => $employee->contactType ?? null,
            'shift' => $employee->shift ?? null,
            'joiningdate' => $employee->joiningdate ?? null,
            'gender' => $employee->gender ?? null,
            'bloodgroup' => $employee->bloodgroup ?? null,
            'religion' => $employee->religion ?? null,
            'link1' => $employee->link1 ?? null,
            'link2' => $employee->link2 ?? null,
            'link3' => $employee->link3 ?? null,
            'link4' => $employee->link4 ?? null,
            'image' => $employee->image ? storage_asset($employee->image) : null,
            'is_active' => $employee->IsActive,
        ], 'Employee info fetched.');
    }

    public function studentPublic(string $id): JsonResponse
    {
        $student = Students::with(['StudentsBatchs', 'StudentsCourses'])
            ->whereNull('deleted_at')
            ->where('IsActive', '!=', 0)
            ->where('id', $id)
            ->first();
        if (!$student) {
            return $this->apiError('Student not found.', 404);
        }

        return $this->apiSuccess([
            'id' => $student->id,
            'sname' => $student->sname,
            'image' => \App\Services\StudentMediaService::signedStudentPhotoUrl((int) $student->id, $student->getRawOriginal('image')),
            'is_active' => $student->IsActive,
            'admission_date' => $student->admission_date ?? null,
            'gender' => $student->gender ?? null,
            'bloodgroup' => $student->bloodgroup ?? null,
            'religion' => $student->religion ?? null,
            'batch' => $student->StudentsBatchs,
            'course' => $student->StudentsCourses,
        ], 'Student info fetched.');
    }

    public function courseCategories(): JsonResponse
    {
        $categories = CourseCategory::whereNull('deleted_at')->where('IsActive', '!=', 0)->get();
        return $this->apiSuccess($categories, 'Course categories fetched.');
    }

    public function courses(Request $request): JsonResponse
    {
        $sortBy = $request->get('sort_by', 'newest');
        $sortField = in_array($sortBy, ['trending', 'popular'], true) ? 'views' : 'id';

        $query = Courses::whereNull('deleted_at')->where('IsActive', '!=', 0);

        if ($request->filled('category_id')) {
            $query->where('category_id', (int) $request->get('category_id'));
        }
        if ($request->filled('featured')) {
            $query->where('featured', '!=', 0);
        }

        $perPage = max(1, min(200, (int) $request->get('per_page', 18)));
        $courses = $query->orderBy($sortField, 'desc')->paginate($perPage);
        $pricing = app(\App\Services\PricingService::class);
        $items = $pricing->decorateCoursesWithQuotes($courses->items(), true);
        return $this->apiSuccess($items, 'Courses fetched.', 200, [
            'current_page' => $courses->currentPage(),
            'last_page' => $courses->lastPage(),
            'per_page' => $courses->perPage(),
            'total' => $courses->total(),
            'server_now' => \App\Services\PricingService::nowDhaka()->toIso8601String(),
        ]);
    }

    public function coursesByCategory(int $id): JsonResponse
    {
        $courses = Courses::whereNull('deleted_at')
            ->where('IsActive', '!=', 0)
            ->where('category_id', $id)
            ->orderBy('id', 'desc')
            ->get();

        $pricing = app(\App\Services\PricingService::class);
        return $this->apiSuccess($pricing->decorateCoursesWithQuotes($courses, true), 'Courses by category fetched.', 200, [
            'server_now' => \App\Services\PricingService::nowDhaka()->toIso8601String(),
        ]);
    }

    public function courseDetails(int $id): JsonResponse
    {
        $course = Courses::whereNull('deleted_at')->where('IsActive', '!=', 0)->where('id', $id)->first();
        if (!$course) {
            return $this->apiError('Course not found.', 404);
        }

        $pricing = app(\App\Services\PricingService::class);
        $courseArr = $pricing->decorateCoursesWithQuotes([$course], true)[0];
        $stories = SuccessStory::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'asc')->get();

        return $this->apiSuccess([
            'course' => $courseArr,
            'stories' => $stories,
            'server_now' => \App\Services\PricingService::nowDhaka()->toIso8601String(),
        ], 'Course details fetched.');
    }

    public function blogs(Request $request): JsonResponse
    {
        $sortBy = $request->get('sort_by', 'newest');
        $sortField = in_array($sortBy, ['trending', 'popular'], true) ? 'views' : 'id';

        $blogs = Blog::whereNull('deleted_at')
            ->where('IsActive', '!=', 0)
            ->orderBy($sortField, 'desc')
            ->paginate(9);

        $categories = blogCategoris::whereNull('deleted_at')
            ->where('IsActive', '!=', 0)
            ->orderBy('id', 'desc')
            ->get();

        return $this->apiSuccess([
            'blogs' => $this->normalizeBlogCollection($blogs->items()),
            'categories' => $categories,
        ], 'Blogs fetched.', 200, [
            'current_page' => $blogs->currentPage(),
            'last_page' => $blogs->lastPage(),
            'per_page' => $blogs->perPage(),
            'total' => $blogs->total(),
        ]);
    }

    public function blogShow(int $id): JsonResponse
    {
        $blog = Blog::where('id', $id)->whereNull('deleted_at')->where('IsActive', '!=', 0)->first();
        if (!$blog) {
            return $this->apiError('Blog post not found.', 404);
        }

        $blog->increment('views');

        $relatedCategories = blogCategoris::where('id', $blog->category_id)
            ->whereNull('deleted_at')
            ->where('IsActive', '!=', 0)
            ->orderBy('id', 'desc')
            ->take(10)
            ->get();

        $blog = $this->normalizeBlogCollection([$blog])->first();

        return $this->apiSuccess([
            'blog' => $blog,
            'categories' => $relatedCategories,
        ], 'Blog details fetched.');
    }

    public function seminars(): JsonResponse
    {
        $seminars = Seminor::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'desc')->get();
        return $this->apiSuccess($seminars, 'Seminars fetched.');
    }

    public function seminarShow(int $id): JsonResponse
    {
        $seminar = Seminor::whereNull('deleted_at')->find($id);
        if (!$seminar) {
            return $this->apiError('Seminar not found.', 404);
        }

        return $this->apiSuccess($seminar, 'Seminar details fetched.');
    }

    public function instructors(): JsonResponse
    {
        $instructors = Teachers::whereNull('deleted_at')
            ->where('IsActive', '!=', 3)
            ->where('isTeacher', '!=', 1)
            ->orderBy('stuffid', 'asc')
            ->paginate(9);

        return $this->apiSuccess($instructors->items(), 'Instructors fetched.', 200, [
            'current_page' => $instructors->currentPage(),
            'last_page' => $instructors->lastPage(),
            'per_page' => $instructors->perPage(),
            'total' => $instructors->total(),
        ]);
    }

    public function instructorDetails(int $id): JsonResponse
    {
        $instructor = Teachers::whereNull('deleted_at')->find($id);
        if (!$instructor) {
            return $this->apiError('Instructor not found.', 404);
        }

        return $this->apiSuccess($instructor, 'Instructor details fetched.');
    }

    public function successStories(): JsonResponse
    {
        $stories = SuccessStory::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'asc')->paginate(12);
        return $this->apiSuccess($stories->items(), 'Success stories fetched.', 200, [
            'current_page' => $stories->currentPage(),
            'last_page' => $stories->lastPage(),
            'per_page' => $stories->perPage(),
            'total' => $stories->total(),
        ]);
    }

    public function freelancing(): JsonResponse
    {
        return $this->apiSuccess([
            'course_categories' => CourseCategory::whereNull('deleted_at')->where('IsActive', '!=', 0)->get(),
            'courses' => Courses::whereNull('deleted_at')->where('IsActive', '!=', 0)->where('featured', '!=', 0)->get(),
            'stories' => SuccessStory::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'asc')->get(),
        ], 'Freelancing data fetched.');
    }

    public function gallery(): JsonResponse
    {
        $gallery = Gallery::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'desc')->get();
        return $this->apiSuccess($gallery, 'Gallery fetched.');
    }

    public function faq(): JsonResponse
    {
        $reviews = Review::whereNull('deleted_at')->where('IsActive', '!=', 0)->orderBy('id', 'desc')->get();
        return $this->apiSuccess(['reviews' => $reviews], 'FAQ data fetched.');
    }

    public function services(): JsonResponse
    {
        return $this->apiSuccess(Service::where('status', 1)->orderBy('id', 'asc')->get(), 'Services fetched.');
    }

    public function serviceShow(int $id): JsonResponse
    {
        $service = Service::where('status', 1)->where('id', $id)->first();
        if (!$service) {
            return $this->apiError('Service not found.', 404);
        }

        return $this->apiSuccess($service, 'Service details fetched.');
    }

    public function products(): JsonResponse
    {
        return $this->apiSuccess(Product::where('status', 1)->orderBy('id', 'asc')->get(), 'Products fetched.');
    }

    public function productShow(int $id): JsonResponse
    {
        $product = Product::where('status', 1)->where('id', $id)->first();
        if (!$product) {
            return $this->apiError('Product not found.', 404);
        }

        return $this->apiSuccess($product, 'Product details fetched.');
    }

    public function concerns(): JsonResponse
    {
        return $this->apiSuccess(Concern::where('status', 1)->orderBy('id', 'asc')->get(), 'Concerns fetched.');
    }

    public function workflow(): JsonResponse
    {
        return $this->apiSuccess(Workflow::where('status', 1)->orderBy('step', 'asc')->orderBy('id', 'asc')->get(), 'Workflow fetched.');
    }

    public function accreditations(): JsonResponse
    {
        $items = Accreditation::where('is_active', 1)
            ->orderBy('sort_order', 'asc')
            ->orderBy('id', 'asc')
            ->get()
            ->values();
        return $this->apiSuccess($items, 'Accreditations fetched.');
    }

    public function certificateVerify(string $slnum): JsonResponse
    {
        $slnum = trim($slnum);
        $certificate = Certificate_icbd::with('course:id,name,courseduration,totalmoduls')
            ->whereNull('deleted_at')
            ->where('certificate_no', $slnum)
            ->first();

        if (!$certificate) {
            return $this->apiError('দুঃখিত! সার্টিফিকেট খুঁজে পাওয়া যায়নি।', 404);
        }

        $studentId = $certificate->student_id ?? optional($certificate->student)->id;
        $student = $studentId ? Students::whereNull('deleted_at')->where('id', $studentId)->first() : null;
        $batch = $certificate->batch_id
            ? Batchs::whereNull('deleted_at')->where('id', $certificate->batch_id)->first(['id', 'batchnum'])
            : null;
        $signedPhoto = $student
            ? \App\Services\StudentMediaService::signedStudentPhotoUrl((int) $student->id, $student->getRawOriginal('image'))
            : null;

        // Public privacy masking: omit phone, guardian phone, NID, DOB, balance, discount, course_fee, user_id.
        // Also omit bulk dumps of all 65 batches / 31 courses.
        return $this->apiSuccess([
            'certificate' => [
                'id' => $certificate->id,
                'certificate_no' => $certificate->certificate_no,
                'issue_date' => $certificate->issue_date,
                'created_at' => $certificate->created_at,
                'result' => $certificate->result,
                'is_active' => $certificate->is_active,
                'student_id' => $certificate->student_id,
                'batch_id' => $certificate->batch_id,
                'course_id' => $certificate->course_id,
                'theory_hours' => $certificate->theory_hours,
                'practical_hours' => $certificate->practical_hours,
                'intern_hours' => $certificate->intern_hours,
                'course' => $certificate->course ? [
                    'id' => $certificate->course->id,
                    'name' => $certificate->course->name,
                    'courseduration' => $certificate->course->courseduration,
                    'totalmoduls' => $certificate->course->totalmoduls,
                ] : null,
            ],
            'student' => $student ? [
                'id' => $student->id,
                'sname' => $student->sname,
                'f_name' => $student->f_name,
                'm_name' => $student->m_name,
                'image' => $signedPhoto,
                'photo_url' => $signedPhoto,
            ] : null,
            'batch' => $batch ? [
                'id' => $batch->id,
                'batchnum' => $batch->batchnum,
            ] : null,
        ], 'Certificate verified.');
    }

    public function sessions(int $id): JsonResponse
    {
        $session = Session::find($id);
        if (!$session) {
            return $this->apiError('Session not found.', 404);
        }

        $registrations = Registration::with('StudentsInfo:id,sname,image')
            ->whereNull('deleted_at')
            ->where('session_id', $id)
            ->get()
            ->map(function (Registration $r) {
                $stu = $r->StudentsInfo;
                $signedPhoto = $stu
                    ? \App\Services\StudentMediaService::signedStudentPhotoUrl((int) $stu->id, $stu->getRawOriginal('image'))
                    : null;
                return [
                    'id' => $r->id,
                    'student_id' => $r->student_id,
                    'session_id' => $r->session_id,
                    'ExamName' => $r->ExamName,
                    'ExamBoard' => $r->ExamBoard,
                    'ExamSession' => $r->ExamSession,
                    'PassYear' => $r->PassYear,
                    'IsActive' => $r->IsActive,
                    'regDate' => $r->regDate,
                    'name' => $stu?->sname,
                    'status' => ((int) ($r->IsActive ?? 0) === 1) ? 'Approved' : 'Pending',
                    'students_info' => $stu ? [
                        'id' => $stu->id,
                        'sname' => $stu->sname,
                        'image' => $signedPhoto,
                        'photo_url' => $signedPhoto,
                    ] : null,
                ];
            })
            ->values();

        return $this->apiSuccess([
            'session' => [
                'id' => $session->id,
                'sessionName' => $session->sessionName,
            ],
            'registrations' => $registrations,
        ], 'Session registrations fetched.');
    }

    public function registrationDetails(int $id): JsonResponse
    {
        $registration = Registration::with([
            'StudentsInfo.StudentsBatchs',
            'StudentsInfo.StudentsCourses',
            'StudentsSessions',
        ])->whereNull('deleted_at')->find($id);
        if (!$registration) {
            return $this->apiError('Registration not found.', 404);
        }

        $stu = $registration->StudentsInfo;
        $branchAddr = $stu && $stu->branch_id
            ? Branch::where('id', $stu->branch_id)->value('baddress')
            : null;

        // Public privacy masking: omit DOB, board roll, registration no, GPA, student mobile/email,
        // NID, guardian mobile/occupation, and fee balances. Admin endpoints retain full data.
        $masked = [
            'id' => $registration->id,
            'student_id' => $registration->student_id,
            'session_id' => $registration->session_id,
            'ExamName' => $registration->ExamName,
            'ExamBoard' => $registration->ExamBoard,
            'ExamSession' => $registration->ExamSession,
            'PassYear' => $registration->PassYear,
            'IsActive' => $registration->IsActive,
            'regDate' => $registration->regDate,
            'students_sessions' => $registration->StudentsSessions ? [
                'id' => $registration->StudentsSessions->id,
                'sessionName' => $registration->StudentsSessions->sessionName,
            ] : null,
            'students_info' => $stu ? [
                'id' => $stu->id,
                'sname' => $stu->sname,
                'image' => \App\Services\StudentMediaService::signedStudentPhotoUrl((int) $stu->id, $stu->getRawOriginal('image')),
                'gender' => $stu->gender,
                'religion' => $stu->religion,
                'bloodgroup' => $stu->bloodgroup,
                'nationality' => 'Bangladeshi',
                'present_address' => $branchAddr ?: 'Subarnachar, Noakhali',
                'permanent_address' => 'Subarnachar, Noakhali',
                'last_school' => $stu->last_school,
                'f_name' => $stu->f_name,
                'm_name' => $stu->m_name,
                'g_name' => $stu->g_name,
                'rel_g' => $stu->rel_g,
                'students_batchs' => $stu->StudentsBatchs ? [
                    'id' => $stu->StudentsBatchs->id,
                    'batchnum' => $stu->StudentsBatchs->batchnum,
                ] : null,
                'students_courses' => $stu->StudentsCourses ? [
                    'id' => $stu->StudentsCourses->id,
                    'name' => $stu->StudentsCourses->name,
                    'courseduration' => $stu->StudentsCourses->courseduration,
                    'totalmoduls' => $stu->StudentsCourses->totalmoduls,
                ] : null,
            ] : null,
        ];

        return $this->apiSuccess($masked, 'Registration details fetched.');
    }

    public function storeAdmission(Request $request): JsonResponse
    {
        if ($request->filled('website') || $request->filled('hp_field')) {
            return $this->apiError('Spam detected. Submission rejected.', 422);
        }

        if ($tsErr = \App\Services\TurnstileService::verifyError($request, 'admission')) {
            return $this->apiError($tsErr, 422, ['cf_turnstile_response' => [$tsErr]]);
        }

        $normalizedPhone = Admission::normalizeBdPhone((string) $request->input('phone', ''));
        $request->merge(['phone' => $normalizedPhone]);

        $validated = $request->validate([
            'username' => 'required|string|max:100',
            'phone' => ['required', 'string', 'regex:/^01\d{9}$/', 'unique:admissions,phone'],
            'email' => 'nullable|email|max:150',
            'message' => 'nullable|string|max:2000',
            'courseId' => 'required|integer|exists:courses,id',
            'courseType' => 'required|max:50',
            'coupon_code' => 'nullable|string|max:64',
            'utm_source' => 'nullable|string|max:120',
            'utm_medium' => 'nullable|string|max:120',
            'utm_campaign' => 'nullable|string|max:160',
            'fbclid' => 'nullable|string|max:255',
            'event_id' => 'nullable|string|max:100',
            'event_source_url' => 'nullable|string|max:500',
            'fbp' => 'nullable|string|max:120',
            'fbc' => 'nullable|string|max:255',
            'test_event_code' => 'nullable|string|max:40',
            'g-recaptcha-response' => 'sometimes|required|recaptcha',
        ], [
            'phone.regex' => 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)। (Phone must be 11 digits starting with 01.)',
            'phone.unique' => 'এই ফোন নম্বর দিয়ে আগেই আবেদন করা হয়েছে (Ei phone number diye agei application kora ache).',
        ]);

        // P18: snapshot quote + 72-hour online lead price lock while campaign/coupon active
        $pricing = app(\App\Services\PricingService::class);
        $now = \App\Services\PricingService::nowDhaka();
        $couponCode = !empty($validated['coupon_code']) ? strtoupper(trim((string) $validated['coupon_code'])) : null;
        $quote = $pricing->quote((int) $validated['courseId'], null, null, $now, $couponCode, $validated['phone'], null, true);

        $lockUntil = null;
        if ($quote['applied_discount'] > 0 && ($quote['campaign_id'] || $quote['coupon_id'])) {
            $lockUntil = $now->copy()->addHours(\App\Services\PricingService::LEAD_LOCK_HOURS)->format('Y-m-d H:i:s');
        }

        $admission = Admission::create([
            'username' => trim(strip_tags($validated['username'])),
            'phone' => $validated['phone'],
            'email' => isset($validated['email']) ? trim((string) $validated['email']) : null,
            'message' => isset($validated['message']) ? trim(strip_tags((string) $validated['message'])) : null,
            'courseId' => (int) $validated['courseId'],
            'courseType' => Admission::normalizeCourseType($validated['courseType']),
            'campaign_id' => $quote['campaign_id'] ?: null,
            'coupon_code' => $quote['coupon_valid'] ? $quote['coupon_code'] : null,
            'quoted_base_fee' => $quote['base_fee'],
            'quoted_discount_amount' => $quote['applied_discount'],
            'quoted_final_fee' => $quote['final_fee'],
            'price_locked_until' => $lockUntil,
            'utm_source' => isset($validated['utm_source']) ? trim(strip_tags((string) $validated['utm_source'])) : null,
            'utm_medium' => isset($validated['utm_medium']) ? trim(strip_tags((string) $validated['utm_medium'])) : null,
            'utm_campaign' => isset($validated['utm_campaign']) ? trim(strip_tags((string) $validated['utm_campaign'])) : null,
            'fbclid' => isset($validated['fbclid']) ? trim(strip_tags((string) $validated['fbclid'])) : null,
            'isActive' => 0,
            'status' => 'waiting',
        ]);

        if ($lockUntil) {
            \App\Models\PricingAuditLog::create([
                'entity_type' => 'admission',
                'entity_id' => $admission->id,
                'action' => 'lead_lock',
                'quoted_base_fee' => $quote['base_fee'],
                'quoted_final_fee' => $quote['final_fee'],
                'applied_final_fee' => $quote['final_fee'],
                'discount_source' => $quote['discount_source'],
                'reason' => '72h online lead lock until ' . $lockUntil,
                'payload' => ['campaign_id' => $quote['campaign_id'], 'coupon_code' => $quote['coupon_valid'] ? $quote['coupon_code'] : null],
            ]);
        }

        $courseName = (string) (Courses::where('id', (int) $validated['courseId'])->value('name') ?? '');
        app(\App\Services\SmsService::class)->sendAuto('admission_received', $admission->phone, [
            'name' => (string) $admission->username,
            'course' => $courseName,
        ]);

        // P-TRACKING: Server-side Meta CAPI Lead with shared event_id dedup + ICBD-COURSE-{id}
        $leadEventId = !empty($validated['event_id'])
            ? trim((string) $validated['event_id'])
            : (string) \Illuminate\Support\Str::uuid();
        $capiResult = app(\App\Services\MetaCapiService::class)->sendLeadEvent($request, [
            'event_id' => $leadEventId,
            'phone' => $admission->phone,
            'email' => $admission->email,
            'name' => $admission->username,
            'course_id' => (int) $admission->courseId,
            'course_name' => $courseName,
            'value' => (float) ($quote['final_fee'] ?? 0),
            'fbclid' => $admission->fbclid,
            'fbp' => $validated['fbp'] ?? null,
            'fbc' => $validated['fbc'] ?? null,
            'event_source_url' => $validated['event_source_url'] ?? null,
            'test_event_code' => $validated['test_event_code'] ?? null,
        ]);

        return $this->apiSuccess(
            array_merge($admission->toArray(), [
                'quote' => $quote,
                'event_id' => $leadEventId,
                'capi' => $capiResult,
            ]),
            'Congratulation! Your admission data submitted.',
            201
        );
    }

    public function storeContact(Request $request): JsonResponse
    {
        if ($request->filled('website')) {
            return $this->apiError('Spam detected. Submission rejected.', 422);
        }

        if ($tsErr = \App\Services\TurnstileService::verifyError($request, 'contact')) {
            return $this->apiError($tsErr, 422, ['cf_turnstile_response' => [$tsErr]]);
        }

        $validated = $request->validate([
            'username' => 'required|string|max:100',
            'phone' => ['required', 'string', 'max:20', 'regex:/^[0-9+\-\s()]{6,20}$/', 'unique:contacts,phone'],
            'email' => 'nullable|email|max:150',
            'courseId' => 'required|integer',
            'msg' => 'required|string|min:5|max:1000',
            'g-recaptcha-response' => 'sometimes|required|recaptcha',
        ]);

        if (preg_match('/(https?:\/\/|www\.|<a\b|<script|<iframe|xrumer|casino|viagra|cialis|porn|hentai)/i', $validated['msg'] . ' ' . $validated['username'])) {
            return $this->apiError('Links, HTML tags, or spam content are not allowed in the message.', 422);
        }

        $contact = Contact::create([
            'username' => trim(strip_tags($validated['username'])),
            'phone' => trim($validated['phone']),
            'email' => isset($validated['email']) ? trim($validated['email']) : null,
            'courseId' => (int) $validated['courseId'],
            'msg' => trim(strip_tags($validated['msg'])),
            'isActive' => 0,
        ]);

        return $this->apiSuccess($contact, 'Congratulation! Your queries data submitted.', 201);
    }

    public function registerSeminar(Request $request): JsonResponse
    {
        if ($tsErr = \App\Services\TurnstileService::verifyError($request, 'seminar')) {
            return $this->apiError($tsErr, 422, ['cf_turnstile_response' => [$tsErr]]);
        }

        $validated = $request->validate([
            'seminor_id' => 'nullable|integer',
            'username' => 'required|string|max:100',
            'phone' => ['required', 'string', 'max:20', 'regex:/^[0-9+\-\s()]{6,20}$/'],
            'email' => 'required|email|max:150',
            'profession' => 'required|string|max:100',
            'address' => 'required|string|max:255',
            'g-recaptcha-response' => 'sometimes|required|recaptcha',
        ]);

        $registration = SeminorRegistration::create([
            'seminor_id' => isset($validated['seminor_id']) ? (int) $validated['seminor_id'] : null,
            'username' => trim(strip_tags($validated['username'])),
            'phone' => trim($validated['phone']),
            'email' => trim($validated['email']),
            'profession' => trim(strip_tags($validated['profession'])),
            'address' => trim(strip_tags($validated['address'])),
        ]);

        $seminarRow = !empty($registration->seminor_id)
            ? \App\Models\Seminor::find($registration->seminor_id)
            : null;
        $seminarDate = '';
        if ($seminarRow && !empty($seminarRow->date)) {
            try {
                $seminarDate = \Carbon\Carbon::parse($seminarRow->date, 'Asia/Dhaka')->format('d-M-Y');
            } catch (\Throwable $e) {
                $seminarDate = (string) $seminarRow->date;
            }
        }
        app(\App\Services\SmsService::class)->sendAuto('seminar_registered', $registration->phone, [
            'name' => (string) $registration->username,
            'seminar' => (string) ($seminarRow?->title ?? $seminarRow?->heading ?? 'ফ্রি সেমিনার'),
            'date' => $seminarDate !== '' ? $seminarDate : 'শীঘ্রই জানানো হবে',
        ]);

        return $this->apiSuccess($registration, 'Seminar registration completed successfully.', 201);
    }

    public function nagadCallback(Request $request, \App\Services\NagadService $nagad)
    {
        $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://localhost:3000'), '/');
        $orderId = trim((string) $request->query('order_id', ''));
        $paymentRefId = trim((string) $request->query('payment_ref_id', ''));
        $status = trim((string) $request->query('status', ''));

        if ($orderId === '' || $paymentRefId === '') {
            return redirect()->away("{$frontendUrl}/portal/payments?nagad=failed&reason=missing_params");
        }

        $ctx = Cache::get('nagad_ctx_' . $orderId);
        if (!is_array($ctx) || ($ctx['payment_ref_id'] ?? '') !== $paymentRefId) {
            return redirect()->away("{$frontendUrl}/portal/payments?nagad=failed&reason=expired_session");
        }

        if (strtolower($status) !== 'success') {
            Cache::forget('nagad_ctx_' . $orderId);
            return redirect()->away("{$frontendUrl}/portal/payments?nagad=failed&reason=" . urlencode($status ?: 'cancelled'));
        }

        $verified = $nagad->verifyPayment($paymentRefId);
        if (!is_array($verified) || strtolower((string) ($verified['status'] ?? '')) !== 'success') {
            Cache::forget('nagad_ctx_' . $orderId);
            return redirect()->away("{$frontendUrl}/portal/payments?nagad=failed&reason=verification_failed");
        }

        $trxId = trim((string) ($verified['issuerPaymentRefNo'] ?? $paymentRefId));
        $paidAmount = (float) ($verified['amount'] ?? $ctx['amount'] ?? 0);

        $exists = \App\Models\FeesTransections::where('trxID', $trxId)->whereNull('deleted_at')->exists();
        if (!$exists && $paidAmount > 0) {
            $syncService = app(\App\Services\FeeIncomeSyncService::class);
            $studentId = (int) ($ctx['student_id'] ?? 0);
            $userId = (int) ($ctx['user_id'] ?? 0);
            $resolvedEnrollmentId = \App\Models\StudentEnrollment::resolveForRecord($studentId);
            $mappedBranchId = $syncService->defaultBranchForStudent($studentId, $resolvedEnrollmentId);

            $fee = new \App\Models\FeesTransections();
            $fee->forceFill([
                'user_id' => $userId,
                'student_id' => $studentId,
                'enrollment_id' => $resolvedEnrollmentId,
                'branch_id' => $mappedBranchId,
                'paidamount' => $paidAmount,
                'paymentType' => (int) ($ctx['payment_type'] ?? 1),
                'paiddate' => now('Asia/Dhaka')->toDateString(),
                'paidremark' => 'Nagad Online Checkout',
                'channel' => 4,
                'trxID' => $trxId,
                'paymentID' => $paymentRefId,
                'status' => 0,
            ])->save();
            $syncService->syncFee($fee, $userId);
        }

        Cache::forget('nagad_ctx_' . $orderId);
        return redirect()->away("{$frontendUrl}/portal/payments?nagad=success&trx=" . urlencode($trxId));
    }

    public function certificateVerifyBteb(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'regNo' => 'required|string|max:100',
        ]);

        $regNo = trim($validated['regNo']);
        $certificate = Certificates::with(['StudentsInfo:id,sname,f_name,m_name,image', 'StudentsSessions:id,sessionName'])
            ->whereNull('deleted_at')
            ->where(function ($q) use ($regNo) {
                $q->where('regNo', $regNo)
                  ->orWhere('cno', $regNo);
            })
            ->first();

        if (!$certificate) {
            return $this->apiError('দুঃখিত! সার্টিফিকেট খুঁজে পাওয়া যায়নি।', 404);
        }

        $stu = $certificate->StudentsInfo;
        $signedPhoto = $stu
            ? \App\Services\StudentMediaService::signedStudentPhotoUrl((int) $stu->id, $stu->getRawOriginal('image'))
            : null;
        $signedCert = \App\Services\StudentMediaService::signedBtebCertImageUrl((int) $certificate->id, $certificate->cimage);

        // Public privacy masking: omit phone, guardian phones, NID, DOB, balance, discount, course_fee, user_id.
        return $this->apiSuccess([
            'id' => $certificate->id,
            'student_id' => $certificate->student_id,
            'session_id' => $certificate->session_id,
            'regNo' => $certificate->regNo,
            'cno' => $certificate->cno,
            'rollNo' => $certificate->rollNo,
            'grade' => $certificate->grade,
            'cgpa' => $certificate->cgpa,
            'issueDate' => $certificate->issueDate,
            'IsActive' => $certificate->IsActive,
            'cimage' => $signedCert,
            'students_sessions' => $certificate->StudentsSessions ? [
                'id' => $certificate->StudentsSessions->id,
                'sessionName' => $certificate->StudentsSessions->sessionName,
            ] : null,
            'students_info' => $stu ? [
                'id' => $stu->id,
                'sname' => $stu->sname,
                'f_name' => $stu->f_name,
                'm_name' => $stu->m_name,
                'image' => $signedPhoto,
                'photo_url' => $signedPhoto,
            ] : null,
        ], 'BTEB certificate verified.');
    }

    public function certificateVerifyNsda(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'certificate_no' => 'required|string|max:100',
        ]);

        $certNo = trim($validated['certificate_no']);
        $cert = \App\Models\NsdaCertificate::with([
            'student:id,sname',
            'course:id,name',
            'batch:id,batchnum',
            'registration:id,trainee_name_en,assessment_date,assessor_name',
        ])
            ->whereNull('deleted_at')
            ->where('certificate_no', $certNo)
            ->first();

        if (!$cert) {
            return $this->apiError('দুঃখিত! NSDA সার্টিফিকেট খুঁজে পাওয়া যায়নি।', 404);
        }

        // Privacy-masked public verification payload (no phone, email, NID, or address)
        $rawName = trim((string) ($cert->registration?->trainee_name_en ?: $cert->student?->sname ?: 'Trainee'));
        $maskedName = collect(preg_split('/\s+/', $rawName) ?: [])
            ->map(fn ($part) => mb_strlen($part) <= 2 ? $part : (mb_substr($part, 0, 2) . str_repeat('*', min(4, mb_strlen($part) - 2))))
            ->implode(' ');

        return $this->apiSuccess([
            'authority' => 'NSDA',
            'certificate_no' => $cert->certificate_no,
            'student_name_masked' => $maskedName,
            'course_name' => $cert->course?->name,
            'level' => \App\Models\NsdaRegistration::extractLevel($cert->course?->name),
            'batch_name' => $cert->batch?->batchnum,
            'result' => $cert->result ?: 'Competent',
            'assessor_name' => $cert->assessor_name ?: $cert->registration?->assessor_name,
            'issue_date' => $cert->issue_date ? $cert->issue_date->format('Y-m-d') : null,
            'assessment_date' => $cert->registration?->assessment_date ? $cert->registration->assessment_date->format('Y-m-d') : null,
            'status_label' => match ((int) $cert->is_active) {
                1 => 'Delivered',
                2 => 'Waiting for Delivery',
                4 => 'Cancelled',
                default => 'Printing Queue',
            },
        ], 'NSDA certificate verified.');
    }

    public function searchBlogs(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id' => 'required|string|max:150',
        ]);

        $q = trim($validated['id']);
        $blogs = Blog::whereNull('deleted_at')
            ->where('IsActive', '!=', 0)
            ->where(function ($query) use ($q) {
                if (ctype_digit($q)) {
                    $query->where('id', (int) $q)->orWhere('heading', 'LIKE', '%' . $q . '%');
                } else {
                    $query->where('heading', 'LIKE', '%' . $q . '%');
                }
            })
            ->paginate(9);

        return $this->apiSuccess($this->normalizeBlogCollection($blogs->items()), 'Blog search results.', 200, [
            'current_page' => $blogs->currentPage(),
            'last_page' => $blogs->lastPage(),
            'per_page' => $blogs->perPage(),
            'total' => $blogs->total(),
        ]);
    }

    public function privacyPolicy(): JsonResponse
    {
        $map = Setting::pluck('value', 'key')->all();
        $defaultText = 'INNOVA Computers BD respects your privacy. We collect only the information needed to process admissions, course enrollment, and support requests (name, phone, email, and course interest). Your information is used to contact you about courses and services and is never sold to third parties. Student records are kept securely and shared only where required for certification or legal compliance. You may request correction or deletion of your personal information by contacting innovacomputersbd@gmail.com. By using this website you agree to this policy.';
        return $this->apiSuccess([
            'title' => 'Privacy Policy',
            'site_name' => ($map['site_name'] ?? '') ?: 'INNOVA Computers BD',
            'content' => trim((string) ($map['privacy_policy'] ?? '')) ?: $defaultText,
        ], 'Privacy policy fetched.');
    }

    public function termsConditions(): JsonResponse
    {
        $map = Setting::pluck('value', 'key')->all();
        $defaultText = 'By enrolling in a course at INNOVA Computers BD, you agree to attend classes as scheduled and follow institute rules. Course fees, installment schedules, and refund terms are confirmed at admission and apply as stated on your admission receipt. Certificates are issued after successful completion of course requirements and examinations. The institute may update course schedules or content when necessary and will inform enrolled students. For questions, contact innovacomputersbd@gmail.com or (+880) 1867-033550.';
        return $this->apiSuccess([
            'title' => 'Terms & Conditions',
            'site_name' => ($map['site_name'] ?? '') ?: 'INNOVA Computers BD',
            'content' => trim((string) ($map['terms_conditions'] ?? '')) ?: $defaultText,
        ], 'Terms & conditions fetched.');
    }

    public function courseAdmissionInfo(int|string $id): JsonResponse
    {
        $course = Courses::whereNull('deleted_at')->find($id);
        if (!$course) {
            return $this->apiError('Course not found.', 404);
        }

        $branches = Branch::whereNull('deleted_at')->where('IsActive', 1)->get(['id', 'bname', 'baddress']);

        return $this->apiSuccess([
            'course' => $course,
            'branches' => $branches,
        ], 'Course admission info fetched.');
    }

    public function seminarRegistrationInfo(int|string $id): JsonResponse
    {
        $seminar = Seminor::whereNull('deleted_at')->find($id);
        if (!$seminar) {
            return $this->apiError('Seminar not found.', 404);
        }

        return $this->apiSuccess($seminar, 'Seminar registration info fetched.');
    }

    /**
     * P19: Live CMS SEO manifest with REAL updated_at timestamps for dynamic sitemap.xml & llms.txt.
     */
    public function seoManifest(): JsonResponse
    {
        $payload = Cache::remember('public_seo_manifest_v1', 120, function () {
            $fmt = fn ($dt) => $dt ? Carbon::parse($dt, 'Asia/Dhaka')->toIso8601String() : null;

            $courses = Courses::whereNull('deleted_at')
                ->where('IsActive', '!=', 0)
                ->orderBy('id')
                ->get(['id', 'name', 'coursefee', 'courseduration', 'updated_at'])
                ->map(fn ($c) => [
                    'id' => (int) $c->id,
                    'title' => $c->name,
                    'fee' => (float) ($c->coursefee ?? 0),
                    'duration' => $c->courseduration,
                    'updated_at' => $fmt($c->updated_at),
                ])->values()->all();

            $blogs = Blog::whereNull('deleted_at')
                ->where('IsActive', '!=', 0)
                ->orderByDesc('id')
                ->get(['id', 'heading', 'updated_at'])
                ->map(fn ($b) => [
                    'id' => (int) $b->id,
                    'title' => $b->heading,
                    'updated_at' => $fmt($b->updated_at),
                ])->values()->all();

            $services = Service::where('status', 1)
                ->orderBy('id')
                ->get(['id', 'title', 'updated_at'])
                ->map(fn ($s) => [
                    'id' => (int) $s->id,
                    'title' => $s->title,
                    'updated_at' => $fmt($s->updated_at),
                ])->values()->all();

            $products = Product::where('status', 1)
                ->orderBy('id')
                ->get(['id', 'title', 'updated_at'])
                ->map(fn ($p) => [
                    'id' => (int) $p->id,
                    'title' => $p->title,
                    'updated_at' => $fmt($p->updated_at),
                ])->values()->all();

            $seminars = Seminor::whereNull('deleted_at')
                ->where('IsActive', '!=', 0)
                ->orderByDesc('id')
                ->get(['id', 'title', 'updated_at'])
                ->map(fn ($s) => [
                    'id' => (int) $s->id,
                    'title' => $s->title,
                    'updated_at' => $fmt($s->updated_at),
                ])->values()->all();

            $instructors = Teachers::whereNull('deleted_at')
                ->where('IsActive', '!=', 3)
                ->where('isTeacher', '!=', 1)
                ->orderBy('id')
                ->get(['id', 'name', 'updated_at'])
                ->map(fn ($t) => [
                    'id' => (int) $t->id,
                    'title' => $t->name,
                    'updated_at' => $fmt($t->updated_at),
                ])->values()->all();

            $stories = SuccessStory::whereNull('deleted_at')
                ->where('IsActive', '!=', 0)
                ->orderBy('id')
                ->get(['id', 'msg', 'updated_at'])
                ->map(fn ($st) => [
                    'id' => (int) $st->id,
                    'title' => mb_substr(trim(strip_tags((string) $st->msg)), 0, 80),
                    'updated_at' => $fmt($st->updated_at),
                ])->values()->all();

            $accreditations = Accreditation::where('is_active', 1)
                ->orderBy('sort_order', 'asc')
                ->orderBy('id', 'asc')
                ->get()
                ->values()
                ->toArray();

            return [
                'courses' => $courses,
                'blogs' => $blogs,
                'services' => $services,
                'products' => $products,
                'seminars' => $seminars,
                'instructors' => $instructors,
                'stories' => $stories,
                'accreditations' => $accreditations,
            ];
        });

        return $this->apiSuccess($payload, 'SEO manifest fetched.');
    }
}
