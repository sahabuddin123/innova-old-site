"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePortalAuth } from "@/components/PortalShell";
import PortalEnrollmentsSection from "@/components/PortalEnrollmentsSection";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface ScheduleDay {
  day_num: number;
  day_en: string;
  day_bn: string;
  day_short: string;
  time: string;
}

interface EnrolledCourseRow {
  id: number;
  name?: string;
  image?: string;
  courseduration?: string | number;
  totalmoduls?: string | number;
  batch?: {
    id: number;
    batchnum?: string;
    startdate?: string;
    enddate?: string;
    schedule_days?: ScheduleDay[];
  } | null;
  instructor?: {
    id: number;
    name?: string;
    designation?: string;
  } | null;
  enrolled_at?: string | null;
  total_classes?: number;
  completed_classes?: number;
}

interface AvailableCourseRow {
  id: number;
  name?: string;
  display_name?: string;
  tier_label?: string | null;
  image?: string;
  courseduration?: string | number;
  totalmoduls?: string | number;
  coursefee: number;
  Discount: number;
  net_fee: number;
  pricing?: {
    has_campaign?: boolean;
    base_fee?: number;
    final_fee?: number;
    campaign_name?: string | null;
    campaign_badge?: string | null;
    ends_at?: string | null;
    server_now?: string | null;
  } | null;
  is_contact_office: boolean;
}

interface BatchOption {
  id: number;
  batchnum?: string;
  startdate?: string;
  IsActive?: number;
}

interface CoursesPayload {
  enrolled_courses?: EnrolledCourseRow[];
  available_courses?: AvailableCourseRow[];
  batches?: BatchOption[];
}

export default function StudentCoursesPage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [data, setData] = useState<CoursesPayload>({});
  const [loading, setLoading] = useState(true);
  const [selectedBatch, setSelectedBatch] = useState("");
  const [confirmCourse, setConfirmCourse] = useState<AvailableCourseRow | null>(null);
  const [enrollingId, setEnrollingId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const loadCourses = useCallback(() => {
    if (!authData.student) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch<CoursesPayload>("/user/courses", { authRole: "user" })
      .then((res) => res?.data && setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [authData.student]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  async function confirmEnroll() {
    if (!confirmCourse) return;
    const courseId = confirmCourse.id;
    setEnrollingId(courseId);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/user/enroll-course", {
        method: "POST",
        authRole: "user",
        body: {
          course_id: courseId,
          batch_id: selectedBatch ? Number(selectedBatch) : undefined,
        },
      });
      setMsg(
        res.message ||
          (locale === "en" ? "Enrolled in course successfully!" : "নতুন কোর্সে সফলভাবে এনরোল সম্পন্ন হয়েছে!")
      );
      setConfirmCourse(null);
      loadCourses();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Enrollment failed.");
      setConfirmCourse(null);
    } finally {
      setEnrollingId(null);
    }
  }

  if (loading) {
    return (
      <div className="d-flex flex-column gap-16">
        <div className="portal-card-lavender p-24" style={{ minHeight: 220 }}>
          <div className="portal-skeleton mb-14" style={{ height: 24, width: "40%" }} />
          <div className="portal-skeleton" style={{ height: 130, width: "100%" }} />
        </div>
        <div className="portal-card p-24" style={{ minHeight: 220 }}>
          <div className="portal-skeleton mb-14" style={{ height: 24, width: "45%" }} />
          <div className="portal-skeleton" style={{ height: 130, width: "100%" }} />
        </div>
      </div>
    );
  }

  if (!authData.student) {
    return (
      <div className="alert alert-info rounded-16">
        {locale === "en"
          ? "Student profile is required to manage course enrollments."
          : "কোর্স এনরোলমেন্টের জন্য শিক্ষার্থীর প্রোফাইল যুক্ত থাকা প্রয়োজন।"}
      </div>
    );
  }

  const enrolled = Array.isArray(data.enrolled_courses) ? data.enrolled_courses : [];
  const available = Array.isArray(data.available_courses) ? data.available_courses : [];
  const batches = Array.isArray(data.batches) ? data.batches : [];
  const selectedBatchObj = batches.find((b) => String(b.id) === selectedBatch);

  return (
    <div className="d-flex flex-column gap-20">
      <PortalEnrollmentsSection />
      {msg && <div className="alert alert-success mb-0 rounded-16">{msg}</div>}
      {err && <div className="alert alert-danger mb-0 rounded-16">{err}</div>}

      {/* Enrolled Courses */}
      <div className="portal-card-lavender p-24">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-12 mb-16">
          <div>
            <h5 className="fw-bold mb-2 portal-heading">
              {locale === "en" ? "My Enrolled Courses" : "আমার এনরোলকৃত কোর্সসমূহ"}
            </h5>
            <small className="text-muted">
              {locale === "en"
                ? `Student ID #${String(authData.student.id)} — Batch, timing, instructor, and syllabus progress`
                : `স্টুডেন্ট আইডি #${String(authData.student.id)} — ব্যাচ, সময়সূচী, প্রশিক্ষক ও ক্লাস অগ্রগতি`}
            </small>
          </div>
          <Link href="/portal/routine" className="btn btn-sm rounded-pill px-16 py-8 fw-semibold portal-btn-primary">
            <FaIcon name="calendar-blank" className="me-1" />
            {locale === "en" ? "Class Routine" : "ক্লাস রুটিন"}
          </Link>
        </div>

        {enrolled.length === 0 ? (
          <p className="text-muted mb-0">
            {locale === "en" ? "You are not enrolled in any course yet." : "আপনি এখনো কোনো কোর্সে এনরোল করেননি।"}
          </p>
        ) : (
          <div className="row gy-3">
            {enrolled.map((c) => {
              const schedDays = c.batch?.schedule_days || [];
              return (
                <div key={c.id} className="col-lg-6">
                  <div className="portal-card p-18 h-100 d-flex flex-column justify-content-between" data-testid={`enrolled-course-${c.id}`}>
                    <div>
                      <div className="d-flex gap-14 align-items-start mb-12">
                        {c.image && (
                          <img
                            src={assetUrl(c.image)}
                            alt={c.name || "Course"}
                            className="rounded-12 object-fit-cover flex-shrink-0"
                            style={{ width: 88, height: 68 }}
                          />
                        )}
                        <div className="min-w-0 flex-grow-1">
                          <span className="badge bg-success rounded-pill mb-6">
                            {locale === "en" ? "Enrolled" : "এনরোল্ড"}
                          </span>
                          <h6 className="fw-bold mb-4 portal-heading">{c.name}</h6>
                          <small className="text-muted d-block">
                            {c.courseduration ? `${c.courseduration} ${locale === "en" ? "Months" : "মাস"}` : ""}
                            {c.totalmoduls ? ` · ${c.totalmoduls} ${locale === "en" ? "Modules" : "মডিউল"}` : ""}
                          </small>
                        </div>
                      </div>

                      <div className="portal-card-soft p-12 small d-flex flex-column gap-6 mb-12">
                        <div className="d-flex justify-content-between gap-8">
                          <span className="text-muted">{locale === "en" ? "Batch:" : "ব্যাচ:"}</span>
                          <strong>{c.batch?.batchnum || "TBA"}</strong>
                        </div>
                        <div className="d-flex justify-content-between gap-8">
                          <span className="text-muted">{locale === "en" ? "Instructor:" : "প্রশিক্ষক:"}</span>
                          <strong>{c.instructor?.name || "Assigned at Branch"}</strong>
                        </div>
                        <div className="d-flex justify-content-between gap-8">
                          <span className="text-muted">{locale === "en" ? "Start / End:" : "শুরু / শেষ:"}</span>
                          <strong>
                            {c.batch?.startdate || "-"} → {c.batch?.enddate || "-"}
                          </strong>
                        </div>
                        <div className="d-flex justify-content-between align-items-start gap-8">
                          <span className="text-muted flex-shrink-0">{locale === "en" ? "Schedule:" : "সময়সূচী:"}</span>
                          <div className="text-end">
                            {schedDays.length === 0 ? (
                              <span className="text-muted">{locale === "en" ? "Schedule TBA" : "সময়সূচী শীঘ্রই"}</span>
                            ) : (
                              <div className="d-flex flex-wrap justify-content-end gap-4">
                                {schedDays.map((d) => (
                                  <span key={d.day_num} className="badge bg-primary bg-opacity-75" style={{ fontSize: 10 }}>
                                    {d.day_short}: {d.time}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-10 border-top border-secondary border-opacity-10 d-flex flex-wrap gap-8">
                      <Link href={`/portal/training-materials?course_id=${c.id}`} className="btn btn-sm rounded-pill fw-semibold portal-btn-light flex-fill">
                        {locale === "en" ? "Materials" : "ম্যাটেরিয়ালস"}
                      </Link>
                      <Link href={`/portal/question-bank?course_id=${c.id}`} className="btn btn-sm rounded-pill fw-semibold portal-btn-primary flex-fill">
                        {locale === "en" ? "Q-Bank" : "প্রশ্নব্যাংক"}
                      </Link>
                      <Link href="/portal/payments" className="btn btn-sm rounded-pill fw-semibold portal-btn-light">
                        {locale === "en" ? "Fees" : "ফি"}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Enroll in Another Course */}
      <div className="portal-card p-24">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-12 mb-16">
          <div>
            <h5 className="fw-bold mb-2 portal-heading">
              {locale === "en" ? "Enroll in Another Course (Same Student ID)" : "একই আইডিতে নতুন কোর্সে এনরোল করুন"}
            </h5>
            <small className="text-muted">
              {locale === "en"
                ? "Select an open Running/Upcoming batch and enroll under your existing Student ID."
                : "চলমান বা আসন্ন ব্যাচ বেছে নিয়ে আপনার বর্তমান স্টুডেন্ট আইডিতে নতুন কোর্সে এনরোল করুন।"}
            </small>
          </div>
          {batches.length > 0 && (
            <select
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
              data-testid="enroll-batch-select"
              className="form-select form-select-sm rounded-12"
              style={{ maxWidth: 250 }}
            >
              <option value="">{locale === "en" ? "Auto / Default Batch" : "ডিফল্ট ব্যাচ"}</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchnum} ({b.IsActive === 2 ? "Upcoming" : "Running"})
                </option>
              ))}
            </select>
          )}
        </div>

        {available.length === 0 ? (
          <p className="text-muted mb-0">
            {locale === "en" ? "No additional courses available." : "আর কোনো অতিরিক্ত কোর্স পাওয়া যায়নি।"}
          </p>
        ) : (
          <div className="row gy-3">
            {available.map((c) => {
              const hasCampaign = Boolean(c.pricing?.has_campaign);
              const hasDiscount = hasCampaign || (c.Discount > 0 && c.net_fee < c.coursefee);
              return (
                <div key={c.id} className="col-lg-4 col-md-6">
                  <div className="portal-card-soft p-16 h-100 d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex align-items-start justify-content-between gap-8 mb-6">
                        <h6 className="fw-bold mb-0 portal-heading">{c.display_name || c.name}</h6>
                        <div className="d-flex gap-4 flex-shrink-0">
                          {hasCampaign && c.pricing?.campaign_badge && (
                            <span className="badge bg-danger rounded-pill" style={{ fontSize: 10 }}>
                              {c.pricing.campaign_badge}
                            </span>
                          )}
                          {c.tier_label && (
                            <span className="badge bg-primary flex-shrink-0" style={{ fontSize: 10 }}>
                              {c.tier_label}
                            </span>
                          )}
                        </div>
                      </div>
                      {hasCampaign && c.pricing?.campaign_name && (
                        <div className="small text-danger fw-semibold mb-4" style={{ fontSize: 11 }}>
                          {c.pricing.campaign_name}
                        </div>
                      )}
                      <small className="text-muted d-block mb-10">
                        {c.courseduration ? `${c.courseduration} ${locale === "en" ? "Months" : "মাস"}` : ""}
                        {c.totalmoduls ? ` · ${c.totalmoduls} ${locale === "en" ? "Modules" : "মডিউল"}` : ""}
                      </small>
                      <div className="fw-bold portal-accent-text d-flex align-items-baseline gap-8">
                        {c.is_contact_office ? (
                          <span className="badge bg-secondary">
                            {locale === "en" ? "Contact Office" : "অফিসে যোগাযোগ করুন"}
                          </span>
                        ) : hasDiscount ? (
                          <>
                            <span className="fs-6">৳{c.net_fee.toLocaleString("en-US")}</span>
                            <del className="text-muted small fw-normal">৳{c.coursefee.toLocaleString("en-US")}</del>
                          </>
                        ) : (
                          <span className="fs-6">৳{c.coursefee.toLocaleString("en-US")}</span>
                        )}
                      </div>
                    </div>
                    <div className="mt-14">
                      {c.is_contact_office ? (
                        <Link href="/contact" className="btn btn-sm rounded-pill w-100 fw-semibold portal-btn-light">
                          {locale === "en" ? "Contact Office" : "যোগাযোগ করুন"}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={enrollingId === c.id}
                          onClick={() => setConfirmCourse(c)}
                          data-testid={`enroll-course-${c.id}`}
                          className="btn btn-sm rounded-pill w-100 fw-semibold portal-btn-primary"
                        >
                          {locale === "en" ? "Enroll with Same ID" : "এনরোল করুন"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Styled Enrollment Confirmation Modal */}
      {confirmCourse && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center bg-dark bg-opacity-50 p-16"
          style={{ zIndex: 1070 }}
          onClick={() => !enrollingId && setConfirmCourse(null)}
        >
          <div
            className="portal-card p-24 w-100"
            style={{ maxWidth: 440 }}
            onClick={(e) => e.stopPropagation()}
            data-testid="enroll-confirm-modal"
          >
            <h5 className="fw-bold mb-8 portal-heading">
              {locale === "en" ? "Confirm Course Enrollment" : "কোর্স এনরোলমেন্ট নিশ্চিত করুন"}
            </h5>
            <p className="text-muted small mb-14">
              {locale === "en"
                ? "Please review the course and fee details before enrolling. The course fee will be added to your account payable balance."
                : "এনরোল করার আগে কোর্স ও ফিয়ের বিবরণ যাচাই করুন। এই কোর্সের ফি আপনার বকেয়া হিসাবে যুক্ত হবে।"}
            </p>
            <div className="portal-card-soft p-14 small d-flex flex-column gap-8 mb-16">
              <div className="d-flex justify-content-between gap-10">
                <span className="text-muted">{locale === "en" ? "Course:" : "কোর্স:"}</span>
                <strong className="text-end">{confirmCourse.display_name || confirmCourse.name}</strong>
              </div>
              <div className="d-flex justify-content-between gap-10">
                <span className="text-muted">{locale === "en" ? "Batch:" : "ব্যাচ:"}</span>
                <strong>{selectedBatchObj ? selectedBatchObj.batchnum : locale === "en" ? "Default Batch" : "ডিফল্ট ব্যাচ"}</strong>
              </div>
              <div className="d-flex justify-content-between gap-10">
                <span className="text-muted">{locale === "en" ? "Payable Fee:" : "প্রদেয় ফি:"}</span>
                <strong className="portal-accent-text">৳{confirmCourse.net_fee.toLocaleString("en-US")}</strong>
              </div>
            </div>
            <div className="d-flex justify-content-end gap-8">
              <button
                type="button"
                disabled={Boolean(enrollingId)}
                onClick={() => setConfirmCourse(null)}
                className="btn btn-sm rounded-pill px-16 fw-semibold portal-btn-light"
              >
                {locale === "en" ? "Cancel" : "বাতিল"}
              </button>
              <button
                type="button"
                disabled={Boolean(enrollingId)}
                onClick={confirmEnroll}
                data-testid="enroll-confirm-submit"
                className="btn btn-sm rounded-pill px-20 fw-semibold portal-btn-primary"
              >
                {enrollingId
                  ? locale === "en" ? "Enrolling..." : "এনরোল হচ্ছে..."
                  : locale === "en" ? "Confirm & Enroll" : "নিশ্চিত করুন"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
