"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, assetUrl, getToken } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";

interface SessionNavItem {
  id: number;
  sessionName?: string;
}

export interface NavCourseCategory {
  id: number;
  CourseCategoris?: string;
}

interface PublicSettings {
  site_logo?: string | null;
  site_name?: string | null;
}

interface NavbarProps {
  initialSettings?: PublicSettings;
  initialCategories?: NavCourseCategory[];
}

export default function Navbar({ initialSettings, initialCategories = [] }: NavbarProps) {
  const pathname = usePathname();
  const { locale, setLocale, dict } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionNavItem[]>([]);
  const [categories, setCategories] = useState<NavCourseCategory[]>(initialCategories);
  const [logoUrl, setLogoUrl] = useState<string>(
    initialSettings?.site_logo ? assetUrl(initialSettings.site_logo) : ""
  );
  const [siteName, setSiteName] = useState<string>(initialSettings?.site_name ? String(initialSettings.site_name) : "");
  const [hasStudentSession, setHasStudentSession] = useState(false);

  useEffect(() => {
    setHasStudentSession(Boolean(getToken("user")));
  }, [pathname]);

  useEffect(() => {
    if (!initialSettings?.site_logo && !initialSettings?.site_name) {
      apiFetch<PublicSettings>("/settings")
        .then((res) => {
          if (res.data?.site_logo) setLogoUrl(assetUrl(res.data.site_logo));
          if (res.data?.site_name) setSiteName(String(res.data.site_name));
        })
        .catch(() => {});
    }

    if (initialCategories.length === 0) {
      apiFetch<NavCourseCategory[]>("/course-categories")
        .then((res) => {
          if (Array.isArray(res.data)) setCategories(res.data);
        })
        .catch(() => {});
    }

    apiFetch<{ sessions?: SessionNavItem[] }>("/home")
      .then((res) => {
        if (Array.isArray(res.data?.sessions)) {
          setSessions(res.data.sessions);
        }
      })
      .catch(() => {});
  }, [initialSettings?.site_logo, initialSettings?.site_name, initialCategories.length]);

  const isPortalDashboard =
    pathname?.startsWith("/portal") &&
    pathname !== "/portal/login" &&
    pathname !== "/portal/register" &&
    pathname !== "/portal/forgot-password" &&
    pathname !== "/portal/reset-password";

  if (pathname?.startsWith("/admin") || isPortalDashboard) {
    return null;
  }

  const isBtebActive = pathname?.startsWith("/sessions") || pathname?.startsWith("/frontend/");

  return (
    <>
      {/* Mobile Menu Backdrop */}
      {mobileOpen && (
        <div
          className="d-lg-none position-fixed top-0 start-0 w-100 h-100"
          style={{ background: "rgba(15, 23, 42, 0.45)", zIndex: 990 }}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Menu */}
      <div className={`mobile-menu scroll-sm d-lg-none d-block ${mobileOpen ? "active" : ""}`}>
        <button type="button" className="close-button" onClick={() => setMobileOpen(false)} aria-label="Close menu">
          <i className="ph ph-x"></i>
        </button>
        <div className="mobile-menu__inner">
          <Link href="/" className="mobile-menu__logo" onClick={() => setMobileOpen(false)}>
            {logoUrl ? (
              <img src={logoUrl} alt={siteName || "Logo"} />
            ) : (
              <span className="fw-bold text-main-600 fs-4">{siteName || "ইনোভা"}</span>
            )}
          </Link>
          <div className="mobile-menu__menu">
            <ul className="nav-menu flex-align nav-menu--mobile">
              <li className={`nav-menu__item ${pathname === "/" ? "activePage" : ""}`}>
                <Link href="/" className="nav-menu__link" onClick={() => setMobileOpen(false)}>
                  {dict.nav.home}
                </Link>
              </li>
              <li
                className={`nav-menu__item has-submenu ${
                  pathname === "/about" || pathname === "/team" ? "activePage" : ""
                } ${openSubmenu === "about" ? "active" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => setOpenSubmenu(openSubmenu === "about" ? null : "about")}
                  className="nav-menu__link w-100 text-start bg-transparent border-0 d-flex align-items-center justify-content-between"
                >
                  <span>{dict.nav.about}</span>
                  <i className={`ph ph-caret-${openSubmenu === "about" ? "up" : "down"}`}></i>
                </button>
                <ul className="nav-submenu" style={{ display: openSubmenu === "about" ? "block" : "none" }}>
                  <li className="nav-submenu__item">
                    <Link href="/about" className="nav-submenu__link" onClick={() => setMobileOpen(false)}>
                      {dict.nav.aboutCompany}
                    </Link>
                  </li>
                  <li className="nav-submenu__item">
                    <Link href="/concerns" className="nav-submenu__link" onClick={() => setMobileOpen(false)}>
                      {dict.nav.concerns}
                    </Link>
                  </li>
                  <li className="nav-submenu__item">
                    <Link href="/team" className="nav-submenu__link" onClick={() => setMobileOpen(false)}>
                      {dict.nav.team}
                    </Link>
                  </li>
                  <li className="nav-submenu__item">
                    <Link href="/successstory" className="nav-submenu__link" onClick={() => setMobileOpen(false)}>
                      {dict.nav.successStory}
                    </Link>
                  </li>
                </ul>
              </li>
              <li className={`nav-menu__item ${pathname === "/services" ? "activePage" : ""}`}>
                <Link href="/services" className="nav-menu__link" onClick={() => setMobileOpen(false)}>
                  {dict.nav.services}
                </Link>
              </li>
              <li className={`nav-menu__item ${pathname === "/products" ? "activePage" : ""}`}>
                <Link href="/products" className="nav-menu__link" onClick={() => setMobileOpen(false)}>
                  {dict.nav.products}
                </Link>
              </li>
              <li className={`nav-menu__item ${pathname === "/freelancing" ? "activePage" : ""}`}>
                <Link href="/freelancing" className="nav-menu__link" onClick={() => setMobileOpen(false)}>
                  {dict.nav.freelancing}
                </Link>
              </li>
              <li className={`nav-menu__item ${pathname?.startsWith("/blogs") ? "activePage" : ""}`}>
                <Link href="/blogs" className="nav-menu__link" onClick={() => setMobileOpen(false)}>
                  {dict.nav.blog}
                </Link>
              </li>
              <li className={`nav-menu__item ${pathname === "/contact" ? "activePage" : ""}`}>
                <Link href="/contact" className="nav-menu__link" onClick={() => setMobileOpen(false)}>
                  {dict.nav.contact}
                </Link>
              </li>
              <li className={`nav-menu__item has-submenu ${isBtebActive ? "activePage" : ""} ${openSubmenu === "bteb" ? "active" : ""}`}>
                <button
                  type="button"
                  onClick={() => setOpenSubmenu(openSubmenu === "bteb" ? null : "bteb")}
                  className="nav-menu__link w-100 text-start bg-transparent border-0 d-flex align-items-center justify-content-between"
                >
                  <span>{dict.nav.btebReg}</span>
                  <i className={`ph ph-caret-${openSubmenu === "bteb" ? "up" : "down"}`}></i>
                </button>
                <ul className="nav-submenu scroll-sm" style={{ display: openSubmenu === "bteb" ? "block" : "none" }}>
                  {sessions.map((session) => (
                    <li key={session.id} className="nav-submenu__item">
                      <Link
                        href={`/frontend/${session.id}/session`}
                        className="nav-submenu__link hover-bg-neutral-30"
                        onClick={() => setMobileOpen(false)}
                      >
                        {session.sessionName}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
              <li
                className={`nav-menu__item has-submenu ${pathname?.startsWith("/courses") ? "activePage" : ""} ${
                  openSubmenu === "courses" ? "active" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenSubmenu(openSubmenu === "courses" ? null : "courses")}
                  className="nav-menu__link w-100 text-start bg-transparent border-0 d-flex align-items-center justify-content-between"
                >
                  <span>{dict.nav.browseCourses}</span>
                  <i className={`ph ph-caret-${openSubmenu === "courses" ? "up" : "down"}`}></i>
                </button>
                <ul className="nav-submenu scroll-sm" style={{ display: openSubmenu === "courses" ? "block" : "none" }}>
                  <li className="nav-submenu__item">
                    <Link href="/courses" className="nav-submenu__link" onClick={() => setMobileOpen(false)}>
                      {locale === "en" ? "All Courses" : "সকল কোর্স"}
                    </Link>
                  </li>
                  {categories.map((cat) => (
                    <li key={cat.id} className="nav-submenu__item">
                      <Link
                        href={`/courses?category=${cat.id}`}
                        className="nav-submenu__link"
                        onClick={() => setMobileOpen(false)}
                      >
                        {cat.CourseCategoris}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            </ul>
            <div className="mt-24 pt-20 border-top border-neutral-30 d-flex align-items-center justify-content-between gap-12">
              <div
                className="innova-lang-switcher d-inline-flex align-items-center bg-main-25 border border-neutral-30 rounded-pill p-1"
                role="group"
                aria-label="Mobile language switcher"
              >
                <button
                  type="button"
                  onClick={() => setLocale("bn")}
                  className={`btn btn-sm rounded-pill fw-semibold border-0 innova-lang-btn ${
                    locale === "bn" ? "bg-main-600 text-white" : "text-neutral-600 bg-transparent"
                  }`}
                >
                  BN
                </button>
                <button
                  type="button"
                  onClick={() => setLocale("en")}
                  className={`btn btn-sm rounded-pill fw-semibold border-0 innova-lang-btn ${
                    locale === "en" ? "bg-main-600 text-white" : "text-neutral-600 bg-transparent"
                  }`}
                >
                  EN
                </button>
              </div>
              <Link
                href={hasStudentSession ? "/portal" : "/portal/login"}
                className="btn btn-main btn-sm rounded-pill px-16 py-8 text-nowrap"
                onClick={() => setMobileOpen(false)}
              >
                {hasStudentSession
                  ? locale === "en" ? "Student Portal" : "স্টুডেন্ট পোর্টাল"
                  : dict.nav.studentLogin}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Header */}
      <header className="header">
        <div className="container container--xl">
          <nav className="header-inner flex-between flex-nowrap gap-8">
            <div className="header-content-wrapper flex-align flex-grow-1 justify-content-start justify-content-lg-around">
              <div className="logo">
                <Link href="/" className="link">
                  {logoUrl ? (
                    <img src={logoUrl} alt={siteName || "Logo"} />
                  ) : (
                    <span className="fw-bold text-main-600 fs-4">{siteName || "ইনোভা"}</span>
                  )}
                </Link>
              </div>

              <div className="header-menu d-lg-block d-none">
                <ul className="nav-menu flex-align">
                  <li className={`nav-menu__item ${pathname === "/" ? "activePage" : ""}`}>
                    <Link href="/" className="nav-menu__link">
                      {dict.nav.home}
                    </Link>
                  </li>
                  <li
                    className={`nav-menu__item has-submenu ${
                      pathname === "/about" || pathname === "/team" ? "activePage" : ""
                    }`}
                  >
                    <Link href="/about" className="nav-menu__link">
                      {dict.nav.about}
                    </Link>
                    <ul className="nav-submenu">
                      <li className="nav-submenu__item">
                        <Link href="/about" className="nav-submenu__link">
                          {dict.nav.aboutCompany}
                        </Link>
                      </li>
                      <li className="nav-submenu__item">
                        <Link href="/team" className="nav-submenu__link">
                          {dict.nav.team}
                        </Link>
                      </li>
                      <li className="nav-submenu__item">
                        <Link href="/successstory" className="nav-submenu__link">
                          {dict.nav.successStory}
                        </Link>
                      </li>
                      <li className="nav-submenu__item">
                        <Link href="/concerns" className="nav-submenu__link">
                          {dict.nav.concerns}
                        </Link>
                      </li>
                    </ul>
                  </li>
                  <li className={`nav-menu__item ${pathname === "/services" ? "activePage" : ""}`}>
                    <Link href="/services" className="nav-menu__link">
                      {dict.nav.services}
                    </Link>
                  </li>
                  <li className={`nav-menu__item ${pathname === "/products" ? "activePage" : ""}`}>
                    <Link href="/products" className="nav-menu__link">
                      {dict.nav.products}
                    </Link>
                  </li>
                  <li className={`nav-menu__item ${pathname === "/freelancing" ? "activePage" : ""}`}>
                    <Link href="/freelancing" className="nav-menu__link">
                      {dict.nav.freelancing}
                    </Link>
                  </li>
                  <li className={`nav-menu__item ${pathname?.startsWith("/blogs") ? "activePage" : ""}`}>
                    <Link href="/blogs" className="nav-menu__link">
                      {dict.nav.blog}
                    </Link>
                  </li>
                  <li className={`nav-menu__item ${pathname === "/contact" ? "activePage" : ""}`}>
                    <Link href="/contact" className="nav-menu__link">
                      {dict.nav.contact}
                    </Link>
                  </li>
                  <li className={`nav-menu__item has-submenu ${isBtebActive ? "activePage" : ""}`}>
                    <button
                      type="button"
                      className="nav-menu__link bg-transparent border-0"
                      style={{ cursor: "pointer" }}
                    >
                      {dict.nav.btebReg}
                    </button>
                    <ul className="nav-submenu scroll-sm">
                      {sessions.map((session) => (
                        <li key={session.id} className="nav-submenu__item">
                          <Link
                            href={`/frontend/${session.id}/session`}
                            className="nav-submenu__link hover-bg-neutral-30"
                          >
                            {session.sessionName}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                  <li
                    className={`nav-menu__item has-submenu ${pathname?.startsWith("/courses") ? "activePage" : ""}`}
                    data-testid="browse-course-menu"
                  >
                    <Link
                      href="/courses"
                      className="nav-menu__link"
                      style={{
                        padding: "14px 28px 14px 16px",
                        borderRadius: "9px",
                        color: "#fff",
                        background: "linear-gradient(214.38deg,#8b79ff -2.24%, #0a1e58 59.38%)",
                        fontSize: "16px",
                      }}
                    >
                      <i className="ph ph-book-open"></i>&nbsp;&nbsp;{dict.nav.browseCourses}
                    </Link>
                    <ul className="nav-submenu scroll-sm" data-testid="browse-course-dropdown">
                      <li className="nav-submenu__item">
                        <Link href="/courses" className="nav-submenu__link fw-semibold hover-bg-neutral-30">
                          {locale === "en" ? "All Courses" : "সকল কোর্স"}
                        </Link>
                      </li>
                      {categories.map((cat) => (
                        <li key={cat.id} className="nav-submenu__item">
                          <Link
                            href={`/courses?category=${cat.id}`}
                            className="nav-submenu__link hover-bg-neutral-30"
                          >
                            {cat.CourseCategoris}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                </ul>
              </div>
            </div>

            <div className="header-right flex-align flex-shrink-0 gap-8 gap-sm-12">
              <div
                className="innova-lang-switcher d-inline-flex align-items-center bg-main-25 border border-neutral-30 rounded-pill p-1 flex-shrink-0"
                role="group"
                aria-label="Language switcher"
                data-testid="lang-switcher"
              >
                <button
                  type="button"
                  onClick={() => setLocale("bn")}
                  className={`btn btn-sm rounded-pill px-12 py-4 fw-semibold border-0 innova-lang-btn text-nowrap ${
                    locale === "bn" ? "bg-main-600 text-white" : "text-neutral-600 bg-transparent"
                  }`}
                >
                  BN
                </button>
                <button
                  type="button"
                  onClick={() => setLocale("en")}
                  className={`btn btn-sm rounded-pill px-12 py-4 fw-semibold border-0 innova-lang-btn text-nowrap ${
                    locale === "en" ? "bg-main-600 text-white" : "text-neutral-600 bg-transparent"
                  }`}
                >
                  EN
                </button>
              </div>
              <Link
                href={hasStudentSession ? "/portal" : "/portal/login"}
                data-testid="navbar-student-portal-link"
                className="info-action innova-header-user w-52 h-52 bg-main-25 hover-bg-main-600 border border-neutral-30 rounded-circle flex-center flex-shrink-0 text-2xl text-neutral-500 hover-text-white hover-border-main-600"
                title={
                  hasStudentSession
                    ? locale === "en" ? "Student Portal" : "স্টুডেন্ট পোর্টাল"
                    : dict.nav.studentLogin
                }
              >
                <i className="ph ph-user-circle"></i>
              </Link>
              <button
                type="button"
                className="toggle-mobileMenu d-lg-none text-neutral-700 flex-center flex-shrink-0"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
              >
                <i className="ph ph-list"></i>
              </button>
            </div>
          </nav>
        </div>
      </header>
    </>
  );
}
