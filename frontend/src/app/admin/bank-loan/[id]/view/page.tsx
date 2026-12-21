"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface LoanInstallmentItem {
  sl: number;
  id: number;
  billing_month: string | null;
  due_date: string | null;
  payment_date: string | null;
  emi_amount: number;
  savings_amount: number;
  payment_method: string | null;
  display_status: string;
  display_label: string;
  days_overdue: number;
  can_approve: boolean;
  can_reject: boolean;
  can_mark_paid: boolean;
  can_revert: boolean;
  paid_at: string | null;
  linked_expense_id: number | null;
  rejected_reason: string | null;
  remarks: string | null;
}

interface LoanDetail {
  id: number;
  bank_name: string;
  shareholder_name: string;
  shareholder_phone: string | null;
  branch_name: string;
  loan_amount: number;
  interest_rate: number;
  interest_method: string;
  loan_term_months: number;
  emi_amount: number;
  loan_date: string | null;
  maturity_date: string | null;
  total_payable: number;
  total_paid: number;
  outstanding: number;
  initial_savings: number;
  emi_savings: number;
  total_savings: number;
  paid_count: number;
  overdue_count: number;
  pending_approval_count: number;
  computed_status: string;
  expense_category_name: string;
  remarks: string | null;
  installments: LoanInstallmentItem[];
}

function fmtTaka(v: number) {
  return `৳${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function fmtDate(val?: string | null) {
  if (!val) return "-";
  const d = new Date(`${val.slice(0, 10)}T00:00:00+06:00`);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

function todayIso() {
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export default function BankLoanViewPage() {
  const params = useParams<{ id: string }>();
  const [loan, setLoan] = useState<LoanDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  // Mark Paid modal
  const [payTarget, setPayTarget] = useState<LoanInstallmentItem | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(todayIso());
  const [payMethod, setPayMethod] = useState("Cash");
  const [payRemarks, setPayRemarks] = useState("");

  // Reject modal
  const [rejectTarget, setRejectTarget] = useState<LoanInstallmentItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // Revert modal
  const [revertTarget, setRevertTarget] = useState<LoanInstallmentItem | null>(null);

  const loadLoan = useCallback(() => {
    setLoading(true);
    apiFetch<LoanDetail>(`/admin/bank-loans/${params.id}`, { authRole: "admin" })
      .then((res) => setLoan(res.data || null))
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load loan."))
      .finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    loadLoan();
  }, [loadLoan]);

  async function handleApprove(emi: LoanInstallmentItem) {
    setBusyId(emi.id);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch(`/admin/emi-installments/${emi.id}/approve`, { method: "POST", authRole: "admin" });
      setMsg(res.message || "Installment approved.");
      loadLoan();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Approve failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmReject() {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch(`/admin/emi-installments/${rejectTarget.id}/reject`, {
        method: "POST",
        authRole: "admin",
        body: { rejected_reason: rejectReason.trim() },
      });
      setMsg(res.message || "Installment rejected.");
      setRejectTarget(null);
      setRejectReason("");
      loadLoan();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Reject failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmMarkPaid() {
    if (!payTarget) return;
    setBusyId(payTarget.id);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch(`/admin/emi-installments/${payTarget.id}/mark-paid`, {
        method: "POST",
        authRole: "admin",
        body: {
          emi_amount: Number(payAmount),
          payment_date: payDate,
          payment_method: payMethod,
          remarks: payRemarks.trim() || undefined,
        },
      });
      setMsg(res.message || "Installment marked Paid.");
      setPayTarget(null);
      loadLoan();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Mark Paid failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRevert() {
    if (!revertTarget) return;
    setBusyId(revertTarget.id);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch(`/admin/emi-installments/${revertTarget.id}/revert-pending`, {
        method: "POST",
        authRole: "admin",
      });
      setMsg(res.message || "Reverted to Approved (Pending).");
      setRevertTarget(null);
      loadLoan();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Revert failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AdminShell activeKey="bank-loans">
      <div className="d-sm-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          Bank Loan #{params.id}{loan ? ` — ${loan.bank_name}` : ""}
        </h1>
        <div className="d-flex flex-wrap gap-2">
          <Link href={`/admin/bank-loan/${params.id}/statement`} className="btn btn-sm btn-dark">
            <FaIcon name="printer" className="me-1" />Loan Statement
          </Link>
          <Can perm="emi-installment-create">
            <Link href={`/admin/emi-installment/create?loan_id=${params.id}`} className="btn btn-sm btn-success">
              <FaIcon name="plus" className="me-1" />Add Installment
            </Link>
          </Can>
          <Can perm="bank-loan-edit">
            <Link href={`/admin/bank-loan/${params.id}/edit`} className="btn btn-sm btn-primary">Edit Loan</Link>
          </Can>
          <Link href="/admin/bank-loan" className="btn btn-sm btn-secondary">Back</Link>
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      {loading || !loan ? (
        <div className="card shadow-sm"><div className="card-body text-center py-4 text-muted small">Loading...</div></div>
      ) : (
        <>
          <div className="row g-3 mb-4">
            <div className="col-6 col-md-2"><div className="card shadow-sm h-100"><div className="card-body py-2 px-3"><div className="small text-muted">Principal</div><div className="fw-bold">{fmtTaka(loan.loan_amount)}</div></div></div></div>
            <div className="col-6 col-md-2"><div className="card shadow-sm h-100"><div className="card-body py-2 px-3"><div className="small text-muted">Total Payable</div><div className="fw-bold text-primary">{fmtTaka(loan.total_payable)}</div></div></div></div>
            <div className="col-6 col-md-2"><div className="card shadow-sm h-100"><div className="card-body py-2 px-3"><div className="small text-muted">Total Paid</div><div className="fw-bold text-success">{fmtTaka(loan.total_paid)}</div></div></div></div>
            <div className="col-6 col-md-2"><div className="card shadow-sm h-100"><div className="card-body py-2 px-3"><div className="small text-muted">Outstanding</div><div className="fw-bold text-danger">{fmtTaka(loan.outstanding)}</div></div></div></div>
            <div className="col-6 col-md-2"><div className="card shadow-sm h-100"><div className="card-body py-2 px-3"><div className="small text-muted">Total Savings</div><div className="fw-bold">{fmtTaka(loan.total_savings)}</div></div></div></div>
            <div className="col-6 col-md-2"><div className="card shadow-sm h-100"><div className="card-body py-2 px-3"><div className="small text-muted">Status</div><div className="mt-1"><span className={`badge ${loan.computed_status === "settled" ? "bg-success" : loan.computed_status === "overdue" ? "bg-danger" : "bg-primary"} text-capitalize`}>{loan.computed_status}</span></div></div></div></div>
          </div>

          <div className="card shadow-sm mb-4">
            <div className="card-header fw-bold small">Loan Details</div>
            <div className="card-body row g-2 small">
              <div className="col-md-3"><span className="text-muted">Bank / NGO:</span> <strong>{loan.bank_name}</strong></div>
              <div className="col-md-3"><span className="text-muted">Shareholder:</span> <strong>{loan.shareholder_name}</strong></div>
              <div className="col-md-3"><span className="text-muted">Branch:</span> <strong>{loan.branch_name}</strong></div>
              <div className="col-md-3"><span className="text-muted">Linked Expense Cat:</span> <strong>{loan.expense_category_name}</strong></div>
              <div className="col-md-3"><span className="text-muted">Interest:</span> <strong>{loan.interest_rate}% ({loan.interest_method})</strong></div>
              <div className="col-md-3"><span className="text-muted">Monthly EMI:</span> <strong>{fmtTaka(loan.emi_amount)} × {loan.loan_term_months}m</strong></div>
              <div className="col-md-3"><span className="text-muted">Start Date:</span> <strong>{fmtDate(loan.loan_date)}</strong></div>
              <div className="col-md-3"><span className="text-muted">Maturity Date:</span> <strong>{fmtDate(loan.maturity_date)}</strong></div>
            </div>
          </div>

          <div className="card shadow-sm">
            <div className="card-header fw-bold small">Installment Schedule ({loan.installments.length})</div>
            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Month</th>
                    <th>Due Date</th>
                    <th className="text-end">EMI Amount</th>
                    <th className="text-end">Savings</th>
                    <th>Status</th>
                    <th>Paid Date / Method</th>
                    <th className="text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loan.installments.map((e) => (
                    <tr key={e.id} className={e.display_status === "overdue" ? "table-danger" : e.display_status === "pending_approval" ? "table-warning" : ""}>
                      <td>{e.sl}</td>
                      <td className="font-monospace">{e.billing_month || "-"}</td>
                      <td>
                        {fmtDate(e.due_date)}
                        {e.days_overdue > 0 && <span className="badge bg-danger ms-1">{e.days_overdue}d overdue</span>}
                      </td>
                      <td className="text-end fw-semibold">{fmtTaka(e.emi_amount)}</td>
                      <td className="text-end">{fmtTaka(e.savings_amount)}</td>
                      <td>
                        <span className={`badge ${
                          e.display_status === "paid" ? "bg-success"
                          : e.display_status === "overdue" ? "bg-danger"
                          : e.display_status === "pending_approval" ? "bg-warning text-dark"
                          : e.display_status === "rejected" ? "bg-secondary"
                          : "bg-info text-dark"
                        }`}>
                          {e.display_label}
                        </span>
                        {e.rejected_reason && <div className="text-danger" style={{ fontSize: 11 }}>{e.rejected_reason}</div>}
                      </td>
                      <td>
                        {e.display_status === "paid" ? (
                          <div>
                            {fmtDate(e.payment_date)} · {e.payment_method || "Cash"}
                            {e.linked_expense_id && <span className="badge bg-light text-dark border ms-1">Exp #{e.linked_expense_id}</span>}
                          </div>
                        ) : "-"}
                      </td>
                      <td className="text-center text-nowrap">
                        <div className="btn-group btn-group-sm">
                          {e.can_approve && (
                            <Can perm="installment-approve">
                              <button type="button" disabled={busyId === e.id} onClick={() => handleApprove(e)} className="btn btn-success">Approve</button>
                              <button type="button" disabled={busyId === e.id} onClick={() => { setRejectTarget(e); setRejectReason(""); }} className="btn btn-outline-danger">Reject</button>
                            </Can>
                          )}
                          {e.can_mark_paid && (
                            <Can perm="installment-pay">
                              <button
                                type="button"
                                disabled={busyId === e.id}
                                onClick={() => {
                                  setPayTarget(e);
                                  setPayAmount(String(e.emi_amount));
                                  setPayDate(todayIso());
                                  setPayMethod("Cash");
                                  setPayRemarks(e.remarks || "");
                                }}
                                className="btn btn-primary"
                              >
                                Mark Paid
                              </button>
                            </Can>
                          )}
                          {e.can_revert && (
                            <Can anyOf={["installment-pay", "emi-installment-edit"]}>
                              <button type="button" disabled={busyId === e.id} onClick={() => setRevertTarget(e)} className="btn btn-outline-warning text-dark">Revert</button>
                            </Can>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* MARK PAID MODAL */}
      {payTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Mark Installment #{payTarget.id} Paid</h5>
                <button type="button" className="btn-close" onClick={() => setPayTarget(null)} />
              </div>
              <div className="modal-body small d-flex flex-column gap-2">
                <div>
                  <label className="form-label fw-semibold mb-1">Paid Amount (৳) *</label>
                  <input type="number" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="form-control form-control-sm" />
                </div>
                <div>
                  <label className="form-label fw-semibold mb-1">Payment Date *</label>
                  <input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} className="form-control form-control-sm" />
                </div>
                <div>
                  <label className="form-label fw-semibold mb-1">Payment Method *</label>
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="form-select form-select-sm">
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="form-label fw-semibold mb-1">Remarks</label>
                  <input type="text" value={payRemarks} onChange={(e) => setPayRemarks(e.target.value)} className="form-control form-control-sm" />
                </div>
                <div className="alert alert-info py-2 px-2 mb-0" style={{ fontSize: 11 }}>
                  This will automatically post a linked Expense under <strong>{loan?.expense_category_name}</strong>.
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setPayTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-success" disabled={busyId === payTarget.id} onClick={confirmMarkPaid}>Confirm Paid</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REJECT MODAL */}
      {rejectTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Reject Installment #{rejectTarget.id}</h5>
                <button type="button" className="btn-close" onClick={() => setRejectTarget(null)} />
              </div>
              <div className="modal-body small">
                <label className="form-label fw-semibold">Rejection Reason *</label>
                <textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Why is this generated installment rejected?" className="form-control form-control-sm" />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setRejectTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" disabled={rejectReason.trim().length < 3} onClick={confirmReject}>Confirm Reject</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REVERT MODAL */}
      {revertTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Revert Installment #{revertTarget.id} to Pending</h5>
                <button type="button" className="btn-close" onClick={() => setRevertTarget(null)} />
              </div>
              <div className="modal-body small">
                This will revert installment <strong>#{revertTarget.id}</strong> back to Approved (Pending Payment), clear <code>paid_at</code>, and remove any linked Expense record ({revertTarget.linked_expense_id ? `Expense #${revertTarget.linked_expense_id}` : "none"}).
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setRevertTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-warning text-dark" onClick={confirmRevert}>Confirm Revert</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
