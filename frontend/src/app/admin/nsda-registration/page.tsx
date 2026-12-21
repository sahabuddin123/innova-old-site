"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { FaIcon } from "@/components/admin/FaIcon";
import { apiFetch } from "@/lib/api";

interface NsdaRegRow {
  id: number;
  student_id: number;
  course_id?: number | null;
  batch_id?: number | null;
  trainee_name_en: string;
  trainee_name_bn: string;
  contact_number: string;
  identification_no?: string | null;
  enrollment_date: string;
  status: number;
  status_label: string;
  level?: string | null;
  reg_fee?: number | null;
  reg_paid?: number;
  reg_due?: number;
  default_fee?: number;
  is_free?: boolean;
  fee_override_reason?: string | null;
  rejection_reason?: string | null;
  assessment_result?: string | null;
  assessor_name?: string | null;
  assessment_date?: string | null;
  can_make_certificate?: boolean;
  student?: { id: number; sname: string; phone?: string | null } | null;
  course?: { id: number; name: string } | null;
  batch?: { id: number; batchnum: string } | null;
  certificate?: { id: number; certificate_no?: string | null; is_active: number } | null;
}

interface StatusCounts {
  all: number;
  pending: number;
  approved: number;
  rejected: number;
}

export default function NsdaRegistrationListPage() {
  const [rows, setRows] = useState<NsdaRegRow[]>([]);
  const [counts, setCounts] = useState<StatusCounts>({ all: 0, pending: 0, approved: 0, rejected: 0 });
  const [defaultFee, setDefaultFee] = useState(3500);
  const [tab, setTab] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Approve modal
  const [approveRow, setApproveRow] = useState<NsdaRegRow | null>(null);
  const [approveFee, setApproveFee] = useState("3500");
  const [feeReason, setFeeReason] = useState("");
  const [modalErr, setModalErr] = useState("");
  const [saving, setSaving] = useState(false);

  // Reject modal
  const [rejectRow, setRejectRow] = useState<NsdaRegRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // Delete modal
  const [deleteRow, setDeleteRow] = useState<NsdaRegRow | null>(null);

  const loadData = useCallback(() => {
    setLoading(true);
    setErr("");
    const qs = new URLSearchParams({ per_page: "25", page: String(page) });
    if (tab !== "all") qs.set("status", tab);
    if (search.trim()) qs.set("search", search.trim());

    apiFetch<NsdaRegRow[]>(`/admin/nsda-registrations?${qs.toString()}`, { authRole: "admin" })
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
        const m = (res.meta || {}) as Record<string, unknown>;
        if (m.status_counts) setCounts(m.status_counts as StatusCounts);
        if (m.nsda_reg_fee_default != null) setDefaultFee(Number(m.nsda_reg_fee_default));
        setMeta({
          current_page: Number(m.current_page ?? 1),
          last_page: Number(m.last_page ?? 1),
          total: Number(m.total ?? 0),
        });
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load NSDA registrations."))
      .finally(() => setLoading(false));
  }, [page, tab, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function submitApprove() {
    if (!approveRow) return;
    setModalErr("");
    setSaving(true);
    try {
      await apiFetch(`/admin/nsda-registrations/${approveRow.id}/approve`, {
        method: "POST",
        authRole: "admin",
        body: {
          reg_fee: approveFee.trim() === "" ? defaultFee : Number(approveFee),
          fee_override_reason: feeReason.trim(),
        },
      });
      setMsg(`NSDA Registration #${approveRow.id} approved.`);
      setApproveRow(null);
      setFeeReason("");
      loadData();
    } catch (e) {
      setModalErr(e instanceof Error ? e.message : "Approval failed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitReject() {
    if (!rejectRow) return;
    setModalErr("");
    setSaving(true);
    try {
      await apiFetch(`/admin/nsda-registrations/${rejectRow.id}/reject`, {
        method: "POST",
        authRole: "admin",
        body: { rejection_reason: rejectReason.trim() },
      });
      setMsg(`NSDA Registration #${rejectRow.id} rejected.`);
      setRejectRow(null);
      setRejectReason("");
      loadData();
    } catch (e) {
      setModalErr(e instanceof Error ? e.message : "Reject failed.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteRow) return;
    setSaving(true);
    try {
      await apiFetch(`/admin/nsda-registrations/${deleteRow.id}`, { method: "DELETE", authRole: "admin" });
      setMsg(`NSDA Registration #${deleteRow.id} deleted.`);
      setDeleteRow(null);
      loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed.");
    } finally {
      setSaving(false);
    }
  }

  const feeChanged = approveFee.trim() !== "" && Number(approveFee) !== defaultFee;

  return (
    <AdminShell activeKey="nsda-registrations">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="p14-page-title">
            <FaIcon name="identification-card" />
            <span>NSDA Registrations</span>
          </h1>
          <p className="p14-template-subtitle mb-0">Default fee: ৳{defaultFee.toLocaleString("en-US")} (configurable in Settings)</p>
        </div>
        <div className="d-flex gap-2">
          <Link href="/admin/nsda-certificate" className="btn btn-outline-secondary">NSDA Certificates</Link>
          <Can perm="nsda-registration-create">
            <Link href="/admin/nsda-registration/create" className="btn btn-primary">+ New NSDA Registration</Link>
          </Can>
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      <div className="card border-0 shadow-sm mb-3">
        <div className="card-body pb-2">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div className="btn-group btn-group-sm">
              {([
                ["all", `All (${counts.all})`],
                ["pending", `Pending (${counts.pending})`],
                ["approved", `Approved (${counts.approved})`],
                ["rejected", `Rejected (${counts.rejected})`],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => { setTab(key); setPage(1); }}
                  className={`btn ${tab === key ? "btn-primary" : "btn-outline-secondary"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="d-flex gap-2">
              <input
                type="search"
                className="form-control form-control-sm"
                style={{ minWidth: 260 }}
                placeholder="Search name, phone, NID, course, batch..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
              {search && (
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setSearch("")}>Reset</button>
              )}
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>#</th>
                  <th>Student</th>
                  <th>Course / Level</th>
                  <th>Batch</th>
                  <th>Enrollment</th>
                  <th className="text-end">Fee (Assigned / Paid / Due)</th>
                  <th>Status / Result</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">Loading...</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">No NSDA registrations found.</td></tr>
                ) : rows.map((r, idx) => (
                  <tr key={r.id}>
                    <td>{(meta.current_page - 1) * 25 + idx + 1}</td>
                    <td>
                      <div className="fw-semibold">{r.trainee_name_en}</div>
                      <div className="text-muted">#{r.student_id} · {r.contact_number}</div>
                    </td>
                    <td>
                      <div>{r.course?.name || "-"}</div>
                      {r.level && <span className="badge bg-info text-dark">{r.level}</span>}
                    </td>
                    <td>{r.batch?.batchnum || "-"}</td>
                    <td>{r.enrollment_date || "-"}</td>
                    <td className="text-end text-nowrap">
                      {r.reg_fee == null ? (
                        <span className="text-muted">Pending (Default ৳{defaultFee.toLocaleString("en-US")})</span>
                      ) : r.reg_fee <= 0 ? (
                        <span className="badge bg-success">Free (৳0)</span>
                      ) : (
                        <div>
                          <span className="fw-semibold">৳{Number(r.reg_fee).toLocaleString("en-US")}</span>
                          <div className="text-muted">
                            Paid: ৳{Number(r.reg_paid ?? 0).toLocaleString("en-US")} ·{" "}
                            <span className={Number(r.reg_due ?? 0) > 0 ? "text-danger fw-semibold" : "text-success"}>
                              Due: ৳{Number(r.reg_due ?? 0).toLocaleString("en-US")}
                            </span>
                          </div>
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${r.status === 1 ? "bg-success" : r.status === 3 ? "bg-danger" : "bg-warning text-dark"}`}>
                        {r.status_label}
                      </span>
                      {r.assessment_result && (
                        <div className="mt-1">
                          <span className={`badge ${r.assessment_result === "competent" ? "bg-primary" : "bg-secondary"}`}>
                            {r.assessment_result === "competent" ? "Competent" : "Not Yet Competent"}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="text-end text-nowrap">
                      <div className="btn-group btn-group-sm">
                        <Link href={`/admin/nsda-registration/${r.id}/view`} className="btn btn-outline-primary">View</Link>
                        <Can perm="nsda-registration-approve">
                          {r.status !== 1 && (
                            <button
                              type="button"
                              className="btn btn-outline-success"
                              onClick={() => {
                                setModalErr("");
                                setApproveRow(r);
                                setApproveFee(r.reg_fee != null ? String(r.reg_fee) : String(defaultFee));
                                setFeeReason(r.fee_override_reason || "");
                              }}
                            >
                              Approve
                            </button>
                          )}
                          {r.status !== 3 && (
                            <button
                              type="button"
                              className="btn btn-outline-warning"
                              onClick={() => { setModalErr(""); setRejectRow(r); setRejectReason(""); }}
                            >
                              Reject
                            </button>
                          )}
                        </Can>
                        <Can perm="nsda-registration-edit">
                          <Link href={`/admin/nsda-registration/${r.id}/edit`} className="btn btn-outline-secondary">Edit</Link>
                        </Can>
                        <Can perm="nsda-registration-delete">
                          <button type="button" className="btn btn-outline-danger" onClick={() => setDeleteRow(r)}>Delete</button>
                        </Can>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meta.last_page > 1 && (
            <div className="d-flex justify-content-between align-items-center mt-3 small">
              <span className="text-muted">Page {meta.current_page} of {meta.last_page} ({meta.total} total)</span>
              <div className="btn-group btn-group-sm">
                <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Approve Modal (sets fee default 3500, editable incl. Free 0) */}
      {approveRow && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-semibold">Approve NSDA Registration #{approveRow.id}</h5>
                <button type="button" className="btn-close" disabled={saving} onClick={() => setApproveRow(null)} />
              </div>
              <div className="modal-body small">
                <p className="mb-2">Trainee: <strong>{approveRow.trainee_name_en}</strong> · Course: <strong>{approveRow.course?.name || "-"}</strong></p>
                <label className="form-label fw-semibold">Assigned Registration Fee (BDT) *</label>
                <div className="input-group input-group-sm mb-2">
                  <input type="number" min={0} className="form-control" value={approveFee} onChange={(e) => setApproveFee(e.target.value)} />
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setApproveFee(String(defaultFee))}>Default (৳{defaultFee})</button>
                  <button type="button" className="btn btn-outline-success" onClick={() => setApproveFee("0")}>Free (৳0)</button>
                </div>
                <div className="form-text mb-2">Any amount allowed (e.g. 2,000 / 2,500 / 3,000 / 1,800) or Free (0).</div>

                <label className="form-label fw-semibold">
                  Reason {feeChanged ? "*" : "(optional)"}
                </label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Required when fee differs from default or is Free (min 5 chars)"
                  value={feeReason}
                  onChange={(e) => setFeeReason(e.target.value)}
                />
                {modalErr && <div className="alert alert-danger py-2 mt-2 mb-0">{modalErr}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={saving} onClick={() => setApproveRow(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-success" disabled={saving} onClick={submitApprove}>
                  {saving ? "Approving..." : "Approve Registration"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectRow && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-semibold">Reject NSDA Registration #{rejectRow.id}</h5>
                <button type="button" className="btn-close" disabled={saving} onClick={() => setRejectRow(null)} />
              </div>
              <div className="modal-body small">
                <label className="form-label fw-semibold">Rejection Reason * (min 5 chars)</label>
                <textarea rows={3} className="form-control form-control-sm" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Explain why the registration is rejected..." />
                {modalErr && <div className="alert alert-danger py-2 mt-2 mb-0">{modalErr}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={saving} onClick={() => setRejectRow(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" disabled={saving} onClick={submitReject}>
                  {saving ? "Rejecting..." : "Confirm Reject"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteRow && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-semibold">Confirm Delete</h5>
                <button type="button" className="btn-close" disabled={saving} onClick={() => setDeleteRow(null)} />
              </div>
              <div className="modal-body small">Delete NSDA Registration <strong>#{deleteRow.id}</strong> ({deleteRow.trainee_name_en})?</div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={saving} onClick={() => setDeleteRow(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" disabled={saving} onClick={confirmDelete}>Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
