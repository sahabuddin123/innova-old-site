"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import PageBanner from "@/components/PageBanner";
import type { RawCategory, RawCourse } from "@/components/HomeClient";
import { assetUrl } from "@/lib/api";
import { COURSE_THUMB_FALLBACK } from "@/lib/dateFormat";
import { hasRichTextContent, sanitizeRichHtml } from "@/lib/sanitizeHtml";
import { useLanguage } from "@/i18n/LanguageProvider";
import { coursePath } from "@/lib/slug";

interface SuccessStoryClientProps {
  initialCategories: RawCategory[];
  initialCourses: RawCourse[];
  initialStories: Array<Record<string, unknown>>;
}

export default function SuccessStoryClient({
  initialCategories,
  initialCourses,
  initialStories,
}: SuccessStoryClientProps) {
  const { locale, dict } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);

  const activeCategories = useMemo(
    () =>
      initialCategories.filter((cat) =>
        initialCourses.some((c) => Number(c.category_id) === Number(cat.id))
      ),
    [initialCategories, initialCourses]
  );

  const visibleCourses = useMemo(() => {
    const list =
      selectedCategory === null
        ? initialCourses
        : initialCourses.filter((c) => Number(c.category_id) === Number(selectedCategory));
    return list.slice(0, 9);
  }, [initialCourses, selectedCategory]);

  return (
    <>
      <PageBanner
        title="সাফল্যের গল্প"
        titleEn="Success Stories"
        breadcrumb="সাফল্যের গল্প"
        breadcrumbEn="Success Story"
      />

      {/* Course Category Tabs + Course Cards above Stories (D4 live parity) */}
      {initialCourses.length > 0 && (
        <section className="explore-course py-120 bg-main-25 position-relative z-1" data-section="success-courses">
          <div className="container">
            <div className="section-heading text-center mb-40">
              <h2 className="mb-16">
                {locale === "en" ? "Career-Oriented Courses" : "ক্যারিয়ার গড়ার জনপ্রিয় কোর্সসমূহ"}
              </h2>
              <p className="text-neutral-500">
                {locale === "en"
                  ? "Browse our courses by category and start your own success journey."
                  : "আপনার পছন্দের ক্যাটাগরি বেছে নিন এবং আমাদের দক্ষ মেন্টরদের সাথে শুরু করুন আপনার সাফল্যের যাত্রা।"}
              </p>
            </div>

            {activeCategories.length > 0 && (
              <div className="nav-tab-wrapper bg-white p-12 mb-40 rounded-16">
                <ul className="nav nav-pills common-tab justify-content-lg-center flex-nowrap overflow-auto gap-10">
                  <li className="nav-item flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory(null)}
                      className={`nav-link rounded-pill bg-main-25 text-sm fw-medium text-neutral-500 flex-center gap-8 px-18 py-10 text-nowrap ${
                        selectedCategory === null ? "active" : ""
                      }`}
                    >
                      <i className="ph-bold ph-squares-four"></i>
                      {locale === "en" ? "All Courses" : "সকল কোর্স"}
                    </button>
                  </li>
                  {activeCategories.map((cat) => (
                    <li key={cat.id} className="nav-item flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`nav-link rounded-pill bg-main-25 text-sm fw-medium text-neutral-500 flex-center gap-8 px-18 py-10 text-nowrap ${
                          selectedCategory === cat.id ? "active" : ""
                        }`}
                      >
                        <i className={`ph-bold ${cat.fontawesome || "ph-book"}`}></i>
                        {cat.CourseCategoris}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="row gy-4">
              {visibleCourses.map((item) => {
                const fee = Number(item.coursefee || 0);
                const discount = item.Discount ? Number(item.Discount) : 0;
                const ratingText = String(item.Rating ?? "").trim();
                const reviewText = String(item.TotalReview ?? "").trim();
                return (
                  <div key={item.id} className="col-lg-4 col-sm-6">
                    <div className="course-item bg-white rounded-16 p-12 h-100 box-shadow-md">
                      <div className="course-item__thumb rounded-12 overflow-hidden position-relative">
                        <Link href={coursePath(item.id, item.name)} className="w-100 h-100">
                          <img
                            src={item.image ? assetUrl(item.image) : COURSE_THUMB_FALLBACK}
                            alt={item.name || "Course"}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = COURSE_THUMB_FALLBACK;
                            }}
                            className="course-item__img rounded-12 cover-img transition-2"
                          />
                        </Link>
                        <div className="flex-align gap-8 bg-main-600 rounded-pill px-20 py-10 text-white position-absolute inset-block-start-0 inset-inline-start-0 mt-16 ms-16 z-1">
                          <i className="ph ph-clock"></i>
                          <span className="text-sm fw-medium">
                            {item.courseduration} {dict.common.months}
                          </span>
                        </div>
                      </div>
                      <div className="course-item__content">
                        <div>
                          <h4 className="mb-16">
                            <Link href={coursePath(item.id, item.name)} className="link text-line-2">
                              {item.name}
                            </Link>
                          </h4>
                          <div className="flex-between gap-8 flex-wrap mb-12">
                            <span className="text-neutral-700 text-sm fw-medium">
                              <i className="ph-bold ph-video-camera me-1"></i>
                              {item.totalmoduls} {dict.common.modules}
                            </span>
                            {/* Unbacked per-course rating strings hidden */}
                          </div>
                        </div>
                        <div className="flex-between gap-8 pt-16 border-top border-neutral-50 mt-16 border-dashed border-0">
                          <h5 className="mb-0 text-main-two-600">
                            {discount > 0 ? (
                              <>
                                <del>৳{fee}</del>&nbsp;৳{fee - discount}
                              </>
                            ) : (
                              <>৳{fee}</>
                            )}
                          </h5>
                          <Link
                            href={`/${item.id}/admission`}
                            className="flex-align gap-6 text-main-600 hover-text-decoration-underline fw-semibold text-sm"
                          >
                            {locale === "en" ? "Enroll Now" : "এনরোল করুন"}
                            <i className="ph ph-arrow-right"></i>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="text-center mt-40">
              <Link href="/courses" className="btn btn-outline-main rounded-pill">
                {locale === "en" ? "View All Courses" : "সকল কোর্স দেখুন"}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Success Stories */}
      <section className="instructor py-120 position-relative z-1 bg-white" data-section="success-stories">
        <img src="/frontend/v2/assets/images/shapes/shape2.png" alt="" className="shape one animation-scalation" />
        <img src="/frontend/v2/assets/images/shapes/shape6.png" alt="" className="shape six animation-scalation" />
        <div className="container">
          <div className="section-heading text-center">
            <h2 className="mb-24">{locale === "en" ? "Success Stories" : "সাফল্যের গল্প"}</h2>
            <p>
              {locale === "en"
                ? "Our students' success inspires our 5+ year journey. Under the guidance of experienced mentors, thousands have built successful IT and freelancing careers with Innova Computers BD."
                : "শিক্ষার্থীদের সাফল্য আমাদের ৫ বছরের পথচলার অনুপ্রেরণা। ইনোভা কম্পিউটার্স বিডি জন্মলগ্ন থেকে এখন পর্যন্ত আমরা আমাদের অগ্রযাত্রার সঙ্গী হয়েছেন কয়েক হাজার মানুষ। দক্ষ মেন্টরদের অভিজ্ঞ গাইডলাইনে আমরা পেয়েছি অজস্র সফল মুখ।"}
            </p>
          </div>
          <div className="row gy-4">
            {initialStories.map((item, idx) => (
              <div key={String(item.id || idx)} className="col-lg-4 col-sm-6">
                <div className="instructor-item scale-hover-item bg-white rounded-16 p-12 h-100 border border-neutral-30">
                  <div className="animation-video position-relative" style={{ position: "static" }}>
                    {Boolean(item.image) && (
                      <img
                        src={assetUrl(String(item.image))}
                        alt={String(item.name || "Success Story")}
                        className="border border-white border-3 w-100 rounded-12"
                      />
                    )}
                    {Boolean(item.video) && (
                      <a
                        href={String(item.video)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Watch video"
                        className="play-button w-48 h-48 flex-center bg-main-600 text-white rounded-circle text-xl position-absolute top-50 start-50 translate-middle"
                      >
                        <i className="ph-fill ph-play"></i>
                      </a>
                    )}
                  </div>
                  {hasRichTextContent(item.msg) && (
                    <div
                      className="rich-content text-neutral-600 mt-12 p-8"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(item.msg) }}
                    />
                  )}
                </div>
              </div>
            ))}
            {initialStories.length === 0 && (
              <p className="text-center text-neutral-500">
                {locale === "en" ? "No success stories found." : "কোনো সাফল্যের গল্প পাওয়া যায়নি।"}
              </p>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
