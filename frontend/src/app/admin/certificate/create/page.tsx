"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { ApiError, apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface SessionOption {
  id: number;
  sessionName: string;
}

interface ExistingBtebCert {
  id: number;
  regNo?: string | null;
  cno?: string | null;
  Result?: string | null;
}

function BtebCertificateCreateInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const registrationId = searchParams.get("registration_id") || "";
  const queryStudentId = searchParams.get("student_id") || "";

  const [sessions, setSessions] = useState<SessionOption[]>([]);
  const [studentId, setStudentId] = useState(queryStudentId);
  const [studentLabel, setStudentLabel] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [regNo, setRegNo] = useState("");
  const [cno, setCno] = useState("");
  const [result, setResult] = useState("");
  const [pDate, setPDate] = useState("");
  const [dDate, setDDate] = useState("");
  const [receiver, setReceiver] = useState("");
  const [isActive, setIsActive] = useState("1");
  const [cimageFile, setCimageFile] = useState<File | null>(null);

  const [existingCerts, setExistingCerts] = useState<ExistingBtebCert[]>([]);
  const [confirmDupOpen, setConfirmDupOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let active = true;
    const tasks: Array<Promise<unknown>> = [
      apiFetch<SessionOption[]>("/admin/sessions?per_page=100", { authRole: "admin" }).catch(() => ({ data: [] })),
    ];
    if (registrationId) {
      tasks.push(
        apiFetch<Record<string, unknown>>(`/admin/registrations/${registrationId}`, { authRole: "admin" }).catch(() => ({ data: null }))
      );
    }

    Promise.all(tasks)
      .then((res) => {
        if (!active) return;
        const sRes = res[0] as { data?: SessionOption[] };
        setSessions(Array.isArray(sRes.data) ? sRes.data : []);
        if (registrationId) {
          const rRes = res[1] as { data?: Record<string, unknown> | null };
          const reg = rRes.data;
          if (reg) {
            setStudentId(String(reg.student_id || ""));
            setSessionId(String(reg.session_id || ""));
            if (reg.ExamReg) setRegNo(String(reg.ExamReg));
            if (reg.Result) setResult(String(reg.Result));
            const stu = reg.students_info as { sname?: string; students_courses?: { name?: string } } | undefined;
            if (stu?.sname) {
              setStudentLabel(`${stu.sname}${stu.students_courses?.name ? ` (${stu.students_courses.name})` : ""}`);
            }
            if (reg.bteb_certificate && typeof reg.bteb_certificate === "object") {
              setExistingCerts([reg.bteb_certificate as ExistingBtebCert]);
            }
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [registrationId]);

  // Also check existing BTEB certs whenever studentId changes
  useEffect(() => {
    const sid = studentId.trim();
    if (!sid || !/^\d+$/.test(sid)) {
      setExistingCerts([]);
      return;
    }
    const qs = new URLSearchParams({ student_id: sid, per_page: "20" });
    if (sessionId) qs.set("session_id", sessionId);
    apiFetch<ExistingBtebCert[]>(`/admin/certificates?${qs.toString()}`, { authRole: "admin" })
      .then((res) => setExistingCerts(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, [studentId, sessionId]);

  async function executeSave() {
    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const fd = new FormData();
      fd.append("student_id", studentId.trim());
      fd.append("session_id", sessionId.trim());
      fd.append("regNo", regNo.trim());
      if (cno.trim()) fd.append("cno", cno.trim());
      if (result.trim()) fd.append("Result", result.trim());
      if (pDate) fd.append("pDate", pDate);
      if (dDate) fd.append("dDate", dDate);
      if (receiver.trim()) fd.append("recevier", receiver.trim());
      fd.append("IsActive", isActive);
      if (cimageFile) fd.append("cimage", cimageFile);

      const res = await apiFetch<{ id?: number }>("/admin/certificates", {
        method: "POST",
        authRole: "admin",
        body: fd,
      });
      if (res.data?.id) {
        router.push(`/admin/certificate/${res.data.id}/view`);
      } else {
        router.push("/admin/certificate");
      }
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setFieldErrors(err.errors);
      }
      setError(err instanceof Error ? err.message : "Failed to create BTEB certificate.");
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFieldErrors({});
    const errs: Record<string, string[]> = {};
    if (!studentId.trim()) errs.student_id = ["Student ID is required."];
    if (!sessionId.trim()) errs.session_id = ["Session is required."];
    if (!regNo.trim()) errs.regNo = ["Registration No is required."];
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError("Please fill all required fields.");
      return;
    }
    if (existingCerts.length > 0) {
      setConfirmDupOpen(true);
      return;
    }
    void executeSave();
  }

  return (
    <AdminShell activeKey="certificates">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="certificate" className="me-2" />Create BTEB Certificate
        </h1>
        <Link href="/admin/certificate" className="btn btn-outline-secondary btn-sm">
          ← Back to List
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {existingCerts.length > 0 && (
        <div className="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <FaIcon name="warning-circle" className="me-1" />
            <strong>Already Certified:</strong> This student already has BTEB certificate{" "}
            <strong>{existingCerts.map((c) => c.cno || c.regNo || `#${c.id}`).join(", ")}</strong>.
          </div>
          <div className="d-flex gap-2">
            {existingCerts.map((c) => (
              <Link key={c.id} href={`/admin/certificate/${c.id}/view`} className="btn btn-sm btn-outline-dark">
                View #{c.id}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="tile">
        {loading ? (
          <div className="p-4 text-center text-muted">Loading...</div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <div className="row g-3">
              <div className="col-md-4">
                <label className="form-label fw-semibold">
                  Student ID <span className="text-danger">*</span>
                </label>
                <input
                  type="number"
                  className={`form-control ${fieldErrors.student_id ? "is-invalid" : ""}`}
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                />
                {studentLabel && <div className="form-text text-primary fw-semibold">{studentLabel}</div>}
                {fieldErrors.student_id && <div className="invalid-feedback">{fieldErrors.student_id[0]}</div>}
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">
                  BTEB Session <span className="text-danger">*</span>
                </label>
                <select
                  className={`form-select ${fieldErrors.session_id ? "is-invalid" : ""}`}
                  value={sessionId}
                  onChange={(e) => setSessionId(e.target.value)}
                >
                  <option value="">Select Session</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.sessionName}
                    </option>
                  ))}
                </select>
                {fieldErrors.session_id && <div className="invalid-feedback">{fieldErrors.session_id[0]}</div>}
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">
                  Registration No <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${fieldErrors.regNo ? "is-invalid" : ""}`}
                  value={regNo}
                  onChange={(e) => setRegNo(e.target.value)}
                />
                {fieldErrors.regNo && <div className="invalid-feedback">{fieldErrors.regNo[0]}</div>}
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Certificate No</label>
                <input type="text" className="form-control" value={cno} onChange={(e) => setCno(e.target.value)} />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Result</label>
                <input type="text" className="form-control" value={result} onChange={(e) => setResult(e.target.value)} />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Receiver</label>
                <input type="text" className="form-control" value={receiver} onChange={(e) => setReceiver(e.target.value)} />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Issue Date</label>
                <input type="date" className="form-control" value={pDate} onChange={(e) => setPDate(e.target.value)} />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Delivery Date</label>
                <input type="date" className="form-control" value={dDate} onChange={(e) => setDDate(e.target.value)} />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Status</label>
                <select className="form-select" value={isActive} onChange={(e) => setIsActive(e.target.value)}>
                  <option value="1">Active / Delivered</option>
                  <option value="2">Pending / Waiting</option>
                  <option value="0">Inactive</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">Certificate Image</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="form-control"
                  onChange={(e) => setCimageFile(e.target.files?.[0] || null)}
                />
              </div>
            </div>

            <div className="tile-footer d-flex gap-2 mt-4">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : "Create BTEB Certificate"}
              </button>
              <Link href="/admin/certificate" className="btn btn-secondary">
                Cancel
              </Link>
            </div>
          </form>
        )}
      </div>

      {confirmDupOpen && existingCerts.length > 0 && (
        <div className="innova-admin-modal-backdrop" onClick={() => !saving && setConfirmDupOpen(false)}>
          <div className="innova-admin-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0 text-warning-emphasis">Existing BTEB Certificate Found</h2>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setConfirmDupOpen(false)}>
                Close
              </button>
            </div>
            <div className="innova-admin-modal-body">
              <p className="mb-3">
                This student already has BTEB certificate{" "}
                <strong>{existingCerts.map((c) => c.cno || c.regNo || `#${c.id}`).join(", ")}</strong> — create another?
              </p>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setConfirmDupOpen(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-warning text-dark fw-semibold"
                  onClick={() => {
                    setConfirmDupOpen(false);
                    void executeSave();
                  }}
                >
                  Create Anyway
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

export default function BtebCertificateCreatePage() {
  return (
    <Suspense fallback={<div className="p-4 text-center text-muted">Loading...</div>}>
      <BtebCertificateCreateInner />
    </Suspense>
  );
}
