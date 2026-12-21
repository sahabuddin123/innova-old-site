"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { ApiError, apiFetch } from "@/lib/api";
import {
  ADMISSION_STATUS_OPTIONS,
  AdmissionStatusKey,
  CLASS_TYPE_OPTIONS,
  buildStudentConvertHref,
} from "@/lib/admissionHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface CourseOption {
  id: number;
  name: string;
}

interface AdmissionFormProps {
  mode: "create" | "edit";
  recordId?: string;
}

export default function AdmissionForm({ mode, recordId }: AdmissionFormProps) {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [courseId, setCourseId] = useState("");
  const [courseType, setCourseType] = useState("0");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<AdmissionStatusKey>("waiting");

  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    apiFetch<CourseOption[]>("/admin/courses?per_page=100", { authRole: "admin" })
      .then((res) => setCourses(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (mode !== "edit" || !recordId) return;
    setLoading(true);
    apiFetch<Record<string, unknown>>(`/admin/admissions/${recordId}`, { authRole: "admin" })
      .then((res) => {
        const row = res.data || {};
        setUsername(String(row.username ?? ""));
        setPhone(String(row.phone ?? ""));
        setEmail(String(row.email ?? ""));
        setCourseId(row.courseId !== null && row.courseId !== undefined ? String(row.courseId) : "");
        setCourseType(String(row.courseType ?? "0") === "1" ? "1" : "0");
        setMessage(String(row.message ?? ""));
        const s = String(row.status ?? "waiting") as AdmissionStatusKey;
        setStatus(ADMISSION_STATUS_OPTIONS.some((o) => o.value === s) ? s : "waiting");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load admission lead."))
      .finally(() => setLoading(false));
  }, [mode, recordId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const payload = {
        username: username.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        courseId: courseId ? Number(courseId) : "",
        courseType,
        message: message.trim() || null,
        status,
      };
      if (mode === "edit" && recordId) {
        await apiFetch(`/admin/admissions/${recordId}`, {
          method: "PUT",
          body: payload,
          authRole: "admin",
        });
      } else {
        await apiFetch(`/admin/admissions`, {
          method: "POST",
          body: payload,
          authRole: "admin",
        });
      }
      router.push("/admin/admission");
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setFieldErrors(err.errors);
      }
      setError(err instanceof Error ? err.message : "Failed to save admission lead.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="admissions">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="user-plus" className="me-2" />
          {mode === "create" ? "Add New Admission" : `Edit Online Admission #${recordId}`}
        </h1>
        <div className="d-flex gap-2">
          {mode === "edit" && status === "admitted" && recordId && (
            <Link
              href={buildStudentConvertHref({
                id: Number(recordId),
                username,
                phone,
                email,
                courseId,
              })}
              className="btn btn-success btn-sm"
            >
              Convert to Student
            </Link>
          )}
          <Link href="/admin/admission" className="btn btn-secondary btn-sm">
            Back to Pipeline
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tile" style={{ maxWidth: 820 }}>
        {loading ? (
          <div className="p-4 text-center text-muted">Loading...</div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-semibold" htmlFor="adm_username">
                  Name <span className="text-danger">*</span>
                </label>
                <input
                  id="adm_username"
                  type="text"
                  className={`form-control ${fieldErrors.username ? "is-invalid" : ""}`}
                  placeholder="Student / applicant full name"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
                {fieldErrors.username && <div className="invalid-feedback">{fieldErrors.username[0]}</div>}
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold" htmlFor="adm_phone">
                  Phone (11 digits, starts with 01) <span className="text-danger">*</span>
                </label>
                <input
                  id="adm_phone"
                  type="text"
                  className={`form-control ${fieldErrors.phone ? "is-invalid" : ""}`}
                  placeholder="01712345678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
                {fieldErrors.phone && <div className="invalid-feedback">{fieldErrors.phone[0]}</div>}
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold" htmlFor="adm_email">
                  Email
                </label>
                <input
                  id="adm_email"
                  type="email"
                  className={`form-control ${fieldErrors.email ? "is-invalid" : ""}`}
                  placeholder="example@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {fieldErrors.email && <div className="invalid-feedback">{fieldErrors.email[0]}</div>}
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold" htmlFor="adm_courseId">
                  Course <span className="text-danger">*</span>
                </label>
                <select
                  id="adm_courseId"
                  className={`form-select ${fieldErrors.courseId ? "is-invalid" : ""}`}
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  required
                >
                  <option value="">-- Select Course --</option>
                  {courses.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {fieldErrors.courseId && <div className="invalid-feedback">{fieldErrors.courseId[0]}</div>}
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold" htmlFor="adm_courseType">
                  Class Type <span className="text-danger">*</span>
                </label>
                <select
                  id="adm_courseType"
                  className={`form-select ${fieldErrors.courseType ? "is-invalid" : ""}`}
                  value={courseType}
                  onChange={(e) => setCourseType(e.target.value)}
                  required
                >
                  {CLASS_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.courseType && <div className="invalid-feedback">{fieldErrors.courseType[0]}</div>}
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold" htmlFor="adm_status">
                  Status <span className="text-danger">*</span>
                </label>
                <select
                  id="adm_status"
                  className={`form-select ${fieldErrors.status ? "is-invalid" : ""}`}
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AdmissionStatusKey)}
                  required
                >
                  {ADMISSION_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.status && <div className="invalid-feedback">{fieldErrors.status[0]}</div>}
              </div>

              <div className="col-12">
                <label className="form-label fw-semibold" htmlFor="adm_message">
                  Message / Note
                </label>
                <textarea
                  id="adm_message"
                  rows={3}
                  className={`form-control ${fieldErrors.message ? "is-invalid" : ""}`}
                  placeholder="Call notes, batch interest, or applicant inquiry..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
                {fieldErrors.message && <div className="invalid-feedback">{fieldErrors.message[0]}</div>}
              </div>
            </div>

            <div className="tile-footer d-flex gap-2 mt-4">
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? "Saving..." : mode === "create" ? "Create Admission Lead" : "Update Online Admission"}
              </button>
              <Link href="/admin/admission" className="btn btn-secondary">
                Cancel
              </Link>
            </div>
          </form>
        )}
      </div>
    </AdminShell>
  );
}
