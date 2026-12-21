"use client";

import { useCallback, useEffect, useState } from "react";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface ExamRow {
  id: number;
  course_id: number;
  batch_id?: number | null;
  title: string;
  exam_date: string;
  total_marks: number;
  pass_marks: number;
  is_published: boolean;
  results_count?: number;
  course?: { id: number; name: string } | null;
  batch?: { id: number; batchnum: string } | null;
}

interface RosterStudent {
  student_id: number;
  sname: string;
  phone?: string | null;
  marks_obtained: string;
  grade: string;
  remarks: string;
}

function AdminResultsInner() {
  const [courses, setCourses] = useState<Array<{ id: number; name: string }>>([]);
  const [batches, setBatches] = useState<Array<{ id: number; batchnum: string }>>([]);
  const [rows, setRows] = useState<ExamRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [page, setPage] = useState(1);
  const [courseFilter, setCourseFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Create/Edit exam form
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    course_id: "",
    batch_id: "",
    title: "",
    exam_date: new Date().toISOString().slice(0, 10),
    total_marks: "100",
    pass_marks: "40",
    is_published: false,
  });
  const [saving, setSaving] = useState(false);

  // Marks entry panel
  const [activeExam, setActiveExam] = useState<ExamRow | null>(null);
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [savingMarks, setSavingMarks] = useState(false);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<ExamRow | null>(null);

  const loadExams = useCallback(() => {
    setLoading(true);
    const qs = new URLSearchParams({ per_page: "20", page: String(page) });
    if (courseFilter) qs.set("course_id", courseFilter);
    if (search.trim()) qs.set("search", search.trim());
    apiFetch<ExamRow[]>(`/admin/results?${qs.toString()}`, { authRole: "admin" })
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
        if (res.meta) {
          setMeta({
            current_page: Number(res.meta.current_page ?? 1),
            last_page: Number(res.meta.last_page ?? 1),
            per_page: Number(res.meta.per_page ?? 20),
            total: Number(res.meta.total ?? 0),
          });
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load exams."))
      .finally(() => setLoading(false));
  }, [page, courseFilter, search]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  useEffect(() => {
    apiFetch<Array<{ id: number; name: string }>>("/admin/courses?per_page=100", { authRole: "admin" })
      .then((r) => setCourses(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
    apiFetch<Array<{ id: number; batchnum: string }>>("/admin/batches?per_page=100", { authRole: "admin" })
      .then((r) => setBatches(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  async function handleSaveExam(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const payload = {
        course_id: Number(form.course_id),
        batch_id: form.batch_id ? Number(form.batch_id) : null,
        title: form.title,
        exam_date: form.exam_date,
        total_marks: Number(form.total_marks || 100),
        pass_marks: Number(form.pass_marks || 40),
        is_published: form.is_published,
      };
      if (editingId) {
        await apiFetch(`/admin/results/${editingId}`, { method: "PUT", authRole: "admin", body: payload });
        setMsg("Exam updated.");
      } else {
        await apiFetch("/admin/results", { method: "POST", authRole: "admin", body: payload });
        setMsg("Exam created.");
      }
      setEditingId(null);
      setForm({ ...form, title: "", is_published: false });
      loadExams();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save exam.");
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(exam: ExamRow) {
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch(`/admin/results/${exam.id}/publish`, {
        method: "PATCH",
        authRole: "admin",
        body: { is_published: !exam.is_published },
      });
      setMsg(res.message || "Publish status updated.");
      loadExams();
      if (activeExam?.id === exam.id) {
        setActiveExam({ ...activeExam, is_published: !exam.is_published });
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to toggle publish.");
    }
  }

  async function openMarks(exam: ExamRow) {
    setActiveExam(exam);
    setLoadingMarks(true);
    setErr("");
    try {
      const res = await apiFetch<{
        exam: ExamRow;
        students: Array<{ student_id: number; sname: string; phone?: string | null; marks_obtained?: number | null; grade?: string | null; remarks?: string | null }>;
      }>(`/admin/results/${exam.id}`, { authRole: "admin" });
      setRoster(
        (res.data?.students || []).map((s) => ({
          student_id: s.student_id,
          sname: s.sname,
          phone: s.phone,
          marks_obtained: s.marks_obtained !== null && s.marks_obtained !== undefined ? String(s.marks_obtained) : "",
          grade: s.grade || "",
          remarks: s.remarks || "",
        }))
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load exam roster.");
    } finally {
      setLoadingMarks(false);
    }
  }

  async function saveMarks() {
    if (!activeExam) return;
    setSavingMarks(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch(`/admin/results/${activeExam.id}/marks`, {
        method: "POST",
        authRole: "admin",
        body: {
          entries: roster.map((r) => ({
            student_id: r.student_id,
            marks_obtained: r.marks_obtained !== "" ? Number(r.marks_obtained) : null,
            grade: r.grade.trim() || null,
            remarks: r.remarks.trim() || null,
          })),
        },
      });
      setMsg(res.message || "Exam marks saved.");
      loadExams();
      openMarks(activeExam);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save marks.");
    } finally {
      setSavingMarks(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/admin/results/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMsg("Exam deleted.");
      if (activeExam?.id === deleteTarget.id) setActiveExam(null);
      setDeleteTarget(null);
      loadExams();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed.");
    }
  }

  return (
    <>
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="trophy" className="me-2" />Exam Results Management ({meta.total})
        </h1>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      <div className="row g-4">
        <div className="col-lg-4">
          <Can anyOf={editingId ? ["result-edit"] : ["result-create"]}>
            <div className="card shadow-sm">
              <div className="card-header fw-bold">{editingId ? `Edit Exam #${editingId}` : "Create Exam"}</div>
              <div className="card-body">
                <form onSubmit={handleSaveExam} className="d-flex flex-column gap-2 small">
                  <div>
                    <label className="form-label fw-semibold">Course *</label>
                    <select required value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })} className="form-select form-select-sm">
                      <option value="">-- Select Course --</option>
                      {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Batch (optional)</label>
                    <select value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })} className="form-select form-select-sm">
                      <option value="">All Students in Course</option>
                      {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Exam Name *</label>
                    <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Mid-Term Practical Exam" className="form-control form-control-sm" />
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Exam Date *</label>
                    <input type="date" required value={form.exam_date} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} className="form-control form-control-sm" />
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label fw-semibold">Total Marks</label>
                      <input type="number" min={1} value={form.total_marks} onChange={(e) => setForm({ ...form, total_marks: e.target.value })} className="form-control form-control-sm" />
                    </div>
                    <div className="col-6">
                      <label className="form-label fw-semibold">Pass Marks</label>
                      <input type="number" min={0} value={form.pass_marks} onChange={(e) => setForm({ ...form, pass_marks: e.target.value })} className="form-control form-control-sm" />
                    </div>
                  </div>
                  <div className="form-check">
                    <input id="exam-pub" type="checkbox" className="form-check-input" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
                    <label htmlFor="exam-pub" className="form-check-label fw-semibold">Published (visible in Student Portal)</label>
                  </div>
                  <div className="d-flex gap-2 mt-1">
                    <button type="submit" disabled={saving} className="btn btn-sm btn-primary flex-fill">
                      {saving ? "Saving..." : editingId ? "Update Exam" : "Create Exam"}
                    </button>
                    {editingId && (
                      <button type="button" className="btn btn-sm btn-secondary" onClick={() => setEditingId(null)}>Cancel</button>
                    )}
                  </div>
                </form>
              </div>
            </div>
          </Can>
        </div>

        <div className="col-lg-8">
          <div className="card shadow-sm mb-4">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span className="fw-bold">Exams List</span>
              <div className="d-flex gap-2">
                <select value={courseFilter} onChange={(e) => { setCourseFilter(e.target.value); setPage(1); }} className="form-select form-select-sm" style={{ width: 170 }}>
                  <option value="">All Courses</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search exams..." className="form-control form-control-sm" style={{ width: 170 }} />
              </div>
            </div>
            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Exam &amp; Date</th>
                    <th>Course / Batch</th>
                    <th>Marks</th>
                    <th>Publish</th>
                    <th className="text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={5} className="text-center py-4 text-muted">Loading...</td></tr>
                  ) : rows.length === 0 ? (
                    <tr><td colSpan={5} className="text-center py-4 text-muted">No exams created yet.</td></tr>
                  ) : (
                    rows.map((ex) => (
                      <tr key={ex.id}>
                        <td>
                          <div className="fw-semibold">{ex.title}</div>
                          <div className="text-muted">{ex.exam_date} · {ex.results_count ?? 0} graded</div>
                        </td>
                        <td>
                          <div>{ex.course?.name || `#${ex.course_id}`}</div>
                          {ex.batch && <span className="badge bg-info text-dark">{ex.batch.batchnum}</span>}
                        </td>
                        <td>{ex.total_marks} (Pass: {ex.pass_marks})</td>
                        <td>
                          <span className={`badge ${ex.is_published ? "bg-success" : "bg-secondary"}`}>
                            {ex.is_published ? "Published" : "Draft"}
                          </span>
                        </td>
                        <td className="text-center text-nowrap">
                          <div className="btn-group btn-group-sm">
                            <button type="button" className="btn btn-info text-white" onClick={() => openMarks(ex)}>Marks</button>
                            <Can perm="result-edit">
                              <button type="button" className={`btn ${ex.is_published ? "btn-outline-secondary" : "btn-success"}`} onClick={() => togglePublish(ex)}>
                                {ex.is_published ? "Unpublish" : "Publish"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-primary"
                                onClick={() => {
                                  setEditingId(ex.id);
                                  setForm({
                                    course_id: String(ex.course_id),
                                    batch_id: ex.batch_id ? String(ex.batch_id) : "",
                                    title: ex.title,
                                    exam_date: ex.exam_date,
                                    total_marks: String(ex.total_marks),
                                    pass_marks: String(ex.pass_marks),
                                    is_published: Boolean(ex.is_published),
                                  });
                                }}
                              >
                                Edit
                              </button>
                            </Can>
                            <Can perm="result-delete">
                              <button type="button" className="btn btn-danger" onClick={() => setDeleteTarget(ex)}>Delete</button>
                            </Can>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {meta.last_page > 1 && (
              <div className="card-footer d-flex justify-content-between align-items-center small">
                <span className="text-muted">Page {meta.current_page} of {meta.last_page} ({meta.total} total)</span>
                <div className="btn-group btn-group-sm">
                  <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
                  <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>Next</button>
                </div>
              </div>
            )}
          </div>

          {/* Marks Entry Sheet */}
          {activeExam && (
            <div className="card shadow-sm border-primary">
              <div className="card-header bg-primary text-white d-flex flex-wrap justify-content-between align-items-center gap-2">
                <span className="fw-bold small">
                  Enter Marks: {activeExam.title} (Total: {activeExam.total_marks} · Pass: {activeExam.pass_marks} · {activeExam.is_published ? "Published" : "Draft"})
                </span>
                <div className="d-flex gap-2">
                  <Can anyOf={["result-create", "result-edit"]}>
                    <button type="button" disabled={savingMarks} onClick={saveMarks} className="btn btn-sm btn-light fw-semibold">
                      {savingMarks ? "Saving..." : "Save Marks"}
                    </button>
                  </Can>
                  <button type="button" onClick={() => setActiveExam(null)} className="btn btn-sm btn-outline-light">Close</button>
                </div>
              </div>
              <div className="table-responsive">
                <table className="table table-bordered table-sm align-middle small mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>ID</th>
                      <th>Student</th>
                      <th style={{ width: 120 }}>Marks (/{activeExam.total_marks})</th>
                      <th style={{ width: 90 }}>Grade</th>
                      <th>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingMarks ? (
                      <tr><td colSpan={5} className="text-center py-4 text-muted">Loading students...</td></tr>
                    ) : roster.length === 0 ? (
                      <tr><td colSpan={5} className="text-center py-4 text-muted">No students found for this exam&apos;s batch/course.</td></tr>
                    ) : (
                      roster.map((r, idx) => (
                        <tr key={r.student_id}>
                          <td>#{r.student_id}</td>
                          <td className="fw-semibold">{r.sname}</td>
                          <td>
                            <input
                              type="number"
                              min={0}
                              max={activeExam.total_marks}
                              step="0.5"
                              value={r.marks_obtained}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRoster((prev) => prev.map((item, i) => (i === idx ? { ...item, marks_obtained: val } : item)));
                              }}
                              className="form-control form-control-sm"
                              placeholder="0"
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              value={r.grade}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRoster((prev) => prev.map((item, i) => (i === idx ? { ...item, grade: val } : item)));
                              }}
                              className="form-control form-control-sm"
                              placeholder="Auto"
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              value={r.remarks}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRoster((prev) => prev.map((item, i) => (i === idx ? { ...item, remarks: val } : item)));
                              }}
                              className="form-control form-control-sm"
                              placeholder="Optional note"
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {deleteTarget && (
        <div className="modal d-block" style={{ background: "rgba(15,23,42,0.5)" }} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Confirm Delete Exam</h5>
                <button type="button" className="btn-close" onClick={() => setDeleteTarget(null)} />
              </div>
              <div className="modal-body small">Delete exam <strong>{deleteTarget.title}</strong> and hide its results from students?</div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={confirmDelete}>Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function AdminResultsPage() {
  return (
    <AdminShell activeKey="results">
      <AdminResultsInner />
    </AdminShell>
  );
}
