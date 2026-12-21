"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { usePortalAuth } from "@/components/PortalShell";
import QrCameraScanner from "@/components/QrCameraScanner";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface AttendanceRecord {
  id: number;
  batch_id: number;
  batch_name: string;
  attendance_date: string;
  check_in_time?: string | null;
  check_out_time?: string | null;
  status: "present" | "absent" | "late";
  source?: string | null;
  verify_mode?: string | null;
  remarks?: string | null;
}

interface AttendancePayload {
  summary: {
    total: number;
    present: number;
    late: number;
    absent: number;
    percentage: number;
  };
  records: AttendanceRecord[];
}

function formatSourceLabel(source?: string | null, verifyMode?: string | null, locale?: string): string {
  const en = locale !== "bn";
  if (source === "qr_session") return en ? "Class QR" : "ক্লাস QR";
  if (source === "qr_card") return en ? "ID Card QR" : "আইডি কার্ড QR";
  if (source === "zkteco_push" || source === "zkteco_pull" || source === "zkteco_import") {
    const mode = verifyMode ? ` (${verifyMode})` : "";
    return (en ? "Biometric" : "বায়োমেট্রিক") + mode;
  }
  return en ? "Manual" : "ম্যানুয়াল";
}

export default function StudentAttendancePage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [data, setData] = useState<AttendancePayload | null>(null);
  const [loading, setLoading] = useState(true);

  // QR Check-In state
  const [qrCode, setQrCode] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [submittingQr, setSubmittingQr] = useState(false);
  const [qrSuccess, setQrSuccess] = useState("");
  const [qrError, setQrError] = useState("");

  const loadAttendance = useCallback(() => {
    if (!authData.student) {
      setLoading(false);
      return;
    }
    apiFetch<AttendancePayload>("/user/attendance", { authRole: "user" })
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [authData.student]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const submitQrCode = useCallback(async (codeValue: string) => {
    const trimmed = codeValue.trim();
    if (!trimmed) {
      setQrError(locale === "en" ? "Please scan a QR code or enter the 6-character class code." : "অনুগ্রহ করে QR কোড স্ক্যান করুন অথবা ৬-অক্ষরের ক্লাস কোড লিখুন।");
      return;
    }
    setSubmittingQr(true);
    setQrError("");
    setQrSuccess("");
    try {
      const res = await apiFetch<{ summary?: AttendancePayload["summary"] }>("/user/attendance/qr-checkin", {
        method: "POST",
        authRole: "user",
        body: { code: trimmed },
      });
      setQrSuccess(res.message || (locale === "en" ? "Attendance checked in successfully!" : "উপস্থিতি সফলভাবে রেকর্ড হয়েছে!"));
      setQrCode("");
      setScannerOpen(false);
      loadAttendance();
    } catch (e) {
      setQrError(e instanceof Error ? e.message : (locale === "en" ? "QR check-in failed." : "QR চেক-ইন ব্যর্থ হয়েছে।"));
    } finally {
      setSubmittingQr(false);
    }
  }, [loadAttendance, locale]);

  function handleQrFormSubmit(e: FormEvent) {
    e.preventDefault();
    submitQrCode(qrCode);
  }

  if (loading) {
    return (
      <div className="portal-card p-24">
        <div className="portal-skeleton mb-14" style={{ height: 24, width: "35%" }} />
        <div className="portal-skeleton" style={{ height: 180, width: "100%" }} />
      </div>
    );
  }

  const summary = data?.summary || { total: 0, present: 0, late: 0, absent: 0, percentage: 0 };
  const records = data?.records || [];

  return (
    <div className="d-flex flex-column gap-20" data-testid="portal-attendance-page">
      <div className="portal-card-lavender p-24">
        <h5 className="fw-bold mb-2 portal-heading">
          {locale === "en" ? "Attendance Record & QR Check-In" : "উপস্থিতির রেকর্ড ও QR চেক-ইন"}
        </h5>
        <small className="text-muted">
          {locale === "en"
            ? "Scan your instructor's classroom QR code or enter the 6-character code to mark attendance."
            : "ক্লাসে উপস্থিতি দিতে শিক্ষকের প্রদর্শিত QR কোড স্ক্যান করুন অথবা ৬-অক্ষরের কোডটি লিখুন।"}
        </small>
      </div>

      {/* Classroom QR Self Check-In Card */}
      <div className="portal-card p-20" data-testid="portal-qr-checkin-card">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-12">
          <div>
            <h6 className="fw-bold mb-1 portal-heading">
              <FaIcon name="qr-code" className="me-2" />
              {locale === "en" ? "Classroom QR Check-In" : "ক্লাসরুম QR চেক-ইন"}
            </h6>
            <div className="small text-muted">
              {locale === "en"
                ? "Works with the active classroom QR displayed by your instructor."
                : "আপনার ব্যাচের চলমান ক্লাস QR কোড বা শর্ট কোড ব্যবহার করুন।"}
            </div>
          </div>
        </div>

        {qrSuccess && (
          <div className="alert alert-success small py-2 px-3 mb-12" data-testid="portal-qr-success">
            <FaIcon name="check-circle" className="me-1" />
            {qrSuccess}
          </div>
        )}
        {qrError && (
          <div className="alert alert-danger small py-2 px-3 mb-12" data-testid="portal-qr-error">
            <FaIcon name="warning-circle" className="me-1" />
            {qrError}
          </div>
        )}

        <div className="row g-3 align-items-start">
          <div className="col-md-6">
            <form onSubmit={handleQrFormSubmit} className="d-flex gap-2">
              <input
                type="text"
                value={qrCode}
                onChange={(e) => setQrCode(e.target.value)}
                placeholder={locale === "en" ? "Enter 6-char class code (e.g. A7K9P2)" : "৬-অক্ষরের ক্লাস কোড লিখুন"}
                className="form-control form-control-sm"
                data-testid="portal-qr-code-input"
                disabled={submittingQr}
              />
              <button
                type="submit"
                className="btn btn-sm btn-primary text-nowrap"
                disabled={submittingQr || !qrCode.trim()}
                data-testid="portal-qr-submit-btn"
              >
                {submittingQr
                  ? (locale === "en" ? "Checking in..." : "অপেক্ষা করুন...")
                  : (locale === "en" ? "Check In" : "চেক-ইন")}
              </button>
            </form>
          </div>
          <div className="col-md-6">
            <QrCameraScanner
              active={scannerOpen}
              onActiveChange={setScannerOpen}
              onScan={(decoded) => submitQrCode(decoded)}
              startLabel={locale === "en" ? "Scan Class QR with Camera" : "ক্যামেরা দিয়ে QR স্ক্যান করুন"}
              stopLabel={locale === "en" ? "Close Camera" : "ক্যামেরা বন্ধ করুন"}
              compact
            />
          </div>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="row g-3">
        <div className="col-6 col-md-3">
          <div className="portal-card p-16 text-center h-100">
            <div className="small text-muted mb-4">{locale === "en" ? "Attendance Rate" : "উপস্থিতির হার"}</div>
            <div className="fs-3 fw-bold portal-accent-text" data-testid="portal-attendance-pct">
              {summary.percentage}%
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="portal-card p-16 text-center h-100">
            <div className="small text-muted mb-4">{locale === "en" ? "Present" : "উপস্থিত"}</div>
            <div className="fs-3 fw-bold text-success">{summary.present}</div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="portal-card p-16 text-center h-100">
            <div className="small text-muted mb-4">{locale === "en" ? "Late" : "বিলম্বিত"}</div>
            <div className="fs-3 fw-bold text-warning">{summary.late}</div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="portal-card p-16 text-center h-100">
            <div className="small text-muted mb-4">{locale === "en" ? "Absent" : "অনুপস্থিত"}</div>
            <div className="fs-3 fw-bold text-danger">{summary.absent}</div>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="portal-card p-20">
        <div className="d-flex justify-content-between small mb-8">
          <span className="fw-semibold portal-heading">
            {locale === "en" ? "Overall Attendance Progress" : "মোট উপস্থিতির অগ্রগতি"}
          </span>
          <span className="text-muted">
            {summary.present + summary.late} / {summary.total} {locale === "en" ? "classes attended" : "ক্লাসে উপস্থিত"}
          </span>
        </div>
        <div className="progress" style={{ height: 10 }}>
          <div
            className={`progress-bar ${summary.percentage >= 75 ? "bg-success" : summary.percentage >= 50 ? "bg-warning" : "bg-danger"}`}
            style={{ width: `${Math.min(100, summary.percentage)}%` }}
          />
        </div>
      </div>

      {/* History Table */}
      <div className="portal-card p-24">
        <h6 className="fw-bold mb-14 portal-heading">
          {locale === "en" ? "Daily Attendance Log" : "দৈনিক উপস্থিতির তালিকা"}
        </h6>
        {records.length === 0 ? (
          <p className="text-muted small mb-0">
            {locale === "en" ? "No attendance entries recorded yet." : "এখনো কোনো উপস্থিতির রেকর্ড যুক্ত হয়নি।"}
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 small">
              <thead>
                <tr>
                  <th>{locale === "en" ? "Date" : "তারিখ"}</th>
                  <th>{locale === "en" ? "Batch" : "ব্যাচ"}</th>
                  <th>{locale === "en" ? "In / Out" : "প্রবেশ / প্রস্থান"}</th>
                  <th>{locale === "en" ? "Method" : "মাধ্যম"}</th>
                  <th>{locale === "en" ? "Status" : "অবস্থা"}</th>
                  <th>{locale === "en" ? "Remarks" : "মন্তব্য"}</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="fw-semibold">{r.attendance_date}</td>
                    <td>{r.batch_name}</td>
                    <td className="text-nowrap">
                      {r.check_in_time || r.check_out_time
                        ? `${r.check_in_time || "-"} / ${r.check_out_time || "-"}`
                        : "-"}
                    </td>
                    <td>
                      <span className="badge bg-light text-dark border">
                        {formatSourceLabel(r.source, r.verify_mode, locale)}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge rounded-pill px-10 ${
                          r.status === "present" ? "bg-success" : r.status === "late" ? "bg-warning text-dark" : "bg-danger"
                        }`}
                      >
                        {r.status === "present"
                          ? locale === "en" ? "Present" : "উপস্থিত"
                          : r.status === "late"
                          ? locale === "en" ? "Late" : "বিলম্বিত"
                          : locale === "en" ? "Absent" : "অনুপস্থিত"}
                      </span>
                    </td>
                    <td className="text-muted">{r.remarks || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
