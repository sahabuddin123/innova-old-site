<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class FeaturedNewCoursesSeeder extends Seeder
{
    public function run(): void
    {
        $now = now();

        // 1. Unfeature old legacy courses so Popular Courses only displays our new CS-aligned courses
        DB::table('courses')
            ->whereIn('id', [3, 8, 10, 11, 13, 14, 15, 16, 17, 18, 19])
            ->update([
                'featured' => 0,
                'updated_at' => $now,
            ]);

        // Ensure Networking Technology category (id=5) is also featured if needed
        DB::table('course_categories')->where('id', 5)->update([
            'isFeature' => 1,
            'tabId' => 'networking-hardware',
            'updated_at' => $now,
        ]);

        // Helper to build consistent clean HTML for Course Details page
        $buildOverview = function (string $bnIntro, array $bullets): string {
            $li = '';
            foreach ($bullets as $b) {
                $li .= '<li>' . e($b) . '</li>';
            }
            return '<h2>কোর্স ওভারভিউ</h2><div class="course_overview_article"><p>' . e($bnIntro) . '</p><ul>' . $li . '</ul></div>';
        };

        $buildCurriculum = function (array $modules): string {
            $li = '';
            foreach ($modules as $m) {
                $li .= '<li>' . e($m) . '</li>';
            }
            return '<h3>কোর্স কারিকুলাম ও মডিউলসমূহ</h3><ul>' . $li . '</ul>';
        };

        $buildSoftware = function (array $tools): string {
            $li = '';
            foreach ($tools as $t) {
                $li .= '<li>' . e($t) . '</li>';
            }
            return '<h3>যে সকল সফটওয়্যার ও টুলস শেখানো হবে</h3><ul>' . $li . '</ul>';
        };

        $buildJobPlacement = function (string $text): string {
            return '<h2>আপনি যেখানে কাজ করতে পারেন</h2><div class="row"><div class="col-sm-12"><div class="marketplace_item"><div class="text"><p>' . e($text) . '</p></div></div></div></div>';
        };

        $buildJobPosition = function (array $roles): string {
            $li = '';
            foreach ($roles as $r) {
                $li .= '<li>' . e($r) . '</li>';
            }
            return '<h3>ক্যারিয়ার ও জব পজিশন</h3><ul>' . $li . '</ul>';
        };

        $buildTrainee = function (array $groups): string {
            $li = '';
            foreach ($groups as $g) {
                $li .= '<li>' . e($g) . '</li>';
            }
            return '<h3>কোর্সটি যাদের জন্য</h3><ul>' . $li . '</ul>';
        };

        $coursesData = [
            // Level-4 Courses (72 Classes)
            24 => [
                'category_id' => 1,
                'name' => 'Web Design & Development For Freelancing (Level-4)',
                'shortTitle' => 'NSDA Level-4 ফুল-স্ট্যাক ওয়েব ডিজাইন, PHP/MySQL, WordPress ও ফ্রিল্যান্সিং',
                'coursefee' => '28000.00',
                'Discount' => '10000',
                'courseduration' => '6',
                'lacture' => '72',
                'totalmoduls' => '7',
                'totalproject' => '12',
                'image' => 'courses/wdf-l4.jpg',
                'courseFor' => 'লেভেল-৪ (অ্যাডভান্সড)',
                'Rating' => '5.0',
                'TotalReview' => '1.8K',
                'description' => '<p>NSDA Level-4 কম্পিটেন্সি স্ট্যান্ডার্ড অনুসারে HTML5, CSS3, Bootstrap, Tailwind, Modern JavaScript (ES6+), PHP, MySQL, WordPress/WooCommerce এবং Laravel-এর মাধ্যমে প্রোডাকশন-রেডি ফুল-স্ট্যাক ওয়েবসাইট ও ফ্রিল্যান্সিং ক্যারিয়ার গড়ে তোলার পূর্ণাঙ্গ কোর্স।</p>',
                'overview' => $buildOverview(
                    'আধুনিক ওয়েব ডেভেলপমেন্ট ও আন্তর্জাতিক ফ্রিল্যান্সিং মার্কেটপ্লেসে কাজের উপযোগী করে ৭২টি ক্লাসের এই কোর্সটি সাজানো হয়েছে। প্রতিটি ক্লাসে রয়েছে প্র্যাকটিক্যাল ল্যাব, কোড রিভিউ এবং লাইভ প্রজেক্ট।',
                    [
                        'মোট ৭২টি ব্যবহারিক ও থিওরিটিক্যাল ক্লাস (CS-aligned)',
                        'Semantic HTML5, WCAG Accessibility ও Modern CSS3 (Flexbox/Grid)',
                        'ES6+ JavaScript, DOM, Fetch API ও LocalStorage',
                        'PHP PDO, MySQL ডাটাবেস, CRUD ও OWASP সিকিউরিটি',
                        'WordPress কাস্টমাইজেশন, WooCommerce ও cPanel ডিপ্লয়মেন্ট',
                    ]
                ),
                'curriculum' => $buildCurriculum([
                    'মডিউল ১: ফ্রিল্যান্সিং, Git/GitHub ও ওয়েব স্ট্যান্ডার্ডস (ক্লাস ১–৪)',
                    'মডিউল ২: অ্যাডভান্সড HTML5 ও ওয়েব অ্যাক্সেসিবিলিটি (ক্লাস ৫–১২)',
                    'মডিউল ৩: মডার্ন CSS3, Flexbox, Grid ও Bootstrap/Tailwind (ক্লাস ১৩–২৪)',
                    'মডিউল ৪: JavaScript (ES6+), DOM ও REST API (ক্লাস ২৫–৩৬)',
                    'মডিউল ৫: ব্যাক-এন্ড PHP, MySQL ও সিকিউরিটি (ক্লাস ৩৭–৫২)',
                    'মডিউল ৬: WordPress CMS ও WooCommerce ই-কমার্স (ক্লাস ৫৩–৬১)',
                    'মডিউল ৭: হোস্টিং, Laravel MVC, SEO, পারফরম্যান্স ও ক্যাপস্টোন (ক্লাস ৬২–৭২)',
                ]),
                'software' => $buildSoftware(['VS Code', 'Git & GitHub', 'Chrome DevTools', 'Bootstrap 5 & Tailwind CSS', 'PHP 8 & MySQL (WAMP)', 'WordPress & WooCommerce', 'Figma']),
                'trainee' => $buildTrainee(['ফ্রিল্যান্সিং (Fiverr/Upwork)-এ ওয়েব ডেভেলপার হিসেবে ক্যারিয়ার গড়তে আগ্রহী', 'কম্পিউটার সায়েন্স বা ডিপ্লোমা শিক্ষার্থী', 'পূর্বের ওয়েব ডিজাইন জানা আছে এবং ফুল-স্ট্যাক শিখতে চান']),
                'jobPlacement' => $buildJobPlacement('কোর্স শেষে দেশীয় আইটি কোম্পানি, সফটওয়্যার ফার্ম এবং Fiverr, Upwork ও রিমোট ইন্টারন্যাশনাল এজেন্সিতে ফুল-স্ট্যাক ও WordPress ডেভেলপার হিসেবে কাজের সুযোগ রয়েছে।'),
                'jobPosition' => $buildJobPosition(['Full-Stack Web Developer', 'WordPress & WooCommerce Developer', 'Frontend UI Developer', 'PHP / Laravel Junior Developer']),
            ],
            23 => [
                'category_id' => 10,
                'name' => 'Graphic Design for Freelancing (Level-4)',
                'shortTitle' => 'NSDA Level-4 ইভেন্ট ডিজাইন, অ্যাডভান্সড ইমেজ এডিটিং, পাবলিকেশন ও থ্রি-ডি মকআপ',
                'coursefee' => '25000.00',
                'Discount' => '9000',
                'courseduration' => '6',
                'lacture' => '72',
                'totalmoduls' => '6',
                'totalproject' => '15',
                'image' => 'courses/gdf-l4.jpg',
                'courseFor' => 'লেভেল-৪ (অ্যাডভান্সড)',
                'Rating' => '5.0',
                'TotalReview' => '2.1K',
                'description' => '<p>NSDA Level-4 কম্পিটেন্সি স্ট্যান্ডার্ড (GU008L2V1, GU009L3V1, OUGDF001L4V1–OUGDF004L4V1) অনুযায়ী ইভেন্ট ম্যাটেরিয়াল ডিজাইন, হাই-এন্ড ইমেজ রিটাচিং, InDesign পাবলিকেশন, প্যাকেজিং ডাই-লাইন এবং কাস্টম থ্রি-ডি মকআপ তৈরির ৭২ ক্লাসের প্রফেশনাল কোর্স।</p>',
                'overview' => $buildOverview(
                    'আন্তর্জাতিক ফ্রিল্যান্সিং মার্কেটপ্লেস ও প্রিন্ট/মিডিয়া এজেন্সির চাহিদা অনুযায়ী লেভেল-৪ গ্রাফিক ডিজাইনের ৭২টি ক্লাস সাজানো হয়েছে।',
                    [
                        'মোট ৭২টি হ্যান্ডস-অন ক্লাস ও স্টুডিও ল্যাব',
                        'OUGDF001L4V1: ইভেন্ট ব্র্যান্ডিং, স্টেজ ব্যাকড্রপ, Roll-up ও এক্সপো বুথ',
                        'OUGDF002L4V1: Frequency Separation, Dodge & Burn, জুয়েলারি/প্রোডাক্ট রিটাচিং',
                        'OUGDF003L4V1: Adobe InDesign ম্যাগাজিন, বইয়ের কভার, Data Merge ও প্রি-প্রেস',
                        'OUGDF004L4V1: কাস্টম Smart Object ও থ্রি-ডি প্যাকেজিং মকআপ এবং Behance পোর্টফোলিও',
                    ]
                ),
                'curriculum' => $buildCurriculum([
                    'ইউনিট ১–২: টিম এনভায়রনমেন্ট ও ক্লায়েন্ট নেগোসিয়েশন স্কিলস (ক্লাস ১–৬)',
                    'ইউনিট ৩: ইভেন্ট ম্যাটেরিয়াল ও লার্জ-ফরম্যাট প্রিন্ট ডিজাইন (ক্লাস ৭–১৭)',
                    'ইউনিট ৪: অ্যাডভান্সড ইমেজ এডিটিং, ক্লিপিং পাথ ও কমপোজিটিং (ক্লাস ১৮–৩০)',
                    'ইউনিট ৫: InDesign পাবলিকেশন, বই/ম্যাগাজিন ও প্রি-প্রেস (ক্লাস ৩১–৪১)',
                    'ইউনিট ৬: কাস্টম মকআপ, প্যাকেজিং ডাই-লাইন ও ব্র্যান্ড গাইডলাইন (ক্লাস ৪২–৬৪)',
                    'ক্যাপস্টোন, Behance পোর্টফোলিও ও NSDA মক অ্যাসেসমেন্ট (ক্লাস ৬৫–৭২)',
                ]),
                'software' => $buildSoftware(['Adobe Photoshop CC', 'Adobe Illustrator CC', 'Adobe InDesign CC', 'Figma', 'Adobe Camera Raw']),
                'trainee' => $buildTrainee(['লেভেল-৩ সম্পন্ন অথবা বেসিক গ্রাফিক ডিজাইন জানা শিক্ষার্থী', 'প্রিন্ট, পাবলিকেশন ও ই-কমার্স রিটাচিংয়ে ফ্রিল্যান্সিং করতে আগ্রহী', 'এজেন্সিতে সিনিয়র গ্রাফিক ডিজাইনার হতে চান']),
                'jobPlacement' => $buildJobPlacement('পাবলিশিং হাউস, বিজ্ঞাপন এজেন্সি, গার্মেন্টস বায়িং হাউস এবং Fiverr, Upwork ও 99designs-এ হাই-ভ্যালু ক্লায়েন্ট প্রজেক্টে কাজের সুযোগ।'),
                'jobPosition' => $buildJobPosition(['Senior Graphic Designer', 'Publication & Editorial Designer', 'High-End Photo Retoucher', 'Packaging & Brand Identity Designer']),
            ],
            30 => [
                'category_id' => 2,
                'name' => 'Digital Marketing for Freelancing (Level-4)',
                'shortTitle' => 'NSDA Level-4 Local SEO, Schema, Google Ads Remarketing, GA4, Email ও Video Marketing',
                'coursefee' => '24000.00',
                'Discount' => '8000',
                'courseduration' => '6',
                'lacture' => '72',
                'totalmoduls' => '6',
                'totalproject' => '10',
                'image' => 'courses/dmf-l4.jpg',
                'courseFor' => 'লেভেল-৪ (অ্যাডভান্সড)',
                'Rating' => '5.0',
                'TotalReview' => '1.5K',
                'description' => '<p>NSDA Competency Standard (ICTCS0009L4V1) অনুযায়ী Local SEO, Google Business Profile (3-Pack), JSON-LD Schema Markup, Google Ads Remarketing & PMax, GA4 + Search Console + Looker Studio, Email Automation এবং YouTube Video Marketing-এর ৭২ ক্লাসের অ্যাডভান্সড কোর্স।</p>',
                'overview' => $buildOverview(
                    'ডিজিটাল মার্কেটিংয়ে বিশেষজ্ঞ পর্যায়ের দক্ষতা ও আন্তর্জাতিক রিমোট জব/ফ্রিল্যান্সিংয়ের জন্য ৭২টি প্র্যাকটিক্যাল ক্লাসে এই কোর্সটি তৈরি করা হয়েছে।',
                    [
                        'GU005L2V1: আন্তর্জাতিক ক্লায়েন্টের সাথে প্রফেশনাল ইংরেজি কমিউনিকেশন',
                        'OUDMO005L4V1: অ্যাডভান্সড অ্যাড ক্যাম্পেইন, CAPI, PMax ও রিমার্কেটিং',
                        'OUDMO006L4V1: Local SEO, GMB 3-Pack, সাইটেশন ও JSON-LD Schema Markup',
                        'OUDMO007L4V1: Google Search Console, GTM, GA4 ও Looker Studio ড্যাশবোর্ড',
                        'OUDMO008L4V1 ও 009L4V1: Email Automation (Mailchimp) ও YouTube Marketing (VidIQ/TubeBuddy)',
                    ]
                ),
                'curriculum' => $buildCurriculum([
                    'ইউনিট ১: ইংরেজিতে ক্লায়েন্ট কমিউনিকেশন ও এথিক্স (ক্লাস ১–৩)',
                    'ইউনিট ২: অ্যাড ক্যাম্পেইন ও রিমার্কেটিং ম্যানেজমেন্ট (ক্লাস ৪–৮ ও ৪৩–৪৮)',
                    'ইউনিট ৩: Local SEO, Google Maps, Schema ও মাল্টি-লোকেশন ল্যাব (ক্লাস ৯–২৪ ও ৪৯–৫৪)',
                    'ইউনিট ৪: Google Search Console, GTM, GA4 ও Looker Studio (ক্লাস ২৫–২৯ ও ৫৫–৫৮)',
                    'ইউনিট ৫: Email Marketing, Mailchimp ও B2B আউটরিচ (ক্লাস ৩০–৩৬ ও ৫৯–৬১)',
                    'ইউনিট ৬: Video/YouTube Marketing, AI টুলস ও ক্যাপস্টোন (ক্লাস ৩৭–৪২ ও ৬২–৭২)',
                ]),
                'software' => $buildSoftware(['Google Ads & Meta Ads Manager', 'Google Business Profile', 'Google Search Console & GA4', 'Google Tag Manager & Looker Studio', 'Mailchimp & Hunter.io', 'VidIQ & TubeBuddy']),
                'trainee' => $buildTrainee(['Local SEO ও Performance Marketing-এ ফ্রিল্যান্সিং করতে চান', 'ই-কমার্স ও এজেন্সি মার্কেটিং ক্যারিয়ার গড়তে আগ্রহী', 'ডিজিটাল মার্কেটিং লেভেল-৩ সম্পন্ন শিক্ষার্থী']),
                'jobPlacement' => $buildJobPlacement('লোকাল ও ইন্টারন্যাশনাল SEO এজেন্সি, ই-কমার্স ব্র্যান্ড এবং Upwork/Fiverr-এ Local SEO, GA4 Tracking ও YouTube Growth স্পেশালিস্ট হিসেবে কাজের সুযোগ।'),
                'jobPosition' => $buildJobPosition(['Local SEO & GMB Specialist', 'Performance Marketing Strategist', 'Web Analytics (GA4/GTM) Consultant', 'Email & YouTube Growth Marketer']),
            ],

            // Level-3 Courses (60 Classes)
            27 => [
                'category_id' => 1,
                'name' => 'Web Design and Development for Freelancer (Level-3)',
                'shortTitle' => 'NSDA Level-3 HTML5, CSS3, Bootstrap, Tailwind ও JavaScript দিয়ে রেসপনসিভ ওয়েব ডিজাইন',
                'coursefee' => '20000.00',
                'Discount' => '6000',
                'courseduration' => '4',
                'lacture' => '60',
                'totalmoduls' => '7',
                'totalproject' => '8',
                'image' => 'courses/wdf-l3.jpg',
                'courseFor' => 'লেভেল-৩ (নতুনদের জন্য)',
                'Rating' => '5.0',
                'TotalReview' => '2.4K',
                'description' => '<p>NSDA WDF Level-3 কম্পিটেন্সি স্ট্যান্ডার্ড অনুসারে VS Code, Git/GitHub, Semantic HTML5, Photoshop/Photopea ওয়েব ইমেজ এডিটিং, CSS3 (Flexbox, Grid), Bootstrap 5, Tailwind CSS এবং JavaScript (DOM & Fetch API) শেখার ৬০ ক্লাসের প্র্যাকটিক্যাল কোর্স।</p>',
                'overview' => $buildOverview(
                    'শূন্য থেকে শুরু করে একজন দক্ষ ফ্রন্ট-এন্ড ওয়েব ডিজাইনার হয়ে ওঠার জন্য ৬০টি ক্লাসে এই কোর্সটি সাজানো হয়েছে।',
                    [
                        'টিমওয়ার্ক, ক্লায়েন্ট কমিউনিকেশন ও আইসিটি ওয়ার্কপ্লেস এথিক্স',
                        'QUWDF001L3V1: VS Code, Emmet, DevTools ও GitHub Pages সেটআপ',
                        'QUWDF002L3V1: Semantic HTML5, Forms, Tables ও W3C ভ্যালিডেশন',
                        'QUWDF003L3V1–004L3V1: ওয়েব ইমেজ অপটিমাইজেশন, Flexbox, Grid, Bootstrap ও Tailwind',
                        'QUWDF005L3V1: JavaScript, DOM Manipulation, LocalStorage ও লাইভ প্রজেক্ট',
                    ]
                ),
                'curriculum' => $buildCurriculum([
                    'ইউনিট ১–২: টিমওয়ার্ক, ইংরেজি কমিউনিকেশন, অফিস অ্যাপস ও এথিক্স (ক্লাস ১–৮)',
                    'ইউনিট ৩: ওয়েব ডিজাইন এনভায়রনমেন্ট ও Git/GitHub (ক্লাস ৯–১৩)',
                    'ইউনিট ৪: HTML5, Semantic Markup ও W3C ভ্যালিডেশন (ক্লাস ১৪–২৫)',
                    'ইউনিট ৫: ওয়েবের জন্য ইমেজ এডিটিং ও WebP অপটিমাইজেশন (ক্লাস ২৬–৩১)',
                    'ইউনিট ৬: CSS3, Flexbox, CSS Grid, Bootstrap 5 ও Tailwind (ক্লাস ৩২–৪৭)',
                    'ইউনিট ৭: JavaScript, DOM, Fetch API, ডিপ্লয়মেন্ট ও NSDA অ্যাসেসমেন্ট (ক্লাস ৪৮–৬০)',
                ]),
                'software' => $buildSoftware(['VS Code', 'Git & GitHub Pages', 'Chrome DevTools', 'Photoshop / Photopea', 'Bootstrap 5 & Tailwind CSS']),
                'trainee' => $buildTrainee(['কোডিংয়ে একেবারেই নতুন কিন্তু ওয়েব ডিজাইনার হতে চান', 'কলেজ/বিশ্ববিদ্যালয় শিক্ষার্থী', 'ফ্রিল্যান্সিং শুরু করতে আগ্রহী']),
                'jobPlacement' => $buildJobPlacement('ফ্রন্ট-এন্ড ডিজাইনার, ল্যান্ডিং পেজ ও Figma-to-HTML ডেভেলপার হিসেবে দেশীয় আইটি ফার্ম ও ফ্রিল্যান্সিং মার্কেটপ্লেসে কাজের সুযোগ।'),
                'jobPosition' => $buildJobPosition(['Front-End Web Designer', 'Responsive UI Developer', 'HTML/CSS Email & Landing Page Designer']),
            ],
            28 => [
                'category_id' => 10,
                'name' => 'Graphic Design for Freelancing (Level-3)',
                'shortTitle' => 'NSDA Level-3 (V2) Photoshop, Illustrator, ব্র্যান্ডিং, প্রিন্ট ও AI ডিজাইন টুলস',
                'coursefee' => '18000.00',
                'Discount' => '5000',
                'courseduration' => '4',
                'lacture' => '60',
                'totalmoduls' => '9',
                'totalproject' => '10',
                'image' => 'courses/gdf-l3.jpg',
                'courseFor' => 'লেভেল-৩ (নতুনদের জন্য)',
                'Rating' => '5.0',
                'TotalReview' => '2.9K',
                'description' => '<p>NSDA CS-ICT-GDF-L3-EN-V2 অনুযায়ী ইমেজ এডিটিং (Photoshop), ভেক্টর লোগো ও প্রিন্ট ডিজাইন (Illustrator), গ্রাফিক ডিজাইনে AI টুলস, স্মার্ট অবজেক্ট মকআপ এবং পোর্টফোলিও তৈরির ৬০ ক্লাসের পূর্ণাঙ্গ কোর্স।</p>',
                'overview' => $buildOverview(
                    'নতুনদের জন্য ডিজাইনের বেসিক থেকে শুরু করে প্রফেশনাল লোগো, ব্র্যান্ডিং, ফ্লায়ার, প্যাকেজিং ও AI-অ্যাসিস্টেড ডিজাইন শেখার জন্য ৬০টি ক্লাস সাজানো হয়েছে।',
                    [
                        'Negotiation Skills, Client Brief ও ICT Workplace Ethics',
                        'Adobe Photoshop: Selection, Masking, Clipping Path ও Retouching',
                        'Adobe Illustrator: Pen Tool, Typography, Logo, Business Card, Flyer ও Packaging',
                        'AI Tools for Graphic Design ও Smart Object Mockup প্রেজেন্টেশন',
                        'ইন্ডাস্ট্রি ভিজিট ও NSDA Level-3 মক অ্যাসেসমেন্ট',
                    ]
                ),
                'curriculum' => $buildCurriculum([
                    'ইউনিট ১–৩: নেগোসিয়েশন, অফিস অ্যাপস ও ওয়ার্কপ্লেস এথিক্স (ক্লাস ১–১০)',
                    'ইউনিট ৪: অ্যাডোবি ফটোশপ ও রাস্টার ইমেজ এডিটিং (ক্লাস ১১–২৪)',
                    'ইউনিট ৫–৭: অ্যাডোবি ইলাস্ট্রেটর, লোগো, স্টেশনারি ও প্রিন্ট লেআউট (ক্লাস ২৫–৫০)',
                    'ইউনিট ৮: গ্রাফিক ডিজাইনে AI টুলসের ব্যবহার ও এথিক্স (ক্লাস ৫১–৫৮)',
                    'ইউনিট ৯: মকআপ তৈরি, ইন্ডাস্ট্রি ভিজিট ও NSDA অ্যাসেসমেন্ট (ক্লাস ৫৯–৬০)',
                ]),
                'software' => $buildSoftware(['Adobe Photoshop CC', 'Adobe Illustrator CC', 'Figma / Canva', 'Generative AI Design Tools']),
                'trainee' => $buildTrainee(['গ্রাফিক ডিজাইনে নতুন ও ক্যারিয়ার গড়তে আগ্রহী', 'ফ্রিল্যান্সিং ও প্রিন্টিং/এজেন্সি সেক্টরে কাজ করতে চান', 'NSDA Level-3 সার্টিফিকেট অর্জন করতে আগ্রহী']),
                'jobPlacement' => $buildJobPlacement('বিজ্ঞাপন সংস্থা, ই-কমার্স কোম্পানি, প্রিন্টিং প্রেস ও Fiverr/Upwork/Freepik-এ গ্রাফিক ডিজাইনার হিসেবে কাজের সুযোগ।'),
                'jobPosition' => $buildJobPosition(['Junior Graphic Designer', 'Logo & Brand Identity Designer', 'Social Media Visual Designer', 'Print & Packaging Designer']),
            ],
            29 => [
                'category_id' => 2,
                'name' => 'Digital Marketing for Freelancing (Level-3)',
                'shortTitle' => 'NSDA Level-3 Social Media Marketing (Meta/X/LinkedIn), Google Ads ও Basic SEO',
                'coursefee' => '18000.00',
                'Discount' => '5000',
                'courseduration' => '4',
                'lacture' => '60',
                'totalmoduls' => '7',
                'totalproject' => '8',
                'image' => 'courses/dmf-l3.jpg',
                'courseFor' => 'লেভেল-৩ (নতুনদের জন্য)',
                'Rating' => '5.0',
                'TotalReview' => '2.2K',
                'description' => '<p>NSDA ICTCS0008L3V1 অনুযায়ী ডিজিটাল মার্কেটিং কনসেপ্ট, Social Media Marketing (Facebook Ads & Pixel, Instagram, X, Pinterest, LinkedIn, YouTube), Search Engine Marketing (Google Ads) এবং On-Page/Off-Page SEO শেখার ৬০ ক্লাসের প্র্যাকটিক্যাল কোর্স।</p>',
                'overview' => $buildOverview(
                    'ব্যবসায়িক প্রবৃদ্ধি এবং ফ্রিল্যান্সিং মার্কেটপ্লেসে ডিজিটাল মার্কেটার হিসেবে কাজ করার সব মৌলিক ও ব্যবহারিক স্কিল এই ৬০টি ক্লাসে শেখানো হয়।',
                    [
                        'Buyer Persona, Marketing Funnel (TOFU/MOFU/BOFU) ও Lead Generation',
                        'Meta Business Manager, Facebook/Instagram Ads ও Pixel সেটআপ',
                        'LinkedIn B2B, X (Twitter), Pinterest ও Buffer/Hootsuite অটোমেশন',
                        'Google Search, Display ও YouTube Ads (SEM) বেসিকস',
                        'Keyword Research, On-Page SEO, Technical Basics ও Off-Page Backlinks',
                    ]
                ),
                'curriculum' => $buildCurriculum([
                    'ইউনিট ১–৩: নেগোসিয়েশন, অফিস অ্যাপস ও ডিজিটাল এথিক্স (ক্লাস ১–১০)',
                    'ইউনিট ৪: ডিজিটাল মার্কেটিং কনসেপ্ট, ফানেল ও লিড জেনারেশন (ক্লাস ১১–১৭)',
                    'ইউনিট ৫: সোশ্যাল মিডিয়া মার্কেটিং — Meta, Instagram, X, Pinterest, LinkedIn (ক্লাস ১৮–৩৮)',
                    'ইউনিট ৬: সার্চ ইঞ্জিন মার্কেটিং — Google Ads ও GTM (ক্লাস ৩৯–৪৫)',
                    'ইউনিট ৭: SEO (Keyword, On-Page, Off-Page), AI কনটেন্ট ও ক্যাপস্টোন (ক্লাস ৪৬–৬০)',
                ]),
                'software' => $buildSoftware(['Meta Ads Manager & Business Suite', 'Google Ads & Keyword Planner', 'Google Analytics 4 & Search Console', 'Canva & Buffer/Hootsuite', 'MozBar & SEOquake']),
                'trainee' => $buildTrainee(['ডিজিটাল মার্কেটিং ও সোশ্যাল মিডিয়া ম্যানেজমেন্ট শিখতে আগ্রহী', 'নিজের অনলাইন ব্যবসা বা ই-কমার্স পেজ গ্রো করতে চান', 'ফ্রিল্যান্সিং মার্কেটপ্লেসে ক্যারিয়ার গড়তে চান']),
                'jobPlacement' => $buildJobPlacement('ই-কমার্স প্রতিষ্ঠান, ডিজিটাল এজেন্সি এবং Fiverr/Upwork-এ Social Media Manager, Meta Ads ও SEO এক্সিকিউটিভ হিসেবে কাজের সুযোগ।'),
                'jobPosition' => $buildJobPosition(['Social Media Marketer', 'Meta Ads Specialist', 'Junior SEO Executive', 'Digital Marketing Assistant']),
            ],
            26 => [
                'category_id' => 8,
                'name' => 'Computer Operation (Level-3)',
                'shortTitle' => 'NSDA Level-3 MS Office, বাংলা-ইংরেজি টাইপিং, Google Workspace, Mail Merge ও AI অফিস',
                'coursefee' => '12000.00',
                'Discount' => '4000',
                'courseduration' => '3',
                'lacture' => '60',
                'totalmoduls' => '10',
                'totalproject' => '8',
                'image' => 'courses/col-3.jpg',
                'courseFor' => 'লেভেল-৩ (অফিস ও ফ্রিল্যান্সিং)',
                'Rating' => '5.0',
                'TotalReview' => '3.4K',
                'description' => '<p>NSDA Computer Operation Level-3 কারিকুলাম অনুযায়ী কম্পিউটার ফান্ডামেন্টালস, দ্রুত বাংলা-ইংরেজি টাইপিং, অ্যাডভান্সড MS Word (Mail Merge), MS Excel (Pivot Table & Formulas), MS PowerPoint, Google Workspace, Cyber Hygiene ও অফিস অটোমেশনের ৬০ ক্লাসের কোর্স।</p>',
                'overview' => $buildOverview(
                    'সরকারি-বেসরকারি চাকরি, অফিস এক্সিকিউটিভ এবং ডাটা এন্ট্রি ফ্রিল্যান্সিংয়ের জন্য ৬০টি ক্লাসের বাস্তবমুখী প্রশিক্ষণ।',
                    [
                        'ইউনিট ও জব শিট অনুযায়ী প্র্যাকটিক্যাল ও মৌখিক প্রস্তুতি',
                        'বাংলা (Bijoy/Avro) ও ইংরেজি টাচ টাইপিং স্পিড বিল্ডিং',
                        'MS Word: অফিসিয়াল রিপোর্ট, CV, টেবিল ও Mail Merge',
                        'MS Excel: স্যালারি/রেজাল্ট শিট, IF/VLOOKUP, Pivot Table ও চার্ট',
                        'Google Docs/Sheets/Forms, AI অফিস টুলস ও NSDA মক টেস্ট',
                    ]
                ),
                'curriculum' => $buildCurriculum([
                    'মডিউল ১–২: কম্পিউটার ফান্ডামেন্টালস, OS ও বাংলা-ইংরেজি টাইপিং (ক্লাস ১–১০)',
                    'মডিউল ৩–৪: MS Word ডকুমেন্ট ডিজাইন, টেবিল ও ফরম্যাটিং (ক্লাস ১১–২৪)',
                    'মডিউল ৫–৬: MS Excel ফর্মুলা, লজিক, স্যালারি/রেজাল্ট শিট ও চার্ট (ক্লাস ২৫–৩৮)',
                    'মডিউল ৭–৯: PowerPoint প্রেজেন্টেশন, ইমেইল, ইন্টারনেট ও ট্রাবলশুটিং (ক্লাস ৩৯–৫১)',
                    'মডিউল ১০: Google Workspace, Mail Merge, Pivot Table, AI ও NSDA মক (ক্লাস ৫২–৬০)',
                ]),
                'software' => $buildSoftware(['Microsoft Word, Excel, PowerPoint', 'Google Docs, Sheets, Forms, Drive', 'Bijoy Bayanno & Avro', 'Windows 10/11 & Antivirus']),
                'trainee' => $buildTrainee(['সরকারি ও কর্পোরেট অফিসের কম্পিউটার অপারেটর চাকরিপ্রার্থী', 'শিক্ষার্থী ও অফিস এক্সিকিউটিভ', 'Data Entry ও Virtual Assistant কাজের প্রত্যাশী']),
                'jobPlacement' => $buildJobPlacement('সরকারি-বেসরকারি অফিস, ব্যাংক, স্কুল-কলেজ, কর্পোরেট প্রতিষ্ঠান এবং অনলাইন ডাটা এন্ট্রি প্রজেক্টে কাজের সুযোগ।'),
                'jobPosition' => $buildJobPosition(['Computer Operator', 'Office Executive / Admin Assistant', 'Data Entry Specialist', 'Virtual Assistant']),
            ],
            32 => [
                'category_id' => 5,
                'name' => 'IT Support Service (Level-3)',
                'shortTitle' => 'NSDA Level-3 পিসি অ্যাসেম্বলিং, BIOS, OS/Driver ইনস্টলেশন, নেটওয়ার্কিং ও ট্রাবলশুটিং',
                'coursefee' => '16000.00',
                'Discount' => '4000',
                'courseduration' => '4',
                'lacture' => '60',
                'totalmoduls' => '10',
                'totalproject' => '10',
                'image' => 'courses/itss-l3.jpg',
                'courseFor' => 'লেভেল-৩ (হার্ডওয়্যার ও নেটওয়ার্ক)',
                'Rating' => '5.0',
                'TotalReview' => '1.1K',
                'description' => '<p>NSDA CS-ICT-ITSS-L3-EN-V1 অনুযায়ী পিসি/ল্যাপটপ অ্যাসেম্বলিং ও ডিসঅ্যাসেম্বলিং, BIOS/UEFI, Windows ও Ubuntu Linux ইনস্টলেশন, Cat6 ক্রিম্পিং ও SOHO নেটওয়ার্কিং, ডেটা ব্যাকআপ-রিকভারি এবং হার্ডওয়্যার/সফটওয়্যার ট্রাবলশুটিংয়ের ৬০ ক্লাসের প্র্যাকটিক্যাল কোর্স।</p>',
                'overview' => $buildOverview(
                    'হাতে-কলমে হার্ডওয়্যার ল্যাবে কর্পোরেট আইটি সাপোর্ট ও সার্ভিসিং টেকনিশিয়ান হিসেবে গড়ে তোলার জন্য ৬০ ক্লাসের পূর্ণাঙ্গ প্রশিক্ষণ।',
                    [
                        'OU-ICT-ITSS-01–02: PPE/ESD সেফটি, ডেস্কটপ/ল্যাপটপ অ্যাসেম্বলিং ও BIOS সেটিংস',
                        'OU-ICT-ITSS-03 & 05: Rufus, GPT/MBR, Windows/Ubuntu ইনস্টলেশন, ড্রাইভার ও সফটওয়্যার',
                        'OU-ICT-ITSS-04: RJ45 ক্রিম্পিং (T568B), IPv4 সাবনেটিং, রাউটার ও শেয়ারিং',
                        'OU-ICT-ITSS-06: OS ইমেজ ব্যাকআপ, Outlook/Thunderbird ও ডেটা রিকভারি',
                        'OU-ICT-ITSS-07: BSOD, No Display, Boot Repair ও প্রিভেন্টিভ মেইনটেন্যান্স',
                    ]
                ),
                'curriculum' => $buildCurriculum([
                    'ইউনিট ১–৪: ইংরেজি কমিউনিকেশন, অফিস অ্যাপস ও IT সাপোর্ট ফান্ডামেন্টালস (ক্লাস ১–১৪)',
                    'ইউনিট ৫: পিসি ও ল্যাপটপ অ্যাসেম্বলিং, PSU টেস্ট ও BIOS (ক্লাস ১৫–২৫)',
                    'ইউনিট ৬: Windows ও Linux OS ইনস্টলেশন, ড্রাইভার ও ইউজার ম্যানেজমেন্ট (ক্লাস ২৬–৩৫)',
                    'ইউনিট ৭: বেসিক নেটওয়ার্কিং, ক্রিম্পিং, SOHO রাউটার ও ডায়াগনস্টিকস (ক্লাস ৩৬–৪৪)',
                    'ইউনিট ৮–১০: সফটওয়্যার, ব্যাকআপ-রিকভারি, ট্রাবলশুটিং ও NSDA মক (ক্লাস ৪৫–৬০)',
                ]),
                'software' => $buildSoftware(['Windows 10/11 & Ubuntu Linux', 'Rufus & Ventoy', 'Acronis / EaseUS / AOMEI Backup', 'Recuva & TestDisk', 'AVO Meter, LAN Tester & Crimping Tools']),
                'trainee' => $buildTrainee(['হার্ডওয়্যার ও নেটওয়ার্কিং টেকনিশিয়ান হতে আগ্রহী', 'কর্পোরেট অফিস বা ISP-তে IT Support Engineer হতে চান', 'নিজের কম্পিউটার সার্ভিসিং সেন্টার গড়তে আগ্রহী']),
                'jobPlacement' => $buildJobPlacement('কর্পোরেট অফিস, ব্যাংক, হাসপাতাল, শিক্ষা প্রতিষ্ঠান, ISP এবং কম্পিউটার সার্ভিসিং সেন্টারে IT Support Technician হিসেবে চাকরির সুযোগ।'),
                'jobPosition' => $buildJobPosition(['IT Support Technician', 'Hardware & Network Support Engineer', 'Help Desk Support Specialist', 'PC & Laptop Service Technician']),
            ],
            33 => [
                'category_id' => 5,
                'name' => 'CCTV Camera Installation and Maintenance (Level-3)',
                'shortTitle' => 'NSDA Level-3 সাইট সার্ভে, ইলেকট্রিক্যাল ওয়্যারিং, Analog/IP ক্যামেরা, NVR ও মেইনটেন্যান্স',
                'coursefee' => '15000.00',
                'Discount' => '3000',
                'courseduration' => '3',
                'lacture' => '60',
                'totalmoduls' => '11',
                'totalproject' => '8',
                'image' => 'courses/cctv-l3.jpg',
                'courseFor' => 'লেভেল-৩ (সিকিউরিটি সিস্টেম)',
                'Rating' => '5.0',
                'TotalReview' => '980',
                'description' => '<p>NSDA CS-ICT-CCTVCIM-L3-EN-V1 অনুযায়ী সাইট ভিজিট ও BOQ, ইলেকট্রিক্যাল ওয়্যারিং/কনডুইট, BNC/RJ45 টার্মিনেশন, Analog HD ও IP/PoE/PTZ ক্যামেরা ইনস্টলেশন, DVR/NVR স্টোরেজ, মোবাইল মনিটরিং এবং প্রিভেন্টিভ মেইনটেন্যান্সের ৬০ ক্লাসের কোর্স।</p>',
                'overview' => $buildOverview(
                    'বাস্তব ফিল্ড-ওয়ার্ক ও ল্যাব প্র্যাকটিসের মাধ্যমে পেশাদার সিসিটিভি ও সার্ভেইল্যান্স সিস্টেম টেকনিশিয়ান হিসেবে গড়ে তোলার জন্য ৬০ ক্লাসের কোর্স।',
                    [
                        'টিমওয়ার্ক, OSH সেফটি (PPE), ইনভেন্টরি ও সাইবারসিকিউরিটি/প্রাইভেসি আইন',
                        'OU-ICT-CCTV-01–02: সাইট সার্ভে, ফ্লোর প্ল্যান, কনডুইট, SMPS/PoE ও মাল্টিমিটার টেস্ট',
                        'OU-ICT-CCTV-03: ডোম, বুলেট, PTZ, Wi-Fi/IP ক্যামেরা ও মোবাইল অ্যাপ সেটআপ',
                        'OU-ICT-CCTV-04: Surveillance HDD, রেকর্ডিং শিডিউল ও ফুটেজ এক্সপোর্ট',
                        'OU-ICT-CCTV-05–07: No Video/IR ট্রাবলশুটিং, AMC ও কাস্টমার ইউজার ট্রেনিং',
                    ]
                ),
                'curriculum' => $buildCurriculum([
                    'ইউনিট ১–৪: টিমওয়ার্ক, OSH সেফটি, ইন্টারনেট ও ইনভেন্টরি (ক্লাস ১–১৩)',
                    'ইউনিট ৫: সাইট ভিজিট, ক্যামেরা প্লেসমেন্ট ও BOQ প্রস্তুতি (ক্লাস ১৪–১৮)',
                    'ইউনিট ৬: কনডুইট ওয়্যারিং, BNC/RJ45 ক্রিম্পিং, SMPS ও গ্রাউন্ডিং (ক্লাস ১৯–২৫)',
                    'ইউনিট ৭: Analog/IP/PTZ ক্যামেরা ইনস্টলেশন, SADP ও মোবাইল মনিটরিং (ক্লাস ২৬–৩৮)',
                    'ইউনিট ৮–১১: DVR/NVR স্টোরেজ, মেইনটেন্যান্স, সাইবারসিকিউরিটি ও NSDA মক (ক্লাস ৩৯–৬০)',
                ]),
                'software' => $buildSoftware(['Hik-Connect / DMSS / iVMS-4200', 'SADP / Dahua ConfigTool', 'NVR / DVR / XVR Systems', 'Multimeter, Crimping & CCTV Tester']),
                'trainee' => $buildTrainee(['সিকিউরিটি ও সিসিটিভি টেকনিশিয়ান হিসেবে ক্যারিয়ার গড়তে আগ্রহী', 'বিদেশে (মধ্যপ্রাচ্য/ইউরোপ) টেকনিক্যাল ভিসায় দক্ষ কর্মী হিসেবে যেতে ইচ্ছুক', 'নিজের সিসিটিভি ব্যবসা ও ইনস্টলেশন সার্ভিস শুরু করতে চান']),
                'jobPlacement' => $buildJobPlacement('দেশের সিকিউরিটি ও অটোমেশন কোম্পানি, কর্পোরেট প্রতিষ্ঠান, নিজস্ব ব্যবসা এবং মধ্যপ্রাচ্যসহ বিদেশে দক্ষ CCTV Technician হিসেবে উচ্চ চাহিদাসম্পন্ন চাকরির সুযোগ।'),
                'jobPosition' => $buildJobPosition(['CCTV Installation Technician', 'Surveillance Maintenance Engineer', 'Security System Field Technician', 'CCTV Project Contractor']),
            ],

            // Level-2 Course (50 Classes)
            31 => [
                'category_id' => 8,
                'name' => 'Computer Operation (Level-2)',
                'shortTitle' => 'NSDA Level-2 বেসিক কম্পিউটার, বাংলা-ইংরেজি টাইপিং, Word, Excel, PowerPoint ও ইন্টারনেট',
                'coursefee' => '9000.00',
                'Discount' => '3000',
                'courseduration' => '3',
                'lacture' => '50',
                'totalmoduls' => '8',
                'totalproject' => '6',
                'image' => 'courses/col-2.jpg',
                'courseFor' => 'লেভেল-২ (বেসিক ও নতুনদের জন্য)',
                'Rating' => '5.0',
                'TotalReview' => '4.1K',
                'description' => '<p>NSDA Computer Operation Level-2 স্ট্যান্ডার্ড অনুযায়ী একেবারে শুরু থেকে কম্পিউটার পরিচালনা, বাংলা ও ইংরেজি টাইপিং, MS Word ডকুমেন্ট তৈরি, MS Excel হিসাব-নিকাশ, MS PowerPoint প্রেজেন্টেশন এবং ইন্টারনেট ও ই-মেইল ব্যবহারের ৫০ ক্লাসের সহজ ও কার্যকর কোর্স।</p>',
                'overview' => $buildOverview(
                    'একদম নতুনদের জন্য ধাপে ধাপে কম্পিউটার দক্ষতা অর্জনের জন্য ৫০টি প্র্যাকটিক্যাল ক্লাস দিয়ে এই কোর্সটি সাজানো হয়েছে।',
                    [
                        'কর্মক্ষেত্রে যোগাযোগ, আর্গোনমিক্স, OSH নিরাপত্তা ও ডিজিটাল এথিক্স',
                        'ফাইল-ফোল্ডার ম্যানেজমেন্ট, স্ক্যানার-প্রিন্টার ও USB ব্যবহার',
                        'ইংরেজি (২৫+ WPM) ও বাংলা (Bijoy/Avro) নির্ভুল টাইপিং',
                        'MS Word (CV, চিঠি, টেবিল), MS Excel (রেজাল্ট/স্যালারি শিট, চার্ট) ও PowerPoint',
                        'ইন্টারনেট সার্চ, Gmail, Google Drive ও NSDA Level-2 মক টেস্ট',
                    ]
                ),
                'curriculum' => $buildCurriculum([
                    'ইউনিট ১–৩: কর্মক্ষেত্রে যোগাযোগ, OSH নিরাপত্তা, ইন্টারনেট ও ই-মেইল (ক্লাস ১–১১)',
                    'ইউনিট ৪: মৌলিক কম্পিউটার কার্যক্রম ও বাংলা-ইংরেজি টাইপিং (ক্লাস ১২–১৮)',
                    'ইউনিট ৫: ওয়ার্ড প্রসেসিং — MS Word দিয়ে CV ও চিঠি তৈরি (ক্লাস ১৯–২৯)',
                    'ইউনিট ৬: স্প্রেডশিট — MS Excel ফর্মুলা, স্যালারি/রেজাল্ট ও চার্ট (ক্লাস ৩০–৩৯)',
                    'ইউনিট ৭–৮: MS PowerPoint, বেসিক ট্রাবলশুটিং ও NSDA অ্যাসেসমেন্ট (ক্লাস ৪০–৫০)',
                ]),
                'software' => $buildSoftware(['Windows 10/11', 'Microsoft Word, Excel, PowerPoint', 'Bijoy Bayanno & Avro Keyboard', 'Google Chrome, Gmail & Google Drive']),
                'trainee' => $buildTrainee(['স্কুল-কলেজ শিক্ষার্থী ও একদম নতুন কম্পিউটার ব্যবহারকারী', 'সরকারি/বেসরকারি চাকরির প্রাথমিক কম্পিউটার দক্ষতার জন্য', 'বিদেশে যাওয়ার আগে কারিগরি কম্পিউটার সনদ প্রত্যাশী']),
                'jobPlacement' => $buildJobPlacement('যে কোনো অফিস, শিক্ষাপ্রতিষ্ঠান, ব্যবসায়িক প্রতিষ্ঠান এবং কম্পিউটার অপারেটর পদে চাকরির জন্য উপযুক্ত ভিত্তি তৈরি করে।'),
                'jobPosition' => $buildJobPosition(['Junior Computer Operator', 'Office Assistant', 'Data Entry Operator']),
            ],
        ];

        foreach ($coursesData as $id => $fields) {
            DB::table('courses')->where('id', $id)->update(array_merge($fields, [
                'IsActive' => 1,
                'featured' => 1,
                'IsCourse' => 1,
                'Instructor' => 1,
                'updated_at' => $now,
            ]));
        }

        // Clear home page & courses cache
        Cache::forget('home_page_data_v1');
        Cache::flush();
    }
}
