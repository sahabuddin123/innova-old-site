"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface EligibilityInfo {
  course_due: number;
  reg_due: number;
  total_due: number;
  course_complete: boolean;
  reg_fee_paid: boolean;
  has_cert_record: boolean;
  already_approved: boolean;
  eligible: boolean;
  reasons: string[];
}

interface DocReqRow {
  id: number;
  student_id: number;
  doc_type: string;
  status: "pending" | "approved" | "rejected";
  note?: string | null;
  admin_note?: string | null;
  requested_at?: string | null;
  reviewed_at?: string | null;
  eligibility?: EligibilityInfo;
  student?: {
    id: number;
    sname: string;
    phone?: string;
    students_courses?: { name?: string } | null;
    students_batchs?: { id?: number; batchnum?: string } | null;
  } | null;
  reviewer?: { id: number; name: string } | null;
}

function DocumentRequestsInner() {
  const [rows, setRows] = useState<DocReqRow[]>([]);
  const [batches, setBatches] = useState<Array<{ id: number; batchnum: string }>>([]);
  const [counts, setCounts] = useState({ all: 0, pending: 0, approved: 0, rejected: 0 });
  const [approvedSummary, setApprovedSummary] = useState({ delivered_icbd_certificates: 0, approved_id_cards: 0, approved_certificates: 0 });
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Single review modal
  const [modalReq, setModalReq] = useState<{ row: DocReqRow; action: "approve" | "reject" } | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Bulk approve by batch modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkBatchId, setBulkBatchId] = useState("");
  const [bulkDocType, setBulkDocType] = useState<"id_card" | "icbd_certificate" | "bteb_certificate">("id_card");
  const [bulkOnlyEligible, setBulkOnlyEligible] = useState(true);
  const [bulkIncludeAll, setBulkIncludeAll] = useState(false);
  const [bulkNote, setBulkNote] = useState("Bulk approved for batch");

  const loadData = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ per_page: "25", page: String(page) });
    if (statusFilter) params.set("status", statusFilter);
    if (batchFilter) params.set("batch_id", batchFilter);
    if (search.trim()) params.set("search", search.trim());
    apiFetch<DocReqRow[]>(`/admin/document-requests?${params.toString()}`, { authRole: "admin" })
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
        const m = (res.meta as Record<string, unknown> | undefined) || {};
        if (m.counts) setCounts(m.counts as typeof counts);
        if (m.already_approved_summary) setApprovedSummary(m.already_approved_summary as typeof approvedSummary);
        setMeta({
          current_page: Number(m.current_page ?? 1),
          last_page: Number(m.last_page ?? 1),
          per_page: Number(m.per_page ?? 25),
          total: Number(m.total ?? 0),
        });
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load document requests."))
      .finally(() => setLoading(false));
  }, [page, statusFilter, batchFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    apiFetch<Array<{ id: number; batchnum: string }>>("/admin/batches?per_page=100", { authRole: "admin" })
      .then((r) => setBatches(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  async function confirmReview() {
    if (!modalReq) return;
    if (modalReq.action === "reject" && !adminNote.trim()) {
      setErr("Please provide a rejection reason.");
      return;
    }
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await apiFetch(`/admin/document-requests/${modalReq.row.id}/review`, {
        method: "POST",
        authRole: "admin",
        body: { action: modalReq.action, admin_note: adminNote.trim() || undefined },
      });
      setMsg(res.message || "Request updated.");
      setModalReq(null);
      setAdminNote("");
      loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to review request.");
    } finally {
      setBusy(false);
    }
  }

  async function submitBulkApprove(e: React.FormEvent) {
    e.preventDefault();
    if (!bulkBatchId) {
      setErr("Select a batch for bulk approval.");
      return;
    }
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await apiFetch("/admin/document-requests/bulk-approve", {
        method: "POST",
        authRole: "admin",
        body: {
          batch_id: Number(bulkBatchId),
          doc_type: bulkDocType,
          only_eligible: bulkOnlyEligible,
          include_all_batch_students: bulkIncludeAll,
          admin_note: bulkNote.trim() || undefined,
        },
      });
      setMsg(res.message || "Bulk approval completed.");
      setBulkOpen(false);
      loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Bulk approval failed.");
    } finally {
      setBusy(false);
    }
  }

  const docLabel = (t: string) =>
    t === "id_card" ? "Student ID Card" : t === "icbd_certificate" ? "ICBD Certificate" : t === "bteb_certificate" ? "BTEB Certificate" : t;

  return (
    <>
      <div className="d-sm-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="identification-card" className="me-2" />Student Document Approval Queue
        </h1>
        <Can perm="document-approve">
          <button type="button" className="btn btn-success btn-sm fw-semibold" onClick={() => setBulkOpen(true)}>
            <FaIcon name="checks" className="me-1" />Bulk Approve by Batch
          </button>
        </Can>
      </div>

      {/* Already-approved legacy summary */}
      <div className="alert alert-light border d-flex flex-wrap gap-4 align-items-center small mb-3">
        <span>
          <FaIcon name="seal-check" className="text-success me-1" />
          Already Approved / Delivered ICBD Certs: <strong>{approvedSummary.delivered_icbd_certificates}</strong>
        </span>
        <span>
          Approved Portal ID Cards: <strong>{approvedSummary.approved_id_cards}</strong>
        </span>
        <span>
          Approved Portal Certificates: <strong>{approvedSummary.approved_certificates}</strong>
        </span>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div className="btn-group btn-group-sm">
              {[
                { key: "", label: `All (${counts.all})` },
                { key: "pending", label: `Pending (${counts.pending})` },
                { key: "approved", label: `Approved (${counts.approved})` },
                { key: "rejected", label: `Rejected (${counts.rejected})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => { setStatusFilter(tab.key); setPage(1); }}
                  className={`btn ${statusFilter === tab.key ? "btn-primary" : "btn-outline-primary"}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="d-flex flex-wrap gap-2">
              <select
                value={batchFilter}
                onChange={(e) => { setBatchFilter(e.target.value); setPage(1); }}
                className="form-select form-select-sm"
                style={{ width: 170 }}
              >
                <option value="">All Batches</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
              </select>
              <input
                type="search"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search student name / ID..."
                className="form-control form-control-sm"
                style={{ width: 220 }}
              />
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-bordered table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>#</th>
                  <th>Student</th>
                  <th>Course / Batch</th>
                  <th>Document</th>
                  <th>Dues</th>
                  <th>Eligibility Auto-Check</th>
                  <th>Status &amp; Notes</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">Loading...</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">No document requests found.</td></tr>
                ) : (
                  rows.map((r) => {
                    const el = r.eligibility;
                    return (
                      <tr key={r.id}>
                        <td>{r.id}</td>
                        <td>
                          <Link href={`/admin/students/${r.student_id}/view`} className="fw-semibold text-decoration-none">
                            #{r.student_id} {r.student?.sname || "-"}
                          </Link>
                          <div className="text-muted">{r.student?.phone || ""}</div>
                        </td>
                        <td>
                          {r.student?.students_courses?.name || "-"}
                          <div className="text-muted">{r.student?.students_batchs?.batchnum || ""}</div>
                        </td>
                        <td><span className="badge bg-info text-dark">{docLabel(r.doc_type)}</span></td>
                        <td className="text-nowrap">
                          {el ? (
                            <>
                              <div>Course: <strong className={el.course_due > 0 ? "text-danger" : "text-success"}>৳{el.course_due.toLocaleString("en-US")}</strong></div>
                              <div>Reg: <strong className={el.reg_due > 0 ? "text-danger" : "text-success"}>৳{el.reg_due.toLocaleString("en-US")}</strong></div>
                            </>
                          ) : "-"}
                        </td>
                        <td>
                          {el ? (
                            <div className="d-flex flex-column gap-1">
                              <div>
                                <span className={`badge me-1 ${el.course_complete ? "bg-success-subtle text-success border" : "bg-secondary-subtle text-secondary border"}`}>
                                  {el.course_complete ? "Course Complete ✓" : "Course Incomplete"}
                                </span>
                                <span className={`badge ${el.reg_fee_paid ? "bg-success-subtle text-success border" : "bg-danger-subtle text-danger border"}`}>
                                  {el.reg_fee_paid ? "Reg Paid ✓" : "Reg Unpaid"}
                                </span>
                              </div>
                              {el.eligible ? (
                                <span className="text-success fw-semibold">Eligible ✓</span>
                              ) : (
                                <div className="text-danger" style={{ fontSize: 11 }}>{el.reasons.join(" · ")}</div>
                              )}
                            </div>
                          ) : "-"}
                        </td>
                        <td>
                          <span className={`badge ${r.status === "approved" ? "bg-success" : r.status === "rejected" ? "bg-danger" : "bg-warning text-dark"}`}>
                            {r.status}
                          </span>
                          {r.note && <div className="text-muted mt-1">Student: {r.note}</div>}
                          {r.admin_note && <div className="text-dark mt-1">Admin: {r.admin_note}</div>}
                        </td>
                        <td className="text-center text-nowrap">
                          <Can perm="document-approve">
                            {r.status === "pending" ? (
                              <div className="btn-group btn-group-sm">
                                <button
                                  type="button"
                                  className="btn btn-success"
                                  onClick={() => { setModalReq({ row: r, action: "approve" }); setAdminNote(""); }}
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger"
                                  onClick={() => { setModalReq({ row: r, action: "reject" }); setAdminNote(""); }}
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-muted">Reviewed</span>
                            )}
                          </Can>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {meta.last_page > 1 && (
            <div className="d-flex justify-content-between align-items-center mt-3 small">
              <span className="text-muted">Page {meta.current_page} of {meta.last_page} ({meta.total} total)</span>
              <div className="btn-group btn-group-sm">
                <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
                <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Single Approve / Reject Modal */}
      {modalReq && (
        <div className="modal d-block" style={{ background: "rgba(15,23,42,0.5)" }} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">
                  {modalReq.action === "approve" ? "Approve Document Request" : "Reject Document Request"} #{modalReq.row.id}
                </h5>
                <button type="button" className="btn-close" onClick={() => setModalReq(null)} />
              </div>
              <div className="modal-body small">
                <p className="mb-2">
                  Student: <strong>#{modalReq.row.student_id} {modalReq.row.student?.sname}</strong> · Document: <strong>{docLabel(modalReq.row.doc_type)}</strong>
                </p>
                <label className="form-label fw-semibold">
                  {modalReq.action === "reject" ? "Rejection Reason (required — shown to student) *" : "Admin Note (optional)"}
                </label>
                <textarea
                  rows={3}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  className="form-control form-control-sm"
                  placeholder={modalReq.action === "reject" ? "Explain why this request was rejected..." : "Optional approval note..."}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setModalReq(null)} disabled={busy}>Cancel</button>
                <button
                  type="button"
                  className={`btn btn-sm ${modalReq.action === "approve" ? "btn-success" : "btn-danger"}`}
                  onClick={confirmReview}
                  disabled={busy}
                >
                  {busy ? "Saving..." : modalReq.action === "approve" ? "Confirm Approve" : "Confirm Reject"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Approve by Batch Modal */}
      {bulkOpen && (
        <div className="modal d-block" style={{ background: "rgba(15,23,42,0.5)" }} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Bulk Approve Documents for a Batch</h5>
                <button type="button" className="btn-close" onClick={() => setBulkOpen(false)} />
              </div>
              <form onSubmit={submitBulkApprove}>
                <div className="modal-body small d-flex flex-column gap-3">
                  <div>
                    <label className="form-label fw-semibold">Batch *</label>
                    <select required value={bulkBatchId} onChange={(e) => setBulkBatchId(e.target.value)} className="form-select form-select-sm">
                      <option value="">-- Select Batch --</option>
                      {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Document Type *</label>
                    <select value={bulkDocType} onChange={(e) => setBulkDocType(e.target.value as typeof bulkDocType)} className="form-select form-select-sm">
                      <option value="id_card">Student ID Card</option>
                      <option value="icbd_certificate">ICBD Certificate</option>
                      <option value="bteb_certificate">BTEB Certificate</option>
                    </select>
                  </div>
                  <div className="form-check">
                    <input id="bulk-elig" type="checkbox" className="form-check-input" checked={bulkOnlyEligible} onChange={(e) => setBulkOnlyEligible(e.target.checked)} />
                    <label htmlFor="bulk-elig" className="form-check-label">Only approve eligible students (recommended)</label>
                  </div>
                  <div className="form-check">
                    <input id="bulk-all-stu" type="checkbox" className="form-check-input" checked={bulkIncludeAll} onChange={(e) => setBulkIncludeAll(e.target.checked)} />
                    <label htmlFor="bulk-all-stu" className="form-check-label">Also directly approve eligible students in this batch without a pending request</label>
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Admin Note</label>
                    <input type="text" value={bulkNote} onChange={(e) => setBulkNote(e.target.value)} className="form-control form-control-sm" />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => setBulkOpen(false)} disabled={busy}>Cancel</button>
                  <button type="submit" className="btn btn-sm btn-success" disabled={busy}>
                    {busy ? "Approving..." : "Run Bulk Approve"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function AdminDocumentRequestsPage() {
  return (
    <AdminShell activeKey="document-requests">
      <DocumentRequestsInner />
    </AdminShell>
  );
}
