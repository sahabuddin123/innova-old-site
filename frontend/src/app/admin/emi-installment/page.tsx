"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface EmiRow {
  id: number;
  bank_loan_id: number;
  bank_name: string;
  loan_label: string;
  shareholder_name: string;
  billing_month: string | null;
  due_date: string | null;
  payment_date: string | null;
  emi_amount: number;
  savings_amount: number;
  payment_method: string | null;
  status: string;
  approval_status: string;
  is_auto_generated: boolean;
  display_status: "pending_approval" | "approved" | "overdue" | "paid" | "void" | "rejected";
  display_label: string;
  days_overdue: number;
  can_approve: boolean;
  can_reject: boolean;
  can_mark_paid: boolean;
  can_revert: boolean;
  paid_at: string | null;
  approved_by_name: string | null;
  paid_by_name: string | null;
  rejected_reason: string | null;
  linked_expense_id: number | null;
  remarks: string | null;
}

interface LoanOpt {
  id: number;
  label: string;
}

function fmtTaka(v: number): string {
  return `৳${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(`${val.slice(0, 10)}T00:00:00+06:00`);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

function todayIso(): string {
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function EmiListInner() {
  const sp = useSearchParams();
  const initStatus = sp.get("overdue") === "1"
    ? "overdue"
    : sp.get("display_status") || sp.get("approval_status") || "";

  const [rows, setRows] = useState<EmiRow[]>([]);
  const [counts, setCounts] = useState({ all: 0, pending_approval: 0, approved: 0, overdue: 0, paid: 0, void: 0, rejected: 0 });
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0, from: 0, to: 0 });
  const [loanOpts, setLoanOpts] = useState<LoanOpt[]>([]);

  const [statusTab, setStatusTab] = useState(initStatus);
  const [loanFilter, setLoanFilter] = useState(sp.get("bank_loan_id") || "");
  const [monthFilter, setMonthFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  // Modals
  const [showGenModal, setShowGenModal] = useState(false);
  const [genMonth, setGenMonth] = useState(todayIso().slice(0, 7));
  const [genForce, setGenForce] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [payTarget, setPayTarget] = useState<EmiRow | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [paySavings, setPaySavings] = useState("0");
  const [payDate, setPayDate] = useState(todayIso());
  const [payMethod, setPayMethod] = useState("Cash");
  const [payRemarks, setPayRemarks] = useState("");

  const [rejectTarget, setRejectTarget] = useState<EmiRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [revertTarget, setRevertTarget] = useState<EmiRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EmiRow | null>(null);

  useEffect(() => {
    apiFetch<LoanOpt[]>("/admin/emi-installments/loan-options", { authRole: "admin" })
      .then((r) => setLoanOpts(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  const loadList = useCallback(() => {
    setLoading(true);
    setErr("");
    const qs = new URLSearchParams({ page: String(page), per_page: "20" });
    if (statusTab) qs.set("display_status", statusTab);
    if (loanFilter) qs.set("bank_loan_id", loanFilter);
    if (monthFilter) qs.set("billing_month", monthFilter);
    if (search.trim()) qs.set("search", search.trim());

    apiFetch<EmiRow[]>(`/admin/emi-installments?${qs.toString()}`, { authRole: "admin" })
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
        const m = (res.meta || {}) as Record<string, unknown>;
        setMeta({
          current_page: Number(m.current_page ?? 1),
          last_page: Number(m.last_page ?? 1),
          per_page: Number(m.per_page ?? 20),
          total: Number(m.total ?? 0),
          from: Number(m.from ?? 0),
          to: Number(m.to ?? 0),
        });
        if (m.counts && typeof m.counts === "object") {
          setCounts(m.counts as typeof counts);
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load installments."))
      .finally(() => setLoading(false));
  }, [page, statusTab, loanFilter, monthFilter, search]);

  useEffect(() => {
    const t = setTimeout(loadList, 180);
    return () => clearTimeout(t);
  }, [loadList]);

  async function handleGenerateNow() {
    setGenerating(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/admin/emi-installments/generate", {
        method: "POST",
        authRole: "admin",
        body: { billing_month: genMonth, force: genForce, ...(loanFilter ? { bank_loan_id: Number(loanFilter) } : {}) },
      });
      setMsg(res.message || "Generator completed.");
      setShowGenModal(false);
      loadList();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to generate installments.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleApprove(row: EmiRow) {
    setBusyId(row.id);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch(`/admin/emi-installments/${row.id}/approve`, { method: "POST", authRole: "admin" });
      setMsg(res.message || "Installment approved.");
      loadList();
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
      loadList();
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
          savings_amount: Number(paySavings) || 0,
          payment_date: payDate,
          payment_method: payMethod,
          remarks: payRemarks.trim() || undefined,
        },
      });
      setMsg(res.message || "Installment marked Paid.");
      setPayTarget(null);
      loadList();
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
      setMsg(res.message || "Installment reverted to Pending.");
      setRevertTarget(null);
      loadList();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Revert failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setMsg("");
    setErr("");
    try {
      await apiFetch(`/admin/emi-installments/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMsg(`Deleted installment #${deleteTarget.id}.`);
      setDeleteTarget(null);
      loadList();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="min-w-0">
          <h1 className="p14-page-title">
            <FaIcon name="receipt" />
            <span>EMI Installments</span>
          </h1>
          <p className="p14-template-subtitle mb-0">
            Workflow: Auto-Generate (Pending Approval) → Approve (Due) → Mark Paid (posts linked Expense) → Auto-Settle Loan.
          </p>
        </div>
        <div className="d-flex flex-nowrap gap-2 flex-shrink-0">
          <Link href="/admin/bank-loan" className="btn btn-outline-secondary">All Loans</Link>
          <Can perm="installment-generate">
            <button type="button" className="btn btn-outline-secondary" onClick={() => setShowGenModal(true)} data-testid="emi-generate-now-btn">
              <FaIcon name="arrows-clockwise" />Generate Now
            </button>
          </Can>
          <Can perm="emi-installment-create">
            <Link href="/admin/emi-installment/create" className="btn btn-primary" data-testid="emi-add-manual-btn">
              <FaIcon name="plus" />Add Installment
            </Link>
          </Can>
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small" data-testid="emi-success-alert">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small" data-testid="emi-error-alert">{err}</div>}

      {/* Status Filter Tabs with Counts */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        {[
          { k: "", l: "All", c: counts.all, cls: "btn-outline-dark" },
          { k: "pending_approval", l: "Pending Approval", c: counts.pending_approval, cls: "btn-outline-secondary border-warning text-dark bg-warning-subtle" },
          { k: "approved", l: "Approved (Due)", c: counts.approved, cls: "btn-outline-info text-dark" },
          { k: "overdue", l: "Overdue", c: counts.overdue, cls: "btn-outline-danger" },
          { k: "paid", l: "Paid", c: counts.paid, cls: "btn-outline-success" },
          { k: "void", l: "Void / Adjusted", c: counts.void, cls: "btn-outline-secondary" },
          { k: "rejected", l: "Rejected", c: counts.rejected, cls: "btn-outline-secondary" },
        ].map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => { setStatusTab(t.k); setPage(1); }}
            className={`btn btn-sm ${statusTab === t.k ? "btn-primary" : t.cls}`}
            data-testid={`emi-tab-${t.k || "all"}`}
          >
            {t.l} <span className="badge bg-light text-dark ms-1">{t.c}</span>
          </button>
        ))}
      </div>

      <div className="card shadow-sm">
        <div className="card-header d-flex flex-wrap gap-2 align-items-center justify-content-between">
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <select value={loanFilter} onChange={(e) => { setLoanFilter(e.target.value); setPage(1); }} className="form-select form-select-sm" style={{ width: 250 }}>
              <option value="">All Loans</option>
              {loanOpts.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
            <input type="month" value={monthFilter} onChange={(e) => { setMonthFilter(e.target.value); setPage(1); }} className="form-control form-control-sm" style={{ width: 150 }} />
          </div>
          <div className="d-flex gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search bank, shareholder..."
              className="form-control form-control-sm"
              style={{ width: 210 }}
            />
            {(loanFilter || monthFilter || search || statusTab) && (
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => { setLoanFilter(""); setMonthFilter(""); setSearch(""); setStatusTab(""); setPage(1); }}
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-bordered table-hover align-middle small mb-0">
            <thead className="table-light">
              <tr>
                <th style={{ width: 46 }}>#</th>
                <th style={{ minWidth: 240 }}>Loan</th>
                <th>Shareholder</th>
                <th>Month &amp; Due Date</th>
                <th className="text-end">EMI Amount</th>
                <th className="text-end">Savings</th>
                <th>Status</th>
                <th>Payment Info</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="text-center py-4 text-muted">Loading installments...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-4 text-muted">No installments match the selected filter.</td></tr>
              ) : (
                rows.map((r, idx) => (
                  <tr
                    key={r.id}
                    className={
                      r.display_status === "overdue" ? "table-danger"
                      : r.display_status === "pending_approval" ? "table-warning"
                      : ""
                    }
                  >
                    <td className="text-muted">{(meta.from || 1) + idx}</td>
                    <td>
                      <Link href={`/admin/bank-loan/${r.bank_loan_id}/view`} className="fw-semibold text-decoration-none text-truncate d-block" style={{ maxWidth: 260 }} title={r.loan_label}>
                        {r.loan_label}
                      </Link>
                      <div className="text-muted" style={{ fontSize: 12 }}>
                        EMI #{r.id}{r.is_auto_generated ? " · Auto-generated" : " · Manual"}
                      </div>
                    </td>
                    <td>{r.shareholder_name}</td>
                    <td className="text-nowrap">
                      <div className="fw-semibold">{fmtDate(r.due_date)}</div>
                      <div className="text-muted font-monospace" style={{ fontSize: 11 }}>
                        {r.billing_month || "-"}
                        {r.days_overdue > 0 && <span className="badge bg-danger ms-1">{r.days_overdue}d overdue</span>}
                      </div>
                    </td>
                    <td className="text-end fw-semibold text-nowrap">{fmtTaka(r.emi_amount)}</td>
                    <td className="text-end text-nowrap">{r.savings_amount > 0 ? fmtTaka(r.savings_amount) : "-"}</td>
                    <td>
                      <span
                        className={`badge ${
                          r.display_status === "paid"
                            ? (r.payment_method === "Savings Adjustment" ? "bg-info text-dark" : "bg-success")
                          : r.display_status === "overdue" ? "bg-danger"
                          : r.display_status === "pending_approval" ? "bg-warning text-dark"
                          : r.display_status === "void" ? "bg-secondary"
                          : r.display_status === "rejected" ? "bg-secondary"
                          : "bg-info text-dark"
                        }`}
                      >
                        {r.display_label}
                      </span>
                      {r.display_status === "void" && r.remarks && <div className="text-muted mt-1" style={{ fontSize: 10.5 }}>{r.remarks}</div>}
                      {r.rejected_reason && <div className="text-danger mt-1" style={{ fontSize: 11 }}>{r.rejected_reason}</div>}
                    </td>
                    <td>
                      {r.display_status === "paid" ? (
                        <div>
                          <div className="fw-semibold">{fmtDate(r.payment_date)} · {r.payment_method || "Cash"}</div>
                          <div className="text-muted" style={{ fontSize: 11 }}>
                            {r.paid_by_name ? `By ${r.paid_by_name}` : ""}
                            {r.linked_expense_id && (
                              <Link href={`/admin/expance/${r.linked_expense_id}/view`} className="badge bg-light text-primary border ms-1 text-decoration-none">
                                Expense #{r.linked_expense_id}
                              </Link>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted">{r.approved_by_name ? `Approved by ${r.approved_by_name}` : "-"}</span>
                      )}
                    </td>
                    <td className="text-center text-nowrap">
                      <div className="btn-group btn-group-sm">
                        {r.can_approve && (
                          <Can perm="installment-approve">
                            <button type="button" disabled={busyId === r.id} onClick={() => handleApprove(r)} className="btn btn-success" data-testid={`approve-emi-${r.id}`}>
                              Approve
                            </button>
                            <button type="button" disabled={busyId === r.id} onClick={() => { setRejectTarget(r); setRejectReason(""); }} className="btn btn-outline-danger" data-testid={`reject-emi-${r.id}`}>
                              Reject
                            </button>
                          </Can>
                        )}
                        {r.can_mark_paid && (
                          <Can perm="installment-pay">
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => {
                                setPayTarget(r);
                                setPayAmount(String(r.emi_amount));
                                setPaySavings(String(r.savings_amount || 0));
                                setPayDate(todayIso());
                                setPayMethod(r.payment_method || "Cash");
                                setPayRemarks(r.remarks || "");
                              }}
                              className="btn btn-primary"
                              data-testid={`mark-paid-emi-${r.id}`}
                            >
                              Mark Paid
                            </button>
                          </Can>
                        )}
                        {r.can_revert && (
                          <Can anyOf={["installment-pay", "emi-installment-edit"]}>
                            <button type="button" disabled={busyId === r.id} onClick={() => setRevertTarget(r)} className="btn btn-outline-warning text-dark" data-testid={`revert-emi-${r.id}`}>
                              Revert
                            </button>
                          </Can>
                        )}
                        <Link href={`/admin/emi-installment/${r.id}/view`} className="btn btn-outline-info">View</Link>
                        <Can perm="emi-installment-edit">
                          <Link href={`/admin/emi-installment/${r.id}/edit`} className="btn btn-outline-secondary">Edit</Link>
                        </Can>
                        <Can perm="emi-installment-delete">
                          <button type="button" disabled={busyId === r.id} onClick={() => setDeleteTarget(r)} className="btn btn-outline-danger">Delete</button>
                        </Can>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="card-footer d-flex flex-wrap justify-content-between align-items-center small">
          <span className="text-muted" data-testid="emi-pagination-label">
            Showing {meta.from} to {meta.to} of {meta.total} entries
          </span>
          {meta.last_page > 1 && (
            <div className="btn-group btn-group-sm">
              <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
              <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          )}
        </div>
      </div>

      {/* GENERATE NOW MODAL */}
      {showGenModal && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Generate Monthly Installments</h5>
                <button type="button" className="btn-close" disabled={generating} onClick={() => setShowGenModal(false)} />
              </div>
              <div className="modal-body small d-flex flex-column gap-3">
                <p className="text-muted mb-0">
                  Auto-generates monthly installments for active loans (due last day of month, status = <strong>Generated — Pending Approval</strong>).
                </p>
                <div>
                  <label className="form-label fw-semibold">Target Billing Month</label>
                  <input type="month" value={genMonth} onChange={(e) => setGenMonth(e.target.value)} className="form-control form-control-sm" />
                </div>
                <label className="form-check-label">
                  <input type="checkbox" className="form-check-input me-2" checked={genForce} onChange={(e) => setGenForce(e.target.checked)} />
                  Bypass 7-day pre-month-end window (force generate now)
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={generating} onClick={() => setShowGenModal(false)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-primary" disabled={generating} onClick={handleGenerateNow}>
                  {generating ? "Generating..." : "Run Generator"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MARK PAID MODAL */}
      {payTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }} data-testid="mark-paid-modal">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Mark Installment #{payTarget.id} Paid</h5>
                <button type="button" className="btn-close" onClick={() => setPayTarget(null)} />
              </div>
              <div className="modal-body small d-flex flex-column gap-2">
                <div className="text-muted">
                  Loan: <strong>{payTarget.loan_label}</strong> · Month: <strong>{payTarget.billing_month || "-"}</strong>
                </div>
                <div className="row g-2">
                  <div className="col-6">
                    <label className="form-label fw-semibold mb-1">Paid Amount (৳) *</label>
                    <input type="number" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="form-control form-control-sm" />
                  </div>
                  <div className="col-6">
                    <label className="form-label fw-semibold mb-1">Savings (৳)</label>
                    <input type="number" step="0.01" value={paySavings} onChange={(e) => setPaySavings(e.target.value)} className="form-control form-control-sm" />
                  </div>
                </div>
                <div className="row g-2">
                  <div className="col-6">
                    <label className="form-label fw-semibold mb-1">Payment Date *</label>
                    <input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} className="form-control form-control-sm" />
                  </div>
                  <div className="col-6">
                    <label className="form-label fw-semibold mb-1">Method *</label>
                    <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="form-select form-select-sm">
                      <option value="Cash">Cash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="bKash">bKash</option>
                      <option value="Nagad">Nagad</option>
                      <option value="Cheque">Cheque</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="form-label fw-semibold mb-1">Remarks</label>
                  <input type="text" value={payRemarks} onChange={(e) => setPayRemarks(e.target.value)} className="form-control form-control-sm" />
                </div>
                <div className="alert alert-info py-2 px-2 mb-0" style={{ fontSize: 11 }}>
                  Marks this installment Paid and posts a forward-only linked Expense ({payTarget.bank_name.toLowerCase().includes("bank") ? "ব্যাংক লোন" : "এনজিও লোন"}).
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setPayTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-success" disabled={busyId === payTarget.id} onClick={confirmMarkPaid} data-testid="confirm-mark-paid-btn">
                  Confirm Mark Paid
                </button>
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
                <label className="form-label fw-semibold">Rejection Reason * (min 3 chars)</label>
                <textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="form-control form-control-sm" placeholder="Reason for voiding this generated installment..." />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setRejectTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" disabled={rejectReason.trim().length < 3 || busyId === rejectTarget.id} onClick={confirmReject}>
                  Confirm Reject
                </button>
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
                Revert <strong>EMI #{revertTarget.id}</strong> ({fmtTaka(revertTarget.emi_amount)}) back to Approved (Pending Payment), clear <code>paid_at</code>, and delete linked Expense{" "}
                {revertTarget.linked_expense_id ? <strong>#{revertTarget.linked_expense_id}</strong> : "(none)"}?
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setRevertTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-warning text-dark" disabled={busyId === revertTarget.id} onClick={confirmRevert} data-testid="confirm-revert-btn">
                  Confirm Revert
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE MODAL */}
      {deleteTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Confirm Delete Installment</h5>
                <button type="button" className="btn-close" onClick={() => setDeleteTarget(null)} />
              </div>
              <div className="modal-body small">
                Delete installment <strong>#{deleteTarget.id}</strong> ({deleteTarget.loan_label}, {fmtTaka(deleteTarget.emi_amount)})?
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" disabled={busyId === deleteTarget.id} onClick={confirmDelete}>
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function EmiInstallmentsListPage() {
  return (
    <AdminShell activeKey="emi-installments">
      <Suspense fallback={<div className="p-4 text-center text-muted">Loading...</div>}>
        <EmiListInner />
      </Suspense>
    </AdminShell>
  );
}
