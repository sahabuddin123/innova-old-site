"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface StatementTxn {
  id: number;
  ref_type: "investment" | "capital_withdraw" | "profit_withdraw" | "withdraw";
  type: "Deposit" | "Capital Withdrawal" | "Profit Paid" | "Withdrawal";
  date: string;
  description: string;
  debit: number;
  credit: number;
  charge?: number;
  balance: number;
  linked_income_id?: number | null;
  linked_expense_id?: number | null;
}

interface StatementPayload {
  shareholder: {
    id: number;
    name: string;
    phone?: string;
    image?: string;
  };
  total_investment: number;
  total_capital_withdrawn: number;
  total_charges: number;
  total_withdrawn: number;
  total_profit_paid: number;
  charges_adjusted_vs_profit?: number;
  current_balance: number;
  next_profit?: { month: string; billing_month: string; amount: number } | null;
  flagged_zero_return_count?: number;
  transactions: StatementTxn[];
}

function formatDate(val?: string): string {
  if (!val) return "-";
  const d = new Date(`${val.slice(0, 10)}T00:00:00+06:00`);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

function fmtNum(v: number): string {
  return Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function InvestmentStatementPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<StatementPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<StatementPayload>(`/admin/investments/${params.id}/statement`, { authRole: "admin" })
      .then((res) => setData(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load statement."));
  }, [params.id]);

  return (
    <AdminShell activeKey="investments">
      {error && <div className="alert alert-danger">{error}</div>}

      {!data ? (
        <div className="tile text-center text-muted p-4">Loading statement...</div>
      ) : (
        <>
          <div className="tile" data-testid="investment-statement-root">
            <div className="row mb-3">
              <div className="col-6">
                {data.shareholder?.image ? (
                  <img src={assetUrl(data.shareholder.image)} alt={data.shareholder.name} style={{ maxHeight: "80px" }} />
                ) : null}
              </div>
              <div className="col-6 text-end">
                <h4>
                  <strong>INNOVA Computers BD</strong>
                </h4>
                <p className="mb-1">Masterpara, Charbata, Subarnachar, Noakhali.</p>
                <p className="mb-1">+880 1844 463 963, +880 1817 682 323</p>
                <p className="mb-0">innovacomputersbd@gmail.com</p>
              </div>
            </div>

            <div className="row mb-3">
              <div className="col-12">
                <h2 className="text-center">
                  <strong>Investor / Investment Statement</strong>
                </h2>
              </div>
            </div>

            <div className="row mb-3 g-3">
              <div className="col-md-6">
                <p className="mb-1"><strong>Investor ID:</strong> {data.shareholder.id}</p>
                <p className="mb-1"><strong>Investor Name:</strong> {data.shareholder.name}</p>
                <p className="mb-0"><strong>Phone:</strong> {data.shareholder.phone || "N/A"}</p>
              </div>
              <div className="col-md-6 text-md-end">
                <p className="mb-1"><strong>Generated:</strong> {formatDate(new Date().toISOString())}</p>
              </div>
            </div>

            {/* Summary KPI Strip */}
            <div className="row g-2 mb-3" data-testid="investor-summary-strip">
              <div className="col-6 col-md-3">
                <div className="border rounded p-2 bg-light h-100">
                  <div className="text-muted small">Invested</div>
                  <div className="fw-bold text-success fs-6">৳{fmtNum(data.total_investment)}</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="border rounded p-2 bg-light h-100">
                  <div className="text-muted small">Capital Withdrawn</div>
                  <div className="fw-bold text-danger fs-6">৳{fmtNum(data.total_capital_withdrawn)}</div>
                  {data.total_charges > 0 && (
                    <div className="text-muted" style={{ fontSize: 11 }}>
                      + Charges: ৳{fmtNum(data.total_charges)}
                      {(data.charges_adjusted_vs_profit ?? 0) > 0 && " (adj. vs profit)"}
                    </div>
                  )}
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="border rounded p-2 bg-light h-100">
                  <div className="text-muted small">Profit / Dividend Paid</div>
                  <div className="fw-bold text-primary fs-6">৳{fmtNum(data.total_profit_paid)}</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="border rounded p-2 bg-light h-100">
                  <div className="text-muted small">Capital Balance</div>
                  <div className="fw-bold fs-6">৳{fmtNum(data.current_balance)}</div>
                </div>
              </div>
            </div>

            {data.next_profit && (
              <div className="alert alert-success py-2 small d-flex flex-wrap justify-content-between align-items-center gap-2" data-testid="next-profit-banner">
                <span>
                  <strong>Next Profit Due:</strong> {data.next_profit.month} (<strong>৳{fmtNum(data.next_profit.amount)}</strong>) — use withdraw flow (create → approve → Mark Paid posts linked expense).
                </span>
                <Link href={`/admin/dividend-withdraw/${data.shareholder.id}/create`} className="btn btn-sm btn-success d-print-none">
                  + Add Profit Withdraw
                </Link>
              </div>
            )}

            {(data.flagged_zero_return_count ?? 0) > 0 && (
              <div className="alert alert-warning py-2 small">
                Note: {data.flagged_zero_return_count} zero-amount RETURN record(s) flagged for owner review (not deleted).
              </div>
            )}
            {(data.charges_adjusted_vs_profit ?? 0) > 0 && (
              <div className="alert alert-info py-2 small">
                Note: Transfer/bank charges of ৳{fmtNum(data.charges_adjusted_vs_profit ?? 0)} are adjusted against profit payouts (capital balance remains ৳0.00).
              </div>
            )}

            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle small">
                <thead className="bg-light">
                  <tr>
                    <th className="text-nowrap">Date</th>
                    <th>Description</th>
                    <th className="text-nowrap">Type</th>
                    <th className="text-end text-nowrap">Invested</th>
                    <th className="text-end text-nowrap">Outflow</th>
                    <th className="text-end text-nowrap">Charges</th>
                    <th className="text-end text-nowrap">Capital Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {data.transactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center text-muted py-3">
                        No transactions found
                      </td>
                    </tr>
                  ) : (
                    data.transactions.map((txn, idx) => (
                      <tr key={`${txn.ref_type}-${txn.id}-${idx}`}>
                        <td className="text-nowrap">{formatDate(txn.date)}</td>
                        <td>
                          {txn.description}{" "}
                          {txn.ref_type === "investment" && (
                            <Link href={`/admin/investment/${txn.id}/detail`} className="btn btn-sm btn-info text-white ms-1 py-0 px-1 d-print-none" title="View Investment">
                              <FaIcon name="eye" />
                            </Link>
                          )}
                          {txn.linked_expense_id && (
                            <Link href={`/admin/expance/${txn.linked_expense_id}/view`} className="badge bg-light text-primary border ms-1 text-decoration-none d-print-none">
                              EXP #{txn.linked_expense_id}
                            </Link>
                          )}
                        </td>
                        <td className="text-nowrap">
                          <span
                            className={`badge ${
                              txn.type === "Deposit"
                                ? "bg-success"
                                : txn.type === "Profit Paid"
                                ? "bg-primary"
                                : "bg-danger"
                            }`}
                          >
                            {txn.type}
                          </span>
                        </td>
                        <td className="text-end text-nowrap">
                          {txn.debit > 0 ? <strong className="text-success">{fmtNum(txn.debit)}</strong> : "-"}
                        </td>
                        <td className="text-end text-nowrap">
                          {txn.credit > 0 ? (
                            <strong className={txn.type === "Profit Paid" ? "text-primary" : "text-danger"}>
                              {fmtNum(txn.credit)}
                            </strong>
                          ) : "-"}
                        </td>
                        <td className="text-end text-nowrap">
                          {(txn.charge ?? 0) > 0 ? fmtNum(txn.charge ?? 0) : "-"}
                        </td>
                        <td className="text-end text-nowrap fw-bold">{fmtNum(txn.balance)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="bg-light fw-bold">
                  <tr>
                    <td colSpan={3} className="text-end">Totals:</td>
                    <td className="text-end text-nowrap text-success">{fmtNum(data.total_investment)}</td>
                    <td className="text-end text-nowrap text-danger">
                      {fmtNum(data.total_capital_withdrawn)}
                      {data.total_profit_paid > 0 && (
                        <div className="text-primary fw-normal" style={{ fontSize: 10 }}>
                          +{fmtNum(data.total_profit_paid)} profit
                        </div>
                      )}
                    </td>
                    <td className="text-end text-nowrap">{fmtNum(data.total_charges)}</td>
                    <td className="text-end text-nowrap">{fmtNum(data.current_balance)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <div className="mt-3 d-print-none">
            <Link href={`/admin/investment/${data.shareholder.id}/view`} className="btn btn-secondary me-2">
              Back to Investments
            </Link>
            <button type="button" onClick={() => window.print()} className="btn btn-primary">
              Print Statement
            </button>
          </div>
        </>
      )}
    </AdminShell>
  );
}
