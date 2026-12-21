"use client";

import Link from "next/link";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function PageBanner({
  title,
  titleEn,
  breadcrumb,
  breadcrumbEn,
  asLabel = false,
}: {
  title: string;
  titleEn?: string;
  breadcrumb?: string;
  breadcrumbEn?: string;
  asLabel?: boolean;
}) {
  const { locale, dict } = useLanguage();
  const displayTitle = locale === "en" && titleEn ? titleEn : title;
  const displayBreadcrumb = locale === "en" && breadcrumbEn ? breadcrumbEn : breadcrumb || displayTitle;
  return (
    <section className="breadcrumb py-120 bg-main-25 position-relative z-1 overflow-hidden mb-0">
      <img
        src="/frontend/v2/assets/images/shapes/shape1.png"
        alt=""
        className="shape one animation-rotation d-md-block d-none"
      />
      <img
        src="/frontend/v2/assets/images/shapes/shape2.png"
        alt=""
        className="shape two animation-scalation d-md-block d-none"
      />
      <img
        src="/frontend/v2/assets/images/shapes/shape3.png"
        alt=""
        className="shape eight animation-walking d-md-block d-none"
      />
      <img
        src="/frontend/v2/assets/images/shapes/shape5.png"
        alt=""
        className="shape six animation-walking d-md-block d-none"
      />
      <img
        src="/frontend/v2/assets/images/shapes/shape4.png"
        alt=""
        className="shape four animation-scalation d-md-block d-none"
      />
      <img
        src="/frontend/v2/assets/images/shapes/shape4.png"
        alt=""
        className="shape nine animation-scalation d-md-block d-none"
      />
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-lg-8">
            <div className="breadcrumb__wrapper">
              {asLabel ? (
                <p className="breadcrumb__title display-4 fw-semibold text-center mb-12">{displayTitle}</p>
              ) : (
                <h1 className="breadcrumb__title display-4 fw-semibold text-center">{displayTitle}</h1>
              )}
              <ul className="breadcrumb__list d-flex align-items-center justify-content-center gap-4">
                <li className="breadcrumb__item">
                  <Link href="/" className="breadcrumb__link text-neutral-500 hover-text-main-600 fw-medium">
                    <i className="text-lg d-inline-flex ph-bold ph-house"></i> {dict.common.home}
                  </Link>
                </li>
                <li className="breadcrumb__item">
                  <i className="text-neutral-500 d-flex ph-bold ph-caret-right"></i>
                </li>
                <li className="breadcrumb__item">
                  <span className="text-main-two-600">{displayBreadcrumb}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
