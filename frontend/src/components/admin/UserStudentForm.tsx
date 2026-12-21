"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface StudentOption {
  id: number;
  sname: string;
  phone?: string | null;
  image?: string | null;
  user_id?: number | null;
  linked_email?: string | null;
  email?: string | null;
}

interface UserDetail {
  id: number;
  name: string;
  email: string;
  student_id?: number | null;
  student?: StudentOption | null;
}

interface UserStudentFormProps {
  mode: "create" | "edit";
  userId?: string;
}

function StudentThumb({ image, name, size = 36 }: { image?: string | null; name?: string; size?: number }) {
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
  const initial = (name || "S").trim().charAt(0).toUpperCase() || "S";
  return (
    <span
      className="rounded-circle bg-primary bg-opacity-10 text-primary fw-semibold d-inline-flex align-items-center justify-content-center border flex-shrink-0"
      style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.4)) }}
    >
      {initial}
    </span>
  );
}

export default function UserStudentForm({ mode, userId }: UserStudentFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [selectedStudent, setSelectedStudent] = useState<StudentOption | null>(null);
  const [studentQuery, setStudentQuery] = useState("");
  const [studentOptions, setStudentOptions] = useState<StudentOption[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (mode !== "edit" || !userId) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true);
      apiFetch<UserDetail>(`/admin/users/${userId}`, { authRole: "admin" })
        .then((res) => {
          if (!active) return;
          const u = res.data;
          if (!u) return;
          setName(u.name || "");
          setEmail(u.email || "");
          if (u.student) {
            setSelectedStudent(u.student);
            setPhone(u.student.phone || "");
          }
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Failed to load user.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });
    return () => {
      active = false;
    };
  }, [mode, userId]);

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setLoadingStudents(true);
      const qs = new URLSearchParams();
      if (studentQuery.trim()) qs.set("search", studentQuery.trim());
      if (mode === "edit" && userId) qs.set("user_id", userId);
      apiFetch<StudentOption[]>(`/admin/users/student-options?${qs.toString()}`, {
        authRole: "admin",
        signal: ctrl.signal,
      })
        .then((res) => {
          if (!ctrl.signal.aborted) {
            setStudentOptions(Array.isArray(res.data) ? res.data : []);
          }
        })
        .catch(() => {
          // Ignore aborted/cancelled option fetches
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoadingStudents(false);
        });
    }, 200);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [studentQuery, mode, userId]);

  function handleSelectStudent(s: StudentOption) {
    setSelectedStudent(s);
    setName(s.sname || "");
    setPhone(s.phone || "");
    const candidateEmail = s.email || s.linked_email || "";
    if (candidateEmail) {
      setEmail(candidateEmail);
    }
    setDropdownOpen(false);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.student_id;
      return next;
    });
  }

  function clearSelectedStudent() {
    setSelectedStudent(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFieldErrors({});

    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    if (!email.trim()) {
      setError("Email is required.");
      return;
    }
    if (mode === "create" && !password) {
      setError("Password is required.");
      return;
    }
    if ((password || confirmPassword) && password !== confirmPassword) {
      setError("Password and confirm password do not match.");
      setFieldErrors({ password: ["Password and confirm password do not match."] });
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        email: email.trim(),
        student_id: selectedStudent ? selectedStudent.id : null,
      };
      if (password) {
        payload.password = password;
        payload.password_confirmation = confirmPassword;
      }

      if (mode === "edit" && userId) {
        await apiFetch(`/admin/users/${userId}`, {
          method: "PUT",
          body: payload,
          authRole: "admin",
        });
      } else {
        await apiFetch("/admin/users", {
          method: "POST",
          body: payload,
          authRole: "admin",
        });
      }
      router.push("/admin/users");
    } catch (err) {
      const apiErr = err as Error & { errors?: Record<string, string[]> };
      setError(apiErr?.message || "Failed to save user.");
      if (apiErr?.errors) setFieldErrors(apiErr.errors);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="users">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="user" className="me-2" />
          {mode === "edit" ? `Edit User #${userId}` : "Create New User"}
        </h1>
        <Link href="/admin/users" className="btn btn-secondary btn-sm">
          Back to Users
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-lg-8 mx-auto">
          <div className="tile">
            <h3 className="tile-title">{mode === "edit" ? "Update User Account" : "New Student Login Account"}</h3>

            {loading ? (
              <div className="p-4 text-center text-muted">Loading...</div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="mb-4" ref={pickerRef}>
                  <label className="form-label fw-semibold">Select Student</label>
                  {selectedStudent && (
                    <div className="d-flex align-items-center justify-content-between gap-2 p-2 px-3 mb-2 rounded border bg-light">
                      <div className="d-flex align-items-center gap-2 min-w-0">
                        <StudentThumb key={selectedStudent.id} image={selectedStudent.image} name={selectedStudent.sname} size={40} />
                        <div className="min-w-0">
                          <div className="fw-semibold text-truncate">
                            {selectedStudent.sname}{" "}
                            <span className="badge bg-primary-subtle text-primary border ms-1">
                              ID #{selectedStudent.id}
                            </span>
                          </div>
                          <div className="small text-muted">
                            {selectedStudent.phone || "No phone"}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={clearSelectedStudent}
                      >
                        Clear
                      </button>
                    </div>
                  )}

                  <div className="position-relative">
                    <input
                      type="search"
                      name="student_picker_search"
                      autoComplete="off"
                      className={`form-control ${fieldErrors.student_id ? "is-invalid" : ""}`}
                      placeholder="Search student by name, ID, or phone..."
                      value={studentQuery}
                      onFocus={() => setDropdownOpen(true)}
                      onChange={(e) => {
                        setStudentQuery(e.target.value);
                        setDropdownOpen(true);
                      }}
                    />
                    {dropdownOpen && (
                      <div
                        className="list-group position-absolute w-100 shadow-sm border bg-white mt-1"
                        style={{ zIndex: 1050, maxHeight: "260px", overflowY: "auto" }}
                      >
                        {loadingStudents ? (
                          <div className="list-group-item small text-muted py-2">Searching students...</div>
                        ) : studentOptions.length === 0 ? (
                          <div className="list-group-item small text-muted py-2">
                            No matching unlinked students found.
                          </div>
                        ) : (
                          studentOptions.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              className={`list-group-item list-group-item-action d-flex align-items-center gap-2 py-2 ${
                                selectedStudent?.id === s.id ? "active" : ""
                              }`}
                              onClick={() => handleSelectStudent(s)}
                            >
                              <StudentThumb image={s.image} name={s.sname} size={36} />
                              <div className="text-start flex-grow-1 min-w-0">
                                <div className="fw-semibold text-truncate">{s.sname}</div>
                                <div className={`small ${selectedStudent?.id === s.id ? "text-white-50" : "text-muted"}`}>
                                  ID #{s.id} &middot; {s.phone || "No phone"}
                                  {(s.email || s.linked_email) ? ` · ${s.email || s.linked_email}` : ""}
                                </div>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  <div className="form-text">
                    Selecting a student prefills Name and Phone below and links this login account to that student.
                  </div>
                </div>

                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Name <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className={`form-control ${fieldErrors.name ? "is-invalid" : ""}`}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Student full name"
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Phone</label>
                    <input
                      type="text"
                      className="form-control"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                    />
                  </div>

                  <div className="col-md-12">
                    <label className="form-label fw-semibold">
                      Email <span className="text-danger">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="off"
                      className={`form-control ${fieldErrors.email ? "is-invalid" : ""}`}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@example.com"
                    />
                    {fieldErrors.email?.[0] && (
                      <div className="invalid-feedback">{fieldErrors.email[0]}</div>
                    )}
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Password {mode === "create" && <span className="text-danger">*</span>}
                    </label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      required={mode === "create"}
                      className={`form-control ${fieldErrors.password ? "is-invalid" : ""}`}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === "edit" ? "Leave blank to keep existing password" : "Minimum 6 characters"}
                    />
                    {fieldErrors.password?.[0] && (
                      <div className="invalid-feedback">{fieldErrors.password[0]}</div>
                    )}
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Confirm Password {(mode === "create" || password.length > 0) && <span className="text-danger">*</span>}
                    </label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      required={mode === "create" || password.length > 0}
                      className="form-control"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                    />
                  </div>
                </div>

                <div className="tile-footer mt-4">
                  <button type="submit" disabled={saving} className="btn btn-primary me-3">
                    {saving ? "Saving..." : mode === "edit" ? "Update User" : "Create User"}
                  </button>
                  <Link href="/admin/users" className="btn btn-secondary">
                    Cancel
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
