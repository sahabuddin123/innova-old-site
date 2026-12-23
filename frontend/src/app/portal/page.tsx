"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePortalAuth } from "@/components/PortalShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface ScheduleDay {
  day_num: number;
  day_en: string;
  day_bn: string;
  day_short: string;
  time: string;
  subject?: string | null;
  instructor_name?: string | null;
  room?: string | null;
}

interface UnifiedRegStatus {
  code: string;
  label: string;
  label_bn: string;
  badge: string;
  blocks_certificate: boolean;
}

interface DashboardPayload {
  user?: Record<string, unknown>;
  student?: Record<string, unknown> | null;
  course?: {
    id: number;
    name?: string;
    courseduration?: string | number;
    totalmoduls?: string | number;
  } | null;
  batch?: {
    id: number;
    batchnum?: string;
    startdate?: string;
    enddate?: string;
  } | null;
  instructor?: {
    id: number;
    name?: string;
    designation?: string;
  } | null;
  schedule_days?: ScheduleDay[];
  today_classes?: ScheduleDay[];
  attendance_summary?: { total: number; present: number; late: number; absent: number; percentage: number };
  unread_messages_count?: number;
  financial?: {
    course_payable: number;
    course_paid: number;
    course_due: number;
    reg_total: number;
    reg_paid: number;
    reg_due: number;
    total_payable: number;
    total_paid: number;
    total_due: number;
    reg_status?: UnifiedRegStatus;
  } | null;
  recent_fees?: Array<{
    id: number;
    invoice_no: string;
    paidamount: number;
    paymentType: number;
    type_label: string;
    paiddate: string;
    channel_label: string;
    status_label: string;
  }>;
  upcoming_seminars?: Array<{
    id: number;
    title: string;
    date: string;
    time?: string | null;
    address?: string | null;
  }>;
  student_notices?: Array<{
    id: number;
    title: string;
    body: string;
    priority: string;
    published_at?: string | null;
  }>;
  latest_blogs?: Array<{
    id: number;
    heading?: string;
    title?: string;
    writerName?: string;
    views?: number;
  }>;
  today_dhaka?: string;
}

function buildCalendarDays(year: number, month: number, todayIso: string) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ day: number | null; iso: string | null; dow: number }> = [];
  for (let i = 0; i < firstDay; i++) cells.push({ day: null, iso: null, dow: i });
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month, d);
    const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ day: d, iso, dow: dt.getDay() });
  }
  const monthLabel = new Date(year, month, 1).toLocaleString("en-US", { month: "short", year: "numeric" });
  return { monthLabel, todayIso, cells };
}

// Convert JS getDay() (0=Sun..6=Sat) to Innova batch day_num (1=Fri,2=Sat,3=Sun,4=Mon,5=Tue,6=Wed,7=Thu)
function jsDowToBatchDay(jsDow: number): number {
  const map: Record<number, number> = { 5: 1, 6: 2, 0: 3, 1: 4, 2: 5, 3: 6, 4: 7 };
  return map[jsDow] ?? 3;
}

function DashboardSkeleton() {
  return (
    <div className="d-flex flex-column gap-16 gap-md-20" data-testid="dashboard-skeleton">
      <div className="portal-card p-24">
        <div className="portal-skeleton mb-12" style={{ height: 28, width: "45%" }} />
        <div className="portal-skeleton" style={{ height: 16, width: "30%" }} />
      </div>
      <div className="row gy-4">
        <div className="col-xl-8">
          <div className="row gy-4">
            <div className="col-md-5">
              <div className="portal-card-lavender p-24" style={{ minHeight: 280 }}>
                <div className="portal-skeleton mx-auto rounded-circle mb-16" style={{ width: 92, height: 92 }} />
                <div className="portal-skeleton mx-auto mb-10" style={{ height: 18, width: "65%" }} />
                <div className="portal-skeleton mx-auto" style={{ height: 14, width: "50%" }} />
              </div>
            </div>
            <div className="col-md-7 d-flex flex-column gap-16">
              <div className="portal-card-soft p-20">
                <div className="portal-skeleton mb-12" style={{ height: 22, width: "70%" }} />
                <div className="portal-skeleton mb-12" style={{ height: 32, width: "45%" }} />
                <div className="portal-skeleton" style={{ height: 34, width: "100%" }} />
              </div>
              <div className="portal-card-soft p-20">
                <div className="portal-skeleton mb-12" style={{ height: 16, width: "40%" }} />
                <div className="d-flex justify-content-between gap-8">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="portal-skeleton rounded-circle" style={{ width: 44, height: 44 }} />
                  ))}
                </div>
              </div>
            </div>
            <div className="col-md-6">
              <div className="portal-card-soft p-20" style={{ minHeight: 190 }}>
                <div className="portal-skeleton mb-14" style={{ height: 18, width: "55%" }} />
                <div className="portal-skeleton mb-10" style={{ height: 40, width: "100%" }} />
                <div className="portal-skeleton" style={{ height: 40, width: "100%" }} />
              </div>
            </div>
            <div className="col-md-6">
              <div className="portal-card-soft p-20" style={{ minHeight: 190 }}>
                <div className="portal-skeleton mb-14" style={{ height: 18, width: "55%" }} />
                <div className="portal-skeleton mb-10" style={{ height: 40, width: "100%" }} />
                <div className="portal-skeleton" style={{ height: 40, width: "100%" }} />
              </div>
            </div>
          </div>
        </div>
        <div className="col-xl-4">
          <div className="portal-card-lavender p-20 mb-20" style={{ minHeight: 240 }}>
            <div className="portal-skeleton mb-14" style={{ height: 20, width: "50%" }} />
            <div className="portal-skeleton" style={{ height: 160, width: "100%" }} />
          </div>
          <div className="portal-card p-20" style={{ minHeight: 170 }}>
            <div className="portal-skeleton mb-12" style={{ height: 18, width: "60%" }} />
            <div className="portal-skeleton" style={{ height: 70, width: "100%" }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StudentPortalPage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [viewMode, setViewMode] = useState<"month" | "week" | "planner">("month");
  const [dash, setDash] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [calOffset, setCalOffset] = useState(0);
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiFetch<DashboardPayload>("/user/dashboard", { authRole: "user" })
      .then((res) => {
        if (!active) return;
        setDash(res.data || {});
        setAvatarBroken(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load dashboard.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authData.user.id]);

  const todayIso = dash?.today_dhaka || new Date().toISOString().slice(0, 10);
  const calDate = useMemo(() => {
    const parts = todayIso.split("-").map(Number);
    const base = new Date(parts[0] || new Date().getFullYear(), (parts[1] || 1) - 1 + calOffset, 1);
    return { year: base.getFullYear(), month: base.getMonth() };
  }, [todayIso, calOffset]);

  const cal = useMemo(
    () => buildCalendarDays(calDate.year, calDate.month, todayIso),
    [calDate.year, calDate.month, todayIso]
  );

  // Never paint default/zeroed fake numbers before real API data arrives
  if (loading || !dash) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return <div className="alert alert-danger rounded-16">{error}</div>;
  }

  const student = dash.student || authData.student;
  const displayName = String(student?.sname || authData.user.name);
  const course = dash.course;
  const batch = dash.batch;
  const fin = dash.financial;
  const totalPayable = Number(fin?.total_payable ?? 0);
  const totalPaid = Number(fin?.total_paid ?? 0);
  const totalDue = Number(fin?.total_due ?? 0);
  const courseDue = Number(fin?.course_due ?? 0);
  const regDue = Number(fin?.reg_due ?? 0);
  const regStatus = fin?.reg_status;
  const recentFees = Array.isArray(dash.recent_fees) ? dash.recent_fees : [];
  const seminars = Array.isArray(dash.upcoming_seminars) ? dash.upcoming_seminars : [];
  const notices = Array.isArray(dash.student_notices) ? dash.student_notices : [];
  const blogs = Array.isArray(dash.latest_blogs) ? dash.latest_blogs : [];
  const scheduleDays = Array.isArray(dash.schedule_days) ? dash.schedule_days : [];
  const classDaySet = new Set(scheduleDays.map((d) => d.day_num));
  const seminarDateSet = new Set(seminars.map((s) => String(s.date || "").slice(0, 10)));

  const hasPhoto = Boolean(student?.image) && !avatarBroken;

  return (
    <div className="d-flex flex-column gap-16 gap-md-20" data-testid="student-dashboard-loaded">
      {/* Mobile App Home Hub (< lg) */}
      <div className="d-lg-none d-flex flex-column gap-16" data-testid="mobile-app-hub">
        <div className="portal-app-hero p-16">
          <div className="d-flex align-items-center gap-12 mb-14">
            {hasPhoto ? (
              <img
                src={assetUrl(String(student?.image))}
                alt={displayName}
                onError={() => setAvatarBroken(true)}
                className="rounded-circle object-fit-cover border border-2 border-white flex-shrink-0"
                style={{ width: 52, height: 52 }}
              />
            ) : (
              <span
                className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold fs-4 flex-shrink-0"
                style={{ width: 52, height: 52, background: "rgba(255,255,255,0.2)", color: "#fff" }}
              >
                {displayName.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-grow-1">
              <div className="small opacity-75">
                {locale === "en" ? "Welcome back," : "স্বাগতম,"}
              </div>
              <h6 className="fw-bold text-white mb-2 text-truncate">{displayName}</h6>
              <div className="d-flex flex-wrap gap-6" style={{ fontSize: 11 }}>
                {student?.id ? (
                  <span className="badge rounded-pill" style={{ background: "rgba(255,255,255,0.2)" }}>
                    ID #{String(student.id)}
                  </span>
                ) : null}
                {batch?.batchnum ? (
                  <span className="badge rounded-pill" style={{ background: "rgba(255,255,255,0.2)" }}>
                    {locale === "en" ? "Batch" : "ব্যাচ"} {batch.batchnum}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div
            className="d-grid gap-8 rounded-14 p-10 text-center"
            style={{
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              background: "rgba(255,255,255,0.14)",
            }}
          >
            <div>
              <div style={{ fontSize: 10, opacity: 0.85 }}>{locale === "en" ? "Payable" : "মোট প্রদেয়"}</div>
              <div className="fw-bold" style={{ fontSize: 14 }}>৳{totalPayable.toLocaleString("en-US")}</div>
            </div>
            <div>
              <div style={{ fontSize: 10, opacity: 0.85 }}>{locale === "en" ? "Paid" : "পরিশোধিত"}</div>
              <div className="fw-bold" style={{ fontSize: 14 }}>৳{totalPaid.toLocaleString("en-US")}</div>
            </div>
            <div>
              <div style={{ fontSize: 10, opacity: 0.85 }}>{locale === "en" ? "Total Due" : "মোট বকেয়া"}</div>
              <div className="fw-bold text-warning" style={{ fontSize: 14 }}>৳{totalDue.toLocaleString("en-US")}</div>
            </div>
          </div>
          {totalDue > 0 && (
            <div className="d-flex flex-column align-items-center gap-8 mt-8">
              <div className="d-flex justify-content-center gap-12" style={{ fontSize: 11, opacity: 0.92 }}>
                <span>{locale === "en" ? "Course Due" : "কোর্স বকেয়া"}: ৳{courseDue.toLocaleString("en-US")}</span>
                <span>·</span>
                <span>{locale === "en" ? "Reg Due" : "রেজিঃ বকেয়া"}: ৳{regDue.toLocaleString("en-US")}</span>
              </div>
              <Link
                href="/portal/payments"
                data-testid="mobile-pay-due-btn"
                className="btn btn-sm rounded-pill px-16 py-6 fw-semibold portal-btn-bkash"
              >
                <FaIcon name="credit-card" className="me-1" />
                {locale === "en"
                  ? `Pay Due ৳${totalDue.toLocaleString("en-US")}`
                  : `বকেয়া দিন ৳${totalDue.toLocaleString("en-US")}`}
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Quick Action Grid */}
        <div>
          <div className="d-flex align-items-center justify-content-between mb-10 px-4">
            <span className="fw-bold portal-heading" style={{ fontSize: 14 }}>
              {locale === "en" ? "Quick Menu" : "সহজ মেনু"}
            </span>
            <span className="text-muted text-truncate ms-2" style={{ fontSize: 11 }}>
              {course?.name || ""}
            </span>
          </div>

          <div className="d-grid gap-10" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
            {[
              { href: "/portal/payments", icon: "ph-credit-card", bg: "linear-gradient(135deg, #db2777, #ec4899)", bn: "ফি ও পে-স্লিপ", en: "Fees & Payslips", subBn: "বকেয়া ও পে-স্লিপ", subEn: "Due & Payslips" },
              { href: "/portal/documents", icon: "ph-identification-card", bg: "linear-gradient(135deg, #7c3aed, #a855f7)", bn: "আইডি ও সার্টিফিকেট", en: "ID & Certificate", subBn: "আবেদন ও ডাউনলোড", subEn: "Request & Print" },
              { href: "/portal/courses", icon: "ph-books", bg: "linear-gradient(135deg, #059669, #10b981)", bn: "আমার কোর্স", en: "My Courses", subBn: "কোর্স ও ব্যাচ", subEn: "Enrolled & New" },
              { href: "/portal/routine", icon: "ph-calendar-blank", bg: "linear-gradient(135deg, #2563eb, #3b82f6)", bn: "ক্লাস ও রুটিন", en: "Class Routine", subBn: "সময়সূচী ও শিক্ষক", subEn: "Timetable" },
              { href: "/portal/attendance", icon: "ph-calendar-check", bg: "linear-gradient(135deg, #16a34a, #22c55e)", bn: "উপস্থিতি", en: "Attendance", subBn: `${dash.attendance_summary?.percentage ?? 0}% উপস্থিতি`, subEn: `${dash.attendance_summary?.percentage ?? 0}% Rate` },
              { href: "/portal/registration", icon: "ph-certificate", bg: "linear-gradient(135deg, #d97706, #f59e0b)", bn: "রেজিস্ট্রেশন", en: "BTEB / NSDA", subBn: "পরীক্ষা নিবন্ধন", subEn: "Exam Registration" },
              { href: "/portal/results", icon: "ph-trophy", bg: "linear-gradient(135deg, #0d9488, #14b8a6)", bn: "ফলাফল", en: "Results", subBn: "পরীক্ষা ও সনদ", subEn: "Exams & Grades" },
              { href: "/portal/question-bank", icon: "ph-exam", bg: "linear-gradient(135deg, #4338ca, #6366f1)", bn: "প্রশ্নব্যাংক", en: "Question Bank", subBn: "MCQ ও SQ অনুশীলন", subEn: "Practice MCQ/SQ" },
              { href: "/portal/messages", icon: "ph-chat-circle-dots", bg: "linear-gradient(135deg, #e11d48, #fb7185)", bn: "মেসেজ", en: "Messages", subBn: `${dash.unread_messages_count ?? 0} অপঠিত`, subEn: `${dash.unread_messages_count ?? 0} Unread` },
            ].map((tile) => (
              <Link key={tile.href} href={tile.href} className="portal-app-tile">
                <span className="portal-app-tile-icon" style={{ background: tile.bg }}>
                  <FaIcon name={tile.icon.replace(/^ph-/, "")} size={18} />
                </span>
                <div className="min-w-0 w-100">
                  <div className="fw-bold text-truncate" style={{ fontSize: 14 }}>
                    {locale === "en" ? tile.en : tile.bn}
                  </div>
                  <div className="text-muted text-truncate" style={{ fontSize: 11 }}>
                    {locale === "en" ? tile.subEn : tile.subBn}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop Greeting + Functional MONTH/WEEK/PLANNER Pills */}
      <div className="d-none d-lg-flex flex-wrap align-items-center justify-content-between gap-12">
        <h3 className="mb-0 fw-normal portal-heading">
          {locale === "en" ? (
            <>
              Hi <strong className="fw-bold">{displayName}</strong>, Welcome back!
            </>
          ) : (
            <>
              হ্যালো <strong className="fw-bold">{displayName}</strong>, স্বাগতম!
            </>
          )}
        </h3>

        <div className="d-inline-flex portal-segmented-bar rounded-12 p-1 shadow-sm" data-testid="dashboard-view-toggle">
          {(["month", "week", "planner"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              data-testid={`view-mode-${m}`}
              className={`portal-pill-tab text-uppercase ${viewMode === m ? "active" : ""}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Today's Classes + Student Notices (ALWAYS rendered — never hidden when empty) */}
      <div className="row gy-3">
        <div className="col-lg-6">
          <div className="portal-card p-20 h-100 d-flex flex-column" data-testid="dashboard-today-classes">
            <div className="d-flex justify-content-between align-items-center mb-12">
              <h6 className="fw-bold mb-0 portal-heading d-flex align-items-center gap-8">
                <FaIcon name="clock" className="portal-accent-text" />
                <span>{locale === "en" ? "Today's Classes" : "আজকের ক্লাসসমূহ"}</span>
              </h6>
              <Link href="/portal/routine" className="small fw-semibold portal-accent-text text-decoration-none">
                {locale === "en" ? "Full Routine →" : "সম্পূর্ণ রুটিন →"}
              </Link>
            </div>
            {Array.isArray(dash.today_classes) && dash.today_classes.length > 0 ? (
              <div className="d-flex flex-column gap-8">
                {dash.today_classes.map((tc, i) => (
                  <div key={i} className="portal-card-soft p-12 d-flex justify-content-between align-items-center gap-10">
                    <div className="min-w-0">
                      <div className="fw-semibold small portal-heading">
                        {tc.subject || course?.name || (locale === "en" ? "Class Session" : "ক্লাস সেশন")}
                      </div>
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        {tc.instructor_name || dash.instructor?.name || ""}
                        {tc.room ? ` · ${tc.room}` : ""}
                      </div>
                    </div>
                    <span className="badge rounded-pill px-10 py-6 flex-shrink-0" style={{ background: "#e2dfff", color: "#3730a3", fontSize: 11 }}>
                      {tc.time}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="portal-card-soft p-14 text-muted small d-flex align-items-center gap-10 my-auto" data-testid="today-classes-empty">
                <FaIcon name="calendar-blank" className="fs-4 opacity-75 flex-shrink-0" size={18} />
                <div>
                  <div className="fw-semibold portal-heading">
                    {scheduleDays.length > 0
                      ? locale === "en" ? "No class today" : "আজ কোনো ক্লাস নেই"
                      : locale === "en" ? "No class today / Schedule TBA" : "আজ কোনো ক্লাস নেই / সময়সূচী শীঘ্রই"}
                  </div>
                  <div style={{ fontSize: 11 }}>
                    {scheduleDays.length > 0
                      ? locale === "en"
                        ? "Check your weekly batch timetable in Full Routine."
                        : "সাপ্তাহিক ব্যাচ রুটিন দেখতে সম্পূর্ণ রুটিনে যান।"
                      : locale === "en"
                        ? "Your batch class routine will appear here once posted by the office."
                        : "অফিস থেকে ব্যাচের রুটিন যুক্ত করা হলে এখানে দেখাবে।"}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="portal-card p-20 h-100 d-flex flex-column border-start border-4 border-primary" data-testid="dashboard-student-notices">
            <div className="d-flex justify-content-between align-items-center mb-12">
              <h6 className="fw-bold mb-0 portal-heading d-flex align-items-center gap-8">
                <FaIcon name="megaphone" className="portal-accent-text" />
                <span>{locale === "en" ? "Student Notices" : "শিক্ষার্থী নোটিশ"}</span>
              </h6>
              <Link href="/portal/notifications" className="text-decoration-none fw-bold small portal-accent-text">
                {locale === "en" ? "VIEW ALL" : "সব দেখুন"}
              </Link>
            </div>
            {notices.length > 0 ? (
              <div className="d-flex flex-column gap-8">
                {notices.slice(0, 3).map((n) => (
                  <div key={n.id} className="portal-card-soft p-12 d-flex justify-content-between align-items-start gap-12">
                    <div className="min-w-0">
                      <div className="d-flex align-items-center gap-8 flex-wrap mb-4">
                        <span
                          className={`badge rounded-pill ${
                            n.priority === "urgent" ? "bg-danger" : n.priority === "important" ? "bg-warning text-dark" : "bg-primary"
                          }`}
                          style={{ fontSize: 10 }}
                        >
                          {n.priority.toUpperCase()}
                        </span>
                        <strong className="small portal-heading">{n.title}</strong>
                      </div>
                      <p className="small text-muted mb-0">{n.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="portal-card-soft p-14 text-muted small d-flex align-items-center gap-10 my-auto" data-testid="notices-empty">
                <FaIcon name="bell-slash" className="fs-4 opacity-75 flex-shrink-0" size={18} />
                <div>
                  <div className="fw-semibold portal-heading">
                    {locale === "en" ? "No active notices" : "বর্তমানে কোনো নোটিশ নেই"}
                  </div>
                  <div style={{ fontSize: 11 }}>
                    {locale === "en"
                      ? "Official announcements for you, your course, or your batch will appear here."
                      : "আপনার কোর্স বা ব্যাচের অফিসিয়াল নোটিশ প্রকাশিত হলে এখানে দেখতে পাবেন।"}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main 12-Col Bento Grid */}
      <div className="row gy-4">
        <div className="col-xl-8">
          <div className="row gy-4">
            {/* Student Account Card (Desktop) */}
            <div className="col-md-5 d-none d-lg-block">
              <div className="portal-card-lavender p-24 h-100 d-flex flex-column justify-content-between text-center">
                <div className="text-start">
                  <span className="text-uppercase fw-bold portal-accent-text" style={{ fontSize: 10, letterSpacing: "0.08em" }}>
                    {locale === "en" ? "Student Account" : "শিক্ষার্থী একাউন্ট"}
                  </span>
                </div>

                <div className="my-16">
                  <div className="portal-avatar-ring mx-auto mb-12">
                    <div className="portal-avatar-ring-inner">
                      {hasPhoto ? (
                        <img
                          src={assetUrl(String(student?.image))}
                          alt={displayName}
                          onError={() => setAvatarBroken(true)}
                          className="w-100 h-100 rounded-circle object-fit-cover"
                        />
                      ) : (
                        <span
                          className="w-100 h-100 rounded-circle d-flex align-items-center justify-content-center text-white fw-bold fs-2"
                          style={{ background: "linear-gradient(135deg, #4338ca 0%, #6366f1 100%)" }}
                        >
                          {displayName.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                  </div>
                  <h6 className="fw-bold mb-4 portal-heading">{displayName}</h6>
                  <div className="text-muted small text-truncate">{authData.user.email}</div>
                  {Boolean(student?.id) && (
                    <span className="badge rounded-pill mt-8 px-12 py-4" style={{ background: "#3730a3", color: "#fff" }}>
                      ID #{String(student?.id)}
                    </span>
                  )}
                </div>

                <div>
                  <Link href="/portal/profile" className="btn btn-sm rounded-pill px-20 py-8 fw-semibold shadow-sm portal-btn-light">
                    {locale === "en" ? "View & Edit Profile" : "প্রোফাইল দেখুন"}
                  </Link>
                </div>
              </div>
            </div>

            {/* Fee & Course Summary Card */}
            <div className="col-md-7 d-flex flex-column gap-16">
              <div className="portal-card-soft p-20" data-testid="dashboard-fee-summary">
                <div className="d-flex justify-content-between align-items-start gap-12 mb-12">
                  <div className="min-w-0">
                    <span className="text-muted small d-block">
                      {locale === "en" ? "Enrolled Course" : "ভর্তিকৃত কোর্স"}
                    </span>
                    <h6 className="fw-bold mb-2 portal-heading">
                      {course?.name || (student ? "Not Assigned" : "Unlinked Account")}
                    </h6>
                    <div className="d-flex flex-wrap gap-8 small text-muted">
                      {batch?.batchnum && <span>Batch: {batch.batchnum}</span>}
                      {dash.instructor?.name && <span>· {dash.instructor.name}</span>}
                    </div>
                  </div>
                  <div className="text-end flex-shrink-0">
                    <span className="text-muted small d-block">
                      {locale === "en" ? "Total Due Fee" : "মোট বকেয়া ফি"}
                    </span>
                    <h5
                      className={`fw-bold mb-0 ${totalDue > 0 ? "text-danger" : "text-success"}`}
                      data-testid="dashboard-total-due"
                    >
                      ৳{totalDue.toLocaleString("en-US")}
                    </h5>
                  </div>
                </div>

                {/* Explicit Course / Reg / Paid breakdown */}
                <div className="row g-2 mb-12 small">
                  <div className="col-4">
                    <div className="portal-card p-10 text-center">
                      <span className="text-muted d-block" style={{ fontSize: 11 }}>{locale === "en" ? "Total Paid" : "পরিশোধিত"}</span>
                      <strong className="text-success">৳{totalPaid.toLocaleString("en-US")}</strong>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="portal-card p-10 text-center">
                      <span className="text-muted d-block" style={{ fontSize: 11 }}>{locale === "en" ? "Course Due" : "কোর্স বকেয়া"}</span>
                      <strong className={courseDue > 0 ? "text-danger" : "text-success"}>
                        ৳{courseDue.toLocaleString("en-US")}
                      </strong>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="portal-card p-10 text-center">
                      <span className="text-muted d-block" style={{ fontSize: 11 }}>{locale === "en" ? "Reg Fee Due" : "রেজিঃ বকেয়া"}</span>
                      <strong className={regDue > 0 ? "text-danger" : "text-success"}>
                        ৳{regDue.toLocaleString("en-US")}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="d-flex flex-wrap align-items-center gap-8 pt-12 border-top border-secondary border-opacity-10">
                  {totalDue > 0 ? (
                    <Link
                      href="/portal/payments"
                      data-testid="dashboard-pay-due-btn"
                      className="btn btn-sm rounded-pill px-16 fw-semibold portal-btn-bkash"
                    >
                      <FaIcon name="credit-card" className="me-1" />
                      {locale === "en"
                        ? `Pay Due ৳${totalDue.toLocaleString("en-US")}`
                        : `বকেয়া দিন ৳${totalDue.toLocaleString("en-US")}`}
                    </Link>
                  ) : (
                    <span className="badge bg-success rounded-pill px-12 py-6" data-testid="dashboard-all-paid-badge">
                      <FaIcon name="check-circle" className="me-1" />
                      {locale === "en" ? "All Fees Paid" : "সম্পূর্ণ পরিশোধিত"}
                    </span>
                  )}
                  <Link href="/portal/registration" className="btn btn-sm rounded-pill px-14 fw-medium portal-btn-light">
                    <FaIcon name="certificate" className="me-1" />
                    {locale === "en" ? "BTEB / NSDA" : "রেজিস্ট্রেশন"}
                  </Link>
                  <Link href="/portal/documents" className="btn btn-sm rounded-pill px-14 fw-medium portal-btn-light">
                    <FaIcon name="identification-card" className="me-1" />
                    {locale === "en" ? "ID & Cert" : "আইডি ও সার্টিফিকেট"}
                  </Link>
                  {regStatus && regStatus.code !== "none" && (
                    <span className={`badge rounded-pill bg-${regStatus.badge} ${regStatus.badge === "warning" ? "text-dark" : ""} ms-auto`}>
                      {locale === "en" ? regStatus.label : regStatus.label_bn}
                    </span>
                  )}
                </div>
              </div>

              {/* Quick Portal Shortcuts */}
              <div className="portal-card-soft p-20 flex-grow-1 d-flex flex-column justify-content-center">
                <span className="text-muted small fw-semibold mb-12">
                  {locale === "en" ? "Quick Portal Shortcuts" : "দ্রুত অ্যাক্সেস"}
                </span>
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-12">
                  {[
                    { href: "/portal/profile", icon: "ph-user", bg: "#2563eb", label: locale === "en" ? "Profile" : "প্রোফাইল" },
                    { href: "/portal/payments", icon: "ph-wallet", bg: "#0891b2", label: locale === "en" ? "Payslips" : "পে-স্লিপ" },
                    { href: "/portal/routine", icon: "ph-calendar-blank", bg: "#059669", label: locale === "en" ? "Routine" : "রুটিন" },
                    { href: "/portal/results", icon: "ph-trophy", bg: "#d97706", label: locale === "en" ? "Results" : "ফলাফল" },
                    { href: "/portal/documents", icon: "ph-identification-card", bg: "#7c3aed", label: locale === "en" ? "Docs" : "ডকুমেন্ট" },
                  ].map((s) => (
                    <Link
                      key={s.href}
                      href={s.href}
                      title={s.label}
                      className="text-decoration-none d-flex flex-column align-items-center gap-4"
                    >
                      <span
                        className="rounded-circle text-white d-flex align-items-center justify-content-center shadow-sm"
                        style={{ width: 44, height: 44, background: s.bg }}
                      >
                        <FaIcon name={s.icon.replace(/^ph-/, "")} size={18} />
                      </span>
                      <span className="text-muted" style={{ fontSize: 11 }}>{s.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Left: Latest Articles (renamed honestly from "Latest Articles & Notices") */}
            <div className="col-md-6">
              <div className="portal-card-soft p-20 h-100">
                <div className="d-flex justify-content-between align-items-center mb-16">
                  <h6 className="fw-bold mb-0 portal-heading">
                    {locale === "en" ? "Latest Articles" : "সাম্প্রতিক প্রবন্ধ"}
                  </h6>
                  <Link href="/blogs" className="text-decoration-none fw-bold portal-accent-text" style={{ fontSize: 11 }}>
                    {locale === "en" ? "SEE ALL" : "সব দেখুন"}
                  </Link>
                </div>
                <ul className="list-unstyled mb-0 d-flex flex-column gap-12">
                  {blogs.length === 0 ? (
                    <li className="text-muted small">{locale === "en" ? "No articles yet." : "কোনো প্রবন্ধ নেই।"}</li>
                  ) : (
                    blogs.map((b, idx) => (
                      <li key={String(b.id || idx)} className="d-flex align-items-start gap-8">
                        <span className="mt-6 rounded-circle flex-shrink-0" style={{ width: 7, height: 7, background: "#4338ca" }} />
                        <div className="min-w-0">
                          <Link
                            href={`/blogs/${b.id}`}
                            className="text-decoration-none fw-semibold d-block portal-heading"
                            style={{ fontSize: 13 }}
                          >
                            {String(b.heading || b.title || "")}
                          </Link>
                          <small className="text-muted">
                            {String(b.writerName || "Admin")} · {Number(b.views || 0).toLocaleString("en-US")} views
                          </small>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>

            {/* Bottom Right: Recent Payments */}
            <div className="col-md-6">
              <div className="portal-card-soft p-20 h-100">
                <div className="d-flex justify-content-between align-items-center mb-16">
                  <h6 className="fw-bold mb-0 portal-heading">
                    {locale === "en" ? "Recent Transactions" : "সাম্প্রতিক লেনদেন"}
                  </h6>
                  <Link href="/portal/payments" className="text-decoration-none fw-bold portal-accent-text" style={{ fontSize: 11 }}>
                    {locale === "en" ? "SEE ALL" : "সব দেখুন"}
                  </Link>
                </div>
                {recentFees.length === 0 ? (
                  <p className="text-muted small mb-0">
                    {locale === "en" ? "No fee payments recorded yet." : "এখনো কোনো ফি লেনদেন রেকর্ড হয়নি।"}
                  </p>
                ) : (
                  <div className="d-flex flex-column gap-10">
                    {recentFees.slice(0, 4).map((f) => (
                      <div key={f.id} className="portal-card rounded-12 px-14 py-10 d-flex align-items-center justify-content-between gap-8">
                        <div className="min-w-0">
                          <div className="fw-semibold portal-heading" style={{ fontSize: 13 }}>
                            ৳{Number(f.paidamount || 0).toLocaleString("en-US")}{" "}
                            <span className="text-muted fw-normal" style={{ fontSize: 11 }}>
                              ({f.channel_label})
                            </span>
                          </div>
                          <small className="text-muted text-truncate d-block">
                            {f.invoice_no} · {f.paiddate || "-"}
                          </small>
                        </div>
                        <span className={`badge rounded-pill ${f.status_label === "Pending" ? "bg-warning text-dark" : "bg-success"}`}>
                          {f.status_label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 Columns: Interactive Month/Week/Planner + Upcoming Seminars */}
        <div className="col-xl-4 d-flex flex-column gap-20">
          <div className="portal-card-lavender p-20" data-testid="dashboard-calendar-panel">
            {viewMode === "month" && (
              <>
                <div className="d-flex align-items-center justify-content-between mb-12">
                  <button
                    type="button"
                    onClick={() => setCalOffset((v) => v - 1)}
                    className="btn btn-sm portal-btn-light rounded-circle"
                    style={{ width: 28, height: 28, padding: 0 }}
                    aria-label="Previous month"
                  >
                    &lt;
                  </button>
                  <span className="fw-bold portal-heading" style={{ fontSize: 14 }}>{cal.monthLabel}</span>
                  <button
                    type="button"
                    onClick={() => setCalOffset((v) => v + 1)}
                    className="btn btn-sm portal-btn-light rounded-circle"
                    style={{ width: 28, height: 28, padding: 0 }}
                    aria-label="Next month"
                  >
                    &gt;
                  </button>
                </div>
                <div className="d-grid text-center mb-8" style={{ gridTemplateColumns: "repeat(7, 1fr)", fontSize: 10, color: "#6366f1", fontWeight: 700 }}>
                  <span>SUN</span><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span>
                </div>
                <div className="d-grid text-center gap-1" style={{ gridTemplateColumns: "repeat(7, 1fr)" }}>
                  {cal.cells.map((cell, idx) => {
                    const isToday = cell.iso === todayIso;
                    const hasClass = cell.day !== null && classDaySet.has(jsDowToBatchDay(cell.dow));
                    const hasSem = cell.iso !== null && seminarDateSet.has(cell.iso);
                    return (
                      <div key={idx} className="d-flex justify-content-center">
                        {cell.day ? (
                          <span
                            className={`portal-cal-day ${isToday ? "today" : ""} ${hasClass && !isToday ? "has-class" : ""}`}
                            title={hasSem ? "Upcoming Seminar" : hasClass ? "Class Day" : ""}
                          >
                            {cell.day}
                          </span>
                        ) : (
                          <span className="portal-cal-day" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {viewMode === "week" && (
              <div data-testid="calendar-week-view">
                <div className="d-flex justify-content-between align-items-center mb-12">
                  <span className="fw-bold portal-heading" style={{ fontSize: 14 }}>
                    {locale === "en" ? "Weekly Class Schedule" : "সাপ্তাহিক ক্লাস সময়সূচী"}
                  </span>
                  <Link href="/portal/routine" className="small fw-semibold portal-accent-text text-decoration-none">
                    {locale === "en" ? "Full Routine" : "সম্পূর্ণ রুটিন"}
                  </Link>
                </div>
                {scheduleDays.length === 0 ? (
                  <p className="text-muted small mb-0">
                    {locale === "en"
                      ? "No fixed weekly timings set for your batch yet."
                      : "আপনার ব্যাচের জন্য এখনো সাপ্তাহিক সময়সূচী নির্ধারিত হয়নি।"}
                  </p>
                ) : (
                  <div className="d-flex flex-column gap-8">
                    {scheduleDays.map((d) => (
                      <div key={d.day_num} className="portal-card p-10 d-flex justify-content-between align-items-center small">
                        <strong className="portal-heading">{locale === "en" ? d.day_en : d.day_bn}</strong>
                        <span className="badge bg-primary rounded-pill">{d.time}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {viewMode === "planner" && (
              <div data-testid="calendar-planner-view">
                <div className="fw-bold portal-heading mb-12" style={{ fontSize: 14 }}>
                  {locale === "en" ? "Action Planner" : "করণীয় তালিকা"}
                </div>
                <div className="d-flex flex-column gap-8 small">
                  {totalDue > 0 && (
                    <Link href="/portal/payments" className="portal-card p-10 text-decoration-none d-flex justify-content-between align-items-center">
                      <span className="fw-semibold text-danger">
                        <FaIcon name="warning" className="me-1" />
                        {locale === "en" ? "Clear Due Fees" : "বকেয়া ফি পরিশোধ"}
                      </span>
                      <strong className="text-danger">৳{totalDue.toLocaleString("en-US")}</strong>
                    </Link>
                  )}
                  {batch?.enddate && (
                    <div className="portal-card p-10 d-flex justify-content-between align-items-center">
                      <span className="text-muted">{locale === "en" ? "Batch End Date" : "ব্যাচ সমাপ্তি"}</span>
                      <strong className="portal-heading">{batch.enddate}</strong>
                    </div>
                  )}
                  {seminars.map((s) => (
                    <Link key={s.id} href={`/seminars/${s.id}/register`} className="portal-card p-10 text-decoration-none d-flex justify-content-between align-items-center gap-8">
                      <span className="text-truncate fw-semibold portal-heading">{s.title}</span>
                      <span className="badge bg-primary flex-shrink-0">{s.date}</span>
                    </Link>
                  ))}
                  {totalDue <= 0 && seminars.length === 0 && !batch?.enddate && (
                    <p className="text-muted mb-0">
                      {locale === "en" ? "All caught up! No pending actions." : "কোনো বকেয়া কাজ নেই।"}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Upcoming Seminars (filtered >= today Asia/Dhaka) */}
          <div className="portal-card p-20 flex-grow-1" data-testid="dashboard-seminars-card">
            <div className="d-flex align-items-center justify-content-between mb-16">
              <div>
                <h6 className="fw-bold mb-0 portal-heading">
                  {locale === "en" ? "Upcoming Seminars" : "আসন্ন সেমিনার"}
                </h6>
                <small className="text-muted">{todayIso}</small>
              </div>
              <Link
                href="/seminars"
                className="btn btn-sm rounded-pill px-12 py-4 fw-semibold portal-btn-primary"
                style={{ fontSize: 11 }}
              >
                {locale === "en" ? "View All" : "সব দেখুন"}
              </Link>
            </div>

            <div className="d-flex flex-column gap-12">
              {seminars.length === 0 ? (
                <p className="text-muted small mb-0">
                  {locale === "en" ? "No upcoming seminars scheduled." : "বর্তমানে কোনো আসন্ন সেমিনার নেই।"}
                </p>
              ) : (
                seminars.map((s) => (
                  <Link
                    key={s.id}
                    href={`/seminars/${s.id}/register`}
                    className="portal-card-soft p-14 text-decoration-none d-flex align-items-center justify-content-between gap-12"
                  >
                    <div className="overflow-hidden">
                      <div className="fw-semibold text-truncate portal-heading" style={{ fontSize: 13 }}>
                        {s.title}
                      </div>
                      <small className="text-muted d-block text-truncate">
                        {s.date} {s.time ? `· ${s.time}` : ""}
                      </small>
                    </div>
                    <span
                      className="rounded-circle portal-card d-flex align-items-center justify-content-center flex-shrink-0 portal-accent-text"
                      style={{ width: 32, height: 32 }}
                    >
                      <FaIcon name="calendar" />
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
