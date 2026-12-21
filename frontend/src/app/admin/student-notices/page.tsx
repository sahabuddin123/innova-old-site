"use client";

import { useCallback, useEffect, useState } from "react";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface NoticeRow {
  id: number;
  title: string;
  body: string;
  target_type: "all" | "course" | "batch";
  target_id?: number | null;
  target_label?: string;
  priority: "normal" | "important" | "urgent";
  is_active: boolean;
  published_at?: string | null;
  expires_at?: string | null;
}

function StudentNoticesInner() {
  const [rows, setRows] = useState<NoticeRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [audienceFilter, setAudienceFilter] = useState("");

  const [courses, setCourses] = useState<Array<{ id: number; name: string }>>([]);
  const [batches, setBatches] = useState<Array<{ id: number; batchnum: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [targetType, setTargetType] = useState<"all" | "course" | "batch">("all");
  const [targetId, setTargetId] = useState("");
  const [priority, setPriority] = useState<"normal" | "important" | "urgent">("normal");
  const [isActive, setIsActive] = useState(true);
  const [publishedAt, setPublishedAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NoticeRow | null>(null);

  const loadData = useCallback(() => {
    setLoading(true);
    const qs = new URLSearchParams({ per_page: "20", page: String(page) });
    if (search.trim()) qs.set("search", search.trim());
    if (audienceFilter) qs.set("target_type", audienceFilter);
    apiFetch<NoticeRow[]>(`/admin/student-notices?${qs.toString()}`, { authRole: "admin" })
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
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load notices."))
      .finally(() => setLoading(false));
  }, [page, search, audienceFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    apiFetch<Array<{ id: number; name: string }>>("/admin/courses?per_page=100", { authRole: "admin" })
      .then((r) => setCourses(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
    apiFetch<Array<{ id: number; batchnum: string }>>("/admin/batches?per_page=100", { authRole: "admin" })
      .then((r) => setBatches(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setBody("");
    setTargetType("all");
    setTargetId("");
    setPriority("normal");
    setIsActive(true);
    setPublishedAt("");
    setExpiresAt("");
  }

  function startEdit(n: NoticeRow) {
    setEditingId(n.id);
    setTitle(n.title);
    setBody(n.body);
    setTargetType(n.target_type);
    setTargetId(n.target_id ? String(n.target_id) : "");
    setPriority(n.priority);
    setIsActive(Boolean(n.is_active));
    setPublishedAt(n.published_at ? String(n.published_at).slice(0, 16) : "");
    setExpiresAt(n.expires_at ? String(n.expires_at).slice(0, 16) : "");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const payload = {
        title,
        body,
        target_type: targetType,
        target_id: targetType === "all" ? null : Number(targetId),
        priority,
        is_active: isActive,
        published_at: publishedAt || null,
        expires_at: expiresAt || null,
      };
      if (editingId) {
        await apiFetch(`/admin/student-notices/${editingId}`, { method: "PUT", authRole: "admin", body: payload });
        setMsg("Student notice updated.");
      } else {
        await apiFetch("/admin/student-notices", { method: "POST", authRole: "admin", body: payload });
        setMsg("Student notice published.");
      }
      resetForm();
      loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save notice.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/admin/student-notices/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMsg("Notice deleted.");
      setDeleteTarget(null);
      loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to delete notice.");
    }
  }

  return (
    <>
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="megaphone" className="me-2" />Student Notices CMS ({meta.total})
        </h1>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      <div className="row g-4">
        <div className="col-lg-5">
          <Can anyOf={editingId ? ["notice-edit"] : ["notice-create"]}>
            <div className="card shadow-sm">
              <div className="card-header fw-bold">{editingId ? `Edit Notice #${editingId}` : "Publish New Student Notice"}</div>
              <div className="card-body">
                <form onSubmit={handleSave} className="d-flex flex-column gap-3 small">
                  <div>
                    <label className="form-label fw-semibold">Title *</label>
                    <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className="form-control form-control-sm" />
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Message Body *</label>
                    <textarea rows={4} required value={body} onChange={(e) => setBody(e.target.value)} className="form-control form-control-sm" />
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label fw-semibold">Audience</label>
                      <select value={targetType} onChange={(e) => { setTargetType(e.target.value as "all" | "course" | "batch"); setTargetId(""); }} className="form-select form-select-sm">
                        <option value="all">All Students</option>
                        <option value="course">Specific Course</option>
                        <option value="batch">Specific Batch</option>
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label fw-semibold">Priority</label>
                      <select value={priority} onChange={(e) => setPriority(e.target.value as "normal" | "important" | "urgent")} className="form-select form-select-sm">
                        <option value="normal">Normal</option>
                        <option value="important">Important</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </div>
                  </div>
                  {targetType === "course" && (
                    <div>
                      <label className="form-label fw-semibold">Select Course *</label>
                      <select required value={targetId} onChange={(e) => setTargetId(e.target.value)} className="form-select form-select-sm">
                        <option value="">-- Choose Course --</option>
                        {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                  )}
                  {targetType === "batch" && (
                    <div>
                      <label className="form-label fw-semibold">Select Batch *</label>
                      <select required value={targetId} onChange={(e) => setTargetId(e.target.value)} className="form-select form-select-sm">
                        <option value="">-- Choose Batch --</option>
                        {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
                      </select>
                    </div>
                  )}
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label fw-semibold">Publish Date (optional)</label>
                      <input type="datetime-local" value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} className="form-control form-control-sm" />
                      <div className="text-muted" style={{ fontSize: 11 }}>Blank = immediately</div>
                    </div>
                    <div className="col-6">
                      <label className="form-label fw-semibold">Expiry Date (optional)</label>
                      <input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="form-control form-control-sm" />
                    </div>
                  </div>
                  <div className="form-check">
                    <input id="notice-active" type="checkbox" className="form-check-input" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                    <label htmlFor="notice-active" className="form-check-label fw-semibold">Active (visible in student portal)</label>
                  </div>
                  <div className="d-flex gap-2">
                    <button type="submit" disabled={saving} className="btn btn-sm btn-primary flex-fill">
                      {saving ? "Saving..." : editingId ? "Update Notice" : "Publish Notice"}
                    </button>
                    {editingId && (
                      <button type="button" onClick={resetForm} className="btn btn-sm btn-secondary">Cancel</button>
                    )}
                  </div>
                </form>
              </div>
            </div>
          </Can>
        </div>

        <div className="col-lg-7">
          <div className="card shadow-sm">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span className="fw-bold">Published &amp; Scheduled Notices</span>
              <div className="d-flex gap-2">
                <select value={audienceFilter} onChange={(e) => { setAudienceFilter(e.target.value); setPage(1); }} className="form-select form-select-sm" style={{ width: 130 }}>
                  <option value="">All Audiences</option>
                  <option value="all">All Students</option>
                  <option value="course">Course</option>
                  <option value="batch">Batch</option>
                </select>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search notices..."
                  className="form-control form-control-sm"
                  style={{ width: 180 }}
                />
              </div>
            </div>
            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Title &amp; Schedule</th>
                    <th>Audience</th>
                    <th>Status</th>
                    <th className="text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={4} className="text-center py-4 text-muted">Loading...</td></tr>
                  ) : rows.length === 0 ? (
                    <tr><td colSpan={4} className="text-center py-4 text-muted">No student notices yet.</td></tr>
                  ) : (
                    rows.map((n) => (
                      <tr key={n.id}>
                        <td>
                          <div className="fw-semibold">{n.title}</div>
                          <div className="text-muted text-truncate" style={{ maxWidth: 260 }}>{n.body}</div>
                          <div className="text-muted" style={{ fontSize: 11 }}>
                            Pub: {n.published_at ? String(n.published_at).slice(0, 16).replace("T", " ") : "Now"}
                            {n.expires_at ? ` · Exp: ${String(n.expires_at).slice(0, 16).replace("T", " ")}` : ""}
                          </div>
                        </td>
                        <td>
                          <span className="badge bg-info text-dark">{n.target_label || n.target_type}</span>
                          <div className="mt-1">
                            <span className={`badge ${n.priority === "urgent" ? "bg-danger" : n.priority === "important" ? "bg-warning text-dark" : "bg-secondary"}`}>
                              {n.priority}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${n.is_active ? "bg-success" : "bg-secondary"}`}>
                            {n.is_active ? "Active" : "Draft"}
                          </span>
                        </td>
                        <td className="text-center text-nowrap">
                          <div className="btn-group btn-group-sm">
                            <Can perm="notice-edit">
                              <button type="button" className="btn btn-primary" onClick={() => startEdit(n)}>Edit</button>
                            </Can>
                            <Can perm="notice-delete">
                              <button type="button" className="btn btn-danger" onClick={() => setDeleteTarget(n)}>Delete</button>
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

      {deleteTarget && (
        <div className="modal d-block" style={{ background: "rgba(15,23,42,0.5)" }} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Confirm Delete Notice</h5>
                <button type="button" className="btn-close" onClick={() => setDeleteTarget(null)} />
              </div>
              <div className="modal-body small">Delete student notice <strong>{deleteTarget.title}</strong>?</div>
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

export default function AdminStudentNoticesPage() {
  return (
    <AdminShell activeKey="student-notices">
      <StudentNoticesInner />
    </AdminShell>
  );
}
