"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";
import { sanitizeRichHtml } from "@/lib/sanitizeHtml";
import { AccreditationTrustStrip, FOOTER_CREDENTIAL_LINE } from "@/components/AccreditationsSection";

export interface PublicFooterSettings {
  site_name?: string | null;
  site_logo?: string | null;
  default_email_address?: string | null;
  site_phone?: string | null;
  site_address?: string | null;
  short_about?: string | null;
  footer_copyright_text?: string | null;
  social_facebook?: string | null;
  social_twitter?: string | null;
  social_linkedin?: string | null;
  social_instagram?: string | null;
}

function isValidExternalUrl(url?: string | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return /^https?:\/\/.+/i.test(trimmed);
}

interface FooterProps {
  initialSettings?: PublicFooterSettings;
}

export default function Footer({ initialSettings }: FooterProps) {
  const pathname = usePathname();
  const { locale, dict } = useLanguage();
  const [settings, setSettings] = useState<PublicFooterSettings>(initialSettings || {});
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterFeedback, setNewsletterFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!initialSettings || Object.keys(initialSettings).length === 0) {
      apiFetch<PublicFooterSettings>("/settings")
        .then((res) => setSettings(res.data || {}))
        .catch(() => {});
    }
  }, [initialSettings]);

  const isPortalDashboard =
    pathname?.startsWith("/portal") &&
    pathname !== "/portal/login" &&
    pathname !== "/portal/register" &&
    pathname !== "/portal/forgot-password" &&
    pathname !== "/portal/reset-password";

  if (pathname?.startsWith("/admin") || isPortalDashboard) {
    return null;
  }

  const socialItems = [
    { key: "facebook", url: settings.social_facebook, label: "Facebook", icon: "ph-facebook-logo" },
    { key: "twitter", url: settings.social_twitter, label: "Twitter", icon: "ph-twitter-logo" },
    { key: "linkedin", url: settings.social_linkedin, label: "LinkedIn", icon: "ph-linkedin-logo" },
    { key: "instagram", url: settings.social_instagram, label: "Instagram", icon: "ph-instagram-logo" },
  ].filter((item) => isValidExternalUrl(item.url));

  const safeCopyrightHtml = settings.footer_copyright_text
    ? sanitizeRichHtml(
        String(settings.footer_copyright_text).replace(/Alright\s+Reserved/gi, "All Rights Reserved")
      )
    : "";

  function handleNewsletterSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = newsletterEmail.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setNewsletterFeedback({
        type: "err",
        text:
          locale === "en"
            ? "Please enter a valid email address."
            : "অনুগ্রহ করে একটি সঠিক ই-মেইল এড্রেস দিন।",
      });
      return;
    }
    setNewsletterEmail("");
    setNewsletterFeedback({
      type: "ok",
      text:
        locale === "en"
          ? "Thank you for subscribing! We will keep you updated."
          : "সাবস্ক্রাইব করার জন্য ধন্যবাদ! নতুন আপডেট আপনাকে জানানো হবে।",
    });
  }

  return (
    <>
      {/* Certificate Section */}
      <div className="certificate">
        <div className="container container--lg">
          <div className="certificate-box px-16 bg-main-600 rounded-16">
            <div className="container">
              <div className="position-relative py-80">
                <div className="row align-items-center">
                  <div className="col-xl-6">
                    <div className="certificate__content">
                      <div className="flex-align gap-8 mb-16">
                        <span className="w-8 h-8 bg-white rounded-circle"></span>
                        <h5 className="text-white mb-0">{dict.footer.certBadge}</h5>
                      </div>
                      <h2 className="text-white mb-40 fw-medium">{dict.footer.certHeading}</h2>
                      <Link
                        href="/certificate-verify"
                        className="btn btn-white rounded-pill flex-align d-inline-flex gap-8 hover-bg-main-800"
                      >
                        {dict.footer.certButton}
                        <i className="ph-bold ph-arrow-up-right d-flex text-lg"></i>
                      </Link>
                    </div>
                  </div>
                  <div className="col-xl-6 d-xl-block d-none">
                    <div className="certificate__thumb">
                      <img src="/frontend/v2/assets/images/thumbs/model-1.png" alt="Certificate" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="footer bg-main-25 position-relative z-1">
        <img
          src="/frontend/v2/assets/images/shapes/shape2.png"
          alt=""
          className="shape five animation-scalation"
        />
        <img
          src="/frontend/v2/assets/images/shapes/shape6.png"
          alt=""
          className="shape one animation-scalation"
        />

        <div className="py-120">
          <div className="container container-two">
            <div className="row row-cols-xxl-5 row-cols-lg-3 row-cols-sm-2 row-cols-1 gy-5">
              <div className="col">
                <div className="footer-item">
                  <div className="footer-item__logo">
                    <Link href="/">
                      {settings.site_logo ? (
                        <img src={assetUrl(settings.site_logo)} alt={settings.site_name || "Site Logo"} />
                      ) : (
                        <span className="fw-bold text-main-600 fs-4">{settings.site_name || "ইনোভা"}</span>
                      )}
                    </Link>
                  </div>
                  {settings.site_logo && settings.site_name && (
                    <p className="fw-semibold text-neutral-700 mt-12 mb-0">{settings.site_name}</p>
                  )}
                  <p className="mt-16 mb-24">{settings.short_about || dict.footer.aboutDesc}</p>
                  {socialItems.length > 0 && (
                    <ul className="social-list flex-align gap-24">
                      {socialItems.map((item) => (
                        <li key={item.key} className="social-list__item">
                          <a
                            href={item.url || undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={item.label}
                            className="text-main-600 text-2xl hover-text-main-two-600"
                          >
                            <i className={`ph-bold ${item.icon}`}></i>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="col">
                <div className="footer-item">
                  <h4 className="footer-item__title mb-32">{dict.footer.quickLinks}</h4>
                  <ul className="footer-menu">
                    <li className="mb-16">
                      <Link href="/about" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                        {dict.footer.about}
                      </Link>
                    </li>
                    <li className="mb-16">
                      <Link href="/instructors" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                        {dict.footer.instructors}
                      </Link>
                    </li>
                    <li className="mb-16">
                      <Link href="/contact" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                        {dict.nav.contact}
                      </Link>
                    </li>
                    <li className="mb-16">
                      <Link href="/blogs" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                        {dict.nav.blog}
                      </Link>
                    </li>
                    <li className="mb-0">
                      <Link href="/freelancing" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                        {dict.nav.freelancing}
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="col">
                <div className="footer-item">
                  <h4 className="footer-item__title mb-32">{dict.footer.links}</h4>
                  <ul className="footer-menu">
                    <li className="mb-16">
                      <Link href="/courses" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                        {dict.footer.courses}
                      </Link>
                    </li>
                    <li className="mb-16">
                      <Link href="/seminars" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                        {dict.footer.seminars}
                      </Link>
                    </li>
                    <li className="mb-16">
                      <Link href="/successstory" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                        {dict.nav.successStory}
                      </Link>
                    </li>
                    <li className="mb-16">
                      <Link href="/gallery" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                        {dict.footer.gallery}
                      </Link>
                    </li>
                    <li className="mb-16">
                      <Link href="/faq" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                        {dict.footer.faq}
                      </Link>
                    </li>
                    <li className="mb-0">
                      <Link href="/certificate-verify" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                        {locale === "en" ? "Certificate Verify" : "সার্টিফিকেট যাচাই"}
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="col">
                <div className="footer-item">
                  <h4 className="footer-item__title mb-32">{dict.footer.contactTitle}</h4>
                  <div className="flex-align gap-20 mb-24">
                    <span className="icon d-flex text-32 text-main-600">
                      <i className="ph ph-phone"></i>
                    </span>
                    <div>
                      {(settings.site_phone
                        ? settings.site_phone
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean)
                        : ["(+880) 1867-033550", "(+880) 1844-463954"]
                      ).map((num, i, arr) => (
                        <a
                          key={`${num}-${i}`}
                          href={`tel:${num.replace(/[^\d+]/g, "")}`}
                          className={`text-neutral-500 d-block hover-text-main-600 ${
                            i < arr.length - 1 ? "mb-4" : "mb-0"
                          }`}
                        >
                          {num}
                        </a>
                      ))}
                    </div>
                  </div>
                  <div className="flex-align gap-20 mb-24">
                    <span className="icon d-flex text-32 text-main-600">
                      <i className="ph ph-envelope-open"></i>
                    </span>
                    <div>
                      <a
                        href={`mailto:${settings.default_email_address || "innovacomputersbd@gmail.com"}`}
                        className="text-neutral-500 d-block hover-text-main-600 mb-0"
                      >
                        {settings.default_email_address || "innovacomputersbd@gmail.com"}
                      </a>
                    </div>
                  </div>
                  <div className="flex-align gap-20 mb-16 align-items-start">
                    <span className="icon d-flex text-32 text-main-600 flex-shrink-0">
                      <i className="ph ph-map-trifold"></i>
                    </span>
                    <div className="small">
                      <div className="mb-12">
                        <strong className="text-neutral-700 d-block">
                          {locale === "en" ? "Head Office:" : "প্রধান অফিস:"}
                        </strong>
                        <span className="text-neutral-500 d-block">
                          {settings.site_address || "Masterpara, Charbata, Subarnachar, Noakhali-3813"}
                        </span>
                      </div>
                      <div>
                        <strong className="text-neutral-700 d-block">
                          {locale === "en" ? "Khasherhat Branch:" : "খাসেরহাট শাখা:"}
                        </strong>
                        <span className="text-neutral-500 d-block">
                          {locale === "en"
                            ? "College Road, Mawla Store 2nd floor, Khaserhat, Subarnachar, Noakhali-3813"
                            : "কলেজ রোড, মাওলা স্টোরের ২য় তলা, খাসেরহাট, সুবর্ণচর, নোয়াখালী-৩৮১৩"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col">
                <div className="footer-item">
                  <h4 className="footer-item__title mb-32">{dict.footer.subscribeTitle}</h4>
                  <p className="text-neutral-500">{dict.footer.subscribeDesc}</p>
                  <form onSubmit={handleNewsletterSubmit} noValidate className="mt-24 position-relative" data-testid="footer-newsletter-form">
                    <input
                      type="email"
                      value={newsletterEmail}
                      onChange={(e) => {
                        setNewsletterEmail(e.target.value);
                        if (newsletterFeedback) setNewsletterFeedback(null);
                      }}
                      className="form-control bg-white shadow-none border border-neutral-30 rounded-pill h-52 ps-24 pe-40 focus-border-main-600"
                      placeholder={dict.footer.emailPlaceholder}
                      aria-label={dict.footer.emailPlaceholder}
                    />
                    <button
                      type="submit"
                      aria-label={locale === "en" ? "Subscribe" : "সাবস্ক্রাইব করুন"}
                      className="w-36 h-36 flex-center rounded-circle bg-main-600 text-white hover-bg-main-800 position-absolute top-50 translate-middle-y inset-inline-end-0 me-8"
                    >
                      <i className="ph ph-paper-plane-tilt"></i>
                    </button>
                  </form>
                  {newsletterFeedback && (
                    <p
                      className={`small mt-12 mb-0 fw-medium ${
                        newsletterFeedback.type === "ok" ? "text-success" : "text-danger"
                      }`}
                      role="status"
                    >
                      {newsletterFeedback.text}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="container">
          <div className="bottom-footer bg-main-25 border-top border-dashed border-main-100 border-0 py-32">
            <div className="container container-two">
              <AccreditationTrustStrip text={FOOTER_CREDENTIAL_LINE} variant="footer" />
              <div className="bottom-footer__inner flex-between gap-3 flex-wrap">
                {safeCopyrightHtml ? (
                  <div
                    className="bottom-footer__text"
                    dangerouslySetInnerHTML={{ __html: safeCopyrightHtml }}
                  />
                ) : (
                  <p className="bottom-footer__text">
                    স্বত্ব &copy; ২০২০-২০২৫ <span className="fw-semibold">ইনোভা কম্পিউটার্স বিডি</span> , সর্বস্বত্ব সংরক্ষিত।
                  </p>
                )}
                <div className="footer-links">
                  <Link href="/privacy-policy" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                    {dict.footer.privacyPolicy}
                  </Link>
                  <Link href="/terms-conditions" className="text-neutral-500 hover-text-main-600 hover-text-decoration-underline">
                    {dict.footer.terms}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
