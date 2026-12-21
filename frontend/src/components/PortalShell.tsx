"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import "@/app/portal/portal.css";
import { useLanguage } from "@/i18n/LanguageProvider";
import { ApiError, apiFetch, assetUrl, clearToken, getToken } from "@/lib/api";
import type { AuthUser } from "@/types/api";
import { FaIcon } from "@/components/admin/FaIcon";

export interface PortalAuthData {
  user: AuthUser;
  student: Record<string, unknown> | null;
  mustChangePassword: boolean;
  refreshAuth: () => Promise<void>;
}

const PortalAuthContext = createContext<PortalAuthData | null>(null);

export function usePortalAuth(): PortalAuthData {
  const ctx = useContext(PortalAuthContext);
  if (!ctx) {
    throw new Error("usePortalAuth must be used inside PortalShell");
  }
  return ctx;
}

function StudentAvatar({
  image,
  name,
  size = 42,
}: {
  image?: unknown;
  name: string;
  size?: number;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [image]);

  if (image && !broken) {
    return (
      <img
        src={assetUrl(String(image))}
        alt={name}
        onError={() => setBroken(true)}
        className="rounded-circle object-fit-cover flex-shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }
  const initial = (name || "S").trim().charAt(0).toUpperCase();
  return (
    <span
      className="rounded-circle text-white fw-bold d-inline-flex align-items-center justify-content-center flex-shrink-0"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.42),
        background: "var(--p13-primary, #2E7CF6)",
      }}
    >
      {initial}
    </span>
  );
}

interface SearchEntry {
  href: string;
  en: string;
  bn: string;
  keywords: string;
  icon: string;
}

const PORTAL_SEARCH_INDEX: SearchEntry[] = [
  { href: "/portal", en: "Dashboard", bn: "ড্যাশবোর্ড", keywords: "home dashboard overview summary due fee", icon: "ph-house" },
  { href: "/portal/profile", en: "My Profile & Password", bn: "আমার প্রোফাইল ও পাসওয়ার্ড", keywords: "profile edit phone address photo password account", icon: "ph-user" },
  { href: "/portal/courses", en: "My Courses", bn: "আমার কোর্সসমূহ", keywords: "course enroll batch instructor schedule", icon: "ph-books" },
  { href: "/portal/routine", en: "Classes & Routine", bn: "ক্লাস ও রুটিন", keywords: "class routine schedule timetable timing teacher", icon: "ph-calendar-blank" },
  { href: "/portal/attendance", en: "Attendance", bn: "উপস্থিতি", keywords: "attendance present absent late percentage record", icon: "ph-calendar-check" },
  { href: "/portal/training-materials", en: "Training Materials", bn: "ট্রেনিং ম্যাটেরিয়ালস", keywords: "training material lesson syllabus module practical download", icon: "ph-chalkboard-teacher" },
  { href: "/portal/question-bank", en: "Question Bank (MCQ/SQ)", bn: "প্রশ্নব্যাংক (MCQ/SQ)", keywords: "question bank mcq sq exam practice quiz difficulty", icon: "ph-exam" },
  { href: "/portal/payments", en: "Fees & Payslips", bn: "ফি, পেমেন্ট ও পে-স্লিপ", keywords: "fee payment payslip receipt invoice due bkash cash", icon: "ph-credit-card" },
  { href: "/portal/documents", en: "ID Card & Certificates", bn: "আইডি কার্ড ও সার্টিফিকেট", keywords: "id card certificate icbd bteb download print request", icon: "ph-identification-card" },
  { href: "/portal/results", en: "Results & Grades", bn: "ফলাফল ও গ্রেড", keywords: "result grade gpa mark exam certificate", icon: "ph-trophy" },
  { href: "/portal/registration", en: "BTEB / NSDA Registration", bn: "BTEB / NSDA রেজিস্ট্রেশন", keywords: "registration bteb nsda trainee board exam roll", icon: "ph-certificate" },
  { href: "/portal/notifications", en: "Notifications & Notices", bn: "নোটিফিকেশন ও নোটিশ", keywords: "notice notification alert announcement", icon: "ph-bell" },
  { href: "/portal/messages", en: "Messages", bn: "সাপোর্ট মেসেজ", keywords: "message inbox support reply admin chat", icon: "ph-chat-circle-dots" },
  { href: "/portal/bkash-search", en: "bKash TrxID Search", bn: "বিকাশ TrxID যাচাই", keywords: "bkash trxid transaction verify search", icon: "ph-magnifying-glass" },
  { href: "/certificate-verify", en: "Public Certificate Verify", bn: "সার্টিফিকেট যাচাই", keywords: "verify certificate public serial", icon: "ph-seal-check" },
];

export default function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale } = useLanguage();
  const [authState, setAuthState] = useState<{
    user: AuthUser;
    student: Record<string, unknown> | null;
    mustChangePassword: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [nowText, setNowText] = useState({ time: "", date: "" });
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem("innova_portal_theme");
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    try {
      window.localStorage.setItem("innova_portal_theme", next);
    } catch {
      // ignore
    }
  };

  const isAuthPage =
    pathname === "/portal/login" ||
    pathname === "/portal/register" ||
    pathname === "/portal/forgot-password" ||
    pathname === "/portal/reset-password";

  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      setNowText({
        time: d.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Dhaka",
        }),
        date: d
          .toLocaleDateString("en-US", {
            weekday: "short",
            day: "2-digit",
            month: "short",
            timeZone: "Asia/Dhaka",
          })
          .toUpperCase(),
      });
    };
    updateClock();
    const timer = setInterval(updateClock, 30000);
    return () => clearInterval(timer);
  }, []);

  const fetchMe = useCallback(async () => {
    const res = await apiFetch<{
      user?: AuthUser;
      student?: Record<string, unknown> | null;
      must_change_password?: boolean;
    }>("/auth/me", { authRole: "user" });
    const d = res.data;
    if (d && "user" in d && d.user) {
      setAuthState({
        user: d.user,
        student: d.student ?? null,
        mustChangePassword: Boolean(d.must_change_password ?? (d.user as unknown as Record<string, unknown>).must_change_password),
      });
    } else {
      setAuthState({
        user: d as unknown as AuthUser,
        student: null,
        mustChangePassword: false,
      });
    }
  }, []);

  useEffect(() => {
    if (isAuthPage) {
      setLoading(false);
      return;
    }

    const token = getToken("user");
    if (!token) {
      setLoading(false);
      router.replace("/portal/login");
      return;
    }

    if (authState) {
      setLoading(false);
      return;
    }

    let active = true;
    fetchMe()
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          clearToken("user");
          router.replace("/portal/login");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthPage, authState, router, fetchMe]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return PORTAL_SEARCH_INDEX.filter(
      (item) =>
        item.en.toLowerCase().includes(q) ||
        item.bn.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  if (isAuthPage) {
    return <>{children}</>;
  }

  async function handleLogout() {
    try {
      await apiFetch("/auth/logout", { method: "POST", authRole: "user" });
    } catch {
      // ignore
    }
    clearToken("user");
    setAuthState(null);
    router.push("/portal/login");
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    if (searchMatches.length > 0) {
      setSearchDropdownOpen(false);
      setMobileSearchOpen(false);
      router.push(searchMatches[0].href);
    } else {
      setSearchDropdownOpen(true);
    }
  }

  const mainNav = [
    { href: "/portal", icon: "ph-house", bn: "ড্যাশবোর্ড", en: "Dashboard" },
    { href: "/portal/profile", icon: "ph-user", bn: "আমার প্রোফাইল", en: "My Profile" },
    { href: "/portal/courses", icon: "ph-books", bn: "আমার কোর্সসমূহ", en: "My Courses" },
    { href: "/portal/routine", icon: "ph-calendar-blank", bn: "ক্লাস ও রুটিন", en: "Classes & Routine" },
    { href: "/portal/attendance", icon: "ph-calendar-check", bn: "উপস্থিতি", en: "Attendance" },
    { href: "/portal/training-materials", icon: "ph-chalkboard-teacher", bn: "ট্রেনিং ম্যাটেরিয়ালস", en: "Training Materials" },
    { href: "/portal/question-bank", icon: "ph-exam", bn: "প্রশ্নব্যাংক (MCQ/SQ)", en: "Question Bank" },
    { href: "/portal/payments", icon: "ph-credit-card", bn: "ফি ও পেমেন্ট রেকর্ড", en: "Fees & Payments" },
    { href: "/portal/documents", icon: "ph-identification-card", bn: "আইডি ও সার্টিফিকেট", en: "ID & Certificate" },
    { href: "/portal/results", icon: "ph-trophy", bn: "ফলাফল", en: "Results" },
    { href: "/portal/registration", icon: "ph-certificate", bn: "BTEB / NSDA রেজিঃ", en: "BTEB / NSDA Reg." },
    { href: "/portal/notifications", icon: "ph-bell", bn: "নোটিফিকেশন", en: "Notifications" },
    { href: "/portal/messages", icon: "ph-chat-circle-dots", bn: "মেসেজ", en: "Messages" },
    { href: "/portal/bkash-search", icon: "ph-magnifying-glass", bn: "বিকাশ সার্চ", en: "bKash Search" },
  ];

  if (loading) {
    return (
      <div className="innova-portal-root d-flex align-items-center justify-content-center" data-portal-theme={theme}>
        <div className="text-center">
          <div className="spinner-border text-primary mb-3" role="status" />
          <p className="text-muted mb-0">
            {locale === "en" ? "Loading student dashboard..." : "শিক্ষার্থী ড্যাশবোর্ড লোড হচ্ছে..."}
          </p>
        </div>
      </div>
    );
  }

  if (!authState) return null;

  const contextValue: PortalAuthData = {
    user: authState.user,
    student: authState.student,
    mustChangePassword: authState.mustChangePassword,
    refreshAuth: fetchMe,
  };

  const displayName = String(authState.student?.sname || authState.user.name);
  const activeNavItem = mainNav.find((item) => item.href === pathname);
  const mobileTitle = activeNavItem
    ? locale === "en"
      ? activeNavItem.en
      : activeNavItem.bn
    : "Innova Portal";
  const isSubPage = pathname !== "/portal";

  const searchPlaceholder =
    locale === "en"
      ? "Search courses, payments, BTEB, profile..."
      : "পেমেন্ট, কোর্স, রেজিস্ট্রেশন বা প্রোফাইল খুঁজুন...";

  return (
    <PortalAuthContext.Provider value={contextValue}>
      <div className="innova-portal-root d-flex" data-testid="student-portal-shell" data-portal-theme={theme}>
        {sidebarOpen && (
          <div
            className="position-fixed top-0 start-0 w-100 h-100 bg-dark bg-opacity-50 d-lg-none"
            style={{ zIndex: 1040 }}
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Left Sidebar */}
        <aside
          className={`portal-sidebar d-flex flex-column flex-shrink-0 ${
            sidebarOpen ? "d-flex position-fixed top-0 start-0 h-100" : "d-none d-lg-flex"
          }`}
          style={{ zIndex: 1050 }}
        >
          <div className="p-20 d-flex align-items-center justify-content-between">
            <Link href="/portal" className="text-decoration-none d-flex align-items-center gap-10">
              <FaIcon name="squares-four" size={20} className="text-primary" />
              <span className="fw-bold fs-5 portal-heading">Innova Portal</span>
            </Link>
            <button
              type="button"
              className="btn btn-sm d-lg-none portal-btn-light rounded-10"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <FaIcon name="x" className="fs-5" />
            </button>
          </div>

          {/* Student Profile Header inside Sidebar */}
          <div className="px-20 pb-20 d-flex align-items-center gap-12">
            <StudentAvatar image={authState.student?.image} name={displayName} size={42} />
            <div className="overflow-hidden flex-grow-1">
              <div className="fw-semibold text-truncate portal-heading" style={{ fontSize: 14 }}>
                {displayName}
              </div>
              <div className="text-muted text-truncate" style={{ fontSize: 12 }}>
                {authState.student?.id ? `Student ID #${String(authState.student.id)}` : "Student Account"}
              </div>
            </div>
            <Link href="/portal/profile" title="Profile" className="portal-accent-text">
              <FaIcon name="user-gear" className="fs-5" />
            </Link>
          </div>

          {/* Main Menu */}
          <div className="px-16 flex-grow-1 overflow-auto">
            <ul className="list-unstyled d-flex flex-column gap-4 mb-16">
              {mainNav.map((item) => {
                const active = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`portal-nav-link ${active ? "active" : ""}`}
                    >
                      <FaIcon name={item.icon.replace(/^ph-/, "")} size={17} />
                      <span>{locale === "en" ? item.en : item.bn}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Bottom Actions */}
          <div className="p-16 d-flex flex-column gap-8">
            <Link
              href="/certificate-verify"
              className="btn btn-sm rounded-12 fw-semibold py-8 portal-btn-light"
            >
              <FaIcon name="seal-check" className="me-1" />
              {locale === "en" ? "Verify Certificate" : "সার্টিফিকেট যাচাই"}
            </Link>
            <Link
              href="/"
              className="btn btn-sm rounded-12 fw-semibold py-8 portal-btn-light"
            >
              <FaIcon name="globe" className="me-1" />
              {locale === "en" ? "Visit Website" : "মূল ওয়েবসাইট"}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-sm btn-outline-danger rounded-12 fw-semibold py-8"
            >
              <FaIcon name="sign-out" className="me-1" />
              {locale === "en" ? "Logout" : "লগআউট"}
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-grow-1 d-flex flex-column portal-main-wrap">
          {/* Top Bar */}
          <header className="portal-app-header px-12 px-md-24 py-10 py-md-14 d-flex flex-column gap-10">
            <div className="d-flex align-items-center justify-content-between gap-8">
              <div ref={searchWrapRef} className="d-flex align-items-center gap-8 flex-grow-1 min-w-0 position-relative" style={{ maxWidth: 520 }}>
                {isSubPage ? (
                  <Link
                    href="/portal"
                    className="btn btn-sm d-lg-none portal-btn-light rounded-12 d-inline-flex align-items-center justify-content-center flex-shrink-0"
                    style={{ width: 38, height: 38 }}
                    aria-label={locale === "en" ? "Back to Dashboard" : "ড্যাশবোর্ডে ফিরুন"}
                  >
                    <FaIcon name="arrow-left" className="fs-5" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm d-lg-none portal-btn-light rounded-12 d-inline-flex align-items-center justify-content-center flex-shrink-0"
                    style={{ width: 38, height: 38 }}
                    onClick={() => setSidebarOpen(true)}
                    aria-label="Open sidebar"
                  >
                    <FaIcon name="list" className="fs-5" />
                  </button>
                )}

                <div className="d-flex d-lg-none align-items-center gap-6 min-w-0">
                  <span className="fw-bold text-truncate portal-heading" style={{ fontSize: 16 }}>
                    {mobileTitle}
                  </span>
                </div>

                {isSubPage && (
                  <button
                    type="button"
                    className="btn btn-sm d-inline-flex d-lg-none portal-btn-light rounded-12 align-items-center justify-content-center flex-shrink-0 ms-auto"
                    style={{ width: 34, height: 34 }}
                    onClick={() => setSidebarOpen(true)}
                    aria-label="Open menu"
                  >
                    <FaIcon name="list" />
                  </button>
                )}

                <form onSubmit={handleSearchSubmit} className="portal-search-pill d-none d-md-flex align-items-center px-16 py-8 w-100 gap-10">
                  <FaIcon name="magnifying-glass" className="portal-accent-text" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchDropdownOpen(true);
                    }}
                    onFocus={() => searchQuery.trim() && setSearchDropdownOpen(true)}
                    placeholder={searchPlaceholder}
                    data-testid="portal-search-input"
                    className="border-0 bg-transparent w-100"
                    style={{ outline: "none", fontSize: 14 }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSearchDropdownOpen(false);
                      }}
                      className="btn btn-link p-0 text-muted"
                      aria-label="Clear search"
                    >
                      <FaIcon name="x" />
                    </button>
                  )}
                </form>

                {/* In-Portal Search Dropdown (stays in portal, shows "No match" cleanly) */}
                {searchDropdownOpen && searchQuery.trim() !== "" && (
                  <div
                    className="portal-card position-absolute start-0 w-100 p-8 shadow-lg d-none d-md-block"
                    style={{ top: "calc(100% + 6px)", zIndex: 1060 }}
                    data-testid="portal-search-dropdown"
                  >
                    {searchMatches.length === 0 ? (
                      <div className="px-12 py-10 text-muted small d-flex align-items-center gap-8">
                        <FaIcon name="info" />
                        <span>
                          {locale === "en"
                            ? `No match found for "${searchQuery.trim()}" in Student Portal.`
                            : `"${searchQuery.trim()}" এর জন্য পোর্টালে কোনো মিল পাওয়া যায়নি।`}
                        </span>
                      </div>
                    ) : (
                      <ul className="list-unstyled mb-0 d-flex flex-column gap-2">
                        {searchMatches.map((item) => (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              onClick={() => {
                                setSearchDropdownOpen(false);
                                setSearchQuery("");
                              }}
                              className="portal-nav-link py-8 px-12"
                            >
                              <FaIcon name={item.icon.replace(/^ph-/, "")} size={17} />
                              <span>{locale === "en" ? item.en : item.bn}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <div className="d-flex align-items-center gap-6 gap-sm-10 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileSearchOpen((v) => !v)}
                  className="btn btn-sm d-md-none rounded-pill portal-btn-light d-inline-flex align-items-center justify-content-center"
                  style={{ width: 34, height: 34 }}
                  aria-label="Toggle search"
                >
                  <FaIcon name={mobileSearchOpen ? "x" : "magnifying-glass"} />
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  data-testid="theme-toggle"
                  className="btn btn-sm rounded-pill px-10 px-md-12 py-6 d-inline-flex align-items-center gap-6 shadow-sm portal-btn-light"
                  title={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
                >
                  <FaIcon name={theme === "light" ? "moon" : "sun"} className={theme === "dark" ? "text-warning" : ""} />
                  <span className="d-none d-md-inline fw-semibold" style={{ fontSize: 12 }}>
                    {theme === "light" ? (locale === "en" ? "Dark" : "ডার্ক") : (locale === "en" ? "Light" : "লাইট")}
                  </span>
                </button>

                <div
                  className="d-inline-flex align-items-center portal-segmented-bar rounded-pill p-1 shadow-sm"
                  role="group"
                  aria-label="Language switcher"
                  data-testid="lang-switcher"
                >
                  <button
                    type="button"
                    onClick={() => setLocale("bn")}
                    className={`btn btn-sm rounded-pill px-8 px-md-10 py-2 fw-semibold ${
                      locale === "bn" ? "portal-btn-primary" : "portal-btn-ghost"
                    }`}
                    style={{ fontSize: 12 }}
                  >
                    BN
                  </button>
                  <button
                    type="button"
                    onClick={() => setLocale("en")}
                    className={`btn btn-sm rounded-pill px-8 px-md-10 py-2 fw-semibold ${
                      locale === "en" ? "portal-btn-primary" : "portal-btn-ghost"
                    }`}
                    style={{ fontSize: 12 }}
                  >
                    EN
                  </button>
                </div>

                {nowText.time && (
                  <div className="text-end d-none d-xl-block lh-sm">
                    <div className="fw-bold portal-heading" style={{ fontSize: 16 }}>
                      {nowText.time}
                    </div>
                    <div className="text-muted fw-medium" style={{ fontSize: 10 }}>
                      {nowText.date}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  data-testid="topbar-logout"
                  className="btn btn-sm btn-danger rounded-pill px-10 px-md-14 py-6 fw-semibold d-none d-sm-inline-flex align-items-center gap-6 shadow-sm"
                  aria-label={locale === "en" ? "Logout" : "লগআউট"}
                >
                  <FaIcon name="sign-out" />
                  <span>{locale === "en" ? "Logout" : "লগআউট"}</span>
                </button>
              </div>
            </div>

            {mobileSearchOpen && (
              <div className="d-md-none d-flex flex-column gap-8">
                <form onSubmit={handleSearchSubmit} className="portal-search-pill d-flex align-items-center px-14 py-8 w-100 gap-8">
                  <FaIcon name="magnifying-glass" className="portal-accent-text" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="border-0 bg-transparent w-100"
                    style={{ outline: "none", fontSize: 14 }}
                    autoFocus
                  />
                </form>
                {searchQuery.trim() !== "" && (
                  <div className="portal-card p-8">
                    {searchMatches.length === 0 ? (
                      <div className="px-10 py-6 text-muted small">
                        {locale === "en"
                          ? `No match found for "${searchQuery.trim()}".`
                          : `"${searchQuery.trim()}" এর কোনো মিল পাওয়া যায়নি।`}
                      </div>
                    ) : (
                      <div className="d-flex flex-column gap-4">
                        {searchMatches.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => {
                              setMobileSearchOpen(false);
                              setSearchQuery("");
                            }}
                            className="portal-nav-link py-6 px-10"
                          >
                            <FaIcon name={item.icon.replace(/^ph-/, "")} />
                            <span>{locale === "en" ? item.en : item.bn}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </header>

          {/* Forced Password Change Banner */}
          {authState.mustChangePassword && (
            <div className="px-12 px-md-24 pt-12 portal-no-print">
              <div className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-10 mb-0 rounded-16" data-testid="force-password-banner">
                <div className="small fw-semibold">
                  <FaIcon name="warning-circle" className="me-1" />
                  {locale === "en"
                    ? "Your password was reset by an administrator. Please set a new password immediately."
                    : "অ্যাডমিন আপনার পাসওয়ার্ড রিসেট করেছেন। নিরাপত্তার জন্য এখনই নতুন পাসওয়ার্ড সেট করুন।"}
                </div>
                {pathname !== "/portal/profile" && (
                  <Link href="/portal/profile#change-password" className="btn btn-sm btn-warning fw-bold rounded-pill px-14">
                    {locale === "en" ? "Change Password" : "পাসওয়ার্ড পরিবর্তন করুন"}
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Body */}
          <main className="flex-grow-1 px-0 px-md-12 py-14 pb-24 portal-main-body">
            <div className="container-fluid">{children}</div>
          </main>

          {/* Mobile Fixed Bottom Navigation */}
          <nav className="portal-mobile-bottom-nav d-lg-none" aria-label="Mobile navigation" data-testid="mobile-bottom-nav">
            {[
              { href: "/portal", icon: "ph-house", bn: "ড্যাশবোর্ড", en: "Home" },
              { href: "/portal/courses", icon: "ph-books", bn: "কোর্স", en: "Courses" },
              { href: "/portal/payments", icon: "ph-credit-card", bn: "পেমেন্ট", en: "Fees" },
              { href: "/portal/documents", icon: "ph-identification-card", bn: "ডকুমেন্ট", en: "Docs" },
              { href: "/portal/profile", icon: "ph-user", bn: "প্রোফাইল", en: "Profile" },
            ].map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`portal-mobile-bottom-link ${active ? "active" : ""}`}
                >
                  <FaIcon name={item.icon.replace(/^ph-/, "")} size={18} />
                  <span>{locale === "en" ? item.en : item.bn}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </PortalAuthContext.Provider>
  );
}
