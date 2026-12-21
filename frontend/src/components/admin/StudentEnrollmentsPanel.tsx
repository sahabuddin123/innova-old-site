"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import PriceBreakdownCard from "@/components/admin/PriceBreakdownCard";

interface EnrollmentItem {
  id: number;
  student_id: number;
  batch_id: number;
  course_id: number;
  branch_id: number;
  enrollment_date?: string | null;
  course_fee: number;
  base_course_fee?: number | null;
  campaign_id?: number | null;
  coupon_id?: number | null;
  campaign_discount_amount?: number;
  coupon_discount_amount?: number;
  discount_source?: "none" | "campaign" | "coupon" | "manual_override";
  campaign?: { id: number; name: string; discount_type: string; discount_value: number } | null;
  coupon?: { id: number; code: string; discount_type: string; discount_value: number } | null;
  fee_override_reason?: string | null;
  discount: number;
  net_payable?: number;
  status: "active" | "completed" | "dropped" | "transferred";
  is_shared_class?: boolean;
  transferred_from_id?: number | null;
  transferred_from?: { id: number; batch?: { id: number; batchnum: string } | null } | null;
  completed_date?: string | null;
  notes?: string | null;
  batch?: { id: number; batchnum: string; totalseat?: number; status?: string } | null;
  course?: { id: number; name: string } | null;
  branch?: { id: number; bname: string } | null;
}

interface BatchOption {
  id: number;
  batchnum: string;
  course_id: number | null;
  course_name?: string | null;
  course_fee: number;
  branch_id: number;
  branch_name: string;
  status: string;
  active_seats: number;
  seat_capacity: number;
  seats_available: number;
  is_full: boolean;
  is_over_capacity: boolean;
}

export default function StudentEnrollmentsPanel({
  studentId,
  studentPhone,
  initialEnrollments,
  onChanged,
  openAddOnMount,
}: {
  studentId: string | number;
  studentPhone?: string | null;
  initialEnrollments?: EnrollmentItem[];
  onChanged: () => void;
  openAddOnMount?: boolean;
}) {
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Add Course / Enroll modal
  const [showAdd, setShowAdd] = useState(Boolean(openAddOnMount));
  const [addBatchId, setAddBatchId] = useState("");
  const [addFee, setAddFee] = useState("");
  const [addReason, setAddReason] = useState("");
  const [addDiscount, setAddDiscount] = useState("0");
  const [addCoupon, setAddCoupon] = useState("");
  const [addDate, setAddDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  // Transfer modal
  const [transferRow, setTransferRow] = useState<EnrollmentItem | null>(null);
  const [targetBatchId, setTargetBatchId] = useState("");
  const [transferNotes, setTransferNotes] = useState("");

  // Drop modal
  const [dropRow, setDropRow] = useState<EnrollmentItem | null>(null);
  const [dropReason, setDropReason] = useState("");

  const loadBatches = useCallback(() => {
    apiFetch<BatchOption[]>("/admin/enrollments/batches", { authRole: "admin" })
      .then((res) => setBatches(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  const enrollments = initialEnrollments || [];
  const selectedAddBatch = batches.find((b) => String(b.id) === addBatchId);
  const feeOverridden =
    selectedAddBatch &&
    addFee.trim() !== "" &&
    Math.abs(Number(addFee) - Number(selectedAddBatch.course_fee)) > 0.009;

  async function submitAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr("");
    setMsg("");
    try {
      await apiFetch("/admin/enrollments", {
        method: "POST",
        authRole: "admin",
        body: {
          student_id: Number(studentId),
          batch_id: Number(addBatchId),
          enrollment_date: addDate,
          course_fee: addFee.trim() !== "" ? Number(addFee) : undefined,
          fee_override_reason: addReason.trim() || undefined,
          discount: Number(addDiscount || 0),
          coupon_code: addCoupon.trim() || undefined,
        },
      });
      setMsg("Enrolled into new batch/course successfully.");
      setShowAdd(false);
      setAddBatchId("");
      setAddFee("");
      setAddReason("");
      setAddCoupon("");
      loadBatches();
      onChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to enroll student.");
    } finally {
      setSaving(false);
    }
  }

  async function submitTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!transferRow) return;
    setSaving(true);
    setErr("");
    setMsg("");
    try {
      await apiFetch(`/admin/enrollments/${transferRow.id}/transfer`, {
        method: "POST",
        authRole: "admin",
        body: { target_batch_id: Number(targetBatchId), notes: transferNotes.trim() || undefined },
      });
      setMsg(`Enrollment #${transferRow.id} transferred (history preserved).`);
      setTransferRow(null);
      setTargetBatchId("");
      setTransferNotes("");
      loadBatches();
      onChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Transfer failed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitDrop() {
    if (!dropRow) return;
    setSaving(true);
    setErr("");
    setMsg("");
    try {
      await apiFetch(`/admin/enrollments/${dropRow.id}/drop`, {
        method: "POST",
        authRole: "admin",
        body: { reason: dropReason.trim() || undefined },
      });
      setMsg(`Enrollment #${dropRow.id} dropped and seat freed.`);
      setDropRow(null);
      setDropReason("");
      loadBatches();
      onChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Drop failed.");
    } finally {
      setSaving(false);
    }
  }

  async function markComplete(row: EnrollmentItem) {
    setErr("");
    setMsg("");
    try {
      await apiFetch(`/admin/enrollments/${row.id}/complete`, {
        method: "POST",
        authRole: "admin",
        body: { completed_date: new Date().toISOString().slice(0, 10) },
      });
      setMsg(`Enrollment #${row.id} marked Completed.`);
      loadBatches();
      onChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to complete enrollment.");
    }
  }

  const badgeFor = (st: string) => {
    if (st === "active") return "bg-success";
    if (st === "completed") return "bg-primary";
    if (st === "transferred") return "bg-info text-dark";
    return "bg-secondary";
  };

  return (
    <div className="card shadow-sm mb-4" data-testid="student-enrollments-panel">
      <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 bg-light">
        <div>
          <span className="fw-bold small">Enrollments (Batch-First History)</span>
          <span className="badge bg-primary ms-2">{enrollments.length}</span>
        </div>
        <Can perm="enrollment-assign">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => { setErr(""); setShowAdd(true); }}
            data-testid="student-add-course-btn"
          >
            + Add Course / Batch
          </button>
        </Can>
      </div>
      <div className="card-body small">
        {msg && <div className="alert alert-success py-1 mb-2">{msg}</div>}
        {err && !showAdd && !transferRow && !dropRow && <div className="alert alert-danger py-1 mb-2">{err}</div>}
        <div className="table-responsive">
          <table className="table table-bordered table-sm align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>#</th>
                <th>Batch</th>
                <th>Course &amp; Branch</th>
                <th>Enrolled</th>
                <th className="text-end">Fee / Disc / Net</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {enrollments.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-muted py-3">No enrollments recorded.</td></tr>
              ) : enrollments.map((e) => (
                <tr key={e.id}>
                  <td>#{e.id}</td>
                  <td>
                    <Link href={`/admin/batchs/${e.batch_id}/view`} className="fw-semibold text-decoration-none">
                      {e.batch?.batchnum || `Batch #${e.batch_id}`}
                    </Link>
                    {e.is_shared_class && (
                      <div><span className="badge bg-warning text-dark" style={{ fontSize: 10 }}>Shared-Class</span></div>
                    )}
                    {e.transferred_from && (
                      <div className="text-muted" style={{ fontSize: 10 }}>
                        From: {e.transferred_from.batch?.batchnum || `#${e.transferred_from_id}`}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="fw-semibold">{e.course?.name || `Course #${e.course_id}`}</div>
                    <div className="text-muted">{e.branch?.bname || "-"}</div>
                  </td>
                  <td>
                    {e.enrollment_date || "-"}
                    {e.completed_date && <div className="text-muted" style={{ fontSize: 10 }}>Done: {e.completed_date}</div>}
                  </td>
                  <td className="text-end text-nowrap">
                    ৳{Number(e.base_course_fee ?? e.course_fee ?? 0).toLocaleString("en-US")}
                    {e.discount_source === "campaign" && Number(e.campaign_discount_amount || 0) > 0 ? (
                      <div>
                        <span className="badge bg-danger-subtle text-danger" style={{ fontSize: 10 }}>
                          Campaign: {e.campaign?.name || "Offer"} −৳{Number(e.campaign_discount_amount).toLocaleString("en-US")}
                        </span>
                      </div>
                    ) : e.discount_source === "coupon" && Number(e.coupon_discount_amount || 0) > 0 ? (
                      <div>
                        <span className="badge bg-primary-subtle text-primary" style={{ fontSize: 10 }}>
                          Coupon: {e.coupon?.code || "CODE"} −৳{Number(e.coupon_discount_amount).toLocaleString("en-US")}
                        </span>
                      </div>
                    ) : e.discount_source === "manual_override" ? (
                      <div>
                        <span className="badge bg-warning-subtle text-warning border border-warning-subtle" style={{ fontSize: 10 }}>
                          Manual Override{Number(e.discount || 0) > 0 ? ` (−${e.discount}%)` : ""}
                        </span>
                        {e.fee_override_reason && (
                          <div className="text-muted text-wrap" style={{ fontSize: 10, maxWidth: 190 }}>
                            {e.fee_override_reason}
                          </div>
                        )}
                      </div>
                    ) : Number(e.discount || 0) > 0 ? (
                      <span className="text-muted"> (−{e.discount}%)</span>
                    ) : null}
                    <div className="fw-semibold text-primary">
                      Net: ৳{Number(
                        e.net_payable ??
                          (e.discount_source === "campaign"
                            ? Math.max(0, Number(e.course_fee || 0) - Number(e.campaign_discount_amount || 0))
                            : e.discount_source === "coupon"
                            ? Math.max(0, Number(e.course_fee || 0) - Number(e.coupon_discount_amount || 0))
                            : Math.max(0, Number(e.course_fee || 0) - (Number(e.course_fee || 0) * Number(e.discount || 0)) / 100))
                      ).toLocaleString("en-US")}
                    </div>
                  </td>
                  <td>
                    <span className={`badge text-capitalize ${badgeFor(e.status)}`}>{e.status}</span>
                  </td>
                  <td className="text-end text-nowrap">
                    {e.status === "active" && (
                      <div className="btn-group btn-group-sm">
                        <Can perm="enrollment-transfer">
                          <button type="button" className="btn btn-outline-info py-0" onClick={() => { setErr(""); setTransferRow(e); setTargetBatchId(""); }}>
                            Transfer
                          </button>
                        </Can>
                        <Can anyOf={["enrollment-assign", "student-edit"]}>
                          <button type="button" className="btn btn-outline-success py-0" onClick={() => markComplete(e)}>
                            Complete
                          </button>
                        </Can>
                        <Can perm="enrollment-drop">
                          <button type="button" className="btn btn-outline-danger py-0" onClick={() => { setErr(""); setDropRow(e); setDropReason(""); }}>
                            Drop
                          </button>
                        </Can>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD COURSE / ENROLL MODAL */}
      {showAdd && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <form onSubmit={submitAdd} className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Add Course / Batch Enrollment</h5>
                <button type="button" className="btn-close" onClick={() => setShowAdd(false)} />
              </div>
              <div className="modal-body small d-flex flex-column gap-2">
                <div>
                  <label className="form-label fw-semibold mb-1">Select Batch (Full batches disabled) *</label>
                  <select
                    required
                    className="form-select form-select-sm"
                    value={addBatchId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAddBatchId(val);
                      const b = batches.find((x) => String(x.id) === val);
                      if (b) setAddFee(String(b.course_fee));
                    }}
                  >
                    <option value="">-- Choose Batch --</option>
                    {batches.map((b) => (
                      <option key={b.id} value={String(b.id)} disabled={b.is_full || !b.course_id}>
                        {b.batchnum} — {b.course_name || "No Course"} · {b.branch_name} [{b.active_seats}/{b.seat_capacity}{b.is_full ? " FULL" : ""}]
                      </option>
                    ))}
                  </select>
                </div>
                {selectedAddBatch && (
                  <>
                    <div className="border rounded p-2 bg-light">
                      <div><strong>Course (auto):</strong> {selectedAddBatch.course_name}</div>
                      <div><strong>Branch (auto):</strong> {selectedAddBatch.branch_name}</div>
                      <div><strong>Default Fee:</strong> ৳{selectedAddBatch.course_fee.toLocaleString("en-US")}</div>
                    </div>
                    {selectedAddBatch.course_id && (
                      <PriceBreakdownCard
                        courseId={selectedAddBatch.course_id}
                        batchId={selectedAddBatch.id}
                        branchId={selectedAddBatch.branch_id}
                        phone={studentPhone || undefined}
                        couponCode={addCoupon}
                        onCouponChange={setAddCoupon}
                        mode="admin"
                        compact
                      />
                    )}
                  </>
                )}
                <div className="row g-2">
                  <div className="col-4">
                    <label className="form-label fw-semibold mb-1">Course Fee (BDT)</label>
                    <input type="number" min={0} className="form-control form-control-sm" value={addFee} onChange={(e) => setAddFee(e.target.value)} />
                  </div>
                  <div className="col-4">
                    <label className="form-label fw-semibold mb-1">Discount (%)</label>
                    <input type="number" min={0} max={100} className="form-control form-control-sm" value={addDiscount} onChange={(e) => setAddDiscount(e.target.value)} />
                  </div>
                  <div className="col-4">
                    <label className="form-label fw-semibold mb-1">Enrollment Date</label>
                    <input type="date" className="form-control form-control-sm" value={addDate} onChange={(e) => setAddDate(e.target.value)} />
                  </div>
                </div>
                {feeOverridden && (
                  <div>
                    <label className="form-label fw-semibold text-danger mb-1">Fee Override Reason * (min 5 chars)</label>
                    <input required minLength={5} className="form-control form-control-sm" placeholder="e.g. Scholarship / returning student" value={addReason} onChange={(e) => setAddReason(e.target.value)} />
                  </div>
                )}
                {err && <div className="alert alert-danger py-2 mb-0">{err}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" disabled={saving} className="btn btn-sm btn-primary">{saving ? "Enrolling..." : "Enroll Student"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TRANSFER MODAL */}
      {transferRow && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <form onSubmit={submitTransfer} className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Transfer Enrollment #{transferRow.id}</h5>
                <button type="button" className="btn-close" onClick={() => setTransferRow(null)} />
              </div>
              <div className="modal-body small d-flex flex-column gap-2">
                <div>From: <strong>{transferRow.batch?.batchnum}</strong> ({transferRow.course?.name})</div>
                <div>
                  <label className="form-label fw-semibold mb-1">Target Batch (Full batches disabled) *</label>
                  <select required className="form-select form-select-sm" value={targetBatchId} onChange={(e) => setTargetBatchId(e.target.value)}>
                    <option value="">-- Choose Target Batch --</option>
                    {batches.filter((b) => b.id !== transferRow.batch_id).map((b) => (
                      <option key={b.id} value={String(b.id)} disabled={b.is_full || !b.course_id}>
                        {b.batchnum} — {b.course_name || "No Course — Disabled"} [{b.active_seats}/{b.seat_capacity}{b.is_full ? " FULL" : !b.course_id ? " NO COURSE" : ""}]
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label fw-semibold mb-1">Transfer Notes (optional)</label>
                  <input className="form-control form-control-sm" value={transferNotes} onChange={(e) => setTransferNotes(e.target.value)} placeholder="e.g. Shift timing change" />
                </div>
                {err && <div className="alert alert-danger py-2 mb-0">{err}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setTransferRow(null)}>Cancel</button>
                <button type="submit" disabled={saving} className="btn btn-sm btn-info text-white">{saving ? "Transferring..." : "Confirm Transfer"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DROP MODAL */}
      {dropRow && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold text-danger">Drop Enrollment #{dropRow.id}</h5>
                <button type="button" className="btn-close" onClick={() => setDropRow(null)} />
              </div>
              <div className="modal-body small">
                <p className="mb-2">Drop <strong>{dropRow.course?.name}</strong> in batch <strong>{dropRow.batch?.batchnum}</strong>? This frees 1 seat immediately.</p>
                <label className="form-label fw-semibold mb-1">Reason (optional)</label>
                <input className="form-control form-control-sm" value={dropReason} onChange={(e) => setDropReason(e.target.value)} />
                {err && <div className="alert alert-danger py-2 mt-2 mb-0">{err}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setDropRow(null)}>Cancel</button>
                <button type="button" disabled={saving} className="btn btn-sm btn-danger" onClick={submitDrop}>{saving ? "Dropping..." : "Confirm Drop"}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
