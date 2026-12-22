"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import PageBanner from "@/components/PageBanner";
import { apiFetch, assetUrl } from "@/lib/api";
import { formatDhakaDateParts } from "@/lib/dateFormat";
import { useLanguage } from "@/i18n/LanguageProvider";
import { blogPath } from "@/lib/slug";

interface BlogsClientProps {
  initialBlogs: Array<Record<string, unknown>>;
  initialQuery?: string;
}

export default function BlogsClient({ initialBlogs, initialQuery = "" }: BlogsClientProps) {
  const { locale, dict } = useLanguage();
  const [blogs, setBlogs] = useState<Array<Record<string, unknown>>>(initialBlogs);
  const [sortBy, setSortBy] = useState("newest");
  const [loading, setLoading] = useState(false);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    let active = true;
    setLoading(true);
    if (initialQuery.trim()) {
      apiFetch<Array<Record<string, unknown>>>("/blogs/search", {
        method: "POST",
        body: { id: initialQuery.trim() },
      })
        .then((res) => {
          if (active) setBlogs(Array.isArray(res.data) ? res.data : []);
        })
        .catch(() => {
          if (active) setBlogs([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    apiFetch<{ blogs?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>(
      `/blogs?sort_by=${encodeURIComponent(sortBy)}`
    )
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.blogs)
          ? res.data.blogs
          : [];
        setBlogs(list);
      })
      .catch(() => {
        if (active) setBlogs([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [sortBy, initialQuery]);

  const sorted = [...blogs].sort((a, b) => {
    if (sortBy === "popular" || sortBy === "trending") {
      return Number(b.views || 0) - Number(a.views || 0);
    }
    return Number(b.id || 0) - Number(a.id || 0);
  });

  return (
    <>
      <PageBanner title="প্রবন্ধ" titleEn="Articles & Blogs" breadcrumb="ব্লগ" breadcrumbEn="Blogs" />
      <div className="blog-page-section py-120">
        <div className="container">
          <div className="flex-between gap-16 flex-wrap mb-40">
            <span className="text-neutral-500" data-testid="blogs-result-count">
              {loading
                ? locale === "en"
                  ? "Loading articles..."
                  : "প্রবন্ধ লোড হচ্ছে..."
                : locale === "en"
                ? `Showing ${sorted.length} of ${sorted.length} Results`
                : `মোট ${sorted.length}টি প্রবন্ধ দেখাচ্ছে`}
            </span>
            <div className="flex-align gap-16">
              <div className="flex-align gap-8">
                <span className="text-neutral-500 flex-shrink-0">
                  {locale === "en" ? "Sort By :" : "সাজান :"}
                </span>
                <select
                  aria-label={locale === "en" ? "Sort articles" : "প্রবন্ধ সাজান"}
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

          {loading ? (
            <p className="text-center text-neutral-500">{locale === "en" ? "Loading..." : "লোড হচ্ছে..."}</p>
          ) : sorted.length === 0 ? (
            <p className="text-center text-neutral-500">
              {locale === "en" ? "No articles found." : "কোনো প্রবন্ধ পাওয়া যায়নি।"}
            </p>
          ) : (
            <div className="row gy-4">
              {sorted.map((blog, idx) => {
                const { day, month } = formatDhakaDateParts(
                  blog.post_date_dhaka || blog.postDate || blog.created_at
                );
                return (
                  <div key={String(blog.id || idx)} className="col-lg-4 col-sm-6">
                    <div className="scale-hover-item bg-main-25 rounded-16 p-12 h-100 border border-neutral-30">
                      <div className="course-item__thumb rounded-12 overflow-hidden position-relative">
                        <Link href={blogPath(String(blog.id), String(blog.heading || blog.title || ""))} className="w-100 h-100">
                          <img
                            src={assetUrl(String(blog.image || ""))}
                            alt={String(blog.heading || "")}
                            className="scale-hover-item__img rounded-12 cover-img transition-2"
                          />
                        </Link>
                        <div className="position-absolute inset-inline-end-0 inset-block-end-0 me-16 mb-16 py-12 px-24 rounded-8 bg-main-three-600 text-white fw-medium">
                          <h3 className="mb-0 text-white fw-medium">{day}</h3>
                          {month}
                        </div>
                      </div>
                      <div className="pt-32 pb-24 px-16 position-relative">
                        <h4 className="mb-28">
                          <Link href={blogPath(String(blog.id), String(blog.heading || blog.title || ""))} className="link text-line-2">
                            {String(blog.heading || blog.title || "")}
                          </Link>
                        </h4>
                        <div className="flex-align gap-14 flex-wrap justify-content-between my-20">
                          <div className="flex-align gap-8">
                            <span className="text-neutral-500 text-2xl d-flex">
                              <i className="ph ph-user-circle"></i>
                            </span>
                            <span className="text-neutral-500 text-lg">{String(blog.writerName || "Admin")}</span>
                          </div>
                          <div className="flex-align gap-8">
                            <span className="text-neutral-500 text-2xl d-flex">
                              <i className="ph-bold ph-eye"></i>
                            </span>
                            <span className="text-neutral-500 text-lg">{String(blog.views || 0)}</span>
                          </div>
                        </div>
                        <div className="flex-between gap-8 pt-24 border-top border-neutral-50 mt-28 border-dashed border-0">
                          <Link
                            href={blogPath(String(blog.id), String(blog.heading || blog.title || ""))}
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
          )}
        </div>
      </div>
    </>
  );
}
