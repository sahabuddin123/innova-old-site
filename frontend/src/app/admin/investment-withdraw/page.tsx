"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { FaIcon } from "@/components/admin/FaIcon";
import { apiFetch } from "@/lib/api";

interface WithdrawRow {
  id: number;
  shareholder_id?: number;
  shareholder?: { id: number; name: string } | null;
  amount: number | string;
  charge_amount?: number | string;
  linked_expense_id?: number | null;
  withdraw_date?: string;
  method?: string; // Legacy DB mapping: Payer Name
  pay_by?: string; // Legacy DB mapping: Payment Method (cash/bank/bkash/nagad)
  receiver_name?: string;
  status?: string;
  created_at?: string;
}

function formatDate(val?: string): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function formatPaymentMethod(val?: string | null): string {
  if (!val) return "-";
  const k = val.trim().toLowerCase();
  if (k === "cash") return "Cash";
  if (k === "bank" || k === "bank_transfer" || k === "bank transfer") return "Bank Transfer";
  if (k === "bkash") return "bKash";
  if (k === "nagad") return "Nagad";
  return val.charAt(0).toUpperCase() + val.slice(1);
}

export default function InvestmentWithdrawIndexPage() {
  const [rows, setRows] = useState<WithdrawRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<WithdrawRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function loadData() {
    setLoading(true);
    try {
      const res = await apiFetch<WithdrawRow[]>("/admin/investment-withdraws?per_page=100", { authRole: "admin" });
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load withdraw requests.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleAction(id: number, action: "approve" | "reject" | "mark-paid") {
    const remarks = action === "mark-paid" ? "" : (prompt(`Enter remarks to ${action} withdraw #${id} (optional):`) ?? "");
    try {
      const res = await apiFetch(`/admin/investment-withdraws/${id}/${action}`, {
        method: "POST",
        body: { processed_remarks: remarks },
        authRole: "admin",
      });
      setMessage(res.message || `Investment Withdraw #${id} updated successfully.`);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      await apiFetch(`/admin/investment-withdraws/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setMessage(`Investment Withdraw #${deleteTarget.id} deleted successfully.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AdminShell activeKey="investment-withdraws">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="p14-page-title">
          <FaIcon name="money" />
          <span>Investment Withdraw Requests</span>
        </h1>
        <Can perm="investment-withdraw-create">
          <Link href="/admin/investment-withdraw/0/create" className="btn btn-primary">
            New Withdraw
          </Link>
        </Can>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card">
        <div className="card-body table-responsive">
          {loading ? (
            <div className="p-4 text-center text-muted">Loading...</div>
          ) : (
            <table className="table table-bordered align-middle mb-0 table-sticky-actions">
              <thead className="table-light">
                <tr>
                  <th>#</th>
                  <th>Shareholder</th>
                  <th className="text-end">Amount</th>
                  <th>Withdraw Date</th>
                  <th>Method</th>
                  <th>Payer Name</th>
                  <th>Receiver Name</th>
                  <th>Status</th>
                  <th>Requested At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((w, idx) => (
                  <tr key={w.id}>
                    <td>{idx + 1}</td>
                    <td>{w.shareholder?.name || (w.shareholder_id ? `#${w.shareholder_id}` : "-")}</td>
                    <td className="text-nowrap text-end p13-num">
                      {Number(w.amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      {Number(w.charge_amount || 0) > 0 && (
                        <div className="text-muted" style={{ fontSize: 12 }}>
                          +{Number(w.charge_amount).toLocaleString("en-US", { minimumFractionDigits: 2 })} chg
                        </div>
                      )}
                    </td>
                    <td className="text-nowrap">{formatDate(w.withdraw_date)}</td>
                    <td className="text-nowrap">{formatPaymentMethod(w.pay_by)}</td>
                    <td>{w.method || "-"}</td>
                    <td>{w.receiver_name || "-"}</td>
                    <td>
                      <span
                        className={`badge ${
                          (w.status || "").toLowerCase() === "paid" || (w.status || "").toLowerCase() === "approved"
                            ? "bg-success"
                            : (w.status || "").toLowerCase() === "rejected"
                              ? "bg-danger"
                              : "bg-warning text-dark"
                        }`}
                      >
                        {(() => {
                          const s = (w.status || "pending").trim();
                          return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : "Pending";
                        })()}
                      </span>
                      {w.linked_expense_id && (
                        <div className="mt-1">
                          <Link href={`/admin/expance/${w.linked_expense_id}/view`} className="badge bg-light text-primary border text-decoration-none" style={{ fontSize: 10 }}>
                            EXP #{w.linked_expense_id}
                          </Link>
                        </div>
                      )}
                    </td>
                    <td className="text-nowrap">{formatDate(w.created_at)}</td>
                    <td className="text-nowrap text-end">
                      <div className="p15-act-group">
                        <Can perm="investment-withdraw-edit">
                          {(w.status || "").toLowerCase() !== "paid" && (
                            <>
                              <button type="button" onClick={() => handleAction(w.id, "mark-paid")} className="p15-act-btn p15-act-primary" title="Mark Paid" aria-label="Mark Paid">
                                <FaIcon name="check" />
                              </button>
                              <button type="button" onClick={() => handleAction(w.id, "approve")} className="p15-act-btn p15-act-success" title="Approve" aria-label="Approve">
                                <FaIcon name="check-circle" />
                              </button>
                              <button type="button" onClick={() => handleAction(w.id, "reject")} className="p15-act-btn p15-act-warning" title="Reject" aria-label="Reject">
                                <FaIcon name="x-circle" />
                              </button>
                            </>
                          )}
                        </Can>
                        <Can perm="investment-withdraw-delete">
                          <button type="button" onClick={() => setDeleteTarget(w)} className="p15-act-btn p15-act-danger" title="Delete" aria-label="Delete">
                            <FaIcon name="trash" />
                          </button>
                        </Can>
                      </div>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={10} className="text-center text-muted py-3">
                      No investment withdraw requests found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {deleteTarget && (
        <div className="innova-admin-modal-backdrop" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "420px" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0 text-danger">Confirm Delete Withdraw</h2>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Close
              </button>
            </div>
            <div className="innova-admin-modal-body">
              <p className="mb-3">
                Are you sure you want to delete Investment Withdraw <strong>#{deleteTarget.id}</strong>?
              </p>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  disabled={deleting}
                  onClick={confirmDelete}
                >
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
