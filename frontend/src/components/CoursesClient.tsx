"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import PageBanner from "@/components/PageBanner";
import type { RawCategory, RawCourse } from "@/components/HomeClient";
import { apiFetch, assetUrl } from "@/lib/api";
import { COURSE_THUMB_FALLBACK } from "@/lib/dateFormat";
import { useLanguage } from "@/i18n/LanguageProvider";
import CampaignCountdown from "@/components/CampaignCountdown";
import { coursePath } from "@/lib/slug";

interface CoursesClientProps {
  initialCourses: RawCourse[];
  initialCategories: RawCategory[];
  initialCategoryId: number | null;
}

export default function CoursesClient({
  initialCourses,
  initialCategories,
  initialCategoryId,
}: CoursesClientProps) {
  const router = useRouter();
  const { locale, dict } = useLanguage();
  const [allCourses, setAllCourses] = useState<RawCourse[]>(initialCourses);
  const [categories, setCategories] = useState<RawCategory[]>(initialCategories);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(initialCategoryId);
  const [sortBy, setSortBy] = useState("newest");
  const [loading, setLoading] = useState(initialCourses.length === 0);

  // Keep selectedCategory synced if the user navigates via Navbar Browse Course dropdown
  useEffect(() => {
    setSelectedCategory(initialCategoryId);
  }, [initialCategoryId]);

  useEffect(() => {
    if (initialCourses.length > 0 && initialCategories.length > 0) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([
      apiFetch<RawCategory[]>("/course-categories"),
      apiFetch<RawCourse[]>("/courses?per_page=200"),
    ])
      .then(([catRes, courseRes]) => {
        if (!active) return;
        setCategories(Array.isArray(catRes.data) ? catRes.data : []);
        setAllCourses(Array.isArray(courseRes.data) ? courseRes.data : []);
      })
      .catch(() => {
        if (active) setAllCourses([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialCourses.length, initialCategories.length]);

  const filteredCourses = useMemo(() => {
    if (selectedCategory === null) return allCourses;
    return allCourses.filter((c) => Number(c.category_id) === Number(selectedCategory));
  }, [allCourses, selectedCategory]);

  const sortedCourses = useMemo(() => {
    return [...filteredCourses].sort((a, b) => {
      if (sortBy === "popular") return Number(b.Rating || 0) - Number(a.Rating || 0);
      if (sortBy === "trending") return Number(b.TotalReview || 0) - Number(a.TotalReview || 0);
      return b.id - a.id;
    });
  }, [filteredCourses, sortBy]);

  function handleSelectCategory(catId: number | null) {
    setSelectedCategory(catId);
    router.replace(catId ? `/courses?category=${catId}` : "/courses", { scroll: false });
  }

  const totalCount = allCourses.length;
  const shownCount = sortedCourses.length;

  return (
    <>
      <PageBanner title="কোর্স সমূহ" titleEn="All Courses" breadcrumb="কোর্স" breadcrumbEn="Courses" />
      <div className="blog-page-section py-120">
        <div className="container">
          <div className="flex-between gap-16 flex-wrap mb-40">
            <span className="text-neutral-500" data-testid="courses-result-count">
              {loading
                ? locale === "en"
                  ? "Loading courses..."
                  : "কোর্স লোড হচ্ছে..."
                : locale === "en"
                ? `Showing ${shownCount} of ${totalCount} Results`
                : `মোট ${totalCount}টি কোর্সের মধ্যে ${shownCount}টি দেখাচ্ছে`}
            </span>
            <div className="flex-align gap-16">
              <div className="flex-align gap-8">
                <span className="text-neutral-500 flex-shrink-0">
                  {locale === "en" ? "Sort By :" : "সাজান :"}
                </span>
                <select
                  aria-label={locale === "en" ? "Sort courses" : "কোর্স সাজান"}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="form-select ps-20 pe-28 py-8 fw-medium rounded-pill bg-main-25 border border-neutral-30 text-neutral-700"
                >
                  <option value="newest">{locale === "en" ? "Newest" : "সর্বশেষ"}</option>
                  <option value="trending">{locale === "en" ? "Trending" : "ট্রেন্ডিং"}</option>
                  <option value="popular">{locale === "en" ? "Popular" : "জনপ্রিয়"}</option>
                </select>
              </div>
            </div>
          </div>

          {categories.length > 0 && (
            <div className="nav-tab-wrapper bg-main-25 p-12 p-sm-16 mb-32 mb-md-40 rounded-16">
              <ul className="nav nav-pills common-tab flex-nowrap overflow-auto gap-10">
                <li className="nav-item flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(null)}
                    className={`nav-link rounded-pill bg-white text-sm fw-medium text-neutral-500 flex-center gap-8 px-16 py-10 text-nowrap ${
                      selectedCategory === null ? "active" : ""
                    }`}
                  >
                    <i className="ph-bold ph-squares-four"></i> {locale === "en" ? "All Courses" : "সকল কোর্স"}
                  </button>
                </li>
                {categories.map((cat) => (
                  <li key={cat.id} className="nav-item flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSelectCategory(cat.id)}
                      className={`nav-link rounded-pill bg-white text-sm fw-medium text-neutral-500 flex-center gap-8 px-16 py-10 text-nowrap ${
                        selectedCategory === cat.id ? "active" : ""
                      }`}
                    >
                      {cat.CourseCategoris}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {loading ? (
            <p className="text-center text-neutral-500">{locale === "en" ? "Loading..." : "লোড হচ্ছে..."}</p>
          ) : sortedCourses.length === 0 ? (
            <div className="text-center py-48 bg-main-25 rounded-16 border border-neutral-30">
              <p className="text-neutral-600 mb-16">
                {locale === "en"
                  ? "No courses found in this category."
                  : "এই ক্যাটাগরিতে কোনো কোর্স পাওয়া যায়নি।"}
              </p>
              <button
                type="button"
                onClick={() => handleSelectCategory(null)}
                className="btn btn-main btn-sm rounded-pill"
              >
                {locale === "en" ? "View All Courses" : "সকল কোর্স দেখুন"}
              </button>
            </div>
          ) : (
            <div className="row gy-4">
              {sortedCourses.map((item) => {
                const fee = Number(item.coursefee || 0);
                const discount = item.Discount ? Number(item.Discount) : 0;
                return (
                  <div key={item.id} className="col-lg-4 col-sm-6">
                    <div className="course-item bg-white rounded-16 p-12 h-100 box-shadow-md">
                      <div className="course-item__thumb rounded-12 overflow-hidden position-relative">
                        <Link href={coursePath(item.id, item.name)} className="w-100 h-100">
                          <img
                            src={item.image ? assetUrl(item.image) : COURSE_THUMB_FALLBACK}
                            alt={item.name || "Course"}
                            loading="lazy"
                            decoding="async"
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
                            {item.courseduration} {dict.common.months}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label="Wishlist"
                          className="wishlist-btn w-48 h-48 bg-white text-main-two-600 flex-center position-absolute inset-block-start-0 inset-inline-end-0 mt-20 me-20 z-1 text-2xl rounded-circle transition-2"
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
                                {item.totalmoduls} {dict.common.modules}
                              </span>
                            </div>
                            <div className="flex-align gap-8">
                              <span className="text-neutral-700 text-2xl d-flex">
                                <i className="ph-bold ph-chart-bar"></i>
                              </span>
                              <span className="text-neutral-700 text-lg fw-medium">{item.courseFor}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex-between gap-8 pt-24 border-top border-neutral-50 mt-28 border-dashed border-0">
                          <div>
                            {item.pricing?.has_campaign ? (
                              <div data-testid={`courses-campaign-price-${item.id}`}>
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
                            href={coursePath(item.id, item.name)}
                            className="flex-align gap-8 text-main-600 hover-text-decoration-underline transition-1 fw-semibold"
                          >
                            {locale === "en" ? "Course Details" : "কোর্স বিস্তারিত"}{" "}
                            <i className="ph ph-arrow-right"></i>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
