"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import StudentForm, {
  type StudentBatchOption,
  type StudentCourseOption,
  type StudentFormValues,
} from "@/components/admin/StudentForm";
import { FaIcon } from "@/components/admin/FaIcon";
import { apiFetch } from "@/lib/api";

interface LookupStudent {
  id: number;
  sname: string;
  phone?: string | null;
  nid?: string | null;
  f_name?: string | null;
  enrollment_count: number;
  legacy_course?: string | null;
  legacy_batch?: string | null;
}

function StudentsCreateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const admissionLeadId = searchParams.get("admission_id") || "";
  const preName = searchParams.get("name") || "";
  const prePhone = searchParams.get("phone") || "";
  const preEmail = searchParams.get("email") || "";
  const preCourseId = searchParams.get("course_id") || "";
  const hasPrefill = Boolean(admissionLeadId || preName || prePhone || preCourseId);

  const [step, setStep] = useState<1 | 2>(hasPrefill ? 2 : 1);
  const [lookupQ, setLookupQ] = useState("");
  const [lookupResults, setLookupResults] = useState<LookupStudent[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchedOnce, setSearchedOnce] = useState(false);

  const [courses, setCourses] = useState<StudentCourseOption[]>([]);
  const [batches, setBatches] = useState<StudentBatchOption[]>([]);
  const [matchedFee, setMatchedFee] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<StudentCourseOption[]>("/admin/courses?per_page=100", { authRole: "admin" }),
      apiFetch<Array<StudentBatchOption & { active_seats?: number; seat_capacity?: number; totalseat?: number | string; is_full?: boolean }>>("/admin/batches?per_page=100", { authRole: "admin" }),
    ])
      .then(([cRes, bRes]) => {
        const loadedCourses = Array.isArray(cRes.data) ? cRes.data : [];
        setCourses(loadedCourses);
        if (preCourseId) {
          const matched = loadedCourses.find((c) => String(c.id) === preCourseId);
          if (matched?.coursefee !== undefined) {
            setMatchedFee(String(matched.coursefee));
          }
        }
        const allBatches = Array.isArray(bRes.data) ? bRes.data : [];
        setBatches(
          allBatches
            .filter((b) => String(b.IsActive) !== "3" && String(b.IsActive) !== "0")
            .map((b) => ({
              ...b,
              batchnum: `${b.batchnum} [${b.active_seats ?? 0}/${b.seat_capacity ?? b.totalseat ?? 0}${b.is_full ? " FULL" : ""}]`,
            }))
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [preCourseId]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (lookupQ.trim().length < 3) return;
    setSearching(true);
    setSearchedOnce(true);
    try {
      const res = await apiFetch<LookupStudent[]>(
        `/admin/enrollments/lookup?q=${encodeURIComponent(lookupQ.trim())}`,
        { authRole: "admin" }
      );
      setLookupResults(Array.isArray(res.data) ? res.data : []);
    } catch {
      setLookupResults([]);
    } finally {
      setSearching(false);
    }
  }

  const initialValues = useMemo<StudentFormValues>(
    () => ({
      course_id: preCourseId,
      branch_id: "1",
      batch_id: "",
      sname: preName,
      gender: "",
      dob: "",
      bloodgroup: "",
      religion: "",
      height: "",
      weight: "",
      phone: prePhone || (/^0?1\d{8,10}$/.test(lookupQ.replace(/\D/g, "")) ? lookupQ.trim() : ""),
      nid: "",
      last_school: "",
      f_name: "",
      f_phone: "",
      m_name: "",
      m_phone: "",
      g_name: "",
      g_phone: "",
      rel_g: "",
      discount: "0",
      course_fee: matchedFee,
      ref: "",
      admission_date: new Date().toISOString().slice(0, 10),
      IsActive: "1",
      existingImage: null,
    }),
    [preCourseId, preName, prePhone, matchedFee, lookupQ]
  );

  async function handleCreate(fd: FormData) {
    const res = await apiFetch<{ id?: number }>("/admin/students", { method: "POST", body: fd, authRole: "admin" });
    if (res?.data?.id) {
      router.push(`/admin/students/${res.data.id}/view`);
    } else {
      router.push("/admin/students");
    }
  }

  return (
    <AdminShell activeKey="students">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <div>
          <h1 className="h3 mb-0 text-gray-800">
            <FaIcon name="user-plus" />
            <span>2-Step Student Admission &amp; Enrollment</span>
          </h1>
          <p className="p14-template-subtitle mb-0">
            Step 1: Search Phone/NID to avoid duplicates · Step 2: Select Batch &amp; Create Enrollment
          </p>
        </div>
        <div className="d-flex gap-2">
          {step === 2 && !hasPrefill && (
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setStep(1)}>
              ← Back to Phone/NID Lookup
            </button>
          )}
          <Link href="/admin/students" className="btn btn-secondary btn-sm">
            All Students
          </Link>
        </div>
      </div>

      {admissionLeadId && (
        <div className="alert alert-info">
          Pre-filled from Online Admission Lead #{admissionLeadId}
          {preEmail ? ` (${preEmail})` : ""}.
        </div>
      )}

      {step === 1 ? (
        <div className="row" data-testid="admission-step1-lookup">
          <div className="col-lg-8 mx-auto">
            <div className="card shadow-sm border-0 p-4">
              <h5 className="fw-bold mb-2">Step 1 — Check Existing Student (Phone / NID / Name)</h5>
              <p className="text-muted small mb-3">
                Always search first so returning students get a new <strong>Course Enrollment</strong> instead of creating a duplicate student record.
              </p>
              <form onSubmit={handleLookup} className="d-flex gap-2 mb-3">
                <input
                  type="search"
                  className="form-control"
                  placeholder="Enter phone (e.g. 017...), NID, name, or student ID..."
                  value={lookupQ}
                  onChange={(e) => setLookupQ(e.target.value)}
                  data-testid="admission-lookup-input"
                />
                <button type="submit" disabled={searching || lookupQ.trim().length < 3} className="btn btn-primary px-4 text-nowrap flex-shrink-0">
                  {searching ? "Searching..." : "Search"}
                </button>
              </form>

              {searchedOnce && (
                <div className="mb-3">
                  {lookupResults.length === 0 ? (
                    <div className="alert alert-info py-2 small mb-0">
                      No existing student matched <strong>{lookupQ}</strong>. You can proceed to admit as a new student.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-bordered table-sm align-middle small mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>ID</th>
                            <th>Student</th>
                            <th>Phone / NID</th>
                            <th>Current / Legacy</th>
                            <th className="text-end">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {lookupResults.map((s) => (
                            <tr key={s.id}>
                              <td>#{s.id}</td>
                              <td className="fw-semibold">{s.sname}</td>
                              <td>
                                <div>{s.phone || "-"}</div>
                                {s.nid && <div className="text-muted">{s.nid}</div>}
                              </td>
                              <td>
                                <div>{s.legacy_course || "-"}</div>
                                <div className="text-muted">{s.enrollment_count} enrollment(s)</div>
                              </td>
                              <td className="text-end">
                                <Link
                                  href={`/admin/students/${s.id}/view?enroll=1`}
                                  className="btn btn-sm btn-success"
                                  data-testid={`lookup-add-course-${s.id}`}
                                >
                                  + Add Course
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="border-top pt-3 d-flex justify-content-between align-items-center">
                <span className="small text-muted">Student not listed above?</span>
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={() => setStep(2)}
                  data-testid="admission-new-student-btn"
                >
                  New Student (Step 2) →
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="row">
          <div className="col-lg-10 mx-auto">
            {loading ? (
              <div className="tile p-4 text-center text-muted">Loading...</div>
            ) : (
              <StudentForm
                mode="create"
                initialValues={initialValues}
                courses={courses}
                batches={batches}
                leadId={admissionLeadId || undefined}
                onSubmit={handleCreate}
              />
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}

export default function StudentsCreatePage() {
  return (
    <Suspense
      fallback={
        <AdminShell activeKey="students">
          <div className="p-4 text-center text-muted">Loading...</div>
        </AdminShell>
      }
    >
      <StudentsCreateContent />
    </Suspense>
  );
}
