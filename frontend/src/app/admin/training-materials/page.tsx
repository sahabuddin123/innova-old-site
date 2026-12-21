"use client";

import { useCallback, useEffect, useState } from "react";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { API_BASE_URL, apiFetch, getToken } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface TrainingRow {
  id: number;
  course_id: number;
  batch_id?: number | null;
  course_name?: string;
  batch_name?: string | null;
  class_number: number;
  module_name: string;
  module_name_en?: string | null;
  title: string;
  title_en?: string | null;
  class_type?: string | null;
  class_date?: string | null;
  learning_outcomes?: string | null;
  theory_topics?: string | null;
  practical_tasks?: string | null;
  drive_file_url?: string | null;
  file_path?: string | null;
  file_name?: string | null;
  file_size?: number | null;
  is_active: number;
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function TrainingMaterialsAdminInner() {
  const [courses, setCourses] = useState<Array<{ id: number; name: string }>>([]);
  const [batches, setBatches] = useState<Array<{ id: number; batchnum: string }>>([]);
  const [tab, setTab] = useState<"classes" | "completions">("classes");

  const [courseFilter, setCourseFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });
  const [rows, setRows] = useState<TrainingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    course_id: "",
    batch_id: "",
    class_number: "1",
    module_name: "",
    title: "",
    title_en: "",
    class_type: "তাত্ত্বিক + ব্যবহারিক",
    class_date: "",
    learning_outcomes: "",
    theory_topics: "",
    practical_tasks: "",
    drive_file_url: "",
    is_active: true,
  });
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [existingFileName, setExistingFileName] = useState<string | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteRow, setDeleteRow] = useState<TrainingRow | null>(null);

  // Batch completions tab
  const [selBatchId, setSelBatchId] = useState("");
  const [selCompCourseId, setSelCompCourseId] = useState("");
  const [compClasses, setCompClasses] = useState<Array<{ id: number; class_number: number; title: string; is_completed: boolean; completed_date?: string | null }>>([]);
  const [compLoading, setCompLoading] = useState(false);

  const loadClasses = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ per_page: "25", page: String(page) });
    if (courseFilter) params.set("course_id", courseFilter);
    if (batchFilter) params.set("batch_id", batchFilter);
    if (search.trim()) params.set("search", search.trim());
    apiFetch<TrainingRow[]>(`/admin/training-materials?${params.toString()}`, { authRole: "admin" })
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
        if (res.meta) {
          setMeta({
            current_page: Number(res.meta.current_page ?? 1),
            last_page: Number(res.meta.last_page ?? 1),
            per_page: Number(res.meta.per_page ?? 25),
            total: Number(res.meta.total ?? 0),
          });
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load training materials."))
      .finally(() => setLoading(false));
  }, [page, courseFilter, batchFilter, search]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    apiFetch<Array<{ id: number; name: string }>>("/admin/courses?per_page=100", { authRole: "admin" })
      .then((r) => setCourses(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
    apiFetch<Array<{ id: number; batchnum: string }>>("/admin/batches?per_page=100", { authRole: "admin" })
      .then((r) => setBatches(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  const loadBatchCompletions = useCallback(() => {
    if (!selBatchId) return;
    setCompLoading(true);
    const qs = selCompCourseId ? `?course_id=${selCompCourseId}` : "";
    apiFetch<{ course_id: number; classes: typeof compClasses }>(`/admin/batches/${selBatchId}/class-completions${qs}`, { authRole: "admin" })
      .then((res) => {
        setCompClasses(Array.isArray(res.data?.classes) ? res.data.classes : []);
        if (!selCompCourseId && res.data?.course_id) setSelCompCourseId(String(res.data.course_id));
      })
      .catch(() => setCompClasses([]))
      .finally(() => setCompLoading(false));
  }, [selBatchId, selCompCourseId]);

  useEffect(() => {
    if (tab === "completions" && selBatchId) loadBatchCompletions();
  }, [tab, selBatchId, selCompCourseId, loadBatchCompletions]);

  async function toggleCompletion(trainingClassId: number, nextDone: boolean) {
    if (!selBatchId || !selCompCourseId) return;
    try {
      await apiFetch("/admin/training-materials/toggle-completion", {
        method: "POST",
        authRole: "admin",
        body: {
          batch_id: Number(selBatchId),
          course_id: Number(selCompCourseId),
          training_class_id: trainingClassId,
          is_completed: nextDone,
        },
      });
      loadBatchCompletions();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to toggle completion.");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const fd = new FormData();
      fd.append("course_id", form.course_id);
      if (form.batch_id) fd.append("batch_id", form.batch_id);
      fd.append("class_number", form.class_number);
      fd.append("module_name", form.module_name);
      fd.append("title", form.title);
      if (form.title_en) fd.append("title_en", form.title_en);
      if (form.class_type) fd.append("class_type", form.class_type);
      if (form.class_date) fd.append("class_date", form.class_date);
      if (form.learning_outcomes) fd.append("learning_outcomes", form.learning_outcomes);
      if (form.theory_topics) fd.append("theory_topics", form.theory_topics);
      if (form.practical_tasks) fd.append("practical_tasks", form.practical_tasks);
      if (form.drive_file_url.trim()) fd.append("drive_file_url", form.drive_file_url.trim());
      fd.append("is_active", form.is_active ? "1" : "0");
      if (uploadFile) fd.append("file", uploadFile);
      if (removeFile) fd.append("remove_file", "1");

      if (editingId) {
        await apiFetch(`/admin/training-materials/${editingId}`, { method: "POST", authRole: "admin", body: fd });
        setMsg("Training material updated.");
      } else {
        await apiFetch("/admin/training-materials", { method: "POST", authRole: "admin", body: fd });
        setMsg("Training material created.");
      }

      setEditingId(null);
      setUploadFile(null);
      setExistingFileName(null);
      setRemoveFile(false);
      setForm({
        course_id: form.course_id,
        batch_id: "",
        class_number: String(Number(form.class_number || 1) + 1),
        module_name: form.module_name,
        title: "",
        title_en: "",
        class_type: "তাত্ত্বিক + ব্যবহারিক",
        class_date: "",
        learning_outcomes: "",
        theory_topics: "",
        practical_tasks: "",
        drive_file_url: "",
        is_active: true,
      });
      loadClasses();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save training material.");
    } finally {
      setSaving(false);
    }
  }

  async function downloadAdminFile(row: TrainingRow) {
    try {
      const token = getToken("admin");
      const res = await fetch(`${API_BASE_URL}/admin/training-materials/${row.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = row.file_name || `material-${row.id}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Download failed.");
    }
  }

  async function confirmDelete() {
    if (!deleteRow) return;
    try {
      await apiFetch(`/admin/training-materials/${deleteRow.id}`, { method: "DELETE", authRole: "admin" });
      setMsg("Training material deleted.");
      setDeleteRow(null);
      loadClasses();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed.");
    }
  }

  function startEdit(r: TrainingRow) {
    setEditingId(r.id);
    setUploadFile(null);
    setExistingFileName(r.file_name || null);
    setRemoveFile(false);
    setForm({
      course_id: String(r.course_id),
      batch_id: r.batch_id ? String(r.batch_id) : "",
      class_number: String(r.class_number),
      module_name: r.module_name || "",
      title: r.title || "",
      title_en: r.title_en || "",
      class_type: r.class_type || "",
      class_date: r.class_date ? String(r.class_date).slice(0, 10) : "",
      learning_outcomes: r.learning_outcomes || "",
      theory_topics: r.theory_topics || "",
      practical_tasks: r.practical_tasks || "",
      drive_file_url: r.drive_file_url || "",
      is_active: Boolean(r.is_active),
    });
  }

  return (
    <>
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="chalkboard-teacher" className="me-2" />Training Materials CMS ({meta.total})
        </h1>
        <div className="btn-group btn-group-sm">
          <button type="button" className={`btn ${tab === "classes" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setTab("classes")}>
            Materials &amp; Uploads
          </button>
          <button type="button" className={`btn ${tab === "completions" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setTab("completions")}>
            Batch Class Completions
          </button>
        </div>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      {tab === "classes" ? (
        <div className="row g-4">
          <div className="col-lg-4">
            <Can anyOf={editingId ? ["training-material-edit"] : ["training-material-create"]}>
              <div className="card shadow-sm">
                <div className="card-header fw-bold">{editingId ? `Edit Material #${editingId}` : "Add Training Material"}</div>
                <div className="card-body">
                  <form onSubmit={handleSave} className="d-flex flex-column gap-2 small">
                    <div>
                      <label className="form-label fw-semibold">Course *</label>
                      <select required value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })} className="form-select form-select-sm">
                        <option value="">-- Select Course --</option>
                        {courses.map((c) => <option key={c.id} value={c.id}>#{c.id} {c.name}</option>)}
                      </select>
                    </div>
                    <div className="row g-2">
                      <div className="col-6">
                        <label className="form-label fw-semibold">Batch (optional)</label>
                        <select value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })} className="form-select form-select-sm">
                          <option value="">All Batches</option>
                          {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
                        </select>
                      </div>
                      <div className="col-6">
                        <label className="form-label fw-semibold">Class Date</label>
                        <input type="date" value={form.class_date} onChange={(e) => setForm({ ...form, class_date: e.target.value })} className="form-control form-control-sm" />
                      </div>
                    </div>
                    <div className="row g-2">
                      <div className="col-4">
                        <label className="form-label fw-semibold">Class # *</label>
                        <input type="number" min={1} required value={form.class_number} onChange={(e) => setForm({ ...form, class_number: e.target.value })} className="form-control form-control-sm" />
                      </div>
                      <div className="col-8">
                        <label className="form-label fw-semibold">Module Name *</label>
                        <input type="text" required value={form.module_name} onChange={(e) => setForm({ ...form, module_name: e.target.value })} className="form-control form-control-sm" />
                      </div>
                    </div>
                    <div>
                      <label className="form-label fw-semibold">Title *</label>
                      <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="form-control form-control-sm" />
                    </div>
                    <div>
                      <label className="form-label fw-semibold">Title (English)</label>
                      <input type="text" value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} className="form-control form-control-sm" />
                    </div>
                    <div>
                      <label className="form-label fw-semibold">Attach File (PDF/DOC/PPT/ZIP/Image, max 20 MB)</label>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.zip,.jpg,.jpeg,.png,.webp"
                        onChange={(e) => { setUploadFile(e.target.files?.[0] || null); setRemoveFile(false); }}
                        className="form-control form-control-sm"
                      />
                      {existingFileName && !uploadFile && !removeFile && (
                        <div className="d-flex justify-content-between align-items-center mt-1 text-muted">
                          <span className="text-truncate">Current: {existingFileName}</span>
                          <button type="button" className="btn btn-link btn-sm text-danger p-0" onClick={() => setRemoveFile(true)}>Remove</button>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="form-label fw-semibold">External Resource / Drive URL</label>
                      <input type="url" value={form.drive_file_url} onChange={(e) => setForm({ ...form, drive_file_url: e.target.value })} className="form-control form-control-sm" placeholder="https://..." />
                    </div>
                    <div>
                      <label className="form-label fw-semibold">Theory Topics</label>
                      <textarea rows={2} value={form.theory_topics} onChange={(e) => setForm({ ...form, theory_topics: e.target.value })} className="form-control form-control-sm" />
                    </div>
                    <div>
                      <label className="form-label fw-semibold">Practical Tasks</label>
                      <textarea rows={2} value={form.practical_tasks} onChange={(e) => setForm({ ...form, practical_tasks: e.target.value })} className="form-control form-control-sm" />
                    </div>
                    <div className="d-flex gap-2 mt-1">
                      <button type="submit" disabled={saving} className="btn btn-sm btn-primary flex-fill">
                        {saving ? "Saving..." : editingId ? "Update Material" : "Add Material"}
                      </button>
                      {editingId && (
                        <button type="button" className="btn btn-sm btn-secondary" onClick={() => { setEditingId(null); setUploadFile(null); setExistingFileName(null); }}>
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              </div>
            </Can>
          </div>

          <div className="col-lg-8">
            <div className="card shadow-sm">
              <div className="card-header d-flex flex-wrap gap-2 justify-content-between align-items-center">
                <span className="fw-bold">Materials List</span>
                <div className="d-flex flex-wrap gap-2">
                  <select value={courseFilter} onChange={(e) => { setCourseFilter(e.target.value); setPage(1); }} className="form-select form-select-sm" style={{ width: 170 }}>
                    <option value="">All Courses</option>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <select value={batchFilter} onChange={(e) => { setBatchFilter(e.target.value); setPage(1); }} className="form-select form-select-sm" style={{ width: 140 }}>
                    <option value="">All Batches</option>
                    {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
                  </select>
                  <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search..." className="form-control form-control-sm" style={{ width: 160 }} />
                </div>
              </div>
              <div className="table-responsive">
                <table className="table table-bordered table-hover align-middle small mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Class</th>
                      <th>Title / Module</th>
                      <th>Course / Batch</th>
                      <th>File / Link</th>
                      <th className="text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={5} className="text-center py-4 text-muted">Loading...</td></tr>
                    ) : rows.length === 0 ? (
                      <tr><td colSpan={5} className="text-center py-4 text-muted">No training materials found.</td></tr>
                    ) : (
                      rows.map((r) => (
                        <tr key={r.id}>
                          <td className="text-nowrap">
                            <strong>#{r.class_number}</strong>
                            {r.class_date && <div className="text-muted" style={{ fontSize: 11 }}>{r.class_date}</div>}
                          </td>
                          <td>
                            <div className="fw-semibold">{r.title}</div>
                            <div className="text-muted" style={{ fontSize: 11 }}>{r.module_name}</div>
                          </td>
                          <td>
                            <div>{r.course_name || `#${r.course_id}`}</div>
                            {r.batch_name && <span className="badge bg-info text-dark">{r.batch_name}</span>}
                          </td>
                          <td>
                            {r.file_path && (
                              <button type="button" className="btn btn-xs btn-outline-success py-0 px-2 me-1" onClick={() => downloadAdminFile(r)}>
                                <FaIcon name="download-simple" className="me-1" />{r.file_name || "File"} {r.file_size ? `(${formatFileSize(r.file_size)})` : ""}
                              </button>
                            )}
                            {r.drive_file_url && (
                              <a href={r.drive_file_url} target="_blank" rel="noopener noreferrer" className="badge bg-primary text-decoration-none">Link</a>
                            )}
                            {!r.file_path && !r.drive_file_url && <span className="text-muted">-</span>}
                          </td>
                          <td className="text-center text-nowrap">
                            <div className="btn-group btn-group-sm">
                              <Can perm="training-material-edit">
                                <button type="button" className="btn btn-primary" onClick={() => startEdit(r)}>Edit</button>
                              </Can>
                              <Can perm="training-material-delete">
                                <button type="button" className="btn btn-danger" onClick={() => setDeleteRow(r)}>Delete</button>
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
          </div>
        </div>
      ) : (
        <div className="card shadow-sm">
          <div className="card-body">
            <div className="row g-2 mb-3">
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Select Batch</label>
                <select value={selBatchId} onChange={(e) => { setSelBatchId(e.target.value); setSelCompCourseId(""); }} className="form-select form-select-sm">
                  <option value="">-- Choose Batch --</option>
                  {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Course</label>
                <select value={selCompCourseId} onChange={(e) => setSelCompCourseId(e.target.value)} className="form-select form-select-sm">
                  <option value="">Auto-detect from batch</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
            {compLoading ? (
              <div className="text-center py-4 text-muted">Loading batch classes...</div>
            ) : !selBatchId ? (
              <div className="text-center py-4 text-muted">Select a batch to toggle class completions.</div>
            ) : (
              <div className="table-responsive">
                <table className="table table-bordered table-sm align-middle small mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Class #</th>
                      <th>Title</th>
                      <th>Status</th>
                      <th>Completed Date</th>
                      <th>Toggle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compClasses.map((c) => (
                      <tr key={c.id}>
                        <td>#{c.class_number}</td>
                        <td>{c.title}</td>
                        <td><span className={`badge ${c.is_completed ? "bg-success" : "bg-secondary"}`}>{c.is_completed ? "Completed" : "Pending"}</span></td>
                        <td>{c.completed_date || "-"}</td>
                        <td>
                          <Can anyOf={["training-material-edit", "batch-edit"]}>
                            <button
                              type="button"
                              className={`btn btn-sm ${c.is_completed ? "btn-outline-secondary" : "btn-success"}`}
                              onClick={() => toggleCompletion(c.id, !c.is_completed)}
                            >
                              {c.is_completed ? "Mark Pending" : "Mark Complete"}
                            </button>
                          </Can>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {deleteRow && (
        <div className="modal d-block" style={{ background: "rgba(15,23,42,0.5)" }} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Confirm Delete Material</h5>
                <button type="button" className="btn-close" onClick={() => setDeleteRow(null)} />
              </div>
              <div className="modal-body small">Delete training material <strong>{deleteRow.title}</strong>?</div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setDeleteRow(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={confirmDelete}>Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function AdminTrainingMaterialsPage() {
  return (
    <AdminShell activeKey="training-materials">
      <TrainingMaterialsAdminInner />
    </AdminShell>
  );
}
