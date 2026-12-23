"use client";

import Link from "next/link";
import { useState } from "react";
import { assetUrl } from "@/lib/api";
import { COURSE_THUMB_FALLBACK, formatDhakaDateParts } from "@/lib/dateFormat";
import { useLanguage } from "@/i18n/LanguageProvider";
import { sanitizeRichHtml } from "@/lib/sanitizeHtml";
import CampaignCountdown from "@/components/CampaignCountdown";
import { AccreditationsTrustBar, type AccreditationItem } from "@/components/AccreditationsSection";
import { blogPath, coursePath, instructorPath, productPath, servicePath } from "@/lib/slug";

export interface CoursePricingInfo {
  base_fee: number;
  campaign_discount: number;
  final_fee: number;
  discount_source?: string;
  campaign_id?: number | null;
  campaign_name?: string | null;
  campaign_slug?: string | null;
  campaign_badge?: string | null;
  ends_at?: string | null;
  server_now?: string | null;
  has_campaign: boolean;
}

export interface ActiveCampaignBanner {
  id: number;
  name: string;
  slug: string;
  headline: string;
  subtext?: string | null;
  badge: string;
  ends_at: string;
  server_now: string;
  seats_left?: number | null;
  courses?: Array<{ id: number; name?: string; base_fee?: number }>;
}

export interface RawCourse {
  id: number;
  category_id?: number | string;
  name?: string;
  image?: string;
  courseduration?: string;
  totalmoduls?: string | number;
  courseFor?: string;
  Rating?: string | number;
  TotalReview?: string | number;
  coursefee?: number;
  Discount?: number | null;
  Instructor?: number | string | null;
  pricing?: CoursePricingInfo | null;
}

export interface RawCategory {
  id: number;
  CourseCategoris?: string;
  tabId?: string;
  fontawesome?: string;
  icon?: string;
}

export interface RawHomePayload {
  slider?: Array<Record<string, unknown>>;
  courseCategory?: RawCategory[];
  FeaturecourseCategory?: RawCategory[];
  courses?: RawCourse[];
  Webcourses?: RawCourse[];
  GraphicCourses?: RawCourse[];
  digitalCourses?: RawCourse[];
  BasicCourses?: RawCourse[];
  EnglishCourses?: RawCourse[];
  services?: Array<Record<string, unknown>>;
  products?: Array<Record<string, unknown>>;
  concerns?: Array<Record<string, unknown>>;
  workflows?: Array<Record<string, unknown>>;
  clients?: Array<Record<string, unknown>>;
  technologies?: Array<Record<string, unknown>>;
  accreditations?: AccreditationItem[];
  active_campaigns?: ActiveCampaignBanner[];
  server_now?: string;
  cmsAbout?: Array<Record<string, unknown>>;
  teacher?: Array<Record<string, unknown>>;
  story?: Record<string, unknown> | null;
  Review?: Array<Record<string, unknown>>;
  blogs?: Array<Record<string, unknown>>;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function CourseCard({
  item,
  teachers,
  monthsLabel,
}: {
  item: RawCourse;
  teachers: Array<Record<string, unknown>>;
  monthsLabel: string;
}) {
  const { locale } = useLanguage();
  const fee = Number(item.coursefee || 0);
  const discount = item.Discount ? Number(item.Discount) : 0;
  const teacher = item.Instructor
    ? teachers.find((t) => Number(t.id) === Number(item.Instructor))
    : undefined;
  const ratingText = String(item.Rating ?? "").trim();
  const reviewText = String(item.TotalReview ?? "").trim();

  return (
    <div className="col-lg-4 col-sm-6">
      <div className="course-item bg-white rounded-16 p-12 h-100 box-shadow-md">
        <div className="course-item__thumb rounded-12 overflow-hidden position-relative">
          <Link href={coursePath(item.id, item.name)} className="w-100 h-100">
            <img
              src={item.image ? assetUrl(item.image) : COURSE_THUMB_FALLBACK}
              alt={item.name || "Course Image"}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = COURSE_THUMB_FALLBACK;
              }}
              className="course-item__img rounded-12 cover-img transition-2"
            />
          </Link>
          <div className="flex-align gap-8 bg-main-600 rounded-pill px-24 py-12 text-white position-absolute inset-block-start-0 inset-inline-start-0 mt-20 ms-20 z-1">
            <span className="text-2xl d-flex">
              <i className="ph ph-clock"></i>
            </span>
            <span className="text-lg fw-medium">
              {item.courseduration} {monthsLabel}
            </span>
          </div>
          <button
            type="button"
            className="wishlist-btn w-48 h-48 bg-white text-main-two-600 flex-center position-absolute inset-block-start-0 inset-inline-end-0 mt-20 me-20 z-1 text-2xl rounded-circle transition-2"
            aria-label="Wishlist"
          >
            <i className="ph ph-heart"></i>
          </button>
        </div>
        <div className="course-item__content">
          <div>
            <h4 className="mb-28">
              <Link href={coursePath(item.id, item.name)} className="link text-line-2">
                {item.name}
              </Link>
            </h4>
            <div className="flex-between gap-8 flex-wrap mb-16">
              <div className="flex-align gap-8">
                <span className="text-neutral-700 text-2xl d-flex">
                  <i className="ph-bold ph-video-camera"></i>
                </span>
                <span className="text-neutral-700 text-lg fw-medium">
                  {item.totalmoduls} {locale === "en" ? "Modules" : "মডিউল"}
                </span>
              </div>
              <div className="flex-align gap-8">
                <span className="text-neutral-700 text-2xl d-flex">
                  <i className="ph-bold ph-chart-bar"></i>
                </span>
                <span className="text-neutral-700 text-lg fw-medium">{item.courseFor}</span>
              </div>
            </div>
            <div className="flex-between gap-8 flex-wrap">
              {/* Unbacked marketing rating/review strings hidden until linked to real per-course reviews */}
              {teacher && (
                <div className="flex-align gap-8">
                  {Boolean(teacher.image) && (
                    <span className="text-neutral-700 text-2xl d-flex">
                      <img
                        src={assetUrl(String(teacher.image))}
                        alt=""
                        aria-hidden="true"
                        className="w-32 h-32 object-fit-cover rounded-circle"
                      />
                    </span>
                  )}
                  <span className="text-neutral-700 text-lg fw-medium text-capitalize">
                    {String(teacher.name || "").slice(0, 7)}.
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className="flex-between gap-8 pt-24 border-top border-neutral-50 mt-28 border-dashed border-0">
            <div>
              {item.pricing?.has_campaign ? (
                <div data-testid={`course-campaign-price-${item.id}`}>
                  <div className="d-flex align-items-center gap-6 mb-4 flex-wrap">
                    <span className="badge bg-danger rounded-pill px-10 py-4 fw-semibold" style={{ fontSize: 11 }}>
                      {item.pricing.campaign_badge}
                    </span>
                    <span className="text-danger fw-medium" style={{ fontSize: 11 }}>
                      {item.pricing.campaign_name}
                    </span>
                  </div>
                  <h4 className="mb-0 text-main-two-600 d-flex align-items-baseline gap-8 flex-wrap">
                    <span>৳{item.pricing.final_fee.toLocaleString("en-US")}</span>
                    <del className="text-neutral-400 fw-normal" style={{ fontSize: 15 }}>
                      ৳{item.pricing.base_fee.toLocaleString("en-US")}
                    </del>
                  </h4>
                  {item.pricing.ends_at && (
                    <div className="mt-4 d-flex align-items-center gap-6" style={{ fontSize: 11.5 }}>
                      <span className="text-neutral-500">{locale === "en" ? "Ends in:" : "শেষ হচ্ছে:"}</span>
                      <CampaignCountdown endsAt={item.pricing.ends_at} serverNow={item.pricing.server_now} compact />
                    </div>
                  )}
                </div>
              ) : (
                <h4 className="mb-0 text-main-two-600">
                  {discount > 0 ? (
                    <>
                      <del>৳{fee}</del>&nbsp;৳{fee - discount}
                    </>
                  ) : (
                    <>৳{fee}</>
                  )}
                </h4>
              )}
            </div>
            <Link
              href={`/${item.id}/admission`}
              className="flex-align gap-8 text-main-600 hover-text-decoration-underline transition-1 fw-semibold"
            >
              {locale === "en" ? "Enroll Now" : "এনরোল করুন"}
              <i className="ph ph-arrow-right"></i>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function normalizeInternalHref(raw: unknown, fallback: string): string {
  const s = String(raw || "").trim();
  if (!s || s === "#") return fallback;
  let cleaned = s.replace(/^https?:\/\/(www\.)?innovacomputersbd\.com/i, "");
  if (!cleaned) cleaned = "/";
  if (/\/course-list-view\.html$/i.test(cleaned) || /^course-list-view\.html$/i.test(cleaned)) {
    return "/courses";
  }
  return cleaned;
}

export default function HomeClient({ data }: { data: RawHomePayload }) {
  const { locale, dict } = useLanguage();
  const [activeTab, setActiveTab] = useState<string>("all");
  const [reviewIdx, setReviewIdx] = useState<number>(0);
  const [brokenReviewAvatars, setBrokenReviewAvatars] = useState<Record<string, boolean>>({});

  const slider = data.slider || [];
  const hero = slider[0];
  const categories = data.courseCategory || [];
  const featureCategories = data.FeaturecourseCategory || [];
  const services = data.services || [];
  const products = data.products || [];
  const concerns = data.concerns || [];
  const workflows = data.workflows || [];
  const clients = data.clients || [];
  const technologies = data.technologies || [];
  const cmsAbout = data.cmsAbout || [];
  const teachers = data.teacher || [];
  const reviews = data.Review || [];
  const blogs = data.blogs || [];

  const activeFeatureCategories = featureCategories.filter((cat) =>
    (data.courses || []).some((c) => Number(c.category_id) === Number(cat.id))
  );

  const tabCourses = (() => {
    if (activeTab === "all") return data.courses || [];
    const matchedCat = activeFeatureCategories.find(
      (cat) => (cat.tabId || String(cat.id)) === activeTab || String(cat.id) === activeTab
    );
    if (matchedCat) {
      return (data.courses || []).filter((c) => Number(c.category_id) === Number(matchedCat.id));
    }
    return data.courses || [];
  })();

  const activeReview = reviews.length > 0 ? reviews[reviewIdx % reviews.length] : null;
  const activeReviewKey = activeReview ? String(activeReview.id ?? reviewIdx) : "";
  const activeReviewName = String(activeReview?.stdName || "").trim();
  const ratingCount = activeReview ? Math.min(5, Math.max(1, Math.floor(Number(activeReview.rating || 5)))) : 5;

  return (
    <>
      {/* P18: Active Public Campaign Banner */}
      {data.active_campaigns && data.active_campaigns.length > 0 && (
        <section
          className="py-16 text-white"
          style={{ background: "linear-gradient(90deg, #1d4ed8 0%, #4338ca 60%, #be123c 100%)" }}
          data-testid="homepage-campaign-banner"
        >
          <div className="container">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-16">
              <div className="d-flex align-items-center gap-12 flex-wrap">
                <span className="badge bg-warning text-dark rounded-pill px-12 py-6 fw-bold">
                  {data.active_campaigns[0].badge}
                </span>
                <div>
                  <div className="fw-bold">{data.active_campaigns[0].headline}</div>
                  {data.active_campaigns[0].subtext && (
                    <div className="small opacity-90">{data.active_campaigns[0].subtext}</div>
                  )}
                </div>
              </div>
              <div className="d-flex align-items-center gap-16 flex-wrap">
                <div className="d-flex align-items-center gap-8 small">
                  <span className="opacity-90">{locale === "en" ? "Ends in:" : "অফার শেষ:"}</span>
                  <CampaignCountdown
                    endsAt={data.active_campaigns[0].ends_at}
                    serverNow={data.active_campaigns[0].server_now}
                  />
                </div>
                <Link
                  href="/courses"
                  className="d-inline-flex align-items-center justify-content-center rounded-pill fw-bold px-20 py-8 text-decoration-none"
                  style={{ backgroundColor: "#ffffff", color: "#1e3a8a", fontSize: 13.5 }}
                >
                  {locale === "en" ? "View Offer Courses" : "কোর্স দেখুন"}
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 1. Hero / Banner Section */}
      {hero && (
        <section className="banner py-80 position-relative overflow-hidden" data-section="hero">
          <img
            src="/frontend/v2/assets/images/shapes/shape2.png"
            alt=""
            className="shape two animation-scalation"
          />
          <div className="container">
            <div className="row gy-5 align-items-center">
              <div className="col-xl-6">
                <div className="banner-content pe-md-4">
                  <div className="flex-align gap-8 mb-16">
                    <span className="w-8 h-8 bg-main-600 rounded-circle"></span>
                    {locale === "en" ? (
                      <h5 className="text-main-600 mb-0">
                        Leading IT &amp; NSDA Training Institute in Noakhali
                      </h5>
                    ) : (
                      <h5
                        className="text-main-600 mb-0"
                        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(hero.subTitle) }}
                      />
                    )}
                  </div>
                  {locale === "en" ? (
                    <h1 className="display2 mb-24">
                      Start Your <span className="text-main-two-600">Career</span> with{" "}
                      <span className="text-main-600">Skill</span> &amp; Confidence
                    </h1>
                  ) : (
                    <h1
                      className="display2 mb-24"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(hero.title) }}
                    />
                  )}
                  {locale === "en" ? (
                    <div className="text-neutral-500 text-line-2 rich-content">
                      <p>
                        Practical computer training, freelancing skills, and government-recognized
                        NSDA &amp; BTEB certification at INNOVA Computers BD in Subarnachar, Noakhali.
                      </p>
                    </div>
                  ) : (
                    <div
                      className="text-neutral-500 text-line-2 rich-content"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(hero.details) }}
                    />
                  )}
                  <div className="buttons-wrapper flex-align flex-wrap gap-24 mt-40">
                    <Link
                      href={normalizeInternalHref(hero.btnLink, "/courses")}
                      className="btn btn-main rounded-pill flex-align gap-8"
                    >
                      {locale === "en" ? dict.common.browseCourse : String(hero.btnTxt || dict.common.browseCourse)}
                      <i className="ph-bold ph-arrow-up-right d-flex text-lg"></i>
                    </Link>
                    <Link
                      href={normalizeInternalHref(hero.btnLinkwo, "/seminars")}
                      className="btn btn-outline-main rounded-pill flex-align gap-8"
                    >
                      {locale === "en"
                        ? dict.common.joinFreeSeminar
                        : String(hero.btnTxtTwo || dict.common.joinFreeSeminar)}
                      <i className="ph-bold ph-arrow-up-right d-flex text-lg"></i>
                    </Link>
                  </div>
                </div>
              </div>
              <div className="col-xl-6">
                <div className="banner-thumb position-relative">
                  {Boolean(hero.image) && (
                    <img
                      src={assetUrl(String(hero.image))}
                      alt="INNOVA Computers BD Computer Lab in Subarnachar, Noakhali"
                      fetchPriority="high"
                      decoding="async"
                      className="banner-thumb__img rounded-12"
                    />
                  )}
                  <div className="banner-box one px-24 py-12 rounded-12 bg-white fw-medium box-shadow-lg d-inline-block">
                    <span
                      className="text-main-600"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(hero.enrolStdTxt) }}
                    />
                    {Array.isArray(hero.enrolled_students) && hero.enrolled_students.length > 0 && (
                      <div className="enrolled-students mt-12">
                        {(hero.enrolled_students as Array<Record<string, unknown>>).map((st, idx) =>
                          st.image ? (
                            <img
                              key={String(st.id || idx)}
                              src={assetUrl(String(st.image))}
                              alt=""
                              aria-hidden="true"
                              className="w-48 h-48 rounded-circle object-fit-cover"
                            />
                          ) : null
                        )}
                      </div>
                    )}
                  </div>
                  <div className="banner-box two px-24 py-12 rounded-12 bg-white fw-medium box-shadow-lg flex-align d-inline-flex gap-16">
                    <span className="banner-box__icon flex-shrink-0 w-48 h-48 bg-purple-400 text-white text-2xl flex-center rounded-circle">
                      <i className="ph ph-watch"></i>
                    </span>
                    <div>
                      <h6 className="mb-4">{String(hero.offerTxt || "")}</h6>
                      <span>{String(hero.oferTxtContent || "")}</span>
                    </div>
                  </div>
                  <div className="banner-box three px-24 py-12 rounded-12 bg-white fw-medium box-shadow-lg flex-align d-inline-flex gap-16">
                    <span className="banner-box__icon flex-shrink-0 w-48 h-48 bg-main-50 text-main-600 text-2xl flex-center rounded-circle">
                      <i className="ph ph-phone-call"></i>
                    </span>
                    <div>
                      <span>{String(hero.suprtText || "")}</span>
                      <a
                        href={`tel:${String(hero.suprtTextContent || "")}`}
                        className="mt-8 fw-medium text-xl d-block text-main-600 hover-text-main-500"
                      >
                        {String(hero.suprtTextContent || "")}
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 1b. Accreditations & Memberships Trust Bar */}
      {(data.cmsAbout === undefined || (data.courses || []).length > 0 || hero) && (
        <AccreditationsTrustBar items={data.accreditations} />
      )}

      {/* 2. Course Categories */}
      {categories.length > 0 && (
        <div className="brand mb-30" data-section="categories">
          <div className="container container--lg">
            <div className="brand-box py-30 px-16 bg-main-25 border border-neutral-30 rounded-16">
              <div className="brand-carousel-track">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/courses?category=${cat.id}`}
                    className="brand-slider__item card text-center text-decoration-none"
                  >
                    {cat.icon && (
                      <div className="mb-2 d-flex justify-content-center">
                        <img
                          src={assetUrl(cat.icon)}
                          alt={cat.CourseCategoris || ""}
                          style={{ height: 48, objectFit: "contain" }}
                        />
                      </div>
                    )}
                    <h3 className="text-center mt-2" style={{ fontSize: "16px" }}>
                      {cat.CourseCategoris}
                    </h3>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Popular Courses */}
      {(data.courses || []).length > 0 && (
        <section className="explore-course py-120 bg-main-25 position-relative z-1" data-section="courses">
          <img
            src="/frontend/v2/assets/images/shapes/shape2.png"
            alt=""
            className="shape six animation-scalation"
          />
          <div className="container">
            <div className="section-heading text-center style-flex gap-24">
              <div className="section-heading__inner text-start">
                <h2 className="mb-0">{locale === "en" ? "Popular Courses" : "জনপ্রিয় কোর্সসমূহ"}</h2>
              </div>
              <div className="section-heading__content">
                <p className="section-heading__desc text-start mt-0 text-line-2">
                  {locale === "en"
                    ? "Designed around the most in-demand IT skills locally and globally. Enroll in online or offline batches at your convenience."
                    : "দেশ ও দেশের বাইরে বর্তমানে যে স্কিলগুলোর চাহিদা সবচেয়ে বেশি, সেসব দিয়েই সাজানো হয়েছে আমাদের কোর্স লিস্ট। এখান থেকে আপনার সুবিধামত অনলাইন বা অফলাইন কোর্সে এনরোল করতে পারবেন যেকোনো সময়।"}
                </p>
                <Link
                  href="/courses"
                  className="item-hover__text flex-align gap-8 text-main-600 mt-24 hover-text-decoration-underline transition-1"
                >
                  {locale === "en" ? "See All Courses" : "সকল কোর্স দেখুন"}
                  <i className="ph ph-arrow-right"></i>
                </Link>
              </div>
            </div>

            <div className="nav-tab-wrapper bg-white p-12 mb-40">
              <ul
                className="nav nav-pills common-tab justify-content-lg-center flex-nowrap overflow-auto gap-10"
                style={{ scrollbarWidth: "none" }}
              >
                <li className="nav-item flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab("all")}
                    className={`nav-link rounded-pill bg-main-25 text-sm fw-medium text-neutral-500 flex-center gap-8 px-18 py-10 text-nowrap ${
                      activeTab === "all" ? "active" : ""
                    }`}
                  >
                    <i className="text-lg d-flex ph-bold ph-squares-four"></i>
                    {locale === "en" ? "All Courses" : "সকল কোর্স"}
                  </button>
                </li>
                {activeFeatureCategories.map((cat) => {
                  const tabKey = cat.tabId || String(cat.id);
                  return (
                    <li key={cat.id} className="nav-item flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveTab(tabKey)}
                        className={`nav-link rounded-pill bg-main-25 text-sm fw-medium text-neutral-500 flex-center gap-8 px-18 py-10 text-nowrap ${
                          activeTab === tabKey ? "active" : ""
                        }`}
                      >
                        <i className={`text-lg d-flex ph-bold ${cat.fontawesome || "ph-book"}`}></i>
                        {cat.CourseCategoris}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="row gy-4">
              {tabCourses.map((c) => (
                <CourseCard key={c.id} item={c} teachers={teachers} monthsLabel={dict.common.months} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Services */}
      {services.length > 0 && (
        <section className="service-section py-120 bg-white position-relative z-1" data-section="services">
          <img src="/frontend/v2/assets/images/shapes/shape2.png" alt="" className="shape one animation-scalation" />
          <div className="container">
            <div className="section-heading text-center">
              <h2 className="mb-24">{dict.home.ourServices}</h2>
              <p>{dict.home.ourServicesDesc}</p>
            </div>
            <div className="row gy-4">
              {services.map((s, idx) => (
                <div key={String(s.id || idx)} className="col-lg-4 col-md-6">
                  <div className="service-item bg-main-25 rounded-16 p-32 h-100 box-shadow-md text-center d-flex flex-column justify-content-between border border-neutral-30">
                    <div>
                      <div className="service-icon mb-24">
                        <span className="w-80 h-80 flex-center d-inline-flex bg-white text-main-600 text-40 rounded-circle">
                          <i className={String(s.icon || "ph ph-gear-six")}></i>
                        </span>
                      </div>
                      <h3 className="mb-16">
                        <Link href={servicePath(String(s.id), String(s.title || ""))} className="link text-neutral-800">
                          {String(s.title || s.name || "")}
                        </Link>
                      </h3>
                      <div
                        className="rich-content text-neutral-500 mb-16"
                        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(s.description) }}
                      />
                    </div>
                    <Link
                      href={servicePath(String(s.id), String(s.title || ""))}
                      className="text-main-600 fw-semibold small hover-text-decoration-underline"
                    >
                      {dict.common.readMore} <i className="ph ph-arrow-right"></i>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
            <div className="text-center mt-40">
              <Link href="/services" className="btn btn-main rounded-pill">
                {locale === "en" ? "View All Services" : "সকল সেবা দেখুন"}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 5. Products */}
      {products.length > 0 && (
        <section className="product-section py-120 bg-main-25 position-relative z-1" data-section="products">
          <div className="container">
            <div className="section-heading text-center">
              <h2 className="mb-24">{dict.home.ourProducts}</h2>
              <p>{dict.home.ourProductsDesc}</p>
            </div>
            <div className="row gy-4">
              {products.map((p, idx) => {
                const rawPrice =
                  p.price !== null && p.price !== undefined && p.price !== "" ? Number(p.price) : null;
                const rawDiscount =
                  p.discount_price !== null && p.discount_price !== undefined && p.discount_price !== ""
                    ? Number(p.discount_price)
                    : null;
                const price = rawPrice !== null && !Number.isNaN(rawPrice) ? rawPrice : null;
                const discountPrice = rawDiscount !== null && !Number.isNaN(rawDiscount) ? rawDiscount : null;
                const hasDiscount = price !== null && discountPrice !== null && discountPrice < price;

                return (
                  <div key={String(p.id || idx)} className="col-lg-4 col-md-6">
                    <div className="product-item bg-white rounded-16 p-32 h-100 box-shadow-md text-center border border-neutral-30 d-flex flex-column justify-content-between">
                      <div>
                        <div className="product-icon mb-24">
                          {p.image ? (
                            <img
                              src={assetUrl(String(p.image))}
                              alt={String(p.name || p.title || "")}
                              className="rounded-12 img-fluid mx-auto"
                              style={{ maxHeight: 120, objectFit: "contain" }}
                            />
                          ) : (
                            <span className="w-80 h-80 flex-center d-inline-flex bg-main-two-25 text-main-two-600 text-40 rounded-circle">
                              <i className={String(p.icon || "ph ph-package")}></i>
                            </span>
                          )}
                        </div>
                        <h3 className="mb-12">
                          <Link href={productPath(String(p.id), String(p.title || ""))} className="link text-neutral-800">
                            {String(p.name || p.title || "")}
                          </Link>
                        </h3>
                        {price !== null && (
                          <div className="mb-12 d-flex justify-content-center align-items-baseline gap-8">
                            {hasDiscount ? (
                              <>
                                <span className="fw-bold text-main-600 fs-5">
                                  ৳{discountPrice.toLocaleString("en-US")}
                                </span>
                                <span className="text-muted text-decoration-line-through small">
                                  ৳{price.toLocaleString("en-US")}
                                </span>
                              </>
                            ) : (
                              <span className="fw-bold text-main-600 fs-5">৳{price.toLocaleString("en-US")}</span>
                            )}
                          </div>
                        )}
                        <div
                          className="rich-content text-neutral-500 mb-16"
                          dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(p.description) }}
                        />
                      </div>
                      <Link
                        href={productPath(String(p.id), String(p.title || ""))}
                        className="text-main-600 fw-semibold small hover-text-decoration-underline"
                      >
                        {dict.common.readMore} <i className="ph ph-arrow-right"></i>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="text-center mt-40">
              <Link href="/products" className="btn btn-main rounded-pill">
                {locale === "en" ? "View All Products" : "সকল পণ্য দেখুন"}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 6. Concerns (CMS-driven) */}
      {concerns.length > 0 && (
        <section className="concern-section py-120 bg-white position-relative z-1" data-section="concerns">
          <div className="container">
            <div className="section-heading text-center">
              <h2 className="mb-24">{dict.home.ourConcerns}</h2>
              <p>{dict.home.ourConcernsDesc}</p>
            </div>
            <div className="row gy-4 justify-content-center">
              {concerns.map((c, idx) => {
                const isCompany = String(c.type || "value") === "company";
                const websiteUrl = String(c.website_url || "").trim();
                return (
                  <div key={String(c.id || idx)} className="col-lg-4 col-md-6">
                    <div className="bg-main-25 rounded-16 p-32 h-100 box-shadow-md text-center border border-neutral-30 d-flex flex-column justify-content-between">
                      <div>
                        <div className="mb-20">
                          <span className="w-72 h-72 flex-center d-inline-flex bg-white text-main-two-600 text-32 rounded-circle">
                            <i className={String(c.icon || (isCompany ? "ph-bold ph-briefcase" : "ph-bold ph-hand-heart"))}></i>
                          </span>
                        </div>
                        {isCompany && (
                          <span className="badge bg-main-600 text-white rounded-pill px-12 py-6 mb-12">
                            {locale === "en" ? "Sister Company" : "সহযোগী প্রতিষ্ঠান"}
                          </span>
                        )}
                        <h4 className="mb-12">{String(c.title || "")}</h4>
                        <div
                          className="rich-content text-neutral-500 small mb-0"
                          dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(c.description) }}
                        />
                      </div>
                      {isCompany && websiteUrl && (
                        <div className="mt-20">
                          <a
                            href={websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-outline-main btn-sm rounded-pill d-inline-flex align-items-center gap-6"
                          >
                            <i className="ph-bold ph-globe"></i>
                            {locale === "en" ? "Visit Site" : "ভিজিট সাইট"}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="text-center mt-40">
              <Link href="/concerns" className="btn btn-main rounded-pill">
                {locale === "en" ? "View All Concerns" : "সবগুলো দেখুন"}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 7. Workflow */}
      {workflows.length > 0 && (
        <section className="workflow-section py-120 bg-main-25 position-relative z-1" data-section="workflow">
          <img src="/frontend/v2/assets/images/shapes/shape2.png" alt="" className="shape one animation-scalation" />
          <div className="container">
            <div className="section-heading text-center">
              <h2 className="mb-24">{dict.home.ourWorkflow}</h2>
              <p>{dict.home.ourWorkflowDesc}</p>
            </div>
            <div className="row gy-4 justify-content-center">
              {workflows.map((w, idx) => (
                <div key={String(w.id || idx)} className="col-lg-3 col-md-6">
                  <div className="workflow-item bg-white rounded-16 p-32 h-100 box-shadow-md text-center position-relative">
                    <div className="step-badge position-absolute top-0 start-50 translate-middle">
                      <span className="w-40 h-40 flex-center d-inline-flex bg-main-600 text-white text-lg rounded-circle">
                        {String(w.step || idx + 1)}
                      </span>
                    </div>
                    <div className="workflow-icon mb-24 mt-16">
                      <span className="w-64 h-64 flex-center d-inline-flex bg-main-25 text-main-600 text-30 rounded-circle">
                        <i className={String(w.icon || "ph ph-flow-arrow")}></i>
                      </span>
                    </div>
                    <h4 className="mb-12">{String(w.title || "")}</h4>
                    <p className="text-neutral-500 text-sm mb-0">{String(w.description || "")}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="text-center mt-40">
              <Link href="/workflow" className="btn btn-main rounded-pill">
                {locale === "en" ? "View Details" : "বিস্তারিত দেখুন"}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Client Logos (renders ONLY when active clients exist) */}
      {clients.length > 0 && (
        <section className="client-section py-80 bg-white position-relative z-1" data-section="clients">
          <div className="container">
            <div className="section-heading text-center">
              <h2 className="mb-24">{dict.home.ourClients}</h2>
              <p>{dict.home.ourClientsDesc}</p>
            </div>
            <div className="row justify-content-center align-items-center">
              {clients.map((c, idx) => (
                <div
                  key={String(c.id || idx)}
                  className="col-lg-2 col-md-3 col-4 mb-4 d-flex flex-column align-items-center"
                >
                  <div className="client-logo mb-2">
                    {Boolean(c.logo || c.image) && (
                      <img
                        src={assetUrl(String(c.logo || c.image))}
                        alt={String(c.name || "")}
                        style={{ maxHeight: 80, maxWidth: 100, margin: "0 auto", display: "block" }}
                      />
                    )}
                  </div>
                  <div className="client-name text-center" style={{ fontSize: 14 }}>
                    {String(c.name || "")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Technologies (renders ONLY when active technologies exist) */}
      {technologies.length > 0 && (
        <section className="technology-section py-80 bg-main-25 position-relative z-1" data-section="technologies">
          <div className="container">
            <div className="section-heading text-center">
              <h2 className="mb-24">{dict.home.technologies}</h2>
            </div>
            <div className="row justify-content-center align-items-center">
              {technologies.map((t, idx) => (
                <div
                  key={String(t.id || idx)}
                  className="col-lg-1 col-md-2 col-3 mb-4 d-flex flex-column align-items-center"
                >
                  <div className="technology-logo mb-2">
                    {Boolean(t.icon || t.logo || t.image) && (
                      <img
                        src={assetUrl(String(t.icon || t.logo || t.image))}
                        alt={String(t.name || "")}
                        style={{ maxHeight: 60, maxWidth: 60, margin: "0 auto", display: "block" }}
                      />
                    )}
                  </div>
                  <div className="technology-name text-center" style={{ fontSize: 13 }}>
                    {String(t.name || "")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. About Section */}
      <section className="about py-120 position-relative z-1 mash-bg-main mash-bg-main-two" data-section="about">
        <img src="/frontend/v2/assets/images/shapes/shape2.png" alt="" className="shape one animation-scalation" />
        <img src="/frontend/v2/assets/images/shapes/shape6.png" alt="" className="shape four animation-scalation" />
        <div className="position-relative">
          <div className="container">
            <div className="row gy-xl-0 gy-5 flex-wrap-reverse align-items-center">
              <div className="col-xl-6">
                <div className="about-thumbs position-relative pe-lg-5">
                  <img
                    src="/frontend/v2/assets/images/shapes/shape7.png"
                    alt=""
                    className="shape seven animation-scalation"
                  />
                  <div className="offer-message px-24 py-12 rounded-12 bg-main-two-50 fw-medium flex-align d-inline-flex gap-16 border border-neutral-30 animation-upDown">
                    <span className="flex-shrink-0 w-48 h-48 bg-main-two-600 text-white text-2xl flex-center rounded-circle">
                      <i className="ph ph-watch"></i>
                    </span>
                    <div>
                      <h6 className="mb-4">20% OFF</h6>
                      <span className="text-neutral-500">For All Courses</span>
                    </div>
                  </div>
                  <div className="row gy-4">
                    <div className="col-sm-6">
                      <img src="/frontend/v2/assets/images/thumbs/about-img1.jpg" alt="INNOVA Computers BD computer lab training session in Noakhali" className="rounded-12 w-100" />
                    </div>
                    <div className="col-sm-6">
                      <div className="flex-align gap-24 mb-24">
                        <div className="bg-main-600 rounded-12 text-center py-24 px-2 w-50-percent">
                          <div className="h1 mb-0 text-white counter">6+</div>
                          <span className="text-white">
                            {locale === "en" ? "Years of Experience" : "বছরের অভিজ্ঞতা"}
                          </span>
                        </div>
                        <div className="bg-neutral-700 rounded-12 text-center py-24 px-2 w-50-percent">
                          <div className="h1 mb-0 text-white counter">5.2k</div>
                          <span className="text-white">
                            {locale === "en" ? "Successful Students" : "সফল শিক্ষার্থী"}
                          </span>
                        </div>
                      </div>
                      <img src="/frontend/v2/assets/images/thumbs/about-img2.jpg" alt="Students practicing practical IT skills at INNOVA Computers BD" className="rounded-12 w-100" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="col-xl-6">
                <div className="about-content">
                  <div className="mb-40">
                    <div className="flex-align gap-8 mb-16">
                      <span className="w-8 h-8 bg-main-600 rounded-circle"></span>
                      <h5 className="text-main-600 mb-0">{locale === "en" ? "About Innova" : "ইনোভা সম্পর্কে"}</h5>
                    </div>
                    <h2 className="mb-24">{locale === "en" ? "Your Destination for Success" : "আপনার সফলতার ঠিকানা"}</h2>
                    <p className="text-neutral-500 text-line-2">
                      {locale === "en"
                        ? "Welcome to Innova, where learning has no limits. Whether you are a student, professional, or lifelong learner, Innova supports your growth."
                        : "স্বাগতম ইনোভা-তে, যেখানে শিক্ষার কোনো সীমা নেই। আপনি যদি একজন শিক্ষার্থী, পেশাজীবী বা আজীবন শেখার আগ্রহী হন, ইনোভা সবসময় আপনাকে এগিয়ে যেতে সাহায্য করবে।"}
                    </p>
                  </div>
                  <div className="flex-align align-items-start gap-28 mb-32">
                    <span className="w-80 h-80 bg-main-25 border border-neutral-30 flex-center rounded-circle flex-shrink-0">
                      <img src="/frontend/v2/assets/images/icons/about-img1.png" alt="" />
                    </span>
                    <div className="flex-grow-1">
                      <h4 className="text-neutral-500 mb-12">{locale === "en" ? "Our Mission" : "আমাদের লক্ষ্য"}</h4>
                      <p className="text-neutral-500">
                        {locale === "en"
                          ? "Innova Computers BD aims to reduce unemployment and build skilled human resources through modern technology and quality training."
                          : "ইনোভা কম্পিউটার্স বিডি-এর লক্ষ্য হলো বেকারত্ব দূরীকরণ এবং দক্ষ মানবসম্পদ গড়ে তোলা। আধুনিক প্রযুক্তি ও মানসম্মত প্রশিক্ষণের মাধ্যমে শিক্ষার্থীদের ক্যারিয়ার গঠনে সহায়তা করা আমাদের মূল উদ্দেশ্য।"}
                      </p>
                    </div>
                  </div>
                  <div className="flex-align align-items-start gap-28 mb-0">
                    <span className="w-80 h-80 bg-main-25 border border-neutral-30 flex-center rounded-circle flex-shrink-0">
                      <img src="/frontend/v2/assets/images/icons/about-img2.png" alt="" />
                    </span>
                    <div className="flex-grow-1">
                      <h4 className="text-neutral-500 mb-12">{locale === "en" ? "Our Vision" : "আমাদের উদ্দেশ্য"}</h4>
                      <p className="text-neutral-500">
                        {locale === "en"
                          ? "Our vision is to nurture students' technical skills and creativity so they thrive as successful professionals and create employment opportunities."
                          : "ইনোভা কম্পিউটার্স বিডি-এর উদ্দেশ্য হলো শিক্ষার্থীদের প্রযুক্তিগত দক্ষতা ও সৃজনশীলতা বিকাশ করে তাদেরকে সফল পেশাজীবী হিসেবে প্রতিষ্ঠিত করা এবং কর্মসংস্থানের সুযোগ তৈরি করা।"}
                      </p>
                    </div>
                  </div>
                  <div className="flex-align flex-wrap gap-32 pt-40 border-top border-neutral-50 mt-40 border-dashed border-0">
                    <Link href="/about" className="btn btn-main rounded-pill flex-align gap-8">
                      {locale === "en" ? "Read More" : "আরও পড়ুন"}
                      <i className="ph-bold ph-arrow-up-right d-flex text-lg"></i>
                    </Link>
                    <div className="flex-align gap-20">
                      <img
                        src="/frontend/v2/assets/images/thumbs/ceo-img.png"
                        alt="Executive Director, INNOVA Computers BD"
                        className="w-52 h-52 rounded-circle object-fit-cover flex-shrink-0"
                      />
                      <div className="flex-grow-1">
                        <span className="mb-4 d-block">
                          <img src="/frontend/v2/assets/images/thumbs/signature.png" alt="Executive Director signature" />
                        </span>
                        <span className="text-sm d-block">
                          {locale === "en"
                            ? "Executive Director, Innova Computers BD."
                            : "নির্বাহী পরিচালক, ইনোভা কম্পিউটার্স বিডি।"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Mentors / Course Instructors */}
      {teachers.length > 0 && (
        <section className="instructor py-120 bg-main-25 position-relative z-1" data-section="mentors">
          <img src="/frontend/v2/assets/images/shapes/shape2.png" alt="" className="shape one animation-scalation" />
          <img src="/frontend/v2/assets/images/shapes/shape6.png" alt="" className="shape six animation-scalation" />
          <div className="container">
            <div className="section-heading text-center">
              <h2 className="mb-24">{locale === "en" ? "Course Instructors" : "কোর্স ইনস্ট্রাকটররা"}</h2>
              <p>
                {locale === "en"
                  ? "Join us on this journey of discovery, growth, and transformation. Together, let's build a bright future."
                  : "আমাদের সাথে এই আবিষ্কার, বৃদ্ধি এবং রূপান্তরের যাত্রায় যোগ দিন। একসাথে, চলুন একটি উজ্জ্বল ভবিষ্যৎ গড়ে তুলি।"}
              </p>
            </div>
            <div className="row gy-4">
              {teachers.slice(0, 8).map((t, idx) => (
                <div key={String(t.id || idx)} className="col-lg-3 col-sm-6">
                  <div className="instructor-item scale-hover-item bg-white rounded-16 p-12 h-100 border border-neutral-30">
                    <div className="rounded-12 overflow-hidden position-relative bg-dark-yellow">
                      <Link href={instructorPath(String(t.id), String(t.name || ""))} className="w-100 h-100 d-flex align-items-end">
                        {Boolean(t.image) && (
                          <img
                            src={assetUrl(String(t.image))}
                            alt={String(t.name || "")}
                            className="scale-hover-item__img rounded-12 cover-img transition-2"
                          />
                        )}
                      </Link>
                    </div>
                    <div className="p-24 position-relative">
                      <h4 className="mb-24 pb-24 border-bottom border-neutral-50 border-dashed border-0">
                        <Link href={instructorPath(String(t.id), String(t.name || ""))} className="link text-line-2">
                          {String(t.name || "")}
                        </Link>
                      </h4>
                      <div className="flex-between gap-8 flex-wrap mb-16">
                        <div className="flex-align gap-8">
                          <span className="text-neutral-700 text-2xl d-flex">
                            <i className="ph-bold ph-lightbulb"></i>
                          </span>
                          <span className="text-neutral-700 text-lg fw-medium">
                            {String(t.subject || t.designation || "")}
                          </span>
                        </div>
                        <div className="flex-align gap-8">
                          <span className="text-neutral-700 text-2xl d-flex">
                            <i className="ph-bold ph-watch"></i>
                          </span>
                          <span className="text-neutral-700 text-lg fw-medium">{String(t.ComCourse || "")}</span>
                        </div>
                      </div>
                      <div className="flex-between gap-8 flex-wrap">
                        <div className="flex-align gap-8">
                          <span className="text-neutral-700 text-2xl d-flex">
                            <i className="ph-bold ph-users"></i>
                          </span>
                          <span className="text-neutral-700 text-lg fw-medium">
                            {String(t.nStd || 0)} {locale === "en" ? "Students" : "শিক্ষার্থী"}
                          </span>
                        </div>
                        <div className="flex-align gap-4">
                          <span className="text-2xl fw-medium text-warning-600 d-flex">
                            <i className="ph-fill ph-star"></i>
                          </span>
                          <span className="text-lg text-neutral-700">
                            {String(t.rating || "5.0")}{" "}
                            <span className="text-neutral-100">({String(t.review || 0)})</span>
                          </span>
                        </div>
                      </div>
                      <div className="pt-24 border-top border-neutral-50 mt-28 border-dashed border-0">
                        <Link
                          href={instructorPath(String(t.id), String(t.name || ""))}
                          className="flex-align gap-8 text-main-600 hover-text-decoration-underline transition-1 fw-semibold"
                        >
                          {locale === "en" ? "View Profile" : "প্রোফাইল দেখুন"} <i className="ph ph-arrow-right"></i>
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="text-center mt-40">
              <Link href="/instructors" className="btn btn-main rounded-pill">
                {locale === "en" ? "View All Instructors" : "সকল ইনস্ট্রাকটর দেখুন"}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 10. Why Choose Us & 11. Stats / Counters from cmsAbout */}
      {cmsAbout.slice(0, 1).map((item, idx) => (
        <div key={String(item.id || idx)}>
          <section
            className="choose-us pt-120 position-relative z-1 mash-bg-main mash-bg-main-two"
            data-section="why-choose"
          >
            <img src="/frontend/v2/assets/images/shapes/shape2.png" alt="" className="shape one animation-scalation" />
            <img src="/frontend/v2/assets/images/shapes/shape2.png" alt="" className="shape six animation-scalation" />
            <div className="container">
              <div className="row gy-4">
                <div className="col-xl-6">
                  <div className="choose-us__content">
                    <div className="mb-40">
                      <div className="flex-align gap-8 mb-16">
                        <span className="w-8 h-8 bg-main-600 rounded-circle"></span>
                        <h5 className="text-main-600 mb-0">{String(item.shortTitle || "")}</h5>
                      </div>
                      <h2 className="mb-24">{String(item.LongTitle || "")}</h2>
                      <div
                        className="rich-content text-neutral-500"
                        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(item.shortdetail) }}
                      />
                    </div>
                    <ul>
                      {[item.info1, item.info2, item.info3].filter(Boolean).map((info, i) => (
                        <li key={i} className="flex-align gap-12 mb-16">
                          <span className="flex-shrink-0 text-xl text-main-600 d-flex">
                            <i className="ph-bold ph-checks"></i>
                          </span>
                          <span className="flex-grow-1 text-neutral-500">{String(info)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-24 border-top border-neutral-50 mt-28 border-dashed border-0">
                      <Link
                        href={normalizeInternalHref(item.btnLink, "/courses")}
                        className="btn btn-main rounded-pill flex-align d-inline-flex gap-8"
                      >
                        {locale === "en" ? "Learn More" : String(item.btnTxt || "বিস্তারিত")}
                        <i className="ph-bold ph-arrow-up-right d-flex text-lg"></i>
                      </Link>
                    </div>
                  </div>
                </div>
                <div className="col-xl-6">
                  <div className="choose-us__thumbs position-relative">
                    {/* Unbacked aggregate review & 5k+ enrollment claims removed (use verified DB counters below) */}
                    {Array.isArray(item.enrolled_students) && item.enrolled_students.length > 0 && (
                      <div className="banner-box one style-two px-24 py-12 rounded-12 bg-white fw-medium box-shadow-lg d-inline-block">
                        <span className="text-main-600">
                          {locale === "en" ? "Active Learners" : "সক্রিয় শিক্ষার্থী"}
                        </span>
                        <div className="enrolled-students mt-12">
                          {(item.enrolled_students as Array<Record<string, unknown>>).map((st, sIdx) =>
                            st.image ? (
                              <img
                                key={String(st.id || sIdx)}
                                src={assetUrl(String(st.image))}
                                alt=""
                                aria-hidden="true"
                                className="w-48 h-48 rounded-circle object-fit-cover"
                              />
                            ) : null
                          )}
                        </div>
                      </div>
                    )}
                    <div className="text-end">
                      <div className="d-sm-inline-block d-block position-relative">
                        {Boolean(item.bgimg1) && (
                          <img src={assetUrl(String(item.bgimg1))} alt="" className="choose-us__img rounded-12" />
                        )}
                        <span className="shadow-main-two w-80 h-80 flex-center bg-main-two-600 rounded-circle position-absolute inset-block-start-0 inset-inline-start-0 mt-40 ms--40 animation-upDown">
                          <img src="/frontend/v2/assets/images/icons/book.png" alt="" />
                        </span>
                      </div>
                    </div>
                    {Boolean(item.bgimg2) && (
                      <div className="animation-video">
                        <img
                          src={assetUrl(String(item.bgimg2))}
                          alt=""
                          className="border border-white rounded-circle border-3"
                        />
                        <a
                          href={String(item.video || "#")}
                          className="play-button w-48 h-48 flex-center bg-main-600 text-white rounded-circle text-xl position-absolute top-50 start-50 translate-middle"
                        >
                          <i className="ph-fill ph-play"></i>
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="counter py-120" data-section="stats">
            <div className="container">
              <div className="row gy-4">
                <div className="col-xl-3 col-sm-6 col-xs-6">
                  <div className="counter-item animation-item h-100 text-center px-16 py-32 rounded-12 bg-main-25 border border-neutral-30">
                    <span className="w-80 h-80 flex-center d-inline-flex bg-white text-main-600 text-40 rounded-circle box-shadow-md mb-24">
                      <i className="ph ph-users"></i>
                    </span>
                    <h2 className="display-four mb-16 text-neutral-700 counter">
                      {String(item.successTraing || "")}
                    </h2>
                    <span className="text-neutral-500 text-lg">
                      {locale === "en" ? "Successfully Trained" : "সাকসেসফুল ট্রেইন্ড"}
                    </span>
                  </div>
                </div>
                <div className="col-xl-3 col-sm-6 col-xs-6">
                  <div className="counter-item animation-item h-100 text-center px-16 py-32 rounded-12 bg-main-two-25 border border-neutral-30">
                    <span className="w-80 h-80 flex-center d-inline-flex bg-white text-main-two-600 text-40 rounded-circle box-shadow-md mb-24">
                      <i className="ph ph-video-camera"></i>
                    </span>
                    <h2 className="display-four mb-16 text-neutral-700 counter">
                      {String(item.completeCourse || "")}
                    </h2>
                    <span className="text-neutral-500 text-lg">
                      {locale === "en" ? "Courses Completed" : "কোর্স কমপ্লিট"}
                    </span>
                  </div>
                </div>
                <div className="col-xl-3 col-sm-6 col-xs-6">
                  <div className="counter-item animation-item h-100 text-center px-16 py-32 rounded-12 bg-main-25 border border-neutral-30">
                    <span className="w-80 h-80 flex-center d-inline-flex bg-white text-main-600 text-40 rounded-circle box-shadow-md mb-24">
                      <i className="ph ph-thumbs-up"></i>
                    </span>
                    <h2 className="display-four mb-16 text-neutral-700 counter">
                      {String(item.satisfaction || "")}
                    </h2>
                    <span className="text-neutral-500 text-lg">
                      {locale === "en" ? "Satisfaction Rate" : "স্যাটিসফেকশন রেট"}
                    </span>
                  </div>
                </div>
                <div className="col-xl-3 col-sm-6 col-xs-6">
                  <div className="counter-item animation-item h-100 text-center px-16 py-32 rounded-12 bg-main-two-25 border border-neutral-30">
                    <span className="w-80 h-80 flex-center d-inline-flex bg-white text-main-two-600 text-40 rounded-circle box-shadow-md mb-24">
                      <i className="ph ph-users-three"></i>
                    </span>
                    <h2 className="display-four mb-16 text-neutral-700 counter">
                      {String(item.stdComunity || "")}
                    </h2>
                    <span className="text-neutral-500 text-lg">
                      {locale === "en" ? "Student Community" : "স্টুডেন্ট কমিউনিটি"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      ))}

      {/* 12. Testimonials (Fix #13: decorative avatar with initials fallback, never duplicates name) */}
      {reviews.length > 0 && activeReview && (
        <section className="testimonials py-120 position-relative z-1 bg-white" data-section="testimonials">
          <img src="/frontend/v2/assets/images/shapes/shape2.png" alt="" className="shape six animation-scalation" />
          <img src="/frontend/v2/assets/images/shapes/shape3.png" alt="" className="shape four animation-rotation" />
          <div className="container">
            <div className="row gy-5">
              <div className="col-lg-6">
                <div className="testimonials__thumbs-slider pe-lg-5 me-xxl-5">
                  <div className="testimonials__thumbs">
                    <img src="/frontend/v2/assets/images/thumbs/review-1.jpg" alt="Student Review" />
                  </div>
                </div>
              </div>
              <div className="col-lg-6">
                <div className="testimonials__content">
                  <div className="section-heading style-left">
                    <div className="flex-align gap-8 mb-16">
                      <span className="w-8 h-8 bg-main-600 rounded-circle"></span>
                      <h5 className="text-main-600 mb-0">
                        {locale === "en" ? "Student Reviews" : "আমাদের শিক্ষার্থীদের রিভিউ"}
                      </h5>
                    </div>
                    <h2 className="mb-24">
                      {locale === "en"
                        ? "Testimonials from Satisfied Innova Students"
                        : "ইনোভা প্ল্যাটফর্মের স্যাটিসফাইড শিক্ষার্থীদের সাক্ষাৎকার"}
                    </h2>
                    <p className="text-neutral-500 text-line-2">
                      {locale === "en"
                        ? "Over 10,000+ students have already trained on the Innova platform"
                        : "ইতোমধ্যে ১০,০০০+ শিক্ষার্থী ইনোভা প্ল্যাটফর্মে প্রশিক্ষণ নিয়েছে"}
                    </p>
                  </div>
                  <div className="testimonials-item">
                    <ul className="flex-align gap-8 mb-16">
                      {Array.from({ length: ratingCount }).map((_, i) => (
                        <li key={i} className="text-warning-600 text-xl d-flex">
                          <i className="ph-fill ph-star"></i>
                        </li>
                      ))}
                    </ul>
                    <p className="text-neutral-700">&ldquo;{String(activeReview.msg || "")}&rdquo;</p>
                    <div className="d-flex align-items-center gap-12 mt-40 mb-8">
                      {Boolean(activeReview.image) && !brokenReviewAvatars[activeReviewKey] ? (
                        <img
                          src={assetUrl(String(activeReview.image))}
                          alt=""
                          aria-hidden="true"
                          onError={() =>
                            setBrokenReviewAvatars((prev) => ({ ...prev, [activeReviewKey]: true }))
                          }
                          className="w-48 h-48 rounded-circle object-fit-cover flex-shrink-0"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="w-48 h-48 rounded-circle bg-main-600 text-white fw-semibold d-inline-flex align-items-center justify-content-center flex-shrink-0"
                        >
                          {getInitials(activeReviewName)}
                        </span>
                      )}
                      <div>
                        <h4 className="mb-4" data-testid="testimonial-student-name">
                          {activeReviewName}
                        </h4>
                        <span className="text-neutral-700">{String(activeReview.course || "")}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex-align gap-16 mt-40">
                    <button
                      type="button"
                      aria-label="Previous testimonial"
                      onClick={() => setReviewIdx((i) => (i - 1 + reviews.length) % reviews.length)}
                      className="slick-prev slick-arrow flex-center rounded-circle border border-gray-100 hover-border-main-600 text-xl hover-bg-main-600 hover-text-white transition-1 w-48 h-48"
                    >
                      <i className="ph ph-caret-left"></i>
                    </button>
                    <button
                      type="button"
                      aria-label="Next testimonial"
                      onClick={() => setReviewIdx((i) => (i + 1) % reviews.length)}
                      className="slick-next slick-arrow flex-center rounded-circle border border-gray-100 hover-border-main-600 text-xl hover-bg-main-600 hover-text-white transition-1 w-48 h-48"
                    >
                      <i className="ph ph-caret-right"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 13. Latest Articles / Blogs */}
      {blogs.length > 0 && (
        <section
          className="blog py-120 bg-main-25 mash-bg-main mash-bg-main-two position-relative"
          data-section="blogs"
        >
          <img src="/frontend/v2/assets/images/shapes/shape2.png" alt="" className="shape two animation-scalation" />
          <img src="/frontend/v2/assets/images/shapes/shape6.png" alt="" className="shape four animation-scalation" />
          <div className="container">
            <div className="section-heading text-center">
              <h2 className="mb-24">{locale === "en" ? "Latest Articles" : "সাম্প্রতিক প্রবন্ধ"}</h2>
              <p>
                {locale === "en"
                  ? "Explore our latest insights, guides, and expert opinions on education, technology, and career growth."
                  : "শিক্ষা, প্রযুক্তি এবং ব্যক্তিগত উন্নয়ন নিয়ে আমাদের সর্বশেষ ধারণা, নির্দেশিকা এবং বিশেষজ্ঞ মতামত সম্পর্কে জানুন। দ্রুত পরিবর্তনশীল ডিজিটাল বিশ্বে এগিয়ে থাকার জন্য মূল্যবান তথ্য খুঁজে নিন।"}
              </p>
            </div>
            <div className="row gy-4">
              {blogs.slice(0, 3).map((b, idx) => {
                const { day, month, year } = formatDhakaDateParts(
                  b.post_date_dhaka || b.postDate || b.created_at
                );
                return (
                  <div key={String(b.id || idx)} className="col-lg-4 col-sm-6">
                    <div className="blog-item scale-hover-item bg-white rounded-16 p-12 h-100 border border-neutral-30">
                      <div className="rounded-12 overflow-hidden position-relative">
                        <Link href={blogPath(String(b.id), String(b.heading || b.title || ""))} className="w-100 h-100">
                          {Boolean(b.image) && (
                            <img
                              src={assetUrl(String(b.image))}
                              alt={String(b.heading || "")}
                              className="scale-hover-item__img rounded-12 cover-img transition-2"
                            />
                          )}
                        </Link>
                      </div>
                      <div className="p-24 pt-32">
                        {Boolean((b.blog_category as Record<string, unknown> | undefined)?.categoryName) && (
                          <span className="px-20 py-8 bg-main-two-600 rounded-8 text-white fw-medium mb-20 d-inline-block">
                            {String((b.blog_category as Record<string, unknown>).categoryName)}
                          </span>
                        )}
                        <h4 className="mb-28">
                          <Link href={blogPath(String(b.id), String(b.heading || b.title || ""))} className="link text-line-2">
                            {String(b.heading || b.title || "")}
                          </Link>
                        </h4>
                        <div className="flex-align gap-14 flex-wrap my-20">
                          <div className="flex-align gap-8">
                            <span className="text-neutral-500 text-2xl d-flex">
                              <i className="ph ph-user-circle"></i>
                            </span>
                            <span className="text-neutral-500 text-lg">
                              {String(b.writerName || "Admin").slice(0, 10)}
                            </span>
                          </div>
                          <span className="w-8 h-8 bg-neutral-100 rounded-circle"></span>
                          <div className="flex-align gap-8">
                            <span className="text-neutral-500 text-2xl d-flex">
                              <i className="ph ph-calendar-dot"></i>
                            </span>
                            <span className="text-neutral-500 text-lg">{`${day} ${month}, ${year}`}</span>
                          </div>
                        </div>
                        {Boolean(b.summary) && <p className="text-neutral-500 text-line-2">{String(b.summary)}</p>}
                        <div className="pt-24 border-top border-neutral-50 mt-28 border-dashed border-0">
                          <Link
                            href={blogPath(String(b.id), String(b.heading || b.title || ""))}
                            className="flex-align gap-8 text-main-600 hover-text-decoration-underline transition-1 fw-semibold"
                          >
                            {dict.common.readMore} <i className="ph ph-arrow-right"></i>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="text-center mt-40">
              <Link href="/blogs" className="btn btn-main rounded-pill">
                {locale === "en" ? "View All Blogs" : "সকল ব্লগ দেখুন"}
              </Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
