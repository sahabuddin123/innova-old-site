"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { ApiError, apiFetch, assetUrl } from "@/lib/api";
import {
  ICBD_STATUS_DELIVERED,
  ICBD_STATUS_OPTIONS,
  ICBD_STATUS_PRINTING_QUEUE,
  IcbdBatchRef,
  IcbdCertificateRow,
  IcbdCourseRef,
  IcbdStudentRef,
  computeInitials,
  todayIsoDate,
  toDateInputValue,
} from "@/lib/icbdCertificateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface ExistingIcbdCertSummary {
  id: number;
  certificate_no: string;
  course_name?: string | null;
  is_active?: number;
}

interface StudentWithIcbdCerts extends IcbdStudentRef {
  icbd_certificates?: ExistingIcbdCertSummary[];
}

interface IcbdCertificateFormProps {
  mode: "create" | "edit";
  certificateId?: string;
  presetStudentId?: string;
}

function StudentAvatar({ image, name, size = 34 }: { image?: string | null; name?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const src = image && !broken ? assetUrl(image) : "";
  if (src) {
    return (
      <img
        src={src}
        alt={name || "Student"}
        width={size}
        height={size}
        className="rounded-circle border flex-shrink-0"
        style={{ width: size, height: size, objectFit: "cover" }}
        onError={() => setBroken(true)}
      />
    );
  }
  return (
    <span
      className="rounded-circle bg-primary bg-opacity-10 text-primary fw-semibold d-inline-flex align-items-center justify-content-center border flex-shrink-0"
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.38)) }}
    >
      {computeInitials(name)}
    </span>
  );
}

export default function IcbdCertificateForm({ mode, certificateId, presetStudentId }: IcbdCertificateFormProps) {
  const router = useRouter();
  const isStudentLocked = mode === "edit" || Boolean(presetStudentId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const [batches, setBatches] = useState<IcbdBatchRef[]>([]);
  const [courses, setCourses] = useState<IcbdCourseRef[]>([]);

  // Student picker state (for standalone /admin/certificate-icbd/create)
  const [selectedStudent, setSelectedStudent] = useState<IcbdStudentRef | null>(null);
  const [studentQuery, setStudentQuery] = useState("");
  const [studentOptions, setStudentOptions] = useState<IcbdStudentRef[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  // Form fields
  const [studentId, setStudentId] = useState(presetStudentId || "");
  const [batchId, setBatchId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [certificateNo, setCertificateNo] = useState("");
  const [theoryHours, setTheoryHours] = useState("0");
  const [practicalHours, setPracticalHours] = useState("0");
  const [internHours, setInternHours] = useState("0");
  const [result, setResult] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [certificateReceiver, setCertificateReceiver] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [isActive, setIsActive] = useState<string>(String(ICBD_STATUS_PRINTING_QUEUE));
  const [existingActiveCerts, setExistingActiveCerts] = useState<ExistingIcbdCertSummary[]>([]);
  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Load initial lookups + existing certificate or preset student
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const tasks: Array<Promise<unknown>> = [
      apiFetch<IcbdBatchRef[]>("/admin/batches?per_page=200", { authRole: "admin" }),
      apiFetch<IcbdCourseRef[]>("/admin/courses?per_page=200", { authRole: "admin" }),
    ];

    if (mode === "edit" && certificateId) {
      tasks.push(apiFetch<IcbdCertificateRow>(`/admin/certificates-icbd/${certificateId}`, { authRole: "admin" }));
    } else if (presetStudentId) {
      tasks.push(apiFetch<IcbdStudentRef>(`/admin/students/${presetStudentId}`, { authRole: "admin" }));
    }

    Promise.all(tasks)
      .then((results) => {
        if (!active) return;
        const bRes = results[0] as { data?: IcbdBatchRef[] };
        const cRes = results[1] as { data?: IcbdCourseRef[] };
        setBatches(Array.isArray(bRes.data) ? bRes.data : []);
        setCourses(Array.isArray(cRes.data) ? cRes.data : []);

        if (mode === "edit" && certificateId) {
          const certRes = results[2] as { data?: IcbdCertificateRow };
          const cert = certRes.data;
          if (cert) {
            setStudentId(String(cert.student_id || ""));
            setSelectedStudent(cert.student || null);
            setBatchId(cert.batch_id ? String(cert.batch_id) : "");
            setCourseId(cert.course_id ? String(cert.course_id) : "");
            setCertificateNo(cert.certificate_no || "");
            setTheoryHours(String(cert.theory_hours ?? 0));
            setPracticalHours(String(cert.practical_hours ?? 0));
            setInternHours(String(cert.intern_hours ?? 0));
            setResult(cert.result || "");
            setIssueDate(toDateInputValue(cert.issue_date));
            setCertificateReceiver(cert.certificate_receiver || "");
            setDeliveryDate(toDateInputValue(cert.delivery_date));
            setIsActive(String(cert.is_active ?? ICBD_STATUS_PRINTING_QUEUE));
          }
        } else if (presetStudentId) {
          const stuRes = results[2] as { data?: StudentWithIcbdCerts };
          const s = stuRes.data || null;
          setSelectedStudent(s);
          setStudentId(String(s?.id || presetStudentId));
          if (s?.batch_id) setBatchId(String(s.batch_id));
          if (s?.course_id) setCourseId(String(s.course_id));
          setExistingActiveCerts(Array.isArray(s?.icbd_certificates) ? s.icbd_certificates : []);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load certificate form.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, certificateId, presetStudentId]);

  // Searchable student options for standalone create
  useEffect(() => {
    if (isStudentLocked) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setLoadingStudents(true);
      const qs = new URLSearchParams();
      qs.set("per_page", "20");
      if (studentQuery.trim()) qs.set("search", studentQuery.trim());
      apiFetch<IcbdStudentRef[]>(`/admin/students?${qs.toString()}`, {
        authRole: "admin",
        signal: ctrl.signal,
      })
        .then((res) => {
          if (!ctrl.signal.aborted) {
            setStudentOptions(Array.isArray(res.data) ? res.data : []);
          }
        })
        .catch(() => {
          // ignore abort
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoadingStudents(false);
        });
    }, 200);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [isStudentLocked, studentQuery]);

  const isDelivered = Number(isActive) === ICBD_STATUS_DELIVERED;

  function handleSelectStudent(stu: IcbdStudentRef) {
    setSelectedStudent(stu);
    setStudentId(String(stu.id));
    if (stu.batch_id) setBatchId(String(stu.batch_id));
    if (stu.course_id) setCourseId(String(stu.course_id));
    setDropdownOpen(false);
    clearFieldError("student_id");
    setExistingActiveCerts([]);
    if (mode === "create") {
      apiFetch<StudentWithIcbdCerts>(`/admin/students/${stu.id}`, { authRole: "admin" })
        .then((res) => {
          const certs = res.data?.icbd_certificates;
          setExistingActiveCerts(Array.isArray(certs) ? certs : []);
        })
        .catch(() => {
          setExistingActiveCerts([]);
        });
    }
  }

  function clearFieldError(name: string) {
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  function handleStatusChange(nextVal: string) {
    setIsActive(nextVal);
    clearFieldError("is_active");
    if (Number(nextVal) === ICBD_STATUS_DELIVERED) {
      if (!deliveryDate) setDeliveryDate(todayIsoDate());
      if (!certificateReceiver && selectedStudent?.sname) {
        setCertificateReceiver(selectedStudent.sname);
      }
    }
  }

  async function executeSave() {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        student_id: Number(studentId),
        batch_id: Number(batchId),
        course_id: Number(courseId),
        theory_hours: Number(theoryHours) || 0,
        practical_hours: Number(practicalHours) || 0,
        intern_hours: Number(internHours) || 0,
        result: result.trim() || null,
        issue_date: issueDate || null,
        certificate_receiver: certificateReceiver.trim() || null,
        delivery_date: deliveryDate || null,
        is_active: Number(isActive),
      };

      if (mode === "edit" && certificateId) {
        await apiFetch(`/admin/certificates-icbd/${certificateId}`, {
          method: "PUT",
          authRole: "admin",
          body: payload,
        });
        router.push(`/admin/certificate-icbd/${certificateId}/view`);
      } else {
        const res = await apiFetch<IcbdCertificateRow>("/admin/certificates-icbd", {
          method: "POST",
          authRole: "admin",
          body: payload,
        });
        if (res.data?.id) {
          router.push(`/admin/certificate-icbd/${res.data.id}/view`);
        } else {
          router.push("/admin/certificate-icbd");
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setFieldErrors(err.errors);
      }
      setError(err instanceof Error ? err.message : "Failed to save ICBD Certificate.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFieldErrors({});

    const localErrors: Record<string, string[]> = {};
    if (!studentId) localErrors.student_id = ["Please select a student."];
    if (!batchId) localErrors.batch_id = ["Please select a batch."];
    if (!courseId) localErrors.course_id = ["Please select a course."];
    if (!isActive) localErrors.is_active = ["Please select a delivery status."];
    if (isDelivered) {
      if (!certificateReceiver.trim()) {
        localErrors.certificate_receiver = ["Receiver name is required when status is Delivered."];
      }
      if (!deliveryDate.trim()) {
        localErrors.delivery_date = ["Delivery date is required when status is Delivered."];
      }
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setError("Please fix the highlighted validation errors.");
      return;
    }

    if (mode === "create" && existingActiveCerts.length > 0) {
      setDuplicateModalOpen(true);
      return;
    }

    await executeSave();
  }

  return (
    <AdminShell activeKey="certificates-icbd">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="seal-check" className="me-2" />
          {mode === "edit" ? "Edit ICBD Certificate" : "Create ICBD Certificate"}
        </h1>
        <Link href="/admin/certificate-icbd" className="btn btn-outline-secondary btn-sm">
          ← Back to List
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-lg-9 mx-auto">
          <div className="tile">
            <h3 className="tile-title d-flex justify-content-between align-items-center">
              <span>
                {mode === "edit"
                  ? `Update Certificate ${certificateNo || `#${certificateId}`}`
                  : selectedStudent
                    ? `Create Certificate for ${selectedStudent.sname}`
                    : "New ICBD Certificate"}
              </span>
              {mode === "edit" && certificateNo && (
                <span className="badge bg-primary fs-6">{certificateNo}</span>
              )}
            </h3>

            {loading ? (
              <div className="p-4 text-center text-muted">Loading form...</div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                <div className="tile-body">
                  {/* Student selection */}
                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="icbd-student-search">
                      Student <span className="text-danger">*</span>
                    </label>
                    {isStudentLocked ? (
                      <div className="d-flex align-items-center gap-2 p-2 px-3 bg-light border rounded">
                        <StudentAvatar image={selectedStudent?.image} name={selectedStudent?.sname} size={36} />
                        <div>
                          <div className="fw-semibold">{selectedStudent?.sname || `Student #${studentId}`}</div>
                          <div className="small text-muted">
                            ID: #{studentId}
                            {selectedStudent?.phone ? ` • ${selectedStudent.phone}` : ""}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="position-relative" ref={pickerRef}>
                        {selectedStudent && (
                          <div className="d-flex align-items-center justify-content-between gap-2 p-2 px-3 mb-2 bg-primary bg-opacity-10 border border-primary-subtle rounded">
                            <div className="d-flex align-items-center gap-2">
                              <StudentAvatar image={selectedStudent.image} name={selectedStudent.sname} size={34} />
                              <div>
                                <div className="fw-semibold">{selectedStudent.sname}</div>
                                <div className="small text-muted">
                                  ID: #{selectedStudent.id}
                                  {selectedStudent.phone ? ` • ${selectedStudent.phone}` : ""}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => {
                                setSelectedStudent(null);
                                setStudentId("");
                                setExistingActiveCerts([]);
                              }}
                            >
                              Change
                            </button>
                          </div>
                        )}
                        <input
                          id="icbd-student-search"
                          type="text"
                          className={`form-control ${fieldErrors.student_id ? "is-invalid" : ""}`}
                          placeholder="Search student by name, ID, or phone..."
                          value={studentQuery}
                          onFocus={() => setDropdownOpen(true)}
                          onChange={(e) => {
                            setStudentQuery(e.target.value);
                            setDropdownOpen(true);
                          }}
                        />
                        {fieldErrors.student_id && (
                          <div className="invalid-feedback d-block">{fieldErrors.student_id[0]}</div>
                        )}
                        {dropdownOpen && (
                          <div
                            className="list-group position-absolute w-100 shadow-sm mt-1 bg-white border rounded"
                            style={{ zIndex: 30, maxHeight: 260, overflowY: "auto" }}
                          >
                            {loadingStudents ? (
                              <div className="p-3 text-center small text-muted">Searching students...</div>
                            ) : studentOptions.length === 0 ? (
                              <div className="p-3 text-center small text-muted">No matching students found.</div>
                            ) : (
                              studentOptions.map((stu) => (
                                <button
                                  key={stu.id}
                                  type="button"
                                  className={`list-group-item list-group-item-action d-flex align-items-center gap-2 ${
                                    String(stu.id) === studentId ? "active" : ""
                                  }`}
                                  onClick={() => handleSelectStudent(stu)}
                                >
                                  <StudentAvatar image={stu.image} name={stu.sname} size={30} />
                                  <div className="text-start">
                                    <div className="fw-semibold small">{stu.sname}</div>
                                    <div className={`small ${String(stu.id) === studentId ? "text-white-50" : "text-muted"}`}>
                                      ID #{stu.id}
                                      {stu.phone ? ` • ${stu.phone}` : ""}
                                    </div>
                                  </div>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {mode === "create" && existingActiveCerts.length > 0 && (
                      <div className="alert alert-warning py-2 px-3 mt-2 mb-0 small d-flex flex-wrap align-items-center justify-content-between gap-2">
                        <div>
                          <FaIcon name="warning-circle" className="me-1" />
                          <strong>Existing Certificate Notice:</strong> This student already has{" "}
                          {existingActiveCerts.length === 1 ? "active certificate " : "active certificates "}
                          <strong>{existingActiveCerts.map((c) => c.certificate_no).join(", ")}</strong>. You will be asked
                          to confirm before creating another.
                        </div>
                        <div className="d-flex flex-wrap gap-1">
                          {existingActiveCerts.map((c) => (
                            <Link
                              key={c.id}
                              href={`/admin/certificate-icbd/${c.id}/view`}
                              className="btn btn-sm btn-outline-dark py-0 px-2"
                            >
                              View {c.certificate_no}
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Course & Batch */}
                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="icbd-course-id">
                        Course <span className="text-danger">*</span>
                      </label>
                      <select
                        id="icbd-course-id"
                        className={`form-select ${fieldErrors.course_id ? "is-invalid" : ""}`}
                        value={courseId}
                        onChange={(e) => {
                          setCourseId(e.target.value);
                          clearFieldError("course_id");
                        }}
                      >
                        <option value="">Select Course</option>
                        {courses.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.course_id && <div className="invalid-feedback">{fieldErrors.course_id[0]}</div>}
                    </div>

                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="icbd-batch-id">
                        Batch <span className="text-danger">*</span>
                      </label>
                      <select
                        id="icbd-batch-id"
                        className={`form-select ${fieldErrors.batch_id ? "is-invalid" : ""}`}
                        value={batchId}
                        onChange={(e) => {
                          setBatchId(e.target.value);
                          clearFieldError("batch_id");
                        }}
                      >
                        <option value="">Select Batch</option>
                        {batches.map((b) => (
                          <option key={b.id} value={String(b.id)}>
                            {b.batchnum}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.batch_id && <div className="invalid-feedback">{fieldErrors.batch_id[0]}</div>}
                    </div>
                  </div>

                  {/* Hours */}
                  <div className="row g-3 mb-3">
                    <div className="col-md-4">
                      <label className="form-label fw-semibold" htmlFor="icbd-theory-hours">
                        Theory Hours
                      </label>
                      <input
                        id="icbd-theory-hours"
                        type="number"
                        min={0}
                        className="form-control"
                        value={theoryHours}
                        onChange={(e) => setTheoryHours(e.target.value)}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold" htmlFor="icbd-practical-hours">
                        Practical Hours
                      </label>
                      <input
                        id="icbd-practical-hours"
                        type="number"
                        min={0}
                        className="form-control"
                        value={practicalHours}
                        onChange={(e) => setPracticalHours(e.target.value)}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold" htmlFor="icbd-intern-hours">
                        Intern Hours
                      </label>
                      <input
                        id="icbd-intern-hours"
                        type="number"
                        min={0}
                        className="form-control"
                        value={internHours}
                        onChange={(e) => setInternHours(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Result & Issue Date */}
                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="icbd-result">
                        Result / Grade
                      </label>
                      <input
                        id="icbd-result"
                        type="text"
                        className="form-control"
                        placeholder="e.g. A+, A, Competent"
                        value={result}
                        onChange={(e) => setResult(e.target.value)}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="icbd-issue-date">
                        Issue Date
                      </label>
                      <input
                        id="icbd-issue-date"
                        type="date"
                        className={`form-control ${fieldErrors.issue_date ? "is-invalid" : ""}`}
                        value={issueDate}
                        onChange={(e) => {
                          setIssueDate(e.target.value);
                          clearFieldError("issue_date");
                        }}
                      />
                      {fieldErrors.issue_date && <div className="invalid-feedback">{fieldErrors.issue_date[0]}</div>}
                    </div>
                  </div>

                  <hr className="my-4" />
                  <h5 className="h6 fw-bold text-primary mb-3">
                    <FaIcon name="truck" className="me-1" />
                    Delivery Workflow Details
                  </h5>

                  <div className="row g-3 mb-3">
                    <div className="col-md-4">
                      <label className="form-label fw-semibold" htmlFor="icbd-status">
                        Delivery Status <span className="text-danger">*</span>
                      </label>
                      <select
                        id="icbd-status"
                        className={`form-select ${fieldErrors.is_active ? "is-invalid" : ""}`}
                        value={isActive}
                        onChange={(e) => handleStatusChange(e.target.value)}
                      >
                        {ICBD_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={String(opt.value)}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.is_active && <div className="invalid-feedback">{fieldErrors.is_active[0]}</div>}
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold" htmlFor="icbd-receiver">
                        Certificate Receiver {isDelivered && <span className="text-danger">*</span>}
                      </label>
                      <input
                        id="icbd-receiver"
                        type="text"
                        className={`form-control ${fieldErrors.certificate_receiver ? "is-invalid" : ""}`}
                        placeholder={isDelivered ? "Required for Delivered" : "Optional receiver name"}
                        value={certificateReceiver}
                        onChange={(e) => {
                          setCertificateReceiver(e.target.value);
                          clearFieldError("certificate_receiver");
                        }}
                      />
                      {fieldErrors.certificate_receiver && (
                        <div className="invalid-feedback">{fieldErrors.certificate_receiver[0]}</div>
                      )}
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold" htmlFor="icbd-delivery-date">
                        Delivery Date {isDelivered && <span className="text-danger">*</span>}
                      </label>
                      <input
                        id="icbd-delivery-date"
                        type="date"
                        className={`form-control ${fieldErrors.delivery_date ? "is-invalid" : ""}`}
                        value={deliveryDate}
                        onChange={(e) => {
                          setDeliveryDate(e.target.value);
                          clearFieldError("delivery_date");
                        }}
                      />
                      {fieldErrors.delivery_date && (
                        <div className="invalid-feedback">{fieldErrors.delivery_date[0]}</div>
                      )}
                    </div>
                  </div>

                  {isDelivered && (
                    <div className="alert alert-info py-2 small mb-0">
                      <FaIcon name="info" className="me-1" />
                      Marking a certificate as <strong>Delivered</strong> requires both a receiver name and delivery date.
                    </div>
                  )}
                </div>

                <div className="tile-footer d-flex gap-2">
                  <button className="btn btn-primary" type="submit" disabled={saving}>
                    {saving
                      ? mode === "edit"
                        ? "Updating..."
                        : "Creating..."
                      : mode === "edit"
                        ? "Update Certificate"
                        : "Create Certificate"}
                  </button>
                  <Link className="btn btn-secondary" href="/admin/certificate-icbd">
                    Cancel
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {duplicateModalOpen && existingActiveCerts.length > 0 && (
        <div
          className="innova-admin-modal-backdrop"
          onClick={() => !saving && setDuplicateModalOpen(false)}
        >
          <div
            className="innova-admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="icbd-duplicate-cert-title"
            style={{ maxWidth: "500px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="innova-admin-modal-header">
              <h2 id="icbd-duplicate-cert-title" className="h6 fw-bold mb-0 text-warning-emphasis">
                <FaIcon name="warning-circle" className="me-1 text-warning" />
                Existing ICBD Certificate Found
              </h2>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={saving}
                onClick={() => setDuplicateModalOpen(false)}
              >
                Close
              </button>
            </div>
            <div className="innova-admin-modal-body">
              <p className="mb-2 fw-semibold">
                This student already has{" "}
                {existingActiveCerts.length === 1 ? "certificate " : "certificates "}
                <span className="text-primary">
                  {existingActiveCerts.map((c) => c.certificate_no).join(", ")}
                </span>{" "}
                — create another?
              </p>
              <p className="small text-muted mb-3">
                If you only need to reprint or deliver an existing certificate, open it below instead of issuing a
                duplicate. Proceed only if this student earned an additional certificate (e.g. for another course).
              </p>
              <div className="bg-light border rounded p-2 px-3 mb-3 small">
                {existingActiveCerts.map((c) => (
                  <div key={c.id} className="d-flex justify-content-between align-items-center py-1">
                    <div>
                      <strong>{c.certificate_no}</strong>
                      {c.course_name ? <span className="text-muted"> — {c.course_name}</span> : null}
                    </div>
                    <div className="d-flex gap-1">
                      <Link
                        href={`/admin/certificate-icbd/${c.id}/view`}
                        className="btn btn-sm btn-outline-primary py-0 px-2"
                      >
                        View
                      </Link>
                      <Link
                        href={`/admin/certificate-icbd/${c.id}/print`}
                        className="btn btn-sm btn-outline-secondary py-0 px-2"
                      >
                        Print
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  disabled={saving}
                  onClick={() => setDuplicateModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-warning text-dark fw-semibold"
                  disabled={saving}
                  onClick={() => {
                    setDuplicateModalOpen(false);
                    void executeSave();
                  }}
                >
                  {saving ? "Creating..." : "Create Another Certificate"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
