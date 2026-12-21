"use client";

import { useEffect, useMemo, useState } from "react";
import PageBanner from "@/components/PageBanner";
import faqData from "@/data/faqs.json";
import { apiFetch, assetUrl } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";

interface FaqItem {
  q: string;
  a: string;
}

function dedupeFaqs(items: FaqItem[]): FaqItem[] {
  const seen = new Set<string>();
  const unique: FaqItem[] = [];
  for (const item of items) {
    const key = String(item.q || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

interface FaqClientProps {
  initialReviews: Array<Record<string, unknown>>;
}

export default function FaqClient({ initialReviews }: FaqClientProps) {
  const { locale } = useLanguage();
  const faqs = useMemo(() => dedupeFaqs(faqData as FaqItem[]), []);
  const [reviews, setReviews] = useState<Array<Record<string, unknown>>>(initialReviews);
  const [leftOpen, setLeftOpen] = useState<number>(0);
  const [rightOpen, setRightOpen] = useState<number>(0);
  const [revIdx, setRevIdx] = useState<number>(0);

  useEffect(() => {
    if (initialReviews.length === 0) {
      apiFetch<{ reviews?: Array<Record<string, unknown>> }>("/faq")
        .then((res) => {
          if (Array.isArray(res.data?.reviews)) {
            setReviews(res.data.reviews);
          }
        })
        .catch(() => {});
    }
  }, [initialReviews.length]);

  const half = Math.ceil(faqs.length / 2);
  const left = faqs.slice(0, half);
  const right = faqs.slice(half);

  const visibleReviews =
    reviews.length >= 3
      ? [0, 1, 2].map((offset) => reviews[(revIdx + offset) % reviews.length])
      : reviews;

  return (
    <>
      <PageBanner title="আপনার প্রশ্নসমূহ" titleEn="Frequently Asked Questions" />
      <section className="faq-page py-120">
        <div className="container">
          <div className="section-heading text-center">
            <div className="flex-align d-inline-flex gap-8 mb-16">
              <span className="text-main-600 text-2xl d-flex">
                <i className="ph-bold ph-book"></i>
              </span>
              <h5 className="text-main-600 mb-0">{locale === "en" ? "Your Questions" : "আপনার প্রশ্নসমূহ"}</h5>
            </div>
            <p>
              {locale === "en"
                ? "Have questions about Innova Computers BD? Our quality and admission teams are always ready to provide updated information on course modules, seminars, and fees."
                : "যে প্রতিষ্ঠানে হাতেখড়ি হতে যাচ্ছে আপনার ক্যারিয়ারের, সেই ইনোভা কম্পিউটার্স সম্পর্কে আপনার মনে নিশ্চয়ই অনেক প্রশ্ন রয়েছে। আপনার সব প্রশ্নের উত্তর দিতে আমরা সদা প্রস্তুত। দক্ষ কোয়ালিটি টিম আর এডমিশন ডিপার্টমেন্টের সদস্যদের কাছে আপনি পাবেন আপডেটেড তথ্য। তাছাড়া কোর্স মডিউল, সেমিনার, কোর্স ফি বা ইনোভা কম্পিউটার্স সম্পর্কে বিভিন্ন তথ্য পাবেন আমাদের ওয়েবসাইটেও।"}
            </p>
          </div>

          <div className="row gy-4">
            <div className="col-lg-6">
              <div className="accordion common-accordion">
                {left.map((item, i) => {
                  const isOpen = leftOpen === i;
                  return (
                    <div key={`left-${i}`} className="accordion-item">
                      <h2 className="accordion-header">
                        <button
                          type="button"
                          onClick={() => setLeftOpen(isOpen ? -1 : i)}
                          className={`accordion-button ${isOpen ? "" : "collapsed"}`}
                        >
                          {item.q}
                        </button>
                      </h2>
                      {isOpen && (
                        <div className="accordion-collapse collapse show">
                          <div className="accordion-body">
                            <p className="accordion-body__desc">{item.a}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="col-lg-6">
              <div className="accordion common-accordion">
                {right.map((item, i) => {
                  const isOpen = rightOpen === i;
                  return (
                    <div key={`right-${i}`} className="accordion-item">
                      <h2 className="accordion-header">
                        <button
                          type="button"
                          onClick={() => setRightOpen(isOpen ? -1 : i)}
                          className={`accordion-button ${isOpen ? "" : "collapsed"}`}
                        >
                          {item.q}
                        </button>
                      </h2>
                      {isOpen && (
                        <div className="accordion-collapse collapse show">
                          <div className="accordion-body">
                            <p className="accordion-body__desc">{item.a}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {reviews.length > 0 && (
        <section className="testimonials-three py-120 bg-main-25 position-relative z-1 overflow-hidden">
          <img src="/frontend/v2/assets/images/shapes/shape2.png" alt="" className="shape two animation-scalation" />
          <img src="/frontend/v2/assets/images/shapes/shape6.png" alt="" className="shape four animation-scalation" />
          <img src="/frontend/v2/assets/images/shapes/shape4.png" alt="" className="shape one animation-scalation" />

          <div className="container">
            <div className="row gy-4 align-items-center flex-wrap-reverse">
              <div className="col-xl-7">
                <div className="row g-3 align-items-center">
                  {visibleReviews.map((rev, idx) => {
                    const isCenter = visibleReviews.length === 3 && idx === 1;
                    const stars = Math.min(5, Math.max(1, Math.floor(Number(rev.rating || 5))));
                    return (
                      <div key={String(rev.id || idx)} className="col-md-4">
                        <div
                          className={`testimonials-three-item bg-white p-24 rounded-12 box-shadow-md ${
                            isCenter ? "py-40 border border-main-100" : "opacity-75"
                          }`}
                        >
                          <div className="w-90 h-90 rounded-circle position-relative mb-4 mx-auto">
                            {Boolean(rev.image) && (
                              <img
                                src={assetUrl(String(rev.image))}
                                alt=""
                                aria-hidden="true"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                                className="cover-img rounded-circle w-100 h-100"
                              />
                            )}
                            <span className="w-40 h-40 bg-main-two-600 flex-center border border-white border-2 rounded-circle position-absolute inset-block-end-0 inset-inline-end-0">
                              <img src="/frontend/v2/assets/images/icons/quote-two-icon.png" alt="" />
                            </span>
                          </div>
                          <p className="text-neutral-500 my-20">{String(rev.msg || "")}</p>
                          <ul className="flex-align gap-4 mb-16">
                            {Array.from({ length: stars }).map((_, s) => (
                              <li key={s} className="text-warning-600 text-lg d-flex">
                                <i className="ph-fill ph-star"></i>
                              </li>
                            ))}
                          </ul>
                          <h4 className="mb-8 text-lg">{String(rev.stdName || "")}</h4>
                          <span className="text-neutral-500 text-sm">{String(rev.course || "")}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="col-xl-5 ps-xl-5">
                <div className="flex-align d-inline-flex gap-8 mb-16">
                  <span className="text-main-600 text-2xl d-flex">
                    <i className="ph-bold ph-book-open"></i>
                  </span>
                  <h5 className="text-main-600 mb-0">
                    {locale === "en" ? "Student Testimonials" : "আমাদের শিক্ষার্থীদের রিভিউ"}
                  </h5>
                </div>
                <h2 className="mb-24">
                  {locale === "en"
                    ? "What Our Satisfied Students Say About Innova"
                    : "ইনোভা প্ল্যাটফর্মের স্যাটিসফাইড শিক্ষার্থীদের সাক্ষাৎকার"}
                </h2>
                <p className="text-neutral-500 text-line-4">
                  {locale === "en"
                    ? "We consider every student a valued member of the Innova Computers BD family. For over 5 years, we have maintained a strong standard of practical IT training and continuous mentorship."
                    : "আমরা বিশ্বাস করি আমাদের প্রতিটি শিক্ষার্থী ইনোভা কম্পিউটার্সের পরিবারের সদস্য। ছাত্রছাত্রীদের যেকোনো পরামর্শ আমরা গুরুত্বের সাথে বিবেচনা করি সবসময়। এভাবেই প্রায় ৫ বছর ধরে ইনোভা কম্পিউটার্স বিডি বজায় রেখেছে আইটি ট্রেনিং-এর মান আর পরিবেশ।"}
                </p>
                <div className="flex-align gap-16 mt-40">
                  <button
                    type="button"
                    aria-label="Previous review"
                    onClick={() => setRevIdx((i) => (i - 1 + reviews.length) % reviews.length)}
                    className="slick-prev slick-arrow flex-center rounded-circle border border-gray-100 hover-border-main-600 text-xl hover-bg-main-600 hover-text-white transition-1 w-48 h-48"
                  >
                    <i className="ph ph-caret-left"></i>
                  </button>
                  <button
                    type="button"
                    aria-label="Next review"
                    onClick={() => setRevIdx((i) => (i + 1) % reviews.length)}
                    className="slick-next slick-arrow flex-center rounded-circle border border-gray-100 hover-border-main-600 text-xl hover-bg-main-600 hover-text-white transition-1 w-48 h-48"
                  >
                    <i className="ph ph-caret-right"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
