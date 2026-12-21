"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface StatementPayload {
  setting: {
    site_name: string;
    site_logo?: string | null;
    site_phone?: string;
    site_address?: string;
    email?: string;
  };
  generated_on: string;
  loan: {
    id: number;
    bank_name: string;
    shareholder_name: string;
    shareholder_phone: string;
    branch_name: string;
    loan_amount: number;
    interest_rate: number;
    interest_method: string;
    is_interest_only?: boolean;
    loan_term_months: number;
    emi_amount: number;
    loan_date: string | null;
    maturity_date: string | null;
    initial_savings: number;
    computed_status: string;
    settled_at: string | null;
    remarks: string | null;
  };
  emis: Array<{
    sl: number;
    id: number;
    billing_month: string;
    due_date: string | null;
    branch_id?: number;
    branch_name?: string;
    emi_amount: number;
    savings_amount: number;
    display_status: string;
    display_label: string;
    days_overdue: number;
    paid_date: string | null;
    payment_method: string | null;
    linked_expense_id?: number | null;
    remarks: string | null;
  }>;
  branch_split?: Array<{
    branch_id: number;
    branch_name: string;
    paid_count: number;
    paid_amount: number;
    cash_amount?: number;
    savings_adj_amount?: number;
    savings_amount: number;
    pending_count: number;
    pending_amount: number;
  }>;
  totals: {
    principal: number;
    total_payable: number;
    scheduled_payable: number;
    total_paid: number;
    cash_paid?: number;
    savings_adjusted_paid?: number;
    settlement_adjustment?: number;
    outstanding: number;
    initial_savings: number;
    emi_savings: number;
    total_savings: number;
    paid_count: number;
    scheduled_count: number;
    future_remaining_count: number;
    overdue_count: number;
    pending_approval_count: number;
    pending_interest_amount?: number;
    annual_interest_amount?: number;
    next_interest_month?: string | null;
  };
}

function fmtTaka(v: number): string {
  return `৳${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(`${val.slice(0, 10)}T00:00:00+06:00`);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

export default function BankLoanStatementPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<StatementPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<StatementPayload>(`/admin/bank-loans/${params.id}/statement`, { authRole: "admin" })
      .then((res) => setData(res.data || null))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load loan statement."));
  }, [params.id]);

  return (
    <AdminShell activeKey="bank-loans">
      <style>{`
        .loan-stmt-sheet {
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 20px 24px;
          max-width: 960px;
          margin: 0 auto;
          color: #0f172a;
        }
        .loan-stmt-table th,
        .loan-stmt-table td {
          padding: 5px 8px;
          font-size: 12px;
          border: 1px solid #cbd5e1;
        }
        .loan-stmt-table thead th {
          background: #f1f5f9;
          color: #0f172a;
          font-weight: 700;
        }
        @media print {
          @page { size: A4 portrait; margin: 7mm 8mm; }
          body * { visibility: hidden !important; }
          #loan-statement-print-root,
          #loan-statement-print-root * { visibility: visible !important; }
          #loan-statement-print-root {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            border: none !important;
            border-radius: 0 !important;
            padding: 0 !important;
            margin: 0 !important;
            box-shadow: none !important;
          }
          .loan-stmt-header { margin-bottom: 6px !important; padding-bottom: 5px !important; }
          .loan-stmt-summary { margin-bottom: 6px !important; padding: 6px 8px !important; font-size: 9.5px !important; }
          .loan-stmt-table th,
          .loan-stmt-table td {
            padding: 2.5px 5px !important;
            font-size: 9px !important;
            line-height: 1.2 !important;
          }
          .loan-stmt-totals { margin-top: 6px !important; padding: 6px 8px !important; font-size: 9.5px !important; }
          .loan-stmt-sigs { margin-top: 16px !important; font-size: 9px !important; }
          .loan-stmt-badge { padding: 1px 4px !important; font-size: 8.5px !important; }
        }
      `}</style>

      <div className="d-sm-flex align-items-center justify-content-between mb-3 d-print-none">
        <h1 className="h3 mb-0 text-gray-800">Bank Loan Statement #{params.id}</h1>
        <div className="d-flex gap-2">
          <button type="button" onClick={() => window.print()} className="btn btn-sm btn-primary" data-testid="print-loan-statement-btn">
            <FaIcon name="printer" className="me-1" />Print Statement (1 Page)
          </button>
          <Link href={`/admin/bank-loan/${params.id}/view`} className="btn btn-sm btn-outline-info">Loan Detail</Link>
          <Link href="/admin/bank-loan" className="btn btn-sm btn-secondary">Back</Link>
        </div>
      </div>

      {error && <div className="alert alert-danger d-print-none">{error}</div>}

      {!data ? (
        <div className="card shadow-sm"><div className="card-body p-4 text-center text-muted">Loading statement...</div></div>
      ) : (
        <div id="loan-statement-print-root" className="loan-stmt-sheet shadow-sm" data-testid="loan-statement-formatted">
          {/* Letterhead */}
          <div className="loan-stmt-header d-flex justify-content-between align-items-start border-bottom pb-2 mb-3">
            <div className="d-flex align-items-center gap-2">
              {data.setting.site_logo && (
                <img
                  src={assetUrl(data.setting.site_logo)}
                  alt={data.setting.site_name}
                  style={{ height: 38, width: "auto", objectFit: "contain" }}
                />
              )}
              <div>
                <div className="fw-bold" style={{ fontSize: 15 }}>{data.setting.site_name}</div>
                <div className="text-muted" style={{ fontSize: 10.5 }}>
                  {data.setting.site_address}
                  {data.setting.site_phone ? ` · ${data.setting.site_phone}` : ""}
                  {data.setting.email ? ` · ${data.setting.email}` : ""}
                </div>
              </div>
            </div>
            <div className="text-end">
              <div className="fw-bold text-primary" style={{ fontSize: 14 }}>BANK LOAN STATEMENT</div>
              <div className="text-muted" style={{ fontSize: 10.5 }}>Generated: {data.generated_on}</div>
            </div>
          </div>

          {/* Loan Summary Grid */}
          <div className="loan-stmt-summary border rounded bg-light p-2 px-3 mb-3" style={{ fontSize: 12 }}>
            <div className="row g-1">
              <div className="col-6 col-md-4"><span className="text-muted">Loan ID / Bank:</span> <strong>#{data.loan.id} — {data.loan.bank_name}</strong></div>
              <div className="col-6 col-md-4"><span className="text-muted">Shareholder:</span> <strong>{data.loan.shareholder_name}</strong></div>
              <div className="col-6 col-md-4">
                <span className="text-muted">Loan Status:</span>{" "}
                <strong className={data.loan.computed_status === "settled" ? "text-success" : data.loan.computed_status === "overdue" ? "text-danger" : "text-primary"}>
                  {data.loan.computed_status.toUpperCase()}
                </strong>
              </div>
              <div className="col-6 col-md-4"><span className="text-muted">Principal:</span> <strong>{fmtTaka(data.loan.loan_amount)}</strong></div>
              <div className="col-6 col-md-4"><span className="text-muted">Interest:</span> <strong>{data.loan.interest_rate}% ({data.loan.interest_method})</strong></div>
              <div className="col-6 col-md-4">
                <span className="text-muted">{data.loan.is_interest_only ? "Annual Interest (Dec):" : "Monthly EMI × Term:"}</span>{" "}
                <strong>
                  {data.loan.is_interest_only
                    ? `${fmtTaka(data.totals.annual_interest_amount || data.loan.emi_amount)} / year (CC Revolving)`
                    : `${fmtTaka(data.loan.emi_amount)} × ${data.loan.loan_term_months}m`}
                </strong>
              </div>
              <div className="col-6 col-md-4"><span className="text-muted">Start Date:</span> <strong>{fmtDate(data.loan.loan_date)}</strong></div>
              <div className="col-6 col-md-4"><span className="text-muted">Maturity Date:</span> <strong>{fmtDate(data.loan.maturity_date)}</strong></div>
              <div className="col-6 col-md-4"><span className="text-muted">Branch:</span> <strong>{data.loan.branch_name}</strong></div>
            </div>
          </div>

          {/* Branch Split Summary (Multi-Branch Loans) */}
          {data.branch_split && data.branch_split.length > 1 && (
            <div className="loan-stmt-summary border rounded p-2 px-3 mb-3" style={{ background: "#eff6ff", fontSize: 11.5 }} data-testid="loan-branch-split">
              <div className="fw-bold text-primary mb-1">Branch Split Breakdown</div>
              <div className="d-flex flex-wrap gap-3">
                {data.branch_split.map((b) => (
                  <div key={b.branch_id} className="border bg-white rounded px-2 py-1">
                    <strong>{b.branch_name}:</strong>{" "}
                    <span className="text-success fw-semibold">{fmtTaka(b.paid_amount)}</span>{" "}
                    <span className="text-muted">
                      ({b.paid_count} paid
                      {(b.savings_adj_amount ?? 0) > 0 ? `: ${fmtTaka(b.cash_amount ?? 0)} cash + ${fmtTaka(b.savings_adj_amount ?? 0)} savings adj` : ""}
                      {b.pending_count > 0 ? `, ${b.pending_count} pending` : ""})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Installment Table */}
          <table className="table loan-stmt-table mb-0 w-100" style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ width: 42 }} className="text-center text-nowrap">#</th>
                <th style={{ width: 84 }} className="text-nowrap">Month</th>
                <th style={{ width: 96 }} className="text-nowrap">Due Date</th>
                <th className="text-end text-nowrap" style={{ width: 108 }}>EMI Amount</th>
                <th className="text-end text-nowrap" style={{ width: 84 }}>Savings</th>
                <th className="text-center text-nowrap" style={{ width: 124 }}>Status</th>
                <th style={{ width: 96 }} className="text-nowrap">Paid Date</th>
                <th>Method / Remarks</th>
              </tr>
            </thead>
            <tbody>
              {data.emis.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-3 text-muted">No installments recorded yet.</td></tr>
              ) : (
                data.emis.map((e) => (
                  <tr key={e.id}>
                    <td className="text-center text-nowrap">{e.sl}</td>
                    <td className="font-monospace text-nowrap">{e.billing_month}</td>
                    <td className="text-nowrap">{fmtDate(e.due_date)}</td>
                    <td className="text-end fw-semibold text-nowrap">{fmtTaka(e.emi_amount)}</td>
                    <td className="text-end text-nowrap">{e.savings_amount > 0 ? fmtTaka(e.savings_amount) : "-"}</td>
                    <td className="text-center">
                      <span
                        className={`badge loan-stmt-badge ${
                          e.display_status === "paid"
                            ? (e.payment_method === "Savings Adjustment" ? "bg-info text-dark" : "bg-success")
                          : e.display_status === "overdue" ? "bg-danger"
                          : e.display_status === "pending_approval" ? "bg-warning text-dark"
                          : e.display_status === "void" ? "bg-secondary"
                          : e.display_status === "rejected" ? "bg-secondary"
                          : "bg-info text-dark"
                        }`}
                      >
                        {e.display_label}{e.days_overdue > 0 ? ` (${e.days_overdue}d)` : ""}
                      </span>
                    </td>
                    <td className="text-nowrap">{fmtDate(e.paid_date)}</td>
                    <td className="text-muted">
                      {e.payment_method ? `${e.payment_method}` : ""}
                      {e.payment_method && e.remarks ? " · " : ""}
                      {e.remarks || (!e.payment_method ? "-" : "")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* Summary Totals */}
          <div className="loan-stmt-totals border rounded bg-light p-2 px-3 mt-3" style={{ fontSize: 12 }}>
            {data.loan.is_interest_only ? (
              <div className="row g-2" data-testid="cc-loan-summary-totals">
                <div className="col-6 col-md-3">
                  <div className="text-muted">Principal Outstanding</div>
                  <div className="fw-bold text-danger">{fmtTaka(data.totals.outstanding)}</div>
                  <div className="text-muted" style={{ fontSize: 10 }}>Revolving CC — no auto-settle</div>
                </div>
                <div className="col-6 col-md-3">
                  <div className="text-muted">Interest Paid ({data.totals.paid_count} yr)</div>
                  <div className="fw-bold text-success">{fmtTaka(data.totals.total_paid)}</div>
                </div>
                <div className="col-6 col-md-3">
                  <div className="text-muted">Interest Due (Current)</div>
                  <div className="fw-bold text-warning-emphasis">{fmtTaka(data.totals.pending_interest_amount ?? 0)}</div>
                  {data.totals.pending_approval_count > 0 && (
                    <div className="text-muted" style={{ fontSize: 10 }}>{data.totals.pending_approval_count} Pending Approval</div>
                  )}
                </div>
                <div className="col-6 col-md-3">
                  <div className="text-muted">Next Annual Cycle</div>
                  <div className="fw-bold text-primary">{data.totals.next_interest_month || "Dec"}</div>
                  <div className="text-muted" style={{ fontSize: 10 }}>{fmtTaka(data.totals.annual_interest_amount || data.loan.emi_amount)} / yr</div>
                </div>
              </div>
            ) : (
            <div className="row g-2">
              <div className="col-6 col-md-3">
                <div className="text-muted">Total Payable ({data.loan.loan_term_months}m)</div>
                <div className="fw-bold text-primary">{fmtTaka(data.totals.total_payable)}</div>
                {data.totals.future_remaining_count > 0 && (
                  <div className="text-muted" style={{ fontSize: 10 }}>
                    ({data.totals.scheduled_count} scheduled + {data.totals.future_remaining_count} upcoming)
                  </div>
                )}
              </div>
              <div className="col-6 col-md-3">
                <div className="text-muted">Total Paid ({data.totals.paid_count} EMI)</div>
                <div className="fw-bold text-success">{fmtTaka(data.totals.cash_paid ?? data.totals.total_paid)}</div>
                {(data.totals.savings_adjusted_paid ?? 0) > 0 && (
                  <div className="text-muted" style={{ fontSize: 10 }}>
                    + {fmtTaka(data.totals.savings_adjusted_paid ?? 0)} savings adj
                  </div>
                )}
              </div>
              <div className="col-6 col-md-3">
                <div className="text-muted">
                  {(data.totals.settlement_adjustment ?? 0) > 0 ? "Settlement / Discount Adj" : "Outstanding Balance"}
                </div>
                <div className={`fw-bold ${(data.totals.settlement_adjustment ?? 0) > 0 ? "text-primary" : "text-danger"}`}>
                  {(data.totals.settlement_adjustment ?? 0) > 0
                    ? fmtTaka(data.totals.settlement_adjustment ?? 0)
                    : fmtTaka(data.totals.outstanding)}
                </div>
                {(data.totals.settlement_adjustment ?? 0) > 0 && (
                  <div className="text-success" style={{ fontSize: 10 }}>Outstanding: ৳0.00 (Settled)</div>
                )}
              </div>
              <div className="col-6 col-md-3">
                <div className="text-muted">Total Savings (Init + EMI)</div>
                <div className="fw-bold">
                  {fmtTaka(data.totals.total_savings)}
                  <span className="text-muted fw-normal ms-1" style={{ fontSize: 10 }}>
                    ({fmtTaka(data.totals.initial_savings)} + {fmtTaka(data.totals.emi_savings)})
                  </span>
                </div>
              </div>
            </div>
            )}
            {((data.totals.savings_adjusted_paid ?? 0) > 0 || (data.totals.settlement_adjustment ?? 0) > 0) && (
              <div className="border-top mt-2 pt-2 text-dark" style={{ fontSize: 11 }} data-testid="loan-reconciliation-line">
                <strong>Reconciliation:</strong>{" "}
                Cash Paid <strong>{fmtTaka(data.totals.cash_paid ?? data.totals.total_paid)}</strong>
                {(data.totals.savings_adjusted_paid ?? 0) > 0 && (
                  <> + Savings Adjustment <strong>{fmtTaka(data.totals.savings_adjusted_paid ?? 0)}</strong></>
                )}
                {(data.totals.settlement_adjustment ?? 0) > 0 && (
                  <> + Settlement/Discount Adjustment <strong>{fmtTaka(data.totals.settlement_adjustment ?? 0)}</strong></>
                )}
                {" = "}Payable <strong>{fmtTaka(data.totals.total_payable)}</strong>
                {data.totals.emi_savings > 0 && (
                  <span className="text-muted ms-2">
                    (Total cash incl. {fmtTaka(data.totals.emi_savings)} monthly savings = <strong>{fmtTaka((data.totals.cash_paid ?? data.totals.total_paid) + data.totals.emi_savings)}</strong>)
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Signature Footer */}
          <div className="loan-stmt-sigs d-flex justify-content-between pt-4 mt-3" style={{ fontSize: 11 }}>
            <div className="text-center" style={{ width: 180 }}>
              <div className="border-top border-dark pt-1">Prepared By</div>
            </div>
            <div className="text-center" style={{ width: 180 }}>
              <div className="border-top border-dark pt-1">Accounts Officer</div>
            </div>
            <div className="text-center" style={{ width: 180 }}>
              <div className="border-top border-dark pt-1">Executive Director</div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
