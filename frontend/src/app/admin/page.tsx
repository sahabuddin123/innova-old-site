"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AdminShell, { DEDICATED_ADMIN_ROUTES } from "@/components/admin/AdminShell";
import { useAdminTheme } from "@/components/admin/AdminThemeProvider";
import { ActionIcon, FA_ICONS, NavIcon } from "@/components/admin/adminIcons";
import { DashboardSkeleton, ErrorStateCard, UpdatingIndicator, useDelayedLoading } from "@/components/ui/Skeleton";
import { apiFetch, assetUrl } from "@/lib/api";

type RangeKey = "12m" | "6m" | "30d" | "7d";

interface SparkPoint {
  label: string;
  value: number;
}

interface CollectionPoint {
  label: string;
  income: number;
  fees: number;
}

interface BranchShareItem {
  branch_id: number;
  name: string;
  value: number;
  pct: number;
}

interface RecentAdmissionItem {
  id: number;
  name: string;
  phone: string;
  image: string | null;
  course_name: string;
  date: string;
  amount: number;
  paid: number;
  course_fee: number;
  status_code: number;
  status: string;
}

interface EmiDueItem {
  id: number;
  loan_id: number;
  bank_name: string;
  billing_month: string;
  due_date: string;
  amount: number;
  status: string;
  is_overdue: boolean;
}

interface TopDueStudent {
  id: number;
  name: string;
  phone: string;
  payable: number;
  paid: number;
  due: number;
}

interface BatchSeatItem {
  id: number;
  batchnum: string;
  course_name: string;
  filled: number;
  capacity: number;
  pct: number;
  over_capacity: boolean;
}

interface DashboardPayload {
  permitted_widgets?: Record<string, boolean>;
  range?: RangeKey;
  pending_approvals?: {
    total: number;
    fees: number;
    documents: number;
    emis: number;
    admissions: number;
  };
  students?: {
    total?: number;
    active?: number;
    irregular?: number;
    complete?: number;
    restricted?: number;
    postponed?: number;
    unset?: number;
    registered?: number;
    new_this_month?: number;
    delta_pct?: number;
    sparkline?: SparkPoint[];
    pending_document_requests?: number;
    unpaid_registrations_count?: number;
  };
  batches?: {
    total?: number;
    running?: number;
    complete?: number;
    pending?: number;
    upcoming?: number;
  };
  batch_seat_fill?: BatchSeatItem[];
  courses?: { total?: number };
  payments?: {
    total_paid?: number;
    payable_amount?: number;
    total_due?: number;
    current_month_paid?: number;
    current_month_ho?: number;
    current_month_khaserhat?: number;
    today_collection?: number;
    today_ho?: number;
    today_khaserhat?: number;
    today_delta_pct?: number;
    today_sparkline?: SparkPoint[];
    month_income?: number;
    month_expense?: number;
    month_net?: number;
    month_income_label?: string;
    prev_month_income?: number;
    month_income_delta_pct?: number;
    month_income_sparkline?: SparkPoint[];
    pending_fees_count?: number;
    top_due_students?: TopDueStudent[];
  };
  charts?: {
    collection_series?: CollectionPoint[];
    yearly_earnings_year?: number;
    yearly_earnings_series?: Array<{ label: string; amount: number }>;
    pie_data?: number[];
    branch_share?: BranchShareItem[];
    branch_share_total?: number;
    branch_share_year?: number;
  };
  top_courses?: Array<{ id: number; name: string; count: number }>;
  recent_admissions?: {
    items: RecentAdmissionItem[];
    meta: { current_page: number; per_page: number; total: number; last_page: number };
  };
  loans?: {
    active_loans?: number;
    settled_loans?: number;
    overdue_count?: number;
    due_this_month?: number;
    due_this_month_count?: number;
    pending_approval_count?: number;
    total_outstanding?: number;
    total_principal?: number;
  };
  investors?: {
    active_count: number;
    total_count: number;
    total_invested: number;
    total_withdrawn: number;
    capital_balance: number;
    profit_paid_total: number;
    profit_paid_this_month: number;
    profit_payable_this_month: number;
    profit_pending_count: number;
  };
  emi_due_list?: EmiDueItem[];
  certificate_queue?: {
    icbd_printing_queue: number;
    icbd_waiting: number;
    icbd_delivered: number;
    icbd_cancelled: number;
    bteb_total: number;
    nsda_total: number;
  };
  active_campaigns?: Array<{
    id: number;
    name: string;
    discount_badge: string;
    ends_at_iso: string;
    ends_in_seconds: number;
    usage_limit: number | null;
    used_count: number;
    admissions_today: number;
    discount_given: number;
  }>;
}

function fmtTaka(val: number | undefined | null): string {
  const n = Number(val ?? 0);
  if (Number.isNaN(n)) return "৳0";
  const sign = n < 0 ? "-" : "";
  return `${sign}৳${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function fmtCompact(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}k`;
  return String(Math.round(val));
}

function fmtShortDate(dateStr: string): string {
  if (!dateStr) return "-";
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const d = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Dhaka" });
}

function initials(name: string): string {
  const parts = (name || "S").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0] || "S").slice(0, 2).toUpperCase();
}

function statusPillClass(code: number): string {
  if (code === 1 || code === 3) return "p13-pill p13-pill-success";
  if (code === 2 || code === 5) return "p13-pill p13-pill-amber";
  return "p13-pill p13-pill-danger";
}

function MiniSparkline({ data, color, id }: { data: SparkPoint[]; color: string; id: string }) {
  const safe = data.length > 1 ? data : [{ label: "A", value: 0 }, { label: "B", value: 0 }];
  const allZero = safe.every((p) => Number(p.value || 0) === 0);
  return (
    <div style={{ width: 92, height: 42, flexShrink: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={safe} margin={{ top: 4, right: 2, left: 2, bottom: 2 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={allZero ? 0.08 : 0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <YAxis hide domain={allZero ? [0, 1] : [0, "auto"]} />
          <Area
            type={allZero ? "linear" : "monotone"}
            dataKey="value"
            stroke={color}
            strokeWidth={allZero ? 1.6 : 2}
            fill={`url(#${id})`}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const { theme } = useAdminTheme();

  const [range, setRange] = useState<RangeKey>("12m");
  const [admPage, setAdmPage] = useState(1);
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showTopDue, setShowTopDue] = useState(false);

  // Backward-compatible redirect if an old bookmark visits /admin?tab=students etc.
  useEffect(() => {
    if (tabParam && DEDICATED_ADMIN_ROUTES[tabParam]) {
      router.replace(DEDICATED_ADMIN_ROUTES[tabParam]);
    }
  }, [tabParam, router]);

  const loadDashboard = useCallback(async (rng: RangeKey, page: number) => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<DashboardPayload>(
        `/admin/dashboard?range=${rng}&admissions_page=${page}&admissions_per_page=5`,
        { authRole: "admin" }
      );
      setData(res.data || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(range, admPage);
  }, [range, admPage, loadDashboard]);

  const showInitialSkeleton = useDelayedLoading(loading && !data, 120);
  const isRefreshing = loading && Boolean(data);

  const isDark = theme === "dark";
  const primaryColor = isDark ? "#4C93FF" : "#2E7CF6";
  const amberColor = isDark ? "#FBBF24" : "#F5A623";
  const successColor = isDark ? "#34D399" : "#22B573";
  const dangerColor = isDark ? "#FB7185" : "#F2596B";
  const gridColor = isDark ? "#22304D" : "#E6EAF3";
  const axisColor = isDark ? "#93A3BE" : "#5C687E";
  const donutColors = [primaryColor, amberColor, successColor];

  const pw = data?.permitted_widgets || {};
  const pend = data?.pending_approvals;
  const maxCourse = Math.max(1, ...(data?.top_courses || []).map((c) => c.count));
  const branchShare = data?.charts?.branch_share || [];
  const collectionSeries = data?.charts?.collection_series || [];
  const recentItems = data?.recent_admissions?.items || [];
  const recentMeta = data?.recent_admissions?.meta;
  const emiList = data?.emi_due_list || [];
  const certQ = data?.certificate_queue;
  const batchSeats = data?.batch_seat_fill || [];
  const topDue = data?.payments?.top_due_students || [];
  const monthNet = data?.payments?.month_net ?? 0;
  const yearlySeries = data?.charts?.yearly_earnings_series || [];
  const totalPaid = Number(data?.payments?.total_paid ?? 0);
  const totalPayable = Number(data?.payments?.payable_amount ?? 0);
  const totalDue = Number(data?.payments?.total_due ?? 0);
  const feePie = [
    { name: "Paid", value: Math.max(0, totalPaid), pct: totalPayable > 0 ? Math.round((totalPaid / totalPayable) * 1000) / 10 : 0 },
    { name: "Due", value: Math.max(0, totalDue), pct: totalPayable > 0 ? Math.round((totalDue / totalPayable) * 1000) / 10 : 0 },
  ];
  const studentCards = [
    { label: "Total Students", value: data?.students?.total ?? 0, href: "/admin/students", accent: primaryColor, bg: "var(--p13-primary-soft)" },
    { label: "Course Complete", value: data?.students?.complete ?? 0, href: "/admin/students?status=3", accent: successColor, bg: "var(--p13-success-bg)" },
    { label: "Active Students", value: data?.students?.active ?? 0, href: "/admin/students?status=1", accent: "#0EA5E9", bg: "var(--p13-primary-soft)" },
    { label: "Irregular Students", value: data?.students?.irregular ?? 0, href: "/admin/students?status=2", accent: amberColor, bg: "var(--p13-amber-bg)" },
    { label: "Postponed Students", value: data?.students?.postponed ?? 0, href: "/admin/students?status=5", accent: "#D97706", bg: "var(--p13-amber-bg)" },
    { label: "Restricted Students", value: data?.students?.restricted ?? 0, href: "/admin/students?status=4", accent: dangerColor, bg: "var(--p13-danger-bg)" },
    { label: "Registered Students", value: data?.students?.registered ?? 0, href: "/admin/registration", accent: "#14B8A6", bg: "var(--p13-success-bg)" },
  ];
  const batchCards = [
    { label: "Upcoming Batch", value: data?.batches?.upcoming ?? 0, href: "/admin/batchs?IsActive=2", accent: amberColor },
    { label: "Total Batch", value: data?.batches?.total ?? 0, href: "/admin/batchs", accent: primaryColor },
    { label: "Complete Batch", value: data?.batches?.complete ?? 0, href: "/admin/batchs?IsActive=3", accent: successColor },
    { label: "Running Batch", value: data?.batches?.running ?? 0, href: "/admin/batchs?IsActive=1", accent: "#0EA5E9" },
    { label: "Pending Batch", value: data?.batches?.pending ?? 0, href: "/admin/batchs?IsActive=0", accent: "#D97706" },
  ];

  if (showInitialSkeleton) {
    return <DashboardSkeleton />;
  }

  if (error && !data) {
    return <ErrorStateCard message={error} onRetry={() => loadDashboard(range, admPage)} />;
  }

  return (
    <div className={`d-flex flex-column gap-3 ${isRefreshing ? "p17-table-updating" : ""}`} aria-busy={loading}>
      {isRefreshing && (
        <div className="d-flex justify-content-end">
          <UpdatingIndicator label="Updating dashboard…" />
        </div>
      )}
      {error && <div className="alert alert-danger mb-0">{error}</div>}

      {/* P23: Explicit Dashboard H1 + greeting subtitle at very top */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h1 className="p14-page-title">
            <NavIcon icon={FA_ICONS.dashboard} />
            <span>Dashboard</span>
          </h1>
          <p className="p14-template-subtitle mb-0">INNOVA Computers BD live overview</p>
        </div>
      </div>

      {/* ROW 1: 4 Owner KPI Cards */}
      <div className="row g-3">
        {pw.finance !== false && (
          <div className="col-12 col-sm-6 col-xl-3">
            <div className="p13-card h-100 d-flex flex-column justify-content-between">
              <div className="d-flex align-items-center justify-content-between mb-1">
                <p className="p13-kpi-label mb-0">Today&apos;s Collection</p>
                <Link href="/admin/payments/all" style={{ color: "var(--p13-muted)" }} aria-label="View collections">
                  <ActionIcon icon={FA_ICONS.ellipsis} />
                </Link>
              </div>
              <div className="d-flex align-items-end justify-content-between gap-2">
                <div className="min-w-0">
                  <div className="p13-kpi-value">{loading ? "—" : fmtTaka(data?.payments?.today_collection)}</div>
                  <div className="d-flex flex-wrap gap-1 mt-2" style={{ fontSize: 11.5 }}>
                    <span className="p13-pill p13-pill-primary p13-num">
                      HO {fmtTaka(data?.payments?.today_ho)}
                    </span>
                    <span className="p13-pill p13-pill-success p13-num">
                      KH {fmtTaka(data?.payments?.today_khaserhat)}
                    </span>
                  </div>
                </div>
                <MiniSparkline
                  data={data?.payments?.today_sparkline || []}
                  color={(data?.payments?.today_delta_pct ?? 0) >= 0 ? successColor : primaryColor}
                  id="sparkToday14"
                />
              </div>
            </div>
          </div>
        )}

        {pw.finance !== false && (
          <div className="col-12 col-sm-6 col-xl-3">
            <div className="p13-card h-100 d-flex flex-column justify-content-between">
              <div className="d-flex align-items-center justify-content-between mb-1">
                <p className="p13-kpi-label mb-0">
                  Income vs Expense ({data?.payments?.month_income_label || "This Mo"})
                </p>
                <Link href="/admin/report?tab=monthly" style={{ color: "var(--p13-muted)" }} aria-label="View monthly report">
                  <ActionIcon icon={FA_ICONS.ellipsis} />
                </Link>
              </div>
              <div>
                <div className="d-flex align-items-baseline justify-content-between gap-2 flex-wrap">
                  <div className="p13-kpi-value">{loading ? "—" : fmtTaka(data?.payments?.month_income)}</div>
                  <span className={`p13-pill p13-num ${monthNet >= 0 ? "p13-pill-success" : "p13-pill-danger"}`}>
                    Net {fmtTaka(monthNet)}
                  </span>
                </div>
                <div className="d-flex align-items-center justify-content-between mt-2 small" style={{ color: "var(--p13-muted)" }}>
                  <span>
                    Exp:{" "}
                    <strong className="p13-num" style={{ color: "var(--p13-text)" }}>
                      {loading ? "—" : fmtTaka(data?.payments?.month_expense)}
                    </strong>
                  </span>
                  {(data?.payments?.month_income ?? 0) === 0 ? (
                    <span className="p13-num">By invoice date</span>
                  ) : (data?.payments?.prev_month_income ?? 0) > 0 ? (
                    <span className="p13-num">Prev: {fmtCompact(data?.payments?.prev_month_income ?? 0)}</span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="p13-card h-100 d-flex flex-column justify-content-between">
            <div className="d-flex align-items-center justify-content-between mb-1">
              <p className="p13-kpi-label mb-0">Pending Approvals</p>
              <Link href="/admin/payments/all?status=1" style={{ color: "var(--p13-muted)" }} aria-label="View pending approvals">
                <ActionIcon icon={FA_ICONS.ellipsis} />
              </Link>
            </div>
            <div>
              <div className="p13-kpi-value">{loading ? "—" : pend?.total ?? 0}</div>
              <div className="d-flex flex-wrap gap-1 mt-2">
                <Link href="/admin/payments/all?status=1" className="p13-pill p13-pill-amber text-decoration-none">
                  Fees {pend?.fees ?? 0}
                </Link>
                <Link href="/admin/admission" className="p13-pill p13-pill-primary text-decoration-none">
                  Leads {pend?.admissions ?? 0}
                </Link>
                <Link href="/admin/emi-installment" className="p13-pill p13-pill-danger text-decoration-none">
                  EMI {pend?.emis ?? 0}
                </Link>
                <Link href="/admin/document-requests" className="p13-pill text-decoration-none" style={{ background: "var(--p13-surface-subtle)", color: "var(--p13-text)" }}>
                  Docs {pend?.documents ?? 0}
                </Link>
              </div>
            </div>
          </div>
        </div>

        {pw.finance !== false && (
          <div className="col-12 col-sm-6 col-xl-3">
            <div className="p13-card h-100 d-flex flex-column justify-content-between position-relative">
              <div className="d-flex align-items-center justify-content-between mb-1">
                <p className="p13-kpi-label mb-0">Total Due</p>
                <Link href="/admin/students" style={{ color: "var(--p13-muted)" }} aria-label="View students">
                  <ActionIcon icon={FA_ICONS.ellipsis} />
                </Link>
              </div>
              <div>
                <div className="p13-kpi-value">{loading ? "—" : fmtTaka(data?.payments?.total_due)}</div>
                <div className="d-flex align-items-center justify-content-between mt-2">
                  <button
                    type="button"
                    onClick={() => setShowTopDue((v) => !v)}
                    className="p-0 small fw-semibold text-decoration-none"
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--p13-primary)",
                      fontSize: 12.5,
                      cursor: "pointer",
                    }}
                  >
                    {showTopDue ? "Hide Top 5 Due" : "View Top 5 Due"}
                  </button>
                  <span className="small p13-num" style={{ color: "var(--p13-muted)" }}>
                    {data?.students?.total ?? 0} students
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Expandable Top-5 Due Students Drawer (when clicked from Total Due card) */}
      {showTopDue && topDue.length > 0 && (
        <div className="p13-card">
          <div className="d-flex align-items-center justify-content-between mb-2">
            <h2 className="p13-card-title mb-0">Top 5 Due Students</h2>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => setShowTopDue(false)}
            >
              Close
            </button>
          </div>
          <div className="table-responsive">
            <table className="p13-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Phone</th>
                  <th className="text-end">Payable</th>
                  <th className="text-end">Paid</th>
                  <th className="text-end">Due</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {topDue.map((st) => (
                  <tr key={st.id}>
                    <td className="fw-semibold">{st.name}</td>
                    <td className="p13-num" style={{ color: "var(--p13-muted)" }}>{st.phone || "-"}</td>
                    <td className="text-end p13-num">{fmtTaka(st.payable)}</td>
                    <td className="text-end p13-num">{fmtTaka(st.paid)}</td>
                    <td className="text-end p13-num fw-bold" style={{ color: "var(--p13-danger-text)" }}>
                      {fmtTaka(st.due)}
                    </td>
                    <td className="text-end">
                      <Link href={`/admin/students/${st.id}/view`} className="p13-pill p13-pill-primary text-decoration-none">
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* LIVE OVERVIEW SECTION A: Students (7 clickable cards) */}
      {(pw.students !== false || pw.registrations !== false) && (
        <section>
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 px-1">
            <h2 className="p13-card-title mb-0" style={{ fontSize: 13.5, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--p13-muted)" }}>
              Students
            </h2>
            {(data?.students?.unset ?? 0) > 0 && (
              <Link href="/admin/students" className="p13-pill p13-pill-amber text-decoration-none" style={{ fontSize: 11.5 }}>
                +{data?.students?.unset} unset status (total {data?.students?.total ?? 0})
              </Link>
            )}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(142px, 1fr))",
              gap: 10,
            }}
          >
            {studentCards.map((c) => (
              <Link
                key={c.label}
                href={c.href}
                className="p13-card h-100 d-block text-decoration-none"
                style={{ padding: "14px 14px", borderLeft: `3.5px solid ${c.accent}` }}
              >
                <div
                  className="fw-semibold text-uppercase"
                  style={{ fontSize: 10.5, letterSpacing: "0.04em", color: c.accent, lineHeight: 1.3, minHeight: "2.6em" }}
                >
                  {c.label}
                </div>
                <div className="p13-num fw-bold mt-1" style={{ fontSize: 22, color: "var(--p13-text)" }}>
                  {loading ? "—" : c.value.toLocaleString("en-US")}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* LIVE OVERVIEW SECTION B: Batches (5 clickable cards) */}
      {pw.batches !== false && (
        <section>
          <div className="d-flex align-items-center justify-content-between mb-2 px-1">
            <h2 className="p13-card-title mb-0" style={{ fontSize: 13.5, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--p13-muted)" }}>
              Batches
            </h2>
          </div>
          <div className="row g-2">
            {batchCards.map((b) => (
              <div key={b.label} className="col-6 col-sm-4 col-lg">
                <Link
                  href={b.href}
                  className="p13-card h-100 d-block text-decoration-none"
                  style={{ padding: "14px 16px", borderLeft: `3.5px solid ${b.accent}` }}
                >
                  <div className="fw-semibold text-uppercase text-truncate" style={{ fontSize: 10.5, letterSpacing: "0.04em", color: b.accent }}>
                    {b.label}
                  </div>
                  <div className="p13-num fw-bold mt-1" style={{ fontSize: 22, color: "var(--p13-text)" }}>
                    {loading ? "—" : b.value.toLocaleString("en-US")}
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* LIVE OVERVIEW SECTION C: Money (4 clickable cards + HO/Khaserhat split) */}
      {pw.finance !== false && (
        <section>
          <div className="d-flex align-items-center justify-content-between mb-2 px-1">
            <h2 className="p13-card-title mb-0" style={{ fontSize: 13.5, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--p13-muted)" }}>
              Money (Course &amp; Registration Fees)
            </h2>
          </div>
          <div className="row g-2">
            <div className="col-12 col-sm-6 col-xl-3">
              <Link
                href="/admin/payments/all"
                className="p13-card h-100 d-block text-decoration-none"
                style={{ padding: "14px 16px", borderLeft: `3.5px solid ${primaryColor}` }}
              >
                <div className="fw-semibold text-uppercase" style={{ fontSize: 10.5, letterSpacing: "0.04em", color: primaryColor }}>
                  Earning This Month ({data?.payments?.month_income_label || "This Mo"})
                </div>
                <div className="p13-num fw-bold mt-1" style={{ fontSize: 22, color: "var(--p13-text)" }}>
                  {loading ? "—" : fmtTaka(data?.payments?.current_month_paid)}
                </div>
                <div className="d-flex flex-wrap gap-1 mt-1" style={{ fontSize: 11 }}>
                  <span className="p13-pill p13-pill-primary p13-num">HO {fmtTaka(data?.payments?.current_month_ho)}</span>
                  <span className="p13-pill p13-pill-success p13-num">KH {fmtTaka(data?.payments?.current_month_khaserhat)}</span>
                </div>
              </Link>
            </div>
            <div className="col-12 col-sm-6 col-xl-3">
              <Link
                href="/admin/payments/all"
                className="p13-card h-100 d-block text-decoration-none"
                style={{ padding: "14px 16px", borderLeft: `3.5px solid ${successColor}` }}
              >
                <div className="fw-semibold text-uppercase" style={{ fontSize: 10.5, letterSpacing: "0.04em", color: successColor }}>
                  Total Paid
                </div>
                <div className="p13-num fw-bold mt-1" style={{ fontSize: 22, color: "var(--p13-text)" }}>
                  {loading ? "—" : fmtTaka(totalPaid)}
                </div>
                <div className="small mt-1" style={{ color: "var(--p13-muted)", fontSize: 11.5 }}>All approved fee payments</div>
              </Link>
            </div>
            <div className="col-12 col-sm-6 col-xl-3">
              <Link
                href="/admin/students"
                className="p13-card h-100 d-block text-decoration-none"
                style={{ padding: "14px 16px", borderLeft: "3.5px solid #0EA5E9" }}
              >
                <div className="fw-semibold text-uppercase" style={{ fontSize: 10.5, letterSpacing: "0.04em", color: "#0EA5E9" }}>
                  Total Payable
                </div>
                <div className="p13-num fw-bold mt-1" style={{ fontSize: 22, color: "var(--p13-text)" }}>
                  {loading ? "—" : fmtTaka(totalPayable)}
                </div>
                <div className="small mt-1" style={{ color: "var(--p13-muted)", fontSize: 11.5 }}>Sum of student balances</div>
              </Link>
            </div>
            <div className="col-12 col-sm-6 col-xl-3">
              <Link
                href="/admin/students"
                className="p13-card h-100 d-block text-decoration-none"
                style={{ padding: "14px 16px", borderLeft: `3.5px solid ${amberColor}` }}
              >
                <div className="fw-semibold text-uppercase" style={{ fontSize: 10.5, letterSpacing: "0.04em", color: amberColor }}>
                  Total Due
                </div>
                <div className="p13-num fw-bold mt-1" style={{ fontSize: 22, color: "var(--p13-text)" }}>
                  {loading ? "—" : fmtTaka(totalDue)}
                </div>
                <div className="small mt-1 p13-num" style={{ color: "var(--p13-muted)", fontSize: 11.5 }}>
                  Payable − Paid = {fmtTaka(totalPayable - totalPaid)}
                </div>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* LIVE OVERVIEW CHARTS: Yearly Earnings Overview (8 cols) + Course Fee Paid/Due Donut (4 cols) */}
      {pw.finance !== false && (
        <div className="row g-3">
          <div className="col-12 col-xl-8">
            <div className="p13-card h-100">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h2 className="p13-card-title mb-0">
                  Yearly Earnings Overview ({data?.charts?.yearly_earnings_year ?? 2026})
                </h2>
                <span className="small p13-num fw-semibold" style={{ color: "var(--p13-primary)" }}>
                  Total {fmtTaka(yearlySeries.reduce((s, x) => s + x.amount, 0))}
                </span>
              </div>
              <div style={{ width: "100%", height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={yearlySeries} margin={{ top: 10, right: 12, left: -6, bottom: 0 }}>
                    <defs>
                      <linearGradient id="fillYearlyFees" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={primaryColor} stopOpacity={0.22} />
                        <stop offset="100%" stopColor={primaryColor} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={gridColor} strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: axisColor, fontSize: 11.5 }} />
                    <YAxis axisLine={false} tickLine={false} domain={[0, "auto"]} tickFormatter={(v) => `৳${fmtCompact(Number(v))}`} tick={{ fill: axisColor, fontSize: 11 }} />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="p13-chart-tooltip">
                            <div className="fw-bold">{label} {data?.charts?.yearly_earnings_year ?? 2026}</div>
                            <div className="p13-num" style={{ color: primaryColor }}>
                              {fmtTaka(Number(payload[0]?.value ?? 0))}
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Area
                      type="monotone"
                      name="Fee Earnings"
                      dataKey="amount"
                      stroke={primaryColor}
                      strokeWidth={2.5}
                      fill="url(#fillYearlyFees)"
                      dot={{ r: 3, fill: primaryColor }}
                      activeDot={{ r: 5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="col-12 col-xl-4">
            <div className="p13-card h-100 d-flex flex-column">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <h2 className="p13-card-title mb-0">Total Course Fee</h2>
                <Link href="/admin/payments/all" className="small fw-semibold text-decoration-none" style={{ color: "var(--p13-primary)" }}>
                  Details
                </Link>
              </div>
              <div className="position-relative" style={{ width: "100%", height: 185 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={feePie}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={3}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      <Cell fill={primaryColor} />
                      <Cell fill={dangerColor} />
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload as { name: string; value: number; pct: number };
                        return (
                          <div className="p13-chart-tooltip">
                            <div className="fw-bold">{item.name}</div>
                            <div className="p13-num">{fmtTaka(item.value)} ({item.pct}%)</div>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="position-absolute top-50 start-50 translate-middle text-center pe-none" style={{ lineHeight: 1.2 }}>
                  <div className="p13-num fw-bold" style={{ fontSize: 17, color: "var(--p13-text)" }}>
                    {fmtCompact(totalPayable)}
                  </div>
                  <div className="small" style={{ color: "var(--p13-muted)" }}>Payable</div>
                </div>
              </div>
              <div className="d-flex flex-column gap-2 mt-auto pt-2" style={{ fontSize: 12.5 }}>
                <div className="d-flex align-items-center justify-content-between">
                  <span className="d-flex align-items-center gap-2">
                    <span style={{ width: 9, height: 9, borderRadius: 99, background: primaryColor, display: "inline-block" }} />
                    <span>Paid</span>
                  </span>
                  <span className="p13-num fw-bold">{fmtTaka(totalPaid)} ({feePie[0].pct}%)</span>
                </div>
                <div className="d-flex align-items-center justify-content-between">
                  <span className="d-flex align-items-center gap-2">
                    <span style={{ width: 9, height: 9, borderRadius: 99, background: dangerColor, display: "inline-block" }} />
                    <span>Due</span>
                  </span>
                  <span className="p13-num fw-bold">{fmtTaka(totalDue)} ({feePie[1].pct}%)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROW 2: Collection Report Chart (8 cols) + Action Queue (4 cols) */}
      <div className="row g-3">
        {pw.finance !== false && (
          <div className="col-12 col-xl-8">
            <div className="p13-card h-100">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <div className="d-flex align-items-center gap-3 flex-wrap">
                  <h2 className="p13-card-title mb-0">Collection Report</h2>
                  <div className="p13-range-tabs" role="tablist" aria-label="Chart range">
                    {(["12m", "6m", "30d", "7d"] as RangeKey[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={range === key}
                        className={`p13-range-tab ${range === key ? "active" : ""}`}
                        onClick={() => setRange(key)}
                      >
                        {key.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="p13-btn-outline"
                  style={{ height: 34, padding: "0 12px", fontSize: 12 }}
                >
                  <ActionIcon icon={FA_ICONS.pdf} />
                  <span>Export PDF</span>
                </button>
              </div>

              <div className="d-flex align-items-center gap-4 mb-2 small" style={{ color: "var(--p13-muted)" }}>
                <span className="d-inline-flex align-items-center gap-2">
                  <span style={{ width: 10, height: 10, borderRadius: 99, background: primaryColor, display: "inline-block" }} />
                  Total Income
                </span>
                <span className="d-inline-flex align-items-center gap-2">
                  <span style={{ width: 10, height: 10, borderRadius: 99, background: amberColor, display: "inline-block" }} />
                  Fees Collected
                </span>
              </div>

              <div style={{ width: "100%", height: 265 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={collectionSeries} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="fillInc" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={primaryColor} stopOpacity={0.14} />
                        <stop offset="100%" stopColor={primaryColor} stopOpacity={0.01} />
                      </linearGradient>
                      <linearGradient id="fillFee" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={amberColor} stopOpacity={0.12} />
                        <stop offset="100%" stopColor={amberColor} stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={gridColor} strokeDasharray="4 4" vertical={false} />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: axisColor, fontSize: 11.5 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      domain={[0, "auto"]}
                      allowDataOverflow={false}
                      tickFormatter={fmtCompact}
                      tick={{ fill: axisColor, fontSize: 11.5 }}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="p13-chart-tooltip">
                            <div className="fw-bold mb-1">{label}</div>
                            {payload.map((entry) => (
                              <div key={String(entry.dataKey)} className="d-flex justify-content-between gap-3 p13-num">
                                <span style={{ color: "var(--p13-muted)" }}>{entry.name}</span>
                                <strong style={{ color: entry.color }}>{fmtTaka(Number(entry.value ?? 0))}</strong>
                              </div>
                            ))}
                          </div>
                        );
                      }}
                    />
                    <Area
                      type="monotone"
                      name="Income"
                      dataKey="income"
                      stroke={primaryColor}
                      strokeWidth={2.4}
                      fill="url(#fillInc)"
                      dot={false}
                      activeDot={{ r: 5 }}
                    />
                    <Area
                      type="monotone"
                      name="Fees"
                      dataKey="fees"
                      stroke={amberColor}
                      strokeWidth={2.2}
                      fill="url(#fillFee)"
                      dot={false}
                      activeDot={{ r: 5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Action Queue (4 cols) */}
        <div className="col-12 col-xl-4">
          <div className="p13-card h-100 d-flex flex-column">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h2 className="p13-card-title mb-0">Action Queue</h2>
              <Link href="/admin/emi-installment" className="small fw-semibold text-decoration-none" style={{ color: "var(--p13-primary)" }}>
                Manage EMIs
              </Link>
            </div>

            <div className="d-flex flex-column gap-2 mb-3">
              {pw.loans !== false && emiList.length > 0 ? (
                emiList.map((e) => (
                  <Link
                    key={e.id}
                    href={`/admin/bank-loan/${e.loan_id}/view`}
                    className="d-flex align-items-center justify-content-between gap-2 px-3 py-2 rounded-3 text-decoration-none"
                    style={{
                      background: "var(--p13-surface-subtle)",
                      border: "1px solid var(--p13-border-subtle)",
                      color: "var(--p13-text)",
                    }}
                  >
                    <div className="min-w-0">
                      <div className="fw-semibold text-truncate" style={{ fontSize: 13 }} title={e.bank_name}>
                        {e.bank_name}
                      </div>
                      <div className="small d-inline-flex align-items-center gap-1" style={{ color: "var(--p13-muted)" }}>
                        <ActionIcon icon={FA_ICONS.clock} />
                        <span>Due {fmtShortDate(e.due_date)}</span>
                      </div>
                    </div>
                    <div className="text-end flex-shrink-0">
                      <div className="p13-num fw-bold" style={{ fontSize: 13.5 }}>{fmtTaka(e.amount)}</div>
                      <span className={e.is_overdue ? "p13-pill p13-pill-danger" : "p13-pill p13-pill-amber"}>
                        {e.is_overdue ? "Overdue" : "Pending"}
                      </span>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="small px-3 py-2 rounded-3" style={{ background: "var(--p13-surface-subtle)", color: "var(--p13-muted)" }}>
                  No pending EMI installments this month.
                </div>
              )}
            </div>

            <div className="mt-auto d-grid gap-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <Link
                href="/admin/certificate-icbd"
                className="d-block text-decoration-none px-3 py-2 rounded-3"
                style={{ background: "var(--p13-amber-bg)" }}
              >
                <div className="small fw-semibold" style={{ color: "var(--p13-amber-text)" }}>Cert Queue</div>
                <div className="p13-num fw-bold fs-5" style={{ color: "var(--p13-amber-text)" }}>
                  {certQ?.icbd_printing_queue ?? 0}
                </div>
              </Link>
              <Link
                href="/admin/admission"
                className="d-block text-decoration-none px-3 py-2 rounded-3"
                style={{ background: "var(--p13-primary-soft)" }}
              >
                <div className="small fw-semibold" style={{ color: "var(--p13-primary)" }}>New Leads</div>
                <div className="p13-num fw-bold fs-5" style={{ color: "var(--p13-primary)" }}>
                  {pend?.admissions ?? 0}
                </div>
              </Link>
              <Link
                href="/admin/document-requests"
                className="d-block text-decoration-none px-3 py-2 rounded-3"
                style={{ background: "var(--p13-surface-subtle)", border: "1px solid var(--p13-border-subtle)" }}
              >
                <div className="small fw-semibold" style={{ color: "var(--p13-muted)" }}>Doc Requests</div>
                <div className="p13-num fw-bold fs-5" style={{ color: "var(--p13-text)" }}>
                  {pend?.documents ?? 0}
                </div>
              </Link>
              <Link
                href="/admin/payments/all?status=1"
                className="d-block text-decoration-none px-3 py-2 rounded-3"
                style={{ background: "var(--p13-success-bg)" }}
              >
                <div className="small fw-semibold" style={{ color: "var(--p13-success-text)" }}>Pending Fees</div>
                <div className="p13-num fw-bold fs-5" style={{ color: "var(--p13-success-text)" }}>
                  {pend?.fees ?? 0}
                </div>
              </Link>
            </div>

            {data?.active_campaigns && data.active_campaigns.length > 0 && (
              <div className="mt-3 pt-3 border-top">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <span className="small fw-bold" style={{ color: "var(--p13-text)" }}>Active Campaigns</span>
                  <Link href="/admin/campaigns" className="small fw-semibold text-decoration-none" style={{ color: "var(--p13-primary)" }}>
                    View All
                  </Link>
                </div>
                <div className="d-flex flex-column gap-2">
                  {data.active_campaigns.slice(0, 2).map((ac) => (
                    <Link
                      key={ac.id}
                      href="/admin/campaigns/report"
                      className="d-flex align-items-center justify-content-between gap-2 px-3 py-2 rounded-3 text-decoration-none"
                      style={{
                        background: "var(--p13-surface-subtle)",
                        border: "1px solid var(--p13-border-subtle)",
                        color: "var(--p13-text)",
                      }}
                    >
                      <div className="min-w-0">
                        <div className="fw-semibold text-truncate" style={{ fontSize: 12.5 }}>{ac.name}</div>
                        <div className="small" style={{ color: "var(--p13-muted)" }}>
                          {ac.admissions_today} today · {ac.used_count}/{ac.usage_limit ?? "∞"} used
                        </div>
                      </div>
                      <div className="text-end flex-shrink-0">
                        <span className="p13-pill p13-pill-danger">{ac.discount_badge}</span>
                        <div className="small fw-semibold mt-1" style={{ fontSize: 11, color: "var(--p13-success)" }}>
                          {fmtTaka(ac.discount_given)}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ROW 3: Batch Seat Fill (4 cols) + Branch Share Donut (4 cols) + Recent Admissions (4 cols) */}
      <div className="row g-3">
        {pw.batches !== false && (
          <div className="col-12 col-xl-4">
            <div className="p13-card h-100 d-flex flex-column">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h2 className="p13-card-title mb-0">Batch Seat Fill</h2>
                <Link href="/admin/batchs" className="small fw-semibold text-decoration-none" style={{ color: "var(--p13-primary)" }}>
                  {data?.batches?.running ?? 0} Running
                </Link>
              </div>
              <div className="d-flex flex-column gap-3 flex-grow-1 justify-content-center">
                {batchSeats.length === 0 ? (
                  <div className="small" style={{ color: "var(--p13-muted)" }}>No running batches found.</div>
                ) : (
                  batchSeats.map((b) => (
                    <div key={b.id}>
                      <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                        <Link
                          href={`/admin/batchs/${b.id}/view`}
                          className="text-truncate text-decoration-none fw-semibold"
                          style={{ fontSize: 12.5, color: "var(--p13-text)" }}
                          title={`${b.batchnum} — ${b.course_name}`}
                        >
                          {b.batchnum}
                        </Link>
                        <span
                          className="p13-num fw-bold text-nowrap d-inline-flex align-items-center gap-1"
                          style={{
                            fontSize: 12,
                            color: b.over_capacity ? "var(--p13-danger-text)" : "var(--p13-text)",
                          }}
                        >
                          <span>{b.filled}/{b.capacity}</span>
                          {b.over_capacity && b.filled > b.capacity && (
                            <span className="p13-pill p13-pill-danger" style={{ fontSize: 10, height: 18, minHeight: 18, padding: "0 6px" }}>
                              +{b.filled - b.capacity} over
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="p13-bar-track">
                        <div
                          className="p13-bar-fill"
                          style={{
                            width: `${Math.min(100, Math.max(4, b.pct))}%`,
                            background: b.over_capacity
                              ? dangerColor
                              : b.pct >= 85
                              ? amberColor
                              : primaryColor,
                          }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {pw.finance !== false && (
          <div className="col-12 col-xl-4">
            <div className="p13-card h-100 d-flex flex-column">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <h2 className="p13-card-title mb-0">Branch Share ({data?.charts?.branch_share_year ?? 2026})</h2>
                <Link href="/admin/report?tab=monthly" style={{ color: "var(--p13-muted)" }} aria-label="Branch report">
                  <ActionIcon icon={FA_ICONS.ellipsis} />
                </Link>
              </div>

              <div className="position-relative" style={{ width: "100%", height: 195 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={branchShare}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={54}
                      outerRadius={78}
                      paddingAngle={3}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {branchShare.map((entry, idx) => (
                        <Cell key={entry.branch_id} fill={donutColors[idx % donutColors.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload as BranchShareItem;
                        return (
                          <div className="p13-chart-tooltip">
                            <div className="fw-bold">{item.name}</div>
                            <div className="p13-num">
                              {fmtTaka(item.value)} ({item.pct}%)
                            </div>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div
                  className="position-absolute top-50 start-50 translate-middle text-center pe-none"
                  style={{ lineHeight: 1.2 }}
                >
                  <div className="p13-num fw-bold" style={{ fontSize: 18, color: "var(--p13-text)" }}>
                    {fmtCompact(data?.charts?.branch_share_total ?? branchShare.reduce((s, x) => s + x.value, 0))}
                  </div>
                  <div className="small" style={{ color: "var(--p13-muted)" }}>Total</div>
                </div>
              </div>

              <div className="d-flex flex-column gap-2 mt-auto pt-2">
                {branchShare.map((b, idx) => (
                  <div key={b.branch_id} className="d-flex align-items-center justify-content-between" style={{ fontSize: 12.5 }}>
                    <span className="d-flex align-items-center gap-2 min-w-0">
                      <span
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: 99,
                          background: donutColors[idx % donutColors.length],
                          display: "inline-block",
                          flexShrink: 0,
                        }}
                      />
                      <span className="text-truncate">{b.name}</span>
                    </span>
                    <span className="p13-num fw-bold text-nowrap">
                      {fmtTaka(b.value)} <span style={{ color: "var(--p13-muted)", fontWeight: 500 }}>({b.pct}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {pw.students !== false && (
          <div className="col-12 col-xl-4">
            <div className="p13-card h-100 d-flex flex-column">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h2 className="p13-card-title mb-0">Recent Admissions</h2>
                <Link
                  href="/admin/students"
                  className="small fw-semibold text-decoration-none d-inline-flex align-items-center gap-1"
                  style={{ color: "var(--p13-primary)" }}
                >
                  <span>View All</span>
                  <ActionIcon icon={FA_ICONS.chevronRight} />
                </Link>
              </div>

              <div className="d-flex flex-column gap-2 flex-grow-1">
                {recentItems.length === 0 ? (
                  <div className="small py-3 text-center" style={{ color: "var(--p13-muted)" }}>
                    {loading ? "Loading..." : "No admissions found."}
                  </div>
                ) : (
                  recentItems.map((row) => (
                    <Link
                      key={row.id}
                      href={`/admin/students/${row.id}/view`}
                      className="d-flex align-items-center justify-content-between gap-2 px-2 py-2 rounded-3 text-decoration-none"
                      style={{ color: "var(--p13-text)", background: "var(--p13-surface-subtle)" }}
                    >
                      <div className="d-flex align-items-center gap-2 min-w-0">
                        <div className="p13-avatar flex-shrink-0" style={{ width: 32, height: 32, fontSize: 11 }}>
                          <span>{initials(row.name)}</span>
                          {row.image && (
                            <img
                              src={assetUrl(row.image)}
                              alt={row.name}
                              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = "none";
                              }}
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="fw-semibold text-truncate" style={{ fontSize: 13 }} title={row.name}>
                            {row.name}
                          </div>
                          <div className="small text-truncate" style={{ color: "var(--p13-muted)", fontSize: 11.5 }} title={row.course_name}>
                            {row.course_name}
                          </div>
                        </div>
                      </div>
                      <div className="text-end flex-shrink-0">
                        <div className="p13-num fw-bold" style={{ fontSize: 12.5 }}>{fmtTaka(row.amount)}</div>
                        <span className={statusPillClass(row.status_code)} style={{ fontSize: 10.5, padding: "2px 7px" }}>
                          {row.status}
                        </span>
                      </div>
                    </Link>
                  ))
                )}
              </div>

              {recentMeta && recentMeta.last_page > 1 && (
                <div className="d-flex align-items-center justify-content-between pt-2 mt-2 small" style={{ color: "var(--p13-muted)" }}>
                  <span>{recentMeta.total} total</span>
                  <div className="d-flex align-items-center gap-1">
                    <button
                      type="button"
                      className="p13-icon-btn"
                      style={{ width: 28, height: 28 }}
                      disabled={admPage <= 1}
                      onClick={() => setAdmPage((p) => Math.max(1, p - 1))}
                      aria-label="Previous page"
                    >
                      <ActionIcon icon={FA_ICONS.chevronLeft} />
                    </button>
                    <span className="p13-pill p13-pill-primary p13-num">{recentMeta.current_page}</span>
                    <button
                      type="button"
                      className="p13-icon-btn"
                      style={{ width: 28, height: 28 }}
                      disabled={admPage >= recentMeta.last_page}
                      onClick={() => setAdmPage((p) => Math.min(recentMeta.last_page, p + 1))}
                      aria-label="Next page"
                    >
                      <ActionIcon icon={FA_ICONS.chevronRight} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ROW 4: Loans (4 cols) + Investors (4 cols) + Top Courses (4 cols) */}
      <div className="row g-3">
        {pw.loans !== false && (
          <div className="col-12 col-xl-4">
            <div className="p13-card h-100 d-flex flex-column">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h2 className="p13-card-title mb-0">Loans</h2>
                <Link href="/admin/bank-loan" className="small fw-semibold text-decoration-none" style={{ color: "var(--p13-primary)" }}>
                  View All
                </Link>
              </div>
              <div className="d-flex align-items-baseline justify-content-between mb-3">
                <div>
                  <div className="small" style={{ color: "var(--p13-muted)" }}>Total Outstanding</div>
                  <div className="p13-kpi-value">{fmtTaka(data?.loans?.total_outstanding)}</div>
                </div>
                <span className={`p13-pill ${(data?.loans?.overdue_count ?? 0) > 0 ? "p13-pill-danger" : "p13-pill-success"}`}>
                  {(data?.loans?.overdue_count ?? 0) > 0 ? `${data?.loans?.overdue_count} Overdue` : "0 Overdue"}
                </span>
              </div>
              <div className="d-grid gap-2 mt-auto" style={{ gridTemplateColumns: "1fr 1fr" }}>
                <div className="p-2 rounded-3" style={{ background: "var(--p13-surface-subtle)" }}>
                  <div className="small" style={{ color: "var(--p13-muted)" }}>Active Loans (incl. CC)</div>
                  <div className="p13-num fw-bold fs-5">{data?.loans?.active_loans ?? 0}</div>
                </div>
                <div className="p-2 rounded-3" style={{ background: "var(--p13-amber-bg)" }}>
                  <div className="small" style={{ color: "var(--p13-amber-text)" }}>EMI This Month</div>
                  <div className="p13-num fw-bold fs-5" style={{ color: "var(--p13-amber-text)" }}>
                    {fmtTaka(data?.loans?.due_this_month)}
                  </div>
                </div>
              </div>
              {emiList[0] && (
                <div className="mt-2 pt-2 small d-flex justify-content-between" style={{ borderTop: "1px solid var(--p13-border-subtle)", color: "var(--p13-muted)" }}>
                  <span className="text-truncate me-2">Next: {emiList[0].bank_name}</span>
                  <strong className="p13-num text-nowrap" style={{ color: "var(--p13-text)" }}>
                    {fmtTaka(emiList[0].amount)}
                  </strong>
                </div>
              )}
            </div>
          </div>
        )}

        {pw.investors !== false && (
          <div className="col-12 col-xl-4">
            <div className="p13-card h-100 d-flex flex-column">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h2 className="p13-card-title mb-0">Investors</h2>
                <Link href="/admin/shareholder" className="small fw-semibold text-decoration-none" style={{ color: "var(--p13-primary)" }}>
                  View All
                </Link>
              </div>
              <div className="d-flex align-items-baseline justify-content-between mb-3">
                <div>
                  <div className="small" style={{ color: "var(--p13-muted)" }}>Capital Balance</div>
                  <div className="p13-kpi-value">{fmtTaka(data?.investors?.capital_balance)}</div>
                </div>
                <span className="p13-pill p13-pill-primary">
                  {data?.investors?.active_count ?? 0} Active
                </span>
              </div>
              <div className="d-grid gap-2 mt-auto" style={{ gridTemplateColumns: "1fr 1fr" }}>
                <div className="p-2 rounded-3" style={{ background: "var(--p13-surface-subtle)" }}>
                  <div className="small" style={{ color: "var(--p13-muted)" }}>Profit Paid (Mo)</div>
                  <div className="p13-num fw-bold fs-5">{fmtTaka(data?.investors?.profit_paid_this_month)}</div>
                </div>
                <div className="p-2 rounded-3" style={{ background: "var(--p13-success-bg)" }}>
                  <div className="small" style={{ color: "var(--p13-success-text)" }}>Profit Payable</div>
                  <div className="p13-num fw-bold fs-5" style={{ color: "var(--p13-success-text)" }}>
                    {fmtTaka(data?.investors?.profit_payable_this_month)}
                  </div>
                </div>
              </div>
              <div className="mt-2 pt-2 small d-flex justify-content-between" style={{ borderTop: "1px solid var(--p13-border-subtle)", color: "var(--p13-muted)" }}>
                <span>Total Invested</span>
                <strong className="p13-num" style={{ color: "var(--p13-text)" }}>
                  {fmtTaka(data?.investors?.total_invested)}
                </strong>
              </div>
            </div>
          </div>
        )}

        {pw.students !== false && (
          <div className="col-12 col-xl-4">
            <div className="p13-card h-100 d-flex flex-column">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h2 className="p13-card-title mb-0">Top Courses</h2>
                <Link href="/admin/courses" className="small text-decoration-none fw-semibold" style={{ color: "var(--p13-primary)" }}>
                  View All
                </Link>
              </div>
              <div className="d-flex flex-column gap-3 flex-grow-1 justify-content-center">
                {(data?.top_courses || []).length === 0 ? (
                  <div className="small" style={{ color: "var(--p13-muted)" }}>
                    No course data available.
                  </div>
                ) : (
                  (data?.top_courses || []).map((course) => (
                    <div key={course.id}>
                      <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                        <span className="text-truncate" style={{ fontSize: 13, fontWeight: 500 }} title={course.name}>
                          {course.name}
                        </span>
                        <span className="p13-num fw-bold" style={{ fontSize: 13 }}>
                          {course.count}
                        </span>
                      </div>
                      <div className="p13-bar-track">
                        <div
                          className="p13-bar-fill"
                          style={{ width: `${Math.max(4, Math.round((course.count / maxCourse) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminShell>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </AdminShell>
  );
}
