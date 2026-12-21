"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { API_BASE_URL, ApiError, apiFetch, assetUrl, clearToken, getToken } from "@/lib/api";
import { LIVE_ADMIN_SIDEBAR, SidebarSubItem } from "@/components/admin/adminModules";
import { getRequiredPermissionsForRoute, MODULE_PERMISSIONS } from "@/lib/adminPermissions";
import TopbarStudentSearch from "@/components/admin/TopbarStudentSearch";
import { AdminThemeProvider, useAdminTheme } from "@/components/admin/AdminThemeProvider";
import { ActionIcon, FA_ICONS, getSidebarGroupIcon, NavIcon } from "@/components/admin/adminIcons";
import { AdminShellSkeleton } from "@/components/ui/Skeleton";
import "@/app/admin/admin.css";
import "@/app/admin/p13-tokens.css";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

interface AdminMeApiResponse {
  admin?: AuthUser;
  roles?: string[];
  permissions?: string[];
  is_super_admin?: boolean;
  id?: number;
  name?: string;
  email?: string;
}

export interface AdminAuthContextValue {
  admin: AuthUser | null;
  roles: string[];
  permissions: string[];
  isSuperAdmin: boolean;
  can: (permission: string) => boolean;
  canAny: (permissions: string[]) => boolean;
}

const AdminAuthContext = createContext<AdminAuthContextValue>({
  admin: null,
  roles: [],
  permissions: [],
  isSuperAdmin: false,
  can: () => false,
  canAny: () => false,
});

export function useAdminAuth(): AdminAuthContextValue {
  return useContext(AdminAuthContext);
}

/**
 * Declarative permission gate usable anywhere inside <AdminShell>.
 */
export function Can({
  perm,
  anyOf,
  fallback = null,
  children,
}: {
  perm?: string;
  anyOf?: string[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { can, canAny } = useAdminAuth();
  const allowed = perm ? can(perm) : anyOf ? canAny(anyOf) : true;
  return allowed ? <>{children}</> : <>{fallback}</>;
}

const ADMIN_CACHE_KEY = "innova_admin_me_cache";
const ADMIN_LOGO_CACHE_KEY = "innova_admin_site_logo";

export function clearAdminSessionCache(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(ADMIN_CACHE_KEY);
  } catch {
    // ignore
  }
}

export async function performAdminLogout(): Promise<void> {
  const currentToken = getToken("admin");
  clearAdminSessionCache();
  clearToken("admin");

  if (currentToken && typeof window !== "undefined") {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 800);
      await fetch(`${API_BASE_URL}/admin/auth/logout`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${currentToken}`,
        },
        keepalive: true,
        signal: controller.signal,
      });
      window.clearTimeout(timer);
    } catch {
      // ignore network/abort errors; local session is already cleared
    }
  }

  if (typeof window !== "undefined") {
    window.location.replace("/admin/login");
  }
}

export const DEDICATED_ADMIN_ROUTES: Record<string, string> = {
  admins: "/admin/admins",
  roles: "/admin/roles",
  shareholders: "/admin/shareholder",
  investments: "/admin/investment",
  "investment-withdraws": "/admin/investment-withdraw",
  "dividend-withdraws": "/admin/dividend-withdraw",
  users: "/admin/users",
  "course-categories": "/admin/coursecatg",
  courses: "/admin/courses",
  "training-materials": "/admin/training-materials",
  "question-bank": "/admin/question-bank",
  batches: "/admin/batchs",
  attendance: "/admin/attendance",
  "staff-attendance": "/admin/staff-attendance",
  biometric: "/admin/biometric",
  results: "/admin/results",
  students: "/admin/students",
  "document-requests": "/admin/document-requests",
  "student-notices": "/admin/student-notices",
  messages: "/admin/messages",
  admissions: "/admin/admission",
  sessions: "/admin/session",
  registrations: "/admin/registration",
  certificates: "/admin/certificate",
  "certificates-icbd": "/admin/certificate-icbd",
  "nsda-registrations": "/admin/nsda-registration",
  "nsda-certificates": "/admin/nsda-certificate",
  "fees-summary": "/admin/payments",
  fees: "/admin/payments/all",
  staff: "/admin/stuff",
  branches: "/admin/branchs",
  "income-categories": "/admin/inccategoris",
  incomes: "/admin/income",
  "expense-categories": "/admin/expcategoris",
  expenses: "/admin/expance",
  reports: "/admin/report",
  sliders: "/admin/slider",
  "cms-about": "/admin/cms-about",
  "blog-categories": "/admin/blogcatg",
  blogs: "/admin/blogs",
  seminars: "/admin/seminor",
  "seminar-registrations": "/admin/seminorreg",
  services: "/admin/services",
  products: "/admin/products",
  gallery: "/admin/gallery",
  reviews: "/admin/review",
  teams: "/admin/teams",
  "success-stories": "/admin/story",
  concerns: "/admin/concerns",
  workflows: "/admin/workflows",
  clients: "/admin/clients",
  technologies: "/admin/technologies",
  "bank-loans": "/admin/bank-loan",
  "emi-installments": "/admin/emi-installment",
  campaigns: "/admin/campaigns",
  coupons: "/admin/coupons",
  "campaign-report": "/admin/campaigns/report",
  templates: "/admin/templates",
  seo: "/admin/seo",
  settings: "/admin/settings",
};

function parseMeResponse(raw: AdminMeApiResponse | null | undefined): {
  user: AuthUser;
  roles: string[];
  permissions: string[];
  isSuperAdmin: boolean;
} {
  const userObj =
    raw?.admin && typeof raw.admin === "object"
      ? raw.admin
      : {
          id: Number(raw?.id ?? 0),
          name: String(raw?.name ?? "Admin"),
          email: String(raw?.email ?? ""),
        };

  const roles = Array.isArray(raw?.roles) ? raw.roles.map(String) : [];
  const permissions = Array.isArray(raw?.permissions) ? raw.permissions.map(String) : [];
  const isSuperAdmin = Boolean(raw?.is_super_admin) || roles.includes("Super Admin");

  return { user: userObj, roles, permissions, isSuperAdmin };
}

function getInitials(name: string): string {
  const parts = (name || "A").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0] || "A").slice(0, 2).toUpperCase();
}

function getContextAddAction(
  pathname: string,
  can: (perm: string) => boolean
): { label: string; href: string } | null {
  if (pathname.startsWith("/admin/payments") && can("fees-create")) {
    return { label: "Collect Fee", href: "/admin/payments/0/create" };
  }
  if (pathname.startsWith("/admin/courses") && can("course-create")) {
    return { label: "Add Course", href: "/admin/courses/create" };
  }
  if (pathname.startsWith("/admin/batchs") && can("batch-create")) {
    return { label: "Add Batch", href: "/admin/batchs/create" };
  }
  if (pathname.startsWith("/admin/income") && can("income-create")) {
    return { label: "Add Income", href: "/admin/income/create" };
  }
  if (pathname.startsWith("/admin/expance") && can("expanse-create")) {
    return { label: "Add Expense", href: "/admin/expance/create" };
  }
  if (pathname.startsWith("/admin/bank-loan") && can("bank-loan-create")) {
    return { label: "Add Loan", href: "/admin/bank-loan/create" };
  }
  if (can("student-create")) {
    return { label: "Add New", href: "/admin/students/create" };
  }
  if (can("fees-create")) {
    return { label: "Collect Fee", href: "/admin/payments/0/create" };
  }
  return null;
}

interface AdminShellProps {
  children: React.ReactNode;
  activeKey?: string;
  hideGreeting?: boolean;
}

function AdminShellInner({ children, activeKey }: AdminShellProps) {
  const router = useRouter();
  const pathname = usePathname() || "/admin";
  const { theme, toggleTheme } = useAdminTheme();

  const [admin, setAdmin] = useState<AuthUser | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [siteLogo, setSiteLogo] = useState<string>("");
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [groupBadges, setGroupBadges] = useState<Record<string, number>>({});
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [ready, setReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("innova_sidebar_collapsed") === "1") {
        setCollapsed(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("innova_sidebar_collapsed", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const defaultGroupId = (() => {
    for (const sec of LIVE_ADMIN_SIDEBAR) {
      for (const grp of sec.items) {
        if (grp.subItems.some((s) => s.targetKey === activeKey)) return grp.id;
      }
    }
    return "";
  })();
  const [openMenuId, setOpenMenuId] = useState<string>(defaultGroupId);

  const redirectToLoginWithNext = useCallback(() => {
    const search = typeof window !== "undefined" ? window.location.search : "";
    const fullPath = `${pathname || "/admin"}${search}`;
    const nextQuery =
      fullPath && fullPath !== "/admin/login" && fullPath.startsWith("/admin")
        ? `?next=${encodeURIComponent(fullPath)}`
        : "";
    if (typeof window !== "undefined") {
      window.location.replace(`/admin/login${nextQuery}`);
    } else {
      router.replace(`/admin/login${nextQuery}`);
    }
  }, [pathname, router]);

  useEffect(() => {
    let active = true;
    const token = getToken("admin");
    if (!token) {
      clearAdminSessionCache();
      redirectToLoginWithNext();
      return () => {
        active = false;
      };
    }

    if (typeof window !== "undefined") {
      try {
        const cachedLogo = window.sessionStorage.getItem(ADMIN_LOGO_CACHE_KEY);
        if (cachedLogo) {
          Promise.resolve().then(() => {
            if (active) setSiteLogo(cachedLogo);
          });
        }
      } catch {
        // ignore
      }
    }

    Promise.all([
      apiFetch<AdminMeApiResponse>("/admin/auth/me", { authRole: "admin" }),
      apiFetch<{ site_logo?: string }>("/settings").catch(() => ({ data: { site_logo: "" } })),
      apiFetch<{
        pending_approvals?: { total?: number; fees?: number; admissions?: number };
        certificate_queue?: { icbd_printing_queue?: number };
      }>("/admin/dashboard?range=7d", { authRole: "admin" }).catch(() => ({ data: null })),
    ])
      .then(([meRes, setRes, dashRes]) => {
        if (!active) return;
        const parsed = parseMeResponse(meRes.data);
        const logoUrl = setRes.data?.site_logo ? assetUrl(setRes.data.site_logo) : "";
        setAdmin(parsed.user);
        setRoles(parsed.roles);
        setPermissions(parsed.permissions);
        setIsSuperAdmin(parsed.isSuperAdmin);
        const pa = dashRes.data?.pending_approvals;
        const cq = dashRes.data?.certificate_queue;
        setPendingCount(Number(pa?.total ?? 0));
        setGroupBadges({
          "fees-menu": Number(pa?.fees ?? 0),
          "admission-menu": Number(pa?.admissions ?? 0),
          "cert-icbd-menu": Number(cq?.icbd_printing_queue ?? 0),
        });
        setAuthError("");
        if (logoUrl) {
          setSiteLogo(logoUrl);
          try {
            window.sessionStorage.setItem(ADMIN_LOGO_CACHE_KEY, logoUrl);
          } catch {
            // ignore
          }
        }
        setReady(true);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          clearAdminSessionCache();
          clearToken("admin");
          redirectToLoginWithNext();
        } else {
          setAdmin(null);
          setRoles([]);
          setPermissions([]);
          setIsSuperAdmin(false);
          setAuthError(err instanceof Error ? err.message : "Failed to verify admin session.");
          setReady(true);
        }
      });

    return () => {
      active = false;
    };
  }, [pathname, redirectToLoginWithNext]);

  const permSet = useMemo(() => new Set(permissions), [permissions]);

  const can = useCallback(
    (perm: string): boolean => {
      if (isSuperAdmin) return true;
      return permSet.has(perm);
    },
    [isSuperAdmin, permSet]
  );

  const canAny = useCallback(
    (perms: string[]): boolean => {
      if (isSuperAdmin) return true;
      return perms.some((p) => permSet.has(p));
    },
    [isSuperAdmin, permSet]
  );

  const authValue = useMemo<AdminAuthContextValue>(
    () => ({ admin, roles, permissions, isSuperAdmin, can, canAny }),
    [admin, roles, permissions, isSuperAdmin, can, canAny]
  );

  const visibleSidebar = useMemo(() => {
    return LIVE_ADMIN_SIDEBAR.map((sec) => {
      const items = sec.items
        .map((grp) => {
          const subItems = grp.subItems.filter((sub) => {
            const spec = MODULE_PERMISSIONS[sub.targetKey];
            return !spec ? true : sub.openCreate ? canAny(spec.create) : canAny(spec.list);
          });
          return { ...grp, subItems };
        })
        .filter((grp) => grp.subItems.length > 0);
      return { ...sec, items };
    }).filter((sec) => sec.items.length > 0);
  }, [canAny]);

  const canAccessSettings = canAny(MODULE_PERMISSIONS.settings.list);
  const canAccessReports = canAny(MODULE_PERMISSIONS.reports?.list || ["report-list"]);
  const canSearchStudents = canAny(MODULE_PERMISSIONS.students.list);
  // Auto-close mobile drawer on route change & lock body scroll when open
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [sidebarOpen]);

  const addAction = useMemo(() => {
    const dedupedListPages = [
      "/admin/students",
      "/admin/courses",
      "/admin/admission",
      "/admin/users",
      "/admin/roles",
      "/admin/shareholder",
      "/admin/bank-loan",
      "/admin/certificate-icbd",
      "/admin/batchs",
      "/admin/expance",
      "/admin/income",
      "/admin/payments/all",
      "/admin/report",
      "/admin/settings",
      "/admin/blogs",
      "/admin/registration",
    ];
    if (dedupedListPages.includes(pathname)) return null;
    return getContextAddAction(pathname, can);
  }, [pathname, can]);

  const requiredRoutePerms = useMemo(
    () => getRequiredPermissionsForRoute(pathname, activeKey),
    [pathname, activeKey]
  );
  const isRouteAllowed = !authError && (requiredRoutePerms === null || canAny(requiredRoutePerms));

  function handleSelectSubItem(sub: SidebarSubItem) {
    setSidebarOpen(false);
    const dedicated = DEDICATED_ADMIN_ROUTES[sub.targetKey];
    if (dedicated) {
      if (sub.reportTab && dedicated === "/admin/report") {
        router.push(`${dedicated}?tab=${encodeURIComponent(sub.reportTab)}`);
        return;
      }
      if (
        sub.openCreate &&
        !dedicated.endsWith("/all") &&
        dedicated !== "/admin/payments" &&
        dedicated !== "/admin/report" &&
        dedicated !== "/admin/seo" &&
        dedicated !== "/admin/settings"
      ) {
        router.push(`${dedicated}/create`);
        return;
      }
      router.push(dedicated);
      return;
    }
    router.push(`/admin?tab=${encodeURIComponent(sub.targetKey)}`);
  }

  const firstName = (admin?.name || "Admin").trim().split(/\s+/)[0];
  const isDashboard = pathname === "/admin";

  // Scroll active sidebar item into view cleanly on route load (P23 S1-S8)
  useEffect(() => {
    if (!ready || collapsed) return;
    const el = navRef.current?.querySelector(".p13-subbtn.active, .p13-nav-btn.active") as HTMLElement | null;
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "nearest", behavior: "auto" });
    }
  }, [ready, pathname, openMenuId, collapsed]);

  if (!ready) {
    return <AdminShellSkeleton pathname={pathname} />;
  }

  return (
    <AdminAuthContext.Provider value={authValue}>
      <div className="innova-admin-shell p13-shell">
        {sidebarOpen && (
          <div
            className="innova-sidebar-overlay d-lg-none"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside
          className={`p13-sidebar d-print-none ${sidebarOpen ? "open" : ""} ${collapsed ? "collapsed" : ""}`}
          aria-label="Sidebar Navigation"
        >
          <div className="p13-sidebar-brand">
            <button
              type="button"
              onClick={() => router.push("/admin")}
              className="p13-sidebar-brand-btn"
              title="INNOVA Admin Panel"
            >
              <span className="p13-brand-logo-box">
                <img
                  src={siteLogo || "/innova-logo.png"}
                  alt="INNOVA"
                  onError={(e) => {
                    const img = e.currentTarget as HTMLImageElement;
                    if (!img.src.endsWith("/innova-logo.png")) {
                      img.src = "/innova-logo.png";
                    }
                  }}
                />
              </span>
              {!collapsed && (
                <span className="p13-brand-text">
                  <span className="p13-brand-name">INNOVA</span>
                  <span className="p13-brand-sub">Admin Panel</span>
                </span>
              )}
            </button>
            {!collapsed && (
              <button
                type="button"
                className="p13-rail-toggle d-none d-lg-inline-flex"
                onClick={toggleCollapsed}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <ActionIcon icon={FA_ICONS.chevronLeft} />
              </button>
            )}
            <button
              type="button"
              className="p13-rail-toggle d-lg-none"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation"
            >
              <NavIcon icon={FA_ICONS.close} />
            </button>
          </div>

          {collapsed && (
            <button
              type="button"
              className="p13-rail-toggle mx-auto d-none d-lg-inline-flex mb-1"
              onClick={toggleCollapsed}
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <ActionIcon icon={FA_ICONS.chevronRight} />
            </button>
          )}

          <nav ref={navRef} className="p13-nav">
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                router.push("/admin");
              }}
              className={`p13-nav-btn ${isDashboard ? "active" : ""}`}
              title="Dashboard"
            >
              <span className="p13-nav-btn-lead">
                <NavIcon icon={FA_ICONS.dashboard} />
                {!collapsed && <span>Dashboard</span>}
              </span>
            </button>

            {visibleSidebar.map((sec) => (
              <div key={sec.heading} className="p13-nav-group">
                {!collapsed && <p className="p13-nav-label">{sec.heading}</p>}
                {sec.items.map((grp) => {
                  const isOpen = !collapsed && openMenuId === grp.id;
                  const subMatchesRoute = (s: SidebarSubItem) => {
                    const base = DEDICATED_ADMIN_ROUTES[s.targetKey];
                    if (base) {
                      if (s.openCreate) return pathname === `${base}/create`;
                      if (s.reportTab) return pathname === base && typeof window !== "undefined" && window.location.search.includes(`tab=${s.reportTab}`);
                      return pathname === base || (pathname.startsWith(`${base}/`) && !pathname.startsWith(`${base}/create`));
                    }
                    return s.targetKey === activeKey && !s.openCreate;
                  };
                  const hasActiveSub = grp.subItems.some(subMatchesRoute);
                  const badgeCount = groupBadges[grp.id] ?? 0;
                  return (
                    <div key={grp.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (collapsed) {
                            setCollapsed(false);
                            setOpenMenuId(grp.id);
                            try {
                              window.localStorage.setItem("innova_sidebar_collapsed", "0");
                            } catch {
                              // ignore
                            }
                            return;
                          }
                          setOpenMenuId((prev) => (prev === grp.id ? "" : grp.id));
                        }}
                        className={`p13-nav-btn ${hasActiveSub ? "active" : ""}`}
                        aria-expanded={isOpen}
                        title={collapsed ? (badgeCount > 0 ? `${grp.label} (${badgeCount})` : grp.label) : undefined}
                      >
                        <span className="p13-nav-btn-lead">
                          <NavIcon icon={getSidebarGroupIcon(grp.id)} />
                          {!collapsed && <span>{grp.label}</span>}
                        </span>
                        {!collapsed && (
                          <span className="p13-nav-btn-tail">
                            {badgeCount > 0 && (
                              <span className="p13-nav-badge">{badgeCount > 99 ? "99+" : badgeCount}</span>
                            )}
                            <ActionIcon icon={isOpen ? FA_ICONS.chevronDown : FA_ICONS.chevronRight} />
                          </span>
                        )}
                      </button>
                      {isOpen && (
                        <div className="p13-submenu">
                          {grp.subItems.map((sub) => (
                            <button
                              key={`${grp.id}-${sub.label}`}
                              type="button"
                              onClick={() => handleSelectSubItem(sub)}
                              className={`p13-subbtn ${subMatchesRoute(sub) ? "active" : ""}`}
                            >
                              {sub.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="p13-sidebar-footer">
            {canAccessSettings && (
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  router.push("/admin/settings");
                }}
                className={`p13-nav-btn ${activeKey === "settings" ? "active" : ""}`}
                title="Settings"
              >
                <span className="p13-nav-btn-lead">
                  <NavIcon icon={FA_ICONS.settings} />
                  {!collapsed && <span>Settings</span>}
                </span>
              </button>
            )}

            <Link href="/" className="p13-nav-btn" title="Public Site">
              <span className="p13-nav-btn-lead">
                <NavIcon icon={FA_ICONS.publicSite} />
                {!collapsed && <span>Public Site</span>}
              </span>
            </Link>

            <div className="p13-theme-row" title={collapsed ? "Toggle Dark Mode" : undefined}>
              {!collapsed ? (
                <>
                  <span className="p13-nav-btn-lead">
                    <NavIcon icon={theme === "dark" ? FA_ICONS.moon : FA_ICONS.sun} />
                    <span>Dark Mode</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={theme === "dark"}
                    aria-label="Toggle dark mode"
                    className="p13-switch"
                    onClick={toggleTheme}
                  >
                    <span className="p13-switch-knob" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="p13-rail-toggle"
                  aria-label="Toggle dark mode"
                  title="Toggle Dark Mode"
                >
                  <NavIcon icon={theme === "dark" ? FA_ICONS.moon : FA_ICONS.sun} />
                </button>
              )}
            </div>

            <div className="p13-user-card" title={collapsed ? `${admin?.name || "Admin"} — ${roles[0] || "Staff"}` : undefined}>
              <div className="p13-user-card-avatar">{getInitials(admin?.name || "Admin")}</div>
              {!collapsed && (
                <>
                  <div className="flex-grow-1 min-w-0">
                    <div
                      className="text-truncate"
                      style={{ fontSize: 14, fontWeight: 600, color: "var(--p13-text)", lineHeight: 1.25 }}
                    >
                      {admin?.name || "Admin"}
                    </div>
                    <div
                      className="text-truncate"
                      style={{ fontSize: 12, color: "var(--p13-muted)", lineHeight: 1.25 }}
                    >
                      {roles[0] || admin?.email || "Staff"}
                    </div>
                  </div>
                  <button
                    type="button"
                    title="Logout"
                    aria-label="Logout"
                    onClick={() => void performAdminLogout()}
                    className="p13-user-card-logout"
                  >
                    <NavIcon icon={FA_ICONS.logout} />
                  </button>
                </>
              )}
            </div>
          </div>
        </aside>

        <div className="p13-main">
          <header className="p13-topbar d-print-none">
            <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1">
              <button
                type="button"
                className="p13-icon-btn d-lg-none"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open menu"
              >
                <NavIcon icon={FA_ICONS.menu} />
              </button>
              {canSearchStudents && (
                <div className="d-none d-md-block" style={{ width: 280, maxWidth: "100%" }}>
                  <TopbarStudentSearch />
                </div>
              )}
            </div>

            <div className="d-flex align-items-center gap-2 flex-shrink-0">

              <Link
                href={can("document-approve") ? "/admin/document-requests" : "/admin/payments/all?status=1"}
                className="p13-icon-btn"
                title={pendingCount > 0 ? `${pendingCount} pending approvals` : "Pending approvals"}
                aria-label={pendingCount > 0 ? `${pendingCount} pending approvals` : "Pending approvals"}
              >
                <ActionIcon icon={FA_ICONS.bell} />
                {pendingCount > 0 ? (
                  <span className="p14-bell-count p13-num">{pendingCount > 99 ? "99+" : pendingCount}</span>
                ) : null}
              </Link>

              {canAccessReports && (
                <Link href="/admin/report" className="p13-btn-outline d-none d-md-inline-flex">
                  <ActionIcon icon={FA_ICONS.customize} />
                  <span>Reports</span>
                </Link>
              )}

              {addAction && (
                <Link href={addAction.href} className="p13-btn-primary text-nowrap">
                  <NavIcon icon={FA_ICONS.plus} />
                  <span>{addAction.label}</span>
                </Link>
              )}
            </div>
          </header>

          <main className="p13-content">
            {authError ? (
              <div className="p13-card text-center py-5 my-4 mx-auto" style={{ maxWidth: 540 }}>
                <h2 className="h5 fw-bold text-danger mb-2">Session Verification Error</h2>
                <p className="small mb-4" style={{ color: "var(--p13-muted)" }}>
                  {authError}
                </p>
                <button type="button" className="p13-btn-primary" onClick={() => window.location.reload()}>
                  Retry
                </button>
              </div>
            ) : isRouteAllowed ? (
              children
            ) : (
              <div className="p13-card text-center py-5 my-4 mx-auto" style={{ maxWidth: 540 }}>
                <div className="display-6 fw-bold mb-2" style={{ color: "var(--p13-danger)" }}>
                  403
                </div>
                <h2 className="h5 fw-bold mb-2">Access Denied</h2>
                <p className="small mb-4" style={{ color: "var(--p13-muted)" }}>
                  You do not have permission to view or perform actions on this page.
                </p>
                <Link href="/admin" className="p13-btn-primary">
                  Back to Dashboard
                </Link>
              </div>
            )}
          </main>
        </div>
      </div>
    </AdminAuthContext.Provider>
  );
}

export default function AdminShell(props: AdminShellProps) {
  return (
    <AdminThemeProvider>
      <AdminShellInner {...props} />
    </AdminThemeProvider>
  );
}
