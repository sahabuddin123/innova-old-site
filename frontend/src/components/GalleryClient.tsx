"use client";

import { useEffect, useState } from "react";
import PageBanner from "@/components/PageBanner";
import { assetUrl } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";

interface GalleryClientProps {
  initialItems: Array<Record<string, unknown>>;
}

export default function GalleryClient({ initialItems }: GalleryClientProps) {
  const { locale } = useLanguage();
  const [items] = useState<Array<Record<string, unknown>>>(initialItems);
  const [tab, setTab] = useState<number>(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const filtered = items.filter((item) => Number(item.type ?? 0) === tab);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
      if (e.key === "ArrowRight")
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      if (e.key === "ArrowLeft")
        setLightboxIdx((prev) => (prev === null ? null : (prev - 1 + filtered.length) % filtered.length));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIdx, filtered.length]);

  return (
    <>
      <PageBanner title="আমাদের গ্যালারী" titleEn="Our Gallery" breadcrumb="গ্যালারী" breadcrumbEn="Gallery" />
      <section className="faq-page py-120">
        <div className="container">
          <div className="section-heading text-center">
            <p>
              {locale === "en"
                ? "Explore memorable moments of our students, mentors, and campus events at Innova Computers BD."
                : "বছরের প্রতিদিনই শিক্ষার্থী আর উৎসাহীদের পদচারণায় মুখর থাকে ইনোভা কম্পিউটার্স বিডি এর প্রাঙ্গণ। এরই মাঝে উৎসব আর বিশেষ দিনগুলো আমাদের কাজে প্রেরণা যোগায়। বিশেষ দিনগুলোতে শিক্ষার্থী-শিক্ষক আর কর্মচারীদের কিছু সুন্দর মুহূর্ত দেখতে পাবেন আমাদের গ্যালারিতে।"}
            </p>
          </div>

          <div className="text-center mb-40">
            <ul className="nav nav-pills common-tab d-inline-flex gap-16 bg-white p-12 border border-neutral-30 rounded-pill">
              <li className="nav-item">
                <button
                  type="button"
                  onClick={() => setTab(0)}
                  className={`nav-link rounded-pill bg-main-25 text-md fw-medium text-neutral-500 flex-center gap-8 ${
                    tab === 0 ? "active" : ""
                  }`}
                >
                  <i className="text-xl text-main-600 d-flex ph-bold ph-user"></i>
                  {locale === "en" ? "Our Premises" : "আমাদের প্রিমিসেস"}
                </button>
              </li>
              <li className="nav-item">
                <button
                  type="button"
                  onClick={() => setTab(1)}
                  className={`nav-link rounded-pill bg-main-25 text-md fw-medium text-neutral-500 flex-center gap-8 ${
                    tab === 1 ? "active" : ""
                  }`}
                >
                  <i className="text-xl text-main-600 d-flex ph-bold ph-graduation-cap"></i>
                  {locale === "en" ? "Farewell" : "ফেয়ারওয়েল"}
                </button>
              </li>
              <li className="nav-item">
                <button
                  type="button"
                  onClick={() => setTab(2)}
                  className={`nav-link rounded-pill bg-main-25 text-md fw-medium text-neutral-500 flex-center gap-8 ${
                    tab === 2 ? "active" : ""
                  }`}
                >
                  <i className="text-xl text-main-600 d-flex ph-bold ph-star"></i>
                  {locale === "en" ? "Events" : "ইভেন্ট"}
                </button>
              </li>
            </ul>
          </div>

          <div className="row gy-4">
            {filtered.map((item, idx) => (
              <div key={String(item.id || idx)} className="col-md-4">
                <button
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  title={String(item.title || "")}
                  className="gallery-card-btn p-0 border-0 bg-transparent w-100 d-block position-relative overflow-hidden rounded-50"
                  style={{ cursor: "pointer" }}
                >
                  <img
                    src={assetUrl(String(item.image || ""))}
                    alt={String(item.title || "Gallery")}
                    className="img-fluid rounded-50 w-100 transition-2"
                    style={{ height: 260, objectFit: "cover" }}
                  />
                </button>
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="text-center text-neutral-500">
                {locale === "en"
                  ? "No images found in this category."
                  : "এই ক্যাটাগরিতে কোনো ছবি পাওয়া যায়নি।"}
              </p>
            )}
          </div>
        </div>
      </section>

      {lightboxIdx !== null && filtered[lightboxIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          className="innova-lightbox-backdrop"
          onClick={() => setLightboxIdx(null)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(10, 15, 28, 0.9)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            className="innova-lightbox-panel"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              maxWidth: "960px",
              width: "100%",
              textAlign: "center",
            }}
          >
            <button
              type="button"
              aria-label="Close lightbox"
              onClick={() => setLightboxIdx(null)}
              style={{
                position: "fixed",
                top: "18px",
                right: "24px",
                width: "42px",
                height: "42px",
                borderRadius: "50%",
                border: "none",
                background: "rgba(255,255,255,0.16)",
                color: "#fff",
                fontSize: "24px",
                lineHeight: 1,
                cursor: "pointer",
                zIndex: 10000,
              }}
            >
              ×
            </button>

            {filtered.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() => setLightboxIdx((lightboxIdx - 1 + filtered.length) % filtered.length)}
                  style={{
                    position: "fixed",
                    left: "16px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    width: "44px",
                    height: "44px",
                    borderRadius: "50%",
                    border: "none",
                    background: "rgba(255,255,255,0.18)",
                    color: "#fff",
                    fontSize: "26px",
                    cursor: "pointer",
                    zIndex: 10000,
                  }}
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => setLightboxIdx((lightboxIdx + 1) % filtered.length)}
                  style={{
                    position: "fixed",
                    right: "16px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    width: "44px",
                    height: "44px",
                    borderRadius: "50%",
                    border: "none",
                    background: "rgba(255,255,255,0.18)",
                    color: "#fff",
                    fontSize: "26px",
                    cursor: "pointer",
                    zIndex: 10000,
                  }}
                >
                  ›
                </button>
              </>
            )}

            <img
              src={assetUrl(String(filtered[lightboxIdx].image || ""))}
              alt={String(filtered[lightboxIdx].title || "Gallery")}
              style={{
                maxWidth: "100%",
                maxHeight: "82vh",
                borderRadius: "14px",
                objectFit: "contain",
                boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
              }}
            />
            <div style={{ color: "#e2e8f0", marginTop: "12px", fontSize: "14px" }}>
              {String(filtered[lightboxIdx].title || "")}
              {filtered.length > 1 ? ` (${lightboxIdx + 1} / ${filtered.length})` : ""}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
