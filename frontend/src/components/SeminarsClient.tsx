"use client";

import Link from "next/link";
import PageBanner from "@/components/PageBanner";
import { assetUrl } from "@/lib/api";
import { seminarRegPath } from "@/lib/slug";
import { formatDhakaDateParts, formatTime12h } from "@/lib/dateFormat";
import { useLanguage } from "@/i18n/LanguageProvider";

interface SeminarsClientProps {
  initialSeminars: Array<Record<string, unknown>>;
}

export default function SeminarsClient({ initialSeminars }: SeminarsClientProps) {
  const { locale } = useLanguage();

  return (
    <>
      <PageBanner title="সেমিনার" titleEn="Seminars" breadcrumb="সেমিনার" breadcrumbEn="Seminars" />
      <section className="course-list-view py-120 bg-white">
        <div className="container">
          {initialSeminars.length === 0 ? (
            <p className="text-center text-neutral-500">
              {locale === "en" ? "No upcoming seminars right now." : "এই মুহূর্তে কোনো সেমিনার নেই।"}
            </p>
          ) : (
            <div className="row gy-4">
              {initialSeminars.map((item, idx) => {
                const { day, month } = formatDhakaDateParts(item.date);
                const formattedTime = formatTime12h(item.time);
                return (
                  <div key={String(item.id || idx)} className="col-xl-4 col-sm-6">
                    <div className="scale-hover-item bg-main-25 rounded-16 p-12 h-100 border border-neutral-30">
                      <div className="course-item__thumb rounded-12 overflow-hidden position-relative">
                        <Link href={seminarRegPath(String(item.id), String(item.title || ""))} className="w-100 h-100">
                          <img
                            src={assetUrl(String(item.image || ""))}
                            alt={String(item.title || "Seminar")}
                            className="scale-hover-item__img rounded-12 cover-img transition-2"
                          />
                        </Link>
                        <div className="position-absolute inset-inline-end-0 inset-block-end-0 me-16 mb-16 py-12 px-24 rounded-8 bg-main-two-600 text-white fw-medium">
                          <h3 className="mb-0 text-white fw-medium">{day}</h3>
                          {month}
                        </div>
                        {formattedTime && (
                          <div className="bg-success-600 rounded-8 px-24 py-12 text-white position-absolute inset-block-start-0 inset-inline-start-0 mt-20 ms-20 z-1">
                            {formattedTime}
                          </div>
                        )}
                      </div>
                      <div className="pt-32 pb-24 px-16 position-relative">
                        <h4 className="mb-28">
                          <Link href={seminarRegPath(String(item.id), String(item.title || ""))} className="link text-line-2">
                            {String(item.title || item.topic || "")}
                          </Link>
                        </h4>
                        <div className="flex-align gap-8">
                          <span className="text-neutral-500 text-2xl d-flex">
                            <i className="ph-bold ph-map-pin-line"></i>
                          </span>
                          <p className="text-neutral-500 text-lg mb-0">
                            {String(item.address || item.venue || "")}
                          </p>
                        </div>
                        <div className="flex-between gap-8 pt-24 border-top border-neutral-50 mt-28 border-dashed border-0">
                          <h4 className="text-main-two-600 mb-0">{locale === "en" ? "Free" : "ফ্রি"}</h4>
                          <Link
                            href={seminarRegPath(String(item.id), String(item.title || ""))}
                            className="flex-align gap-8 text-main-600 hover-text-decoration-underline transition-1 fw-semibold"
                          >
                            {locale === "en" ? "Join Now" : "জয়েন করুন"} <i className="ph ph-arrow-right"></i>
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
      </section>
    </>
  );
}
