"use client";

import { useCallback, useEffect, useState } from "react";
import { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";

interface CourseMod {
  id: number;
  course_id: number;
  title: string;
  code?: string | null;
  nominal_hours?: number | null;
  sessions?: number | null;
  type: "common" | "occupation" | "attachment";
  sequence: number;
}

export default function CourseModulesPanel({ courseId }: { courseId: string }) {
  const [rows, setRows] = useState<CourseMod[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [hours, setHours] = useState("");
  const [sessions, setSessions] = useState("");
  const [type, setType] = useState<"common" | "occupation" | "attachment">("occupation");
  const [sequence, setSequence] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CourseMod | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch<CourseMod[]>(`/admin/courses/${courseId}/modules`, { authRole: "admin" })
      .then((res) => setRows(Array.isArray(res.data) ? res.data : []))
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load modules."))
      .finally(() => setLoading(false));
  }, [courseId]);

  useEffect(() => {
    load();
  }, [load]);

  function openNew() {
    setEditingId(null);
    setTitle("");
    setCode("");
    setHours("");
    setSessions("");
    setType("occupation");
    setSequence(String(rows.length + 1));
    setShowForm(true);
  }

  function openEdit(m: CourseMod) {
    setEditingId(m.id);
    setTitle(m.title);
    setCode(m.code || "");
    setHours(m.nominal_hours != null ? String(m.nominal_hours) : "");
    setSessions(m.sessions != null ? String(m.sessions) : "");
    setType(m.type);
    setSequence(String(m.sequence));
    setShowForm(true);
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr("");
    setMsg("");
    try {
      const payload = {
        title: title.trim(),
        code: code.trim() || null,
        nominal_hours: hours !== "" ? Number(hours) : null,
        sessions: sessions !== "" ? Number(sessions) : null,
        type,
        sequence: sequence !== "" ? Number(sequence) : undefined,
      };
      if (editingId) {
        await apiFetch(`/admin/courses/${courseId}/modules/${editingId}`, {
          method: "PUT",
          authRole: "admin",
          body: payload,
        });
        setMsg("Module template updated.");
      } else {
        await apiFetch(`/admin/courses/${courseId}/modules`, {
          method: "POST",
          authRole: "admin",
          body: payload,
        });
        setMsg("Module template added.");
      }
      setShowForm(false);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save module.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setErr("");
    try {
      await apiFetch(`/admin/courses/${courseId}/modules/${deleteTarget.id}`, {
        method: "DELETE",
        authRole: "admin",
      });
      setMsg("Module template deleted.");
      setDeleteTarget(null);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to delete module.");
    }
  }

  return (
    <div className="card shadow-sm mt-4" data-testid="course-modules-panel">
      <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 bg-light">
        <div>
          <span className="fw-bold small">Course Modules / Units of Competency (Template)</span>
          <span className="badge bg-primary ms-2">{rows.length}</span>
        </div>
        <Can perm="module-manage">
          <button type="button" className="btn btn-sm btn-primary" onClick={openNew}>
            + Add Module
          </button>
        </Can>
      </div>
      <div className="card-body small">
        {msg && <div className="alert alert-success py-1 mb-2">{msg}</div>}
        {err && <div className="alert alert-danger py-1 mb-2">{err}</div>}
        <div className="text-muted mb-2">
          New batches created for this course automatically copy these modules as editable batch snapshots.
        </div>

        <div className="table-responsive">
          <table className="table table-bordered table-sm align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th style={{ width: 55 }}>Seq</th>
                <th style={{ width: 130 }}>Code / UoC</th>
                <th>Title</th>
                <th style={{ width: 110 }}>Type</th>
                <th style={{ width: 85 }}>Hours</th>
                <th style={{ width: 85 }}>Sessions</th>
                <th style={{ width: 120 }} className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-center py-3 text-muted">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-3 text-muted">No modules defined yet.</td></tr>
              ) : rows.map((m) => (
                <tr key={m.id}>
                  <td>{m.sequence}</td>
                  <td className="font-monospace">{m.code || "-"}</td>
                  <td>{m.title}</td>
                  <td>
                    <span className={`badge ${m.type === "common" ? "bg-info text-dark" : m.type === "attachment" ? "bg-warning text-dark" : "bg-secondary"}`}>
                      {m.type === "common" ? "Common" : m.type === "attachment" ? "Attachment" : "Occupation"}
                    </span>
                  </td>
                  <td>{m.nominal_hours ?? "-"}</td>
                  <td>{m.sessions ?? "-"}</td>
                  <td className="text-center text-nowrap">
                    <Can perm="module-manage">
                      <button type="button" className="btn btn-sm btn-outline-primary py-0 me-1" onClick={() => openEdit(m)}>Edit</button>
                      <button type="button" className="btn btn-sm btn-outline-danger py-0" onClick={() => setDeleteTarget(m)}>Del</button>
                    </Can>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <form onSubmit={submitForm} className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">{editingId ? "Edit Course Module" : "Add Course Module"}</h5>
                <button type="button" className="btn-close" onClick={() => setShowForm(false)} />
              </div>
              <div className="modal-body small row g-2">
                <div className="col-12">
                  <label className="form-label fw-semibold">Title *</label>
                  <input required className="form-control form-control-sm" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="col-6">
                  <label className="form-label fw-semibold">UoC / Module Code</label>
                  <input className="form-control form-control-sm" placeholder="e.g. QUWDF001L3V1" value={code} onChange={(e) => setCode(e.target.value)} />
                </div>
                <div className="col-6">
                  <label className="form-label fw-semibold">Type</label>
                  <select className="form-select form-select-sm" value={type} onChange={(e) => setType(e.target.value as "common" | "occupation" | "attachment")}>
                    <option value="common">Common (Sector-common)</option>
                    <option value="occupation">Occupation-specific</option>
                    <option value="attachment">Workplace Attachment</option>
                  </select>
                </div>
                <div className="col-4">
                  <label className="form-label fw-semibold">Nominal Hours</label>
                  <input type="number" min={0} className="form-control form-control-sm" value={hours} onChange={(e) => setHours(e.target.value)} />
                </div>
                <div className="col-4">
                  <label className="form-label fw-semibold">Sessions</label>
                  <input type="number" min={0} className="form-control form-control-sm" value={sessions} onChange={(e) => setSessions(e.target.value)} />
                </div>
                <div className="col-4">
                  <label className="form-label fw-semibold">Sequence</label>
                  <input type="number" min={1} className="form-control form-control-sm" value={sequence} onChange={(e) => setSequence(e.target.value)} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" disabled={saving} className="btn btn-sm btn-primary">{saving ? "Saving..." : "Save Module"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">Delete Module Template</h5><button type="button" className="btn-close" onClick={() => setDeleteTarget(null)} /></div>
              <div className="modal-body small">Delete module <strong>{deleteTarget.title}</strong>? Existing batch snapshots are preserved.</div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={confirmDelete}>Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
