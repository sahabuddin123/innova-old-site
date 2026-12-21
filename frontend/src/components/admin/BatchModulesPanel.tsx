"use client";

import { useCallback, useEffect, useState } from "react";
import { Can } from "@/components/admin/AdminShell";
import { apiFetch, API_BASE_URL, getToken } from "@/lib/api";

interface BatchMod {
  id: number;
  batch_id: number;
  title: string;
  code?: string | null;
  nominal_hours?: number | null;
  sessions?: number | null;
  type: "common" | "occupation" | "attachment";
  sequence: number;
  trainer_id?: number | null;
  trainer?: { id: number; name: string; designation?: string | null } | null;
  planned_start?: string | null;
  planned_end?: string | null;
  status: "not_started" | "running" | "completed";
  conflict_override_reason?: string | null;
}

interface Progress {
  total: number;
  completed: number;
  running: number;
  not_started: number;
  percent: number;
}

interface ConflictItem {
  batch_id: number;
  batchnum: string;
  day: string;
  schedule: string;
}

export default function BatchModulesPanel({
  batchId,
  staffOptions,
}: {
  batchId: string;
  staffOptions: Array<{ id: number; name: string }>;
}) {
  const [modules, setModules] = useState<BatchMod[]>([]);
  const [progress, setProgress] = useState<Progress>({ total: 0, completed: 0, running: 0, not_started: 0, percent: 0 });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Edit/Assign modal
  const [editing, setEditing] = useState<BatchMod | null>(null);
  const [trainerId, setTrainerId] = useState("");
  const [status, setStatus] = useState<"not_started" | "running" | "completed">("not_started");
  const [plannedStart, setPlannedStart] = useState("");
  const [plannedEnd, setPlannedEnd] = useState("");
  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);
  const [overrideReason, setOverrideReason] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch<{ modules: BatchMod[]; progress: Progress }>(`/admin/batches/${batchId}/modules`, { authRole: "admin" })
      .then((res) => {
        setModules(res.data?.modules || []);
        if (res.data?.progress) setProgress(res.data.progress);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load batch modules."))
      .finally(() => setLoading(false));
  }, [batchId]);

  useEffect(() => {
    load();
  }, [load]);

  function openAssign(m: BatchMod) {
    setEditing(m);
    setTrainerId(m.trainer_id ? String(m.trainer_id) : "");
    setStatus(m.status);
    setPlannedStart(m.planned_start || "");
    setPlannedEnd(m.planned_end || "");
    setConflicts([]);
    setOverrideReason(m.conflict_override_reason || "");
    setErr("");
  }

  async function syncTemplate() {
    setErr("");
    setMsg("");
    try {
      const res = await apiFetch<{ created: number }>(`/admin/batches/${batchId}/modules/sync`, {
        method: "POST",
        authRole: "admin",
      });
      setMsg(res.message || "Modules synced.");
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Sync failed.");
    }
  }

  async function saveAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setErr("");
    try {
      const token = getToken("admin");
      const resp = await fetch(`${API_BASE_URL}/admin/batches/${batchId}/modules/${editing.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          trainer_id: trainerId ? Number(trainerId) : null,
          status,
          planned_start: plannedStart || null,
          planned_end: plannedEnd || null,
          conflict_override_reason: overrideReason.trim() || null,
        }),
      });
      const json = await resp.json();
      if (resp.status === 409 && json?.conflict_warning) {
        setConflicts(Array.isArray(json.conflicts) ? json.conflicts : []);
        setErr(json.message || "Trainer schedule conflict detected.");
        setSaving(false);
        return;
      }
      if (!resp.ok) {
        throw new Error(json?.message || "Failed to update batch module.");
      }
      setMsg(`Updated module "${editing.title}".`);
      setEditing(null);
      setConflicts([]);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card shadow-sm mb-4" data-testid="batch-modules-panel">
      <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 bg-light">
        <div>
          <span className="fw-bold small">Batch Modules &amp; Trainers</span>
          <span className="badge bg-primary ms-2">{progress.completed}/{progress.total} completed ({progress.percent}%)</span>
        </div>
        <Can perm="module-manage">
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={syncTemplate}>
            Sync Missing from Course Template
          </button>
        </Can>
      </div>
      <div className="card-body small">
        <div className="progress mb-3" style={{ height: 8 }}>
          <div className="progress-bar bg-success" style={{ width: `${progress.percent}%` }} />
        </div>
        {msg && <div className="alert alert-success py-1 mb-2">{msg}</div>}
        {err && !editing && <div className="alert alert-danger py-1 mb-2">{err}</div>}

        <div className="table-responsive">
          <table className="table table-bordered table-sm align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th style={{ width: 45 }}>#</th>
                <th style={{ width: 115 }}>Code</th>
                <th>Module / Unit</th>
                <th>Type</th>
                <th>Trainer</th>
                <th>Dates</th>
                <th>Status</th>
                <th className="text-center" style={{ width: 110 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="text-center py-3 text-muted">Loading...</td></tr>
              ) : modules.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-3 text-muted">No modules assigned yet. Click &quot;Sync Missing from Course Template&quot; after assigning a course.</td></tr>
              ) : modules.map((m) => (
                <tr key={m.id}>
                  <td>{m.sequence}</td>
                  <td className="font-monospace">{m.code || "-"}</td>
                  <td>
                    {m.title}
                    {m.conflict_override_reason && (
                      <div className="text-warning" style={{ fontSize: 10 }}>
                        Conflict override: {m.conflict_override_reason}
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${m.type === "common" ? "bg-info text-dark" : m.type === "attachment" ? "bg-warning text-dark" : "bg-secondary"}`}>
                      {m.type === "common" ? "Common" : m.type === "attachment" ? "Attachment" : "Occupation"}
                    </span>
                  </td>
                  <td>{m.trainer?.name || <span className="text-muted">Unassigned</span>}</td>
                  <td className="text-nowrap">{m.planned_start || "-"} → {m.planned_end || "-"}</td>
                  <td>
                    <span className={`badge ${m.status === "completed" ? "bg-success" : m.status === "running" ? "bg-primary" : "bg-light text-dark border"}`}>
                      {m.status === "completed" ? "Completed" : m.status === "running" ? "Running" : "Not Started"}
                    </span>
                  </td>
                  <td className="text-center">
                    <Can anyOf={["trainer-assign", "module-manage"]}>
                      <button type="button" className="btn btn-sm btn-outline-primary py-0" onClick={() => openAssign(m)}>
                        Assign / Edit
                      </button>
                    </Can>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <form onSubmit={saveAssignment} className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Assign Trainer &amp; Status</h5>
                <button type="button" className="btn-close" onClick={() => { setEditing(null); setConflicts([]); }} />
              </div>
              <div className="modal-body small d-flex flex-column gap-2">
                <div className="fw-semibold">{editing.title}</div>
                <div>
                  <label className="form-label fw-semibold mb-1">Trainer</label>
                  <select className="form-select form-select-sm" value={trainerId} onChange={(e) => { setTrainerId(e.target.value); setConflicts([]); }}>
                    <option value="">-- Unassigned --</option>
                    {staffOptions.map((s) => <option key={s.id} value={String(s.id)}>{s.name}</option>)}
                  </select>
                </div>
                <div className="row g-2">
                  <div className="col-4">
                    <label className="form-label fw-semibold mb-1">Status</label>
                    <select className="form-select form-select-sm" value={status} onChange={(e) => setStatus(e.target.value as "not_started" | "running" | "completed")}>
                      <option value="not_started">Not Started</option>
                      <option value="running">Running</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                  <div className="col-4">
                    <label className="form-label fw-semibold mb-1">Planned Start</label>
                    <input type="date" className="form-control form-control-sm" value={plannedStart} onChange={(e) => setPlannedStart(e.target.value)} />
                  </div>
                  <div className="col-4">
                    <label className="form-label fw-semibold mb-1">Planned End</label>
                    <input type="date" className="form-control form-control-sm" value={plannedEnd} onChange={(e) => setPlannedEnd(e.target.value)} />
                  </div>
                </div>

                {conflicts.length > 0 && (
                  <div className="alert alert-warning py-2 mb-1">
                    <strong>Schedule Conflict Detected!</strong>
                    <ul className="mb-2 mt-1 ps-3">
                      {conflicts.map((c, idx) => (
                        <li key={idx}>Batch <strong>{c.batchnum}</strong> (#{c.batch_id}) — {c.day}: {c.schedule}</li>
                      ))}
                    </ul>
                    <label className="form-label fw-semibold mb-1">Override Reason * (min 5 chars, logged)</label>
                    <input
                      type="text"
                      required
                      minLength={5}
                      className="form-control form-control-sm"
                      placeholder="e.g. Co-trainer covering lab hours"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                    />
                  </div>
                )}

                {err && <div className="alert alert-danger py-2 mb-0">{err}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => { setEditing(null); setConflicts([]); }}>Cancel</button>
                <button type="submit" disabled={saving} className={`btn btn-sm ${conflicts.length > 0 ? "btn-warning text-dark fw-semibold" : "btn-primary"}`}>
                  {saving ? "Saving..." : conflicts.length > 0 ? "Override & Save" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
