"use client";

import { useCallback, useEffect, useState } from "react";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface ThreadRow {
  id: number;
  subject: string;
  body: string;
  target_type: "student" | "course" | "batch";
  target_id: number;
  target_label?: string;
  sender_name?: string;
  replies_count: number;
  unread_replies_count: number;
  created_at?: string;
}

interface ThreadDetail extends ThreadRow {
  replies: Array<{
    id: number;
    sender_type: "admin" | "student";
    sender_name: string;
    body: string;
    created_at?: string;
  }>;
}

function AdminMessagesInner() {
  const [rows, setRows] = useState<ThreadRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0, total_unread_replies: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [targetFilter, setTargetFilter] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [courses, setCourses] = useState<Array<{ id: number; name: string }>>([]);
  const [batches, setBatches] = useState<Array<{ id: number; batchnum: string }>>([]);
  const [students, setStudents] = useState<Array<{ id: number; sname: string; phone?: string }>>([]);

  // Compose form
  const [targetType, setTargetType] = useState<"student" | "course" | "batch">("student");
  const [targetId, setTargetId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  // Active thread view
  const [activeThread, setActiveThread] = useState<ThreadDetail | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replying, setReplying] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ThreadRow | null>(null);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const loadThreads = useCallback(() => {
    setLoading(true);
    const qs = new URLSearchParams({ per_page: "20", page: String(page) });
    if (search.trim()) qs.set("search", search.trim());
    if (targetFilter) qs.set("target_type", targetFilter);
    if (unreadOnly) qs.set("unread_only", "1");
    apiFetch<ThreadRow[]>(`/admin/messages?${qs.toString()}`, { authRole: "admin" })
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
        const m = (res.meta as Record<string, unknown> | undefined) || {};
        setMeta({
          current_page: Number(m.current_page ?? 1),
          last_page: Number(m.last_page ?? 1),
          per_page: Number(m.per_page ?? 20),
          total: Number(m.total ?? 0),
          total_unread_replies: Number(m.total_unread_replies ?? 0),
        });
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load messages."))
      .finally(() => setLoading(false));
  }, [page, search, targetFilter, unreadOnly]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    apiFetch<Array<{ id: number; name: string }>>("/admin/courses?per_page=100", { authRole: "admin" })
      .then((r) => setCourses(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
    apiFetch<Array<{ id: number; batchnum: string }>>("/admin/batches?per_page=100", { authRole: "admin" })
      .then((r) => setBatches(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
    apiFetch<Array<{ id: number; sname: string; phone?: string }>>("/admin/students?per_page=100", { authRole: "admin" })
      .then((r) => setStudents(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setMsg("");
    setErr("");
    try {
      await apiFetch("/admin/messages", {
        method: "POST",
        authRole: "admin",
        body: { target_type: targetType, target_id: Number(targetId), subject, body },
      });
      setMsg("Message sent.");
      setSubject("");
      setBody("");
      loadThreads();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  }

  async function openThread(id: number) {
    setErr("");
    try {
      const res = await apiFetch<ThreadDetail>(`/admin/messages/${id}`, { authRole: "admin" });
      setActiveThread(res.data || null);
      loadThreads();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load thread.");
    }
  }

  async function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    setReplying(true);
    setErr("");
    try {
      await apiFetch(`/admin/messages/${activeThread.id}/reply`, {
        method: "POST",
        authRole: "admin",
        body: { body: replyText.trim() },
      });
      setReplyText("");
      await openThread(activeThread.id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Reply failed.");
    } finally {
      setReplying(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/admin/messages/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMsg("Message thread deleted.");
      if (activeThread?.id === deleteTarget.id) setActiveThread(null);
      setDeleteTarget(null);
      loadThreads();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed.");
    }
  }

  return (
    <>
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="chat-circle-dots" className="me-2" />Student Portal Messages
          {meta.total_unread_replies > 0 && (
            <span className="badge bg-danger ms-2 fs-6">{meta.total_unread_replies} Unread Replies</span>
          )}
        </h1>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      <div className="row g-4">
        <div className="col-lg-4">
          <Can perm="message-create">
            <div className="card shadow-sm">
              <div className="card-header fw-bold">Send New Message</div>
              <div className="card-body">
                <form onSubmit={handleSend} className="d-flex flex-column gap-2 small">
                  <div>
                    <label className="form-label fw-semibold">Recipient Type *</label>
                    <select value={targetType} onChange={(e) => { setTargetType(e.target.value as "student" | "course" | "batch"); setTargetId(""); }} className="form-select form-select-sm">
                      <option value="student">Individual Student</option>
                      <option value="batch">Entire Batch</option>
                      <option value="course">Entire Course</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Recipient *</label>
                    {targetType === "student" ? (
                      <>
                        <input
                          type="number"
                          required
                          min={1}
                          value={targetId}
                          onChange={(e) => setTargetId(e.target.value)}
                          placeholder="Enter Student ID (e.g. 671) or pick below"
                          className="form-control form-control-sm mb-1"
                        />
                        <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="form-select form-select-sm">
                          <option value="">-- Quick Pick Recent Student --</option>
                          {students.map((s) => <option key={s.id} value={s.id}>#{s.id} {s.sname} ({s.phone || "-"})</option>)}
                        </select>
                      </>
                    ) : targetType === "batch" ? (
                      <select required value={targetId} onChange={(e) => setTargetId(e.target.value)} className="form-select form-select-sm">
                        <option value="">-- Choose Batch --</option>
                        {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
                      </select>
                    ) : (
                      <select required value={targetId} onChange={(e) => setTargetId(e.target.value)} className="form-select form-select-sm">
                        <option value="">-- Choose Course --</option>
                        {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    )}
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Subject *</label>
                    <input type="text" required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Message subject..." className="form-control form-control-sm" />
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Message Body *</label>
                    <textarea rows={4} required value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write message for student(s)..." className="form-control form-control-sm" />
                  </div>
                  <button type="submit" disabled={sending} className="btn btn-sm btn-primary mt-1">
                    {sending ? "Sending..." : "Send Message"}
                  </button>
                </form>
              </div>
            </div>
          </Can>
        </div>

        <div className="col-lg-8">
          <div className="card shadow-sm mb-4">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span className="fw-bold">Sent Threads ({meta.total})</span>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <div className="form-check form-check-inline mb-0 small">
                  <input id="msg-unread-only" type="checkbox" className="form-check-input" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} />
                  <label htmlFor="msg-unread-only" className="form-check-label">Unread replies</label>
                </div>
                <select value={targetFilter} onChange={(e) => { setTargetFilter(e.target.value); setPage(1); }} className="form-select form-select-sm" style={{ width: 120 }}>
                  <option value="">All Targets</option>
                  <option value="student">Student</option>
                  <option value="batch">Batch</option>
                  <option value="course">Course</option>
                </select>
                <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search..." className="form-control form-control-sm" style={{ width: 160 }} />
              </div>
            </div>
            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Subject &amp; Preview</th>
                    <th>Recipient</th>
                    <th>Replies</th>
                    <th className="text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={4} className="text-center py-4 text-muted">Loading...</td></tr>
                  ) : rows.length === 0 ? (
                    <tr><td colSpan={4} className="text-center py-4 text-muted">No message threads yet.</td></tr>
                  ) : (
                    rows.map((t) => (
                      <tr key={t.id} className={activeThread?.id === t.id ? "table-primary" : ""}>
                        <td>
                          <div className="fw-semibold">{t.subject}</div>
                          <div className="text-muted text-truncate" style={{ maxWidth: 260 }}>{t.body}</div>
                        </td>
                        <td><span className="badge bg-info text-dark">{t.target_label || `${t.target_type} #${t.target_id}`}</span></td>
                        <td className="text-nowrap">
                          <span>{t.replies_count}</span>
                          {t.unread_replies_count > 0 && (
                            <span className="badge bg-danger ms-1">{t.unread_replies_count} new</span>
                          )}
                        </td>
                        <td className="text-center text-nowrap">
                          <div className="btn-group btn-group-sm">
                            <button type="button" className="btn btn-primary" onClick={() => openThread(t.id)}>Open</button>
                            <Can perm="message-delete">
                              <button type="button" className="btn btn-danger" onClick={() => setDeleteTarget(t)}>Delete</button>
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

          {activeThread && (
            <div className="card shadow-sm border-primary">
              <div className="card-header bg-primary text-white d-flex justify-content-between align-items-center">
                <div className="small">
                  <strong>{activeThread.subject}</strong> · <span>{activeThread.target_label}</span>
                </div>
                <button type="button" className="btn btn-sm btn-outline-light" onClick={() => setActiveThread(null)}>Close</button>
              </div>
              <div className="card-body small d-flex flex-column gap-3" style={{ maxHeight: 380, overflowY: "auto" }}>
                <div className="p-3 rounded bg-light border">
                  <div className="d-flex justify-content-between text-muted mb-1">
                    <strong>{activeThread.sender_name || "Admin"} (Admin)</strong>
                    <span>{activeThread.created_at ? String(activeThread.created_at).slice(0, 16).replace("T", " ") : ""}</span>
                  </div>
                  <div style={{ whiteSpace: "pre-wrap" }}>{activeThread.body}</div>
                </div>

                {activeThread.replies.map((r) => (
                  <div
                    key={r.id}
                    className={`p-3 rounded border ${r.sender_type === "student" ? "bg-warning-subtle border-warning" : "bg-primary-subtle border-primary"}`}
                  >
                    <div className="d-flex justify-content-between text-muted mb-1">
                      <strong>{r.sender_name} ({r.sender_type === "student" ? "Student" : "Admin"})</strong>
                      <span>{r.created_at ? String(r.created_at).slice(0, 16).replace("T", " ") : ""}</span>
                    </div>
                    <div style={{ whiteSpace: "pre-wrap" }}>{r.body}</div>
                  </div>
                ))}
              </div>
              <Can perm="message-create">
                <form onSubmit={handleReply} className="card-footer d-flex gap-2">
                  <input
                    type="text"
                    required
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write an admin reply..."
                    className="form-control form-control-sm"
                  />
                  <button type="submit" disabled={replying} className="btn btn-sm btn-primary text-nowrap">
                    {replying ? "Sending..." : "Send Reply"}
                  </button>
                </form>
              </Can>
            </div>
          )}
        </div>
      </div>

      {deleteTarget && (
        <div className="modal d-block" style={{ background: "rgba(15,23,42,0.5)" }} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Confirm Delete Thread</h5>
                <button type="button" className="btn-close" onClick={() => setDeleteTarget(null)} />
              </div>
              <div className="modal-body small">Delete message thread <strong>{deleteTarget.subject}</strong> and all replies?</div>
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

export default function AdminMessagesPage() {
  return (
    <AdminShell activeKey="messages">
      <AdminMessagesInner />
    </AdminShell>
  );
}
