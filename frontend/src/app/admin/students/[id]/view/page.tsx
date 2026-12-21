"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import StudentEnrollmentsPanel from "@/components/admin/StudentEnrollmentsPanel";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";
import { AdminViewTemplate } from "@/components/admin/AdminTemplates";
import { DetailSkeleton, ErrorStateCard } from "@/components/ui/Skeleton";

interface StudentDetail {
  id: number;
  sname: string;
  phone?: string;
  nid?: string;
  last_school?: string;
  dob?: string;
  gender?: number | string;
  bloodgroup?: number | string;
  religion?: number | string;
  height?: string;
  weight?: string;
  f_name?: string;
  f_phone?: string;
  m_name?: string;
  m_phone?: string;
  g_name?: string;
  g_phone?: string;
  rel_g?: string;
  ref?: string;
  discount?: number | string;
  course_fee?: number | string;
  balance?: number | string;
  total_pay?: number;
  total_due?: number;
  last_payment_date?: string | null;
  admission_date?: string;
  image?: string;
  IsActive?: number | string;
  IsRegister?: number | string;
  students_courses?: {
    id: number;
    name: string;
    courseduration?: string;
    totalmoduls?: string;
    totalproject?: string;
    coursefee?: number | string;
  } | null;
  students_batchs?: {
    id: number;
    batchnum: string;
    startdate?: string;
    enddate?: string;
    day1?: number | string;
    schedule1?: string;
    day2?: number | string;
    schedule2?: string;
    day3?: number | string;
    schedule3?: string;
    day4?: number | string;
    schedule4?: string;
    day5?: number | string;
    schedule5?: string;
    day6?: number | string;
    schedule6?: string;
    day7?: number | string;
    schedule7?: string;
  } | null;
  icbd_certificates?: Array<{
    id: number;
    certificate_no: string;
    course_id?: number;
    course_name?: string | null;
    batch_id?: number;
    issue_date?: string | null;
    is_active?: number;
  }>;
  active_icbd_certificate_count?: number;
  id_card_approved?: boolean;
  certificate_approved?: boolean;
  enrollment_payable_total?: number;
  enrollments?: Array<{
    id: number;
    student_id: number;
    batch_id: number;
    course_id: number;
    branch_id: number;
    enrollment_date?: string | null;
    course_fee: number;
    fee_override_reason?: string | null;
    discount: number;
    net_payable?: number;
    status: "active" | "completed" | "dropped" | "transferred";
    is_shared_class?: boolean;
    transferred_from_id?: number | null;
    transferred_from?: { id: number; batch?: { id: number; batchnum: string } | null } | null;
    completed_date?: string | null;
    notes?: string | null;
    batch?: { id: number; batchnum: string; totalseat?: number; status?: string } | null;
    course?: { id: number; name: string } | null;
    branch?: { id: number; bname: string } | null;
  }>;
  document_requests?: Array<{
    id: number;
    doc_type: string;
    status: "pending" | "approved" | "rejected";
    note?: string | null;
    admin_note?: string | null;
    requested_at?: string | null;
    reviewed_at?: string | null;
    reviewer?: { id: number; name: string } | null;
  }>;
  portal_user?: {
    id: number;
    name: string;
    email: string;
    must_change_password: boolean;
    is_locked: boolean;
    locked_reason?: string | null;
  } | null;
}

const BLOOD_MAP: Record<string, string> = {
  "1": "A(+ve)",
  "2": "O(+ve)",
  "3": "B(+ve)",
  "4": "AB(+ve)",
  "5": "A(-ve)",
  "6": "O(-ve)",
  "7": "B(-ve)",
  "8": "AB(-ve)",
};

const RELIGION_MAP: Record<string, string> = {
  "1": "Islam",
  "2": "Hindu",
  "3": "Buddhist",
  "4": "Christian",
};

const STATUS_MAP: Record<string, string> = {
  "1": "Regular",
  "2": "Irregular",
  "3": "Complete",
  "4": "Restricted",
  "5": "Postponed",
};

function formatDateLong(val?: string): string {
  if (!val) return "-";
  const raw = String(val).trim();
  const ymd = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? raw
    : (() => {
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return null;
        return new Intl.DateTimeFormat("sv-SE", {
          timeZone: "Asia/Dhaka",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(d);
      })();
  if (!ymd) return raw;
  const [y, m, d] = ymd.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d}-${months[Number(m) - 1] || m}-${y}`;
}

function timeElapsedString(datetime?: string | null): string {
  if (!datetime) return "No payments";
  const ago = new Date(datetime);
  if (Number.isNaN(ago.getTime())) return datetime;
  const diffSec = Math.floor((Date.now() - ago.getTime()) / 1000);
  if (diffSec < 60) return "just now";
  const units: [string, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [label, secs] of units) {
    const val = Math.floor(diffSec / secs);
    if (val >= 1) return `${val} ${label}${val > 1 ? "s" : ""} ago`;
  }
  return "just now";
}

function formatBatchSchedule(b?: StudentDetail["students_batchs"]): string {
  if (!b) return "-";
  const days: [string, unknown, unknown][] = [
    ["Fri", b.day1, b.schedule1],
    ["Sat", b.day2, b.schedule2],
    ["Sun", b.day3, b.schedule3],
    ["Mon", b.day4, b.schedule4],
    ["Tue", b.day5, b.schedule5],
    ["Wed", b.day6, b.schedule6],
    ["Thu", b.day7, b.schedule7],
  ];
  const parts = days
    .filter(([, active]) => String(active ?? "") === "1")
    .map(([name, , time]) => (time ? `${name}: ${time}` : name));
  return parts.length > 0 ? parts.join(", ") : "-";
}

function StudentViewInner() {
  const params = useParams<{ id: string }>();
  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [error, setError] = useState("");
  const [portalActionMsg, setPortalActionMsg] = useState("");
  const [portalActionErr, setPortalActionErr] = useState("");
  const [tempPasswordShown, setTempPasswordShown] = useState("");
  const [lockReasonInput, setLockReasonInput] = useState("");
  const [reviewingReq, setReviewingReq] = useState<{ id: number; doc_type: string; action: "approve" | "reject" } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  const loadStudent = () => {
    apiFetch<StudentDetail>(`/admin/students/${params.id}`, { authRole: "admin" })
      .then((res) => setStudent(res.data || null))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load student."));
  };

  useEffect(() => {
    loadStudent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function toggleDocApproval(field: "id_card_approved" | "certificate_approved", nextVal: boolean) {
    setBusyAction(true);
    setPortalActionMsg("");
    setPortalActionErr("");
    try {
      await apiFetch(`/admin/students/${params.id}/approve-documents`, {
        method: "POST",
        authRole: "admin",
        body: { [field]: nextVal },
      });
      setPortalActionMsg(`${field === "id_card_approved" ? "ID Card" : "Certificate"} approval updated.`);
      loadStudent();
    } catch (err) {
      setPortalActionErr(err instanceof Error ? err.message : "Failed to update approval.");
    } finally {
      setBusyAction(false);
    }
  }

  async function submitDocReview() {
    if (!reviewingReq) return;
    if (reviewingReq.action === "reject" && !reviewNote.trim()) {
      setPortalActionErr("Rejection reason is required.");
      return;
    }
    setBusyAction(true);
    setPortalActionMsg("");
    setPortalActionErr("");
    try {
      const res = await apiFetch(`/admin/document-requests/${reviewingReq.id}/review`, {
        method: "POST",
        authRole: "admin",
        body: { action: reviewingReq.action, admin_note: reviewNote.trim() || undefined },
      });
      setPortalActionMsg(res.message || "Document request reviewed.");
      setReviewingReq(null);
      setReviewNote("");
      loadStudent();
    } catch (err) {
      setPortalActionErr(err instanceof Error ? err.message : "Failed to review request.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleResetPortalPassword() {
    if (!student?.portal_user) return;
    setBusyAction(true);
    setPortalActionMsg("");
    setPortalActionErr("");
    setTempPasswordShown("");
    try {
      const res = await apiFetch<{ temp_password: string }>(`/admin/users/${student.portal_user.id}/reset-password`, {
        method: "POST",
        authRole: "admin",
        body: { force_change: true },
      });
      setTempPasswordShown(res.data?.temp_password || "");
      setPortalActionMsg("Temporary password generated. Student will be forced to change it on next login.");
      loadStudent();
    } catch (err) {
      setPortalActionErr(err instanceof Error ? err.message : "Failed to reset password.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleTogglePortalLock(lock: boolean) {
    if (!student?.portal_user) return;
    if (lock && !lockReasonInput.trim()) {
      setPortalActionErr("Please enter a reason before locking the student portal account.");
      return;
    }
    setBusyAction(true);
    setPortalActionMsg("");
    setPortalActionErr("");
    try {
      const res = await apiFetch(`/admin/users/${student.portal_user.id}/toggle-lock`, {
        method: "POST",
        authRole: "admin",
        body: { is_locked: lock, locked_reason: lock ? lockReasonInput.trim() : "" },
      });
      setPortalActionMsg(res.message || (lock ? "Portal account locked." : "Portal account unlocked."));
      setLockReasonInput("");
      loadStudent();
    } catch (err) {
      setPortalActionErr(err instanceof Error ? err.message : "Failed to update portal lock status.");
    } finally {
      setBusyAction(false);
    }
  }

  const genderLabel =
    String(student?.gender) === "1" ? "Male" : String(student?.gender) === "2" ? "Female" : student?.gender ? "Others" : "-";
  const bloodLabel = student?.bloodgroup ? BLOOD_MAP[String(student.bloodgroup)] || "-" : "-";
  const religionLabel = student?.religion ? RELIGION_MAP[String(student.religion)] || "-" : "-";
  const statusLabel = student?.IsActive ? STATUS_MAP[String(student.IsActive)] || "-" : "-";

  const anyStu = student as unknown as Record<string, unknown> | null;
  const courseFee = Number(
    anyStu?.enrollment_course_fee_total ?? student?.students_courses?.coursefee ?? student?.course_fee ?? 0
  );
  const effectiveDiscAmt = Number(anyStu?.enrollment_discount_total ?? 0);
  const effectiveDiscPct = Number(anyStu?.effective_discount_pct ?? student?.discount ?? 0);
  const totalFee = Number(anyStu?.enrollment_payable_total || student?.balance || 0);
  const totalPay = Number(student?.total_pay ?? 0);
  const totalDue = Number(student?.total_due ?? totalFee - totalPay);
  const activeIcbdCerts = student?.icbd_certificates || [];
  const latestIcbdCert = activeIcbdCerts[0] || null;

  return (
    <>
      <AdminViewTemplate
        title={student ? student.sname : "Student Profile"}
        subtitle={student ? `Student ID #${student.id}` : undefined}
        icon="user"
        error={error}
        actions={
          <>
            <Can perm="student-list">
              <Link href="/admin/students" className="btn btn-secondary btn-sm">
                All Students
              </Link>
            </Can>
            <Can perm="student-create">
              <Link href="/admin/students/create" className="btn btn-primary btn-sm">
                Add Students
              </Link>
            </Can>
            <Can anyOf={["student-view", "student-list"]}>
              <Link href={`/admin/card/${params.id}/view`} className="btn btn-secondary btn-sm">
                ID Cards
              </Link>
              <Link href={`/admin/card/${params.id}/iddownload`} className="btn btn-secondary btn-sm">
                Download ID Card
              </Link>
            </Can>
            {student && String(student.IsRegister) === "1" && (
              <Can perm="registration-create">
                <Link href={`/admin/registration/${student.id}/create`} className="btn btn-danger btn-sm">
                  Make Registration
                </Link>
              </Can>
            )}
            {student && String(student.IsRegister) !== "1" && (
              <Can perm="certificate-create">
                <Link href={`/admin/certificate/create`} className="btn btn-secondary btn-sm">
                  BTEB Certificate
                </Link>
              </Can>
            )}
            {student && latestIcbdCert ? (
              <Can anyOf={["certificate-icbd-view", "certificate-icbd-list"]}>
                <Link
                  href={`/admin/certificate-icbd/${latestIcbdCert.id}/view`}
                  className="btn btn-secondary btn-sm"
                  title={
                    activeIcbdCerts.length > 1
                      ? `Latest of ${activeIcbdCerts.length} active ICBD certificates (${activeIcbdCerts.map((c) => c.certificate_no).join(", ")})`
                      : `View & Print ${latestIcbdCert.certificate_no}`
                  }
                >
                  <FaIcon name="seal-check" className="me-1" />
                  ICBD Certificate{" "}
                  <span className="badge bg-primary-subtle text-primary ms-1">
                    {activeIcbdCerts.length > 1 ? activeIcbdCerts.length : latestIcbdCert.certificate_no}
                  </span>
                </Link>
              </Can>
            ) : student ? (
              <Can perm="certificate-icbd-create">
                <Link href={`/admin/certificate-icbd/${params.id}/create`} className="btn btn-secondary btn-sm">
                  <FaIcon name="seal-check" className="me-1" />ICBD Certificate
                </Link>
              </Can>
            ) : null}
          </>
        }
      >

      {!student ? (
        error ? <ErrorStateCard message={error} onRetry={loadStudent} /> : <DetailSkeleton />
      ) : (
        <div className="row">
          <div className="col-lg-4">
            <div className="card shadow-sm mb-4">
              <div className="card-body text-center">
                {student.image ? (
                  <button
                    type="button"
                    className="btn p-0 border-0 bg-transparent"
                    onClick={() => setLightboxOpen(true)}
                    title={student.sname}
                  >
                    <img
                      src={assetUrl(student.image)}
                      alt={student.sname}
                      className="rounded-circle img-fluid img-thumbnail"
                      style={{ width: 150, height: 150, objectFit: "cover" }}
                    />
                  </button>
                ) : (
                  <div
                    className="rounded-circle bg-light border d-inline-flex align-items-center justify-content-center text-muted"
                    style={{ width: 150, height: 150 }}
                  >
                    <FaIcon name="user" size={56} />
                  </div>
                )}
                <h5 className="my-3 fw-bold">{student.sname}</h5>
                <p className="p-0 text-info mb-0">
                  <b>
                    <mark> Student ID : {student.id} </mark>
                  </b>
                </p>
              </div>
            </div>

            <div className="card shadow-sm mb-4 mb-lg-0">
              <div className="card-header bg-success py-2">
                <h5 className="text-white mb-0 h6 fw-bold">
                  <FaIcon name="buildings" className="me-1" /> Academic Information
                </h5>
              </div>
              <div className="card-body p-0">
                <ul className="list-group list-group-flush rounded-3 small">
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span>Batch Name</span>
                    <span className="fw-semibold">{student.students_batchs?.batchnum || "-"}</span>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span>Course Name</span>
                    <span className="fw-semibold text-end">{student.students_courses?.name || "-"}</span>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span>Course Durations</span>
                    <span>{student.students_courses?.courseduration ? `${student.students_courses.courseduration} Months` : "-"}</span>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span>Course Modules</span>
                    <span>{student.students_courses?.totalmoduls ?? "-"}</span>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span>Total Projects</span>
                    <span>{student.students_courses?.totalproject ?? "-"}</span>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span className="text-info">Course Fee</span>
                    <b className="text-info">{courseFee.toLocaleString("en-US", { minimumFractionDigits: 2 })} BDT</b>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span>Discount</span>
                    <span className="fw-semibold">
                      {effectiveDiscPct} %
                      {effectiveDiscAmt > 0 ? ` (−৳${effectiveDiscAmt.toLocaleString("en-US")})` : ""}
                    </span>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span className="text-primary">Total Course Fee</span>
                    <b className="text-primary">{totalFee.toLocaleString("en-US", { minimumFractionDigits: 2 })} BDT</b>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span className="text-success">Total Pay Amount</span>
                    <b className="text-success">{totalPay.toLocaleString("en-US", { minimumFractionDigits: 2 })} BDT</b>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span className="text-danger">Total Due Amount</span>
                    <b className="text-danger">{totalDue.toLocaleString("en-US", { minimumFractionDigits: 2 })} BDT</b>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span>Last Payment Date</span>
                    <span>{timeElapsedString(student.last_payment_date)}</span>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span>Batch Start Date</span>
                    <span>{formatDateLong(student.students_batchs?.startdate)}</span>
                  </li>
                  <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                    <span>Class Schedule</span>
                    <span className="text-end">{formatBatchSchedule(student.students_batchs)}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="col-lg-8">
            <div className="card shadow-sm mb-4">
              <div className="card-header bg-primary py-2">
                <h5 className="text-white mb-0 h6 fw-bold">
                  <FaIcon name="user" className="me-1" /> Student Information
                </h5>
              </div>
              <div className="card-body small">
                <div className="row">
                  <div className="col-sm-3 fw-semibold">Full Name :</div>
                  <div className="col-sm-9 text-muted">{student.sname || "-"}</div>
                </div>
                <hr className="my-2" />
                <div className="row">
                  <div className="col-sm-3 fw-semibold">Phone Number :</div>
                  <div className="col-sm-9 text-muted">{student.phone || "-"}</div>
                </div>
                <hr className="my-2" />
                <div className="row">
                  <div className="col-sm-3 fw-semibold">NID / BCN :</div>
                  <div className="col-sm-9 text-muted">{student.nid || "-"}</div>
                </div>
                <hr className="my-2" />
                <div className="row">
                  <div className="col-sm-3 fw-semibold">School / College :</div>
                  <div className="col-sm-9 text-muted">{student.last_school || "-"}</div>
                </div>
                <hr className="my-2" />
                <div className="row">
                  <div className="col-sm-6 col-md-3 fw-semibold">Date of Birth :</div>
                  <div className="col-sm-6 col-md-3 text-muted">{formatDateLong(student.dob)}</div>
                  <div className="col-sm-6 col-md-3 fw-semibold">Gender :</div>
                  <div className="col-sm-6 col-md-3 text-muted">{genderLabel}</div>
                </div>
                <hr className="my-2" />
                <div className="row">
                  <div className="col-sm-6 col-md-3 fw-semibold">Blood Group :</div>
                  <div className="col-sm-6 col-md-3 text-muted">{bloodLabel}</div>
                  <div className="col-sm-6 col-md-3 fw-semibold">Religion :</div>
                  <div className="col-sm-6 col-md-3 text-muted">{religionLabel}</div>
                </div>
                <hr className="my-2" />
                <div className="row">
                  <div className="col-sm-6 col-md-3 fw-semibold">Height :</div>
                  <div className="col-sm-6 col-md-3 text-muted">{student.height ? `${student.height} Inches` : "-"}</div>
                  <div className="col-sm-6 col-md-3 fw-semibold">Weight :</div>
                  <div className="col-sm-6 col-md-3 text-muted">{student.weight ? `${student.weight} KGs` : "-"}</div>
                </div>
                <hr className="my-2" />
                <div className="row">
                  <div className="col-sm-6 col-md-3 fw-semibold">Student Status :</div>
                  <div className="col-sm-6 col-md-3 text-muted">{statusLabel}</div>
                  <div className="col-sm-6 col-md-3 fw-semibold">Admission Date :</div>
                  <div className="col-sm-6 col-md-3 text-muted">{formatDateLong(student.admission_date)}</div>
                </div>
              </div>
            </div>

            <div className="card shadow-sm mb-4">
              <div className="card-header bg-primary py-2">
                <h5 className="text-white mb-0 h6 fw-bold">
                  <FaIcon name="users" className="me-1" /> Guardian Information
                </h5>
              </div>
              <div className="card-body small">
                <div className="row">
                  <div className="col-sm-3 fw-semibold">Father&apos;s Name :</div>
                  <div className="col-sm-3 text-muted">{student.f_name || "-"}</div>
                  <div className="col-sm-3 fw-semibold">Father&apos;s Phone Number :</div>
                  <div className="col-sm-3 text-muted">{student.f_phone || "-"}</div>
                </div>
                <hr className="my-2" />
                <div className="row">
                  <div className="col-sm-3 fw-semibold">Mother&apos;s Name :</div>
                  <div className="col-sm-3 text-muted">{student.m_name || "-"}</div>
                  <div className="col-sm-3 fw-semibold">Mother&apos;s Phone Number :</div>
                  <div className="col-sm-3 text-muted">{student.m_phone || "-"}</div>
                </div>
                <hr className="my-2" />
                <div className="row">
                  <div className="col-sm-3 fw-semibold">Guardian&apos;s Name :</div>
                  <div className="col-sm-3 text-muted">{student.g_name || "-"}</div>
                  <div className="col-sm-3 fw-semibold">Guardian&apos;s Phone Number :</div>
                  <div className="col-sm-3 text-muted">{student.g_phone || "-"}</div>
                </div>
                <hr className="my-2" />
                <div className="row">
                  <div className="col-sm-3 fw-semibold">Relation Guardian :</div>
                  <div className="col-sm-3 text-muted">{student.rel_g || "-"}</div>
                  <div className="col-sm-3 fw-semibold">Reference :</div>
                  <div className="col-sm-3 text-muted">{student.ref || "-"}</div>
                </div>
              </div>
            </div>

            {/* Student Portal Controls & Document Requests */}
            <Can perm="student-edit">
              <div className="card shadow-sm mb-4" data-testid="admin-student-portal-controls">
                <div className="card-header bg-dark py-2 d-flex justify-content-between align-items-center">
                  <h5 className="text-white mb-0 h6 fw-bold">
                    <FaIcon name="shield-check" className="me-1" /> Student Portal Access &amp; Document Approvals
                  </h5>
                </div>
                <div className="card-body small">
                  {portalActionMsg && <div className="alert alert-success py-2">{portalActionMsg}</div>}
                  {portalActionErr && <div className="alert alert-danger py-2">{portalActionErr}</div>}
                  {tempPasswordShown && (
                    <div className="alert alert-warning py-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
                      <span>
                        One-time temporary password: <strong className="font-monospace fs-6">{tempPasswordShown}</strong>
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-dark"
                        onClick={() => navigator.clipboard?.writeText(tempPasswordShown)}
                      >
                        Copy
                      </button>
                    </div>
                  )}

                  {/* Direct Document Approval Toggles */}
                  <div className="d-flex flex-wrap gap-3 align-items-center mb-3 pb-3 border-bottom">
                    <div className="d-flex align-items-center gap-2">
                      <span className="fw-semibold">Portal ID Card:</span>
                      <span className={`badge ${student.id_card_approved ? "bg-success" : "bg-secondary"}`}>
                        {student.id_card_approved ? "Approved" : "Not Approved"}
                      </span>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => toggleDocApproval("id_card_approved", !student.id_card_approved)}
                        className="btn btn-sm btn-outline-primary"
                      >
                        {student.id_card_approved ? "Revoke" : "Approve"}
                      </button>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="fw-semibold">Portal Certificate:</span>
                      <span className={`badge ${student.certificate_approved ? "bg-success" : "bg-secondary"}`}>
                        {student.certificate_approved ? "Approved" : "Not Approved"}
                      </span>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => toggleDocApproval("certificate_approved", !student.certificate_approved)}
                        className="btn btn-sm btn-outline-primary"
                      >
                        {student.certificate_approved ? "Revoke" : "Approve"}
                      </button>
                    </div>
                  </div>

                  {/* Student Document Requests List */}
                  <div className="mb-3 pb-3 border-bottom">
                    <div className="fw-bold mb-2">Document Requests ({student.document_requests?.length || 0})</div>
                    {!student.document_requests || student.document_requests.length === 0 ? (
                      <div className="text-muted">No document requests submitted by this student.</div>
                    ) : (
                      <div className="d-flex flex-column gap-2">
                        {student.document_requests.map((dr) => (
                          <div key={dr.id} className="border rounded p-2 d-flex flex-wrap justify-content-between align-items-center gap-2">
                            <div>
                              <span className="badge bg-info text-dark me-2">{dr.doc_type}</span>
                              <span className={`badge ${dr.status === "approved" ? "bg-success" : dr.status === "rejected" ? "bg-danger" : "bg-warning text-dark"}`}>
                                {dr.status}
                              </span>
                              {dr.note && <div className="text-muted mt-1">Student note: {dr.note}</div>}
                              {dr.admin_note && <div className="text-muted">Admin note: {dr.admin_note}</div>}
                            </div>
                            {dr.status === "pending" && (
                              <div className="d-flex gap-1">
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => {
                                    setReviewingReq({ id: dr.id, doc_type: dr.doc_type, action: "approve" });
                                    setReviewNote("");
                                  }}
                                  className="btn btn-sm btn-success"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => {
                                    setReviewingReq({ id: dr.id, doc_type: dr.doc_type, action: "reject" });
                                    setReviewNote("");
                                  }}
                                  className="btn btn-sm btn-danger"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {reviewingReq && (
                      <div className="mt-2 p-2 bg-light border rounded">
                        <div className="fw-semibold mb-1">
                          {reviewingReq.action === "approve" ? "Approve" : "Reject"} {reviewingReq.doc_type} request #{reviewingReq.id}
                        </div>
                        <div className="d-flex gap-2">
                          <input
                            type="text"
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                            placeholder={reviewingReq.action === "reject" ? "Rejection reason (required)..." : "Optional approval note..."}
                            className="form-control form-control-sm"
                          />
                          <button type="button" disabled={busyAction} onClick={submitDocReview} className="btn btn-sm btn-primary text-nowrap">
                            Confirm
                          </button>
                          <button type="button" onClick={() => setReviewingReq(null)} className="btn btn-sm btn-secondary">
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Linked Portal User Account: Reset Password + Lock/Unlock */}
                  <div>
                    <div className="fw-bold mb-2">Student Portal Account</div>
                    {!student.portal_user ? (
                      <div className="text-muted">
                        No linked student portal account yet.{" "}
                        <Link href="/admin/users/create" className="text-primary fw-semibold">
                          Create &amp; Link Account
                        </Link>
                      </div>
                    ) : (
                      <div className="d-flex flex-column gap-2">
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <span>Email: <strong>{student.portal_user.email}</strong></span>
                          <span className={`badge ${student.portal_user.is_locked ? "bg-danger" : "bg-success"}`}>
                            {student.portal_user.is_locked ? "Locked" : "Active"}
                          </span>
                          {student.portal_user.must_change_password && (
                            <span className="badge bg-warning text-dark">Must Change Password</span>
                          )}
                        </div>
                        {student.portal_user.is_locked && student.portal_user.locked_reason && (
                          <div className="text-danger">Lock reason: {student.portal_user.locked_reason}</div>
                        )}
                        <div className="d-flex flex-wrap align-items-center gap-2 mt-1">
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={handleResetPortalPassword}
                            className="btn btn-sm btn-warning text-dark fw-semibold"
                          >
                            Reset Password (Temp + Force Change)
                          </button>
                          {student.portal_user.is_locked ? (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleTogglePortalLock(false)}
                              className="btn btn-sm btn-success"
                            >
                              Unlock Portal Account
                            </button>
                          ) : (
                            <div className="d-flex gap-1 flex-grow-1" style={{ maxWidth: 380 }}>
                              <input
                                type="text"
                                value={lockReasonInput}
                                onChange={(e) => setLockReasonInput(e.target.value)}
                                placeholder="Reason to lock account..."
                                className="form-control form-control-sm"
                              />
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleTogglePortalLock(true)}
                                className="btn btn-sm btn-danger text-nowrap"
                              >
                                Lock Portal
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Can>
          </div>
        </div>
      )}

      {/* P11 Phase C: Batch-First Enrollments List (Add Course / Transfer / Drop / Complete) */}
      {student && (
        <StudentEnrollmentsPanel
          studentId={student.id}
          studentPhone={student.phone}
          initialEnrollments={student.enrollments}
          onChanged={loadStudent}
          openAddOnMount={typeof window !== "undefined" && new URLSearchParams(window.location.search).get("enroll") === "1"}
        />
      )}

      </AdminViewTemplate>

      {lightboxOpen && student?.image && (
        <div className="innova-admin-modal-backdrop" onClick={() => setLightboxOpen(false)}>
          <div className="bg-white p-2 rounded shadow-lg" onClick={(e) => e.stopPropagation()}>
            <img src={assetUrl(student.image)} alt={student.sname} style={{ maxHeight: "80vh", maxWidth: "90vw" }} />
            <div className="text-center mt-2 small fw-semibold">{student.sname}</div>
          </div>
        </div>
      )}
    </>
  );
}

export default function StudentViewPage() {
  return (
    <AdminShell activeKey="students">
      <StudentViewInner />
    </AdminShell>
  );
}
