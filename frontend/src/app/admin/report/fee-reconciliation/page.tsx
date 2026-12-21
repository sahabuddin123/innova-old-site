"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/feeHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface BranchItem {
  id: number;
  bname: string;
}

interface BranchSummary {
  branch_id: number;
  branch_name: string;
  fees_total: number;
  manual_fee_income_total: number;
  linked_income_total: number;
  gap: number;
}

interface ReconRow {
  month: string;
  branch_id: number;
  branch_name: string;
  fees_count: number;
  fees_total: number;
  linked_income_count: number;
  linked_income_total: number;
  manual_income_count: number;
  manual_income_total: number;
  income_total: number;
  gap: number;
}

interface ReconPayload {
  mode: "history" | "ongoing";
  effective_date: string;
  auto_income_enabled: boolean;
  branches: BranchItem[];
  years: string[];
  summary: {
    total_fees_all: number;
    total_fees_approved: number;
    total_fees_pending: number;
    manual_course_fee_income_total: number;
    manual_all_fee_cats_total: number;
    course_cat_diff_vs_all_fees: number;
    linked_income_count: number;
    linked_income_total: number;
    branch_summary: BranchSummary[];
  };
  rows: ReconRow[];
}

interface DrilldownPayload {
  month: string;
  branch_id: number;
  branch_name: string;
  linked: Array<{ id: number; sname?: string; paiddate: string; paidamount: string; linked_income_id: number }>;
  matched: Array<{
    fee: { id: number; sname?: string; paiddate: string; paidamount: string };
    income: { id: number; invoiceDate: string; amount: string; title?: string; recever?: string };
  }>;
  unmatched_fees: Array<{ id: number; sname?: string; paiddate: string; paidamount: string; status: number }>;
  unmatched_manual: Array<{
    id: number;
    invoiceDate: string;
    amount: string;
    title?: string;
    recever?: string;
    category_name?: string;
    manual_override_reason?: string | null;
  }>;
}

export default function FeeReconciliationPage() {
  const [mode, setMode] = useState<"history" | "ongoing">("history");
  const [branchId, setBranchId] = useState("");
  const [year, setYear] = useState("");
  const [data, setData] = useState<ReconPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [drill, setDrill] = useState<DrilldownPayload | null>(null);
  const [drillLoading, setDrillLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ mode });
      if (branchId) qs.set("branch_id", branchId);
      if (year) qs.set("year", year);
      const res = await apiFetch<ReconPayload>(`/admin/reports/fee-reconciliation?${qs.toString()}`, {
        authRole: "admin",
      });
      setData(res.data || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load fee reconciliation report.");
    } finally {
      setLoading(false);
    }
  }, [mode, branchId, year]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function openDrilldown(row: ReconRow) {
    setDrillLoading(true);
    setDrill(null);
    setError("");
    try {
      const res = await apiFetch<DrilldownPayload>(
        `/admin/reports/fee-reconciliation/drilldown?month=${encodeURIComponent(row.month)}&branch_id=${row.branch_id}`,
        { authRole: "admin" }
      );
      setDrill(res.data || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load drilldown details.");
    } finally {
      setDrillLoading(false);
    }
  }

  const s = data?.summary;

  return (
    <AdminShell activeKey="reports">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <div>
          <h1 className="h3 mb-1 text-gray-800">
            <FaIcon name="git-diff" className="me-2" />Fee Reconciliation Report
          </h1>
          <div className="small text-muted">
            Forward-only auto-post go-live: <strong>{data?.effective_date || "2026-12-20"}</strong> · Status:{" "}
            {data?.auto_income_enabled ? (
              <span className="badge bg-success">Enabled</span>
            ) : (
              <span className="badge bg-secondary">Disabled</span>
            )}
          </div>
        </div>
        <div className="d-flex gap-2">
          <Link href="/admin/payments/all" className="btn btn-outline-primary btn-sm">
            Fee Transactions
          </Link>
          <Link href="/admin/report" className="btn btn-secondary btn-sm">
            Back to Reports
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Summary Explanation Cards */}
      {s && (
        <div className="row g-3 mb-4">
          <div className="col-md-3 col-6">
            <div className="tile p-3 h-100 mb-0">
              <div className="small text-muted">All Fees (Course + BTEB + NSDA)</div>
              <div className="h5 fw-bold text-primary mb-0">৳ {formatMoney(s.total_fees_all)}</div>
              <div className="small text-muted">Pending: ৳ {formatMoney(s.total_fees_pending)}</div>
            </div>
          </div>
          <div className="col-md-3 col-6">
            <div className="tile p-3 h-100 mb-0">
              <div className="small text-muted">Manual &ldquo;কোর্স ফি&rdquo; (#1 + #42)</div>
              <div className="h5 fw-bold text-success mb-0">৳ {formatMoney(s.manual_course_fee_income_total)}</div>
              <div className="small text-muted">All fee cats: ৳ {formatMoney(s.manual_all_fee_cats_total)}</div>
            </div>
          </div>
          <div className="col-md-3 col-6">
            <div className="tile p-3 h-100 mb-0">
              <div className="small text-muted">Combined Historical Diff (#1+#42 vs Fees)</div>
              <div className={`h5 fw-bold mb-0 ${Math.abs(s.course_cat_diff_vs_all_fees) < 1000 ? "text-success" : "text-warning"}`}>
                {s.course_cat_diff_vs_all_fees >= 0 ? "+" : ""}৳ {formatMoney(s.course_cat_diff_vs_all_fees)}
              </div>
              <div className="small text-muted">Historical Branch 2 mapped → #3 Khaserhat</div>
            </div>
          </div>
          <div className="col-md-3 col-6">
            <div className="tile p-3 h-100 mb-0">
              <div className="small text-muted">Auto-Posted (Linked Fee Incomes)</div>
              <div className="h5 fw-bold text-info mb-0">৳ {formatMoney(s.linked_income_total)}</div>
              <div className="small text-muted">{s.linked_income_count} linked row(s)</div>
            </div>
          </div>
        </div>
      )}

      {/* Per-Branch Totals */}
      {s && s.branch_summary.length > 0 && (
        <div className="tile mb-4">
          <h2 className="h6 fw-bold mb-3">Branch Summary (All History)</h2>
          <div className="table-responsive">
            <table className="table table-sm table-bordered align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Branch</th>
                  <th className="text-end">Total Fees</th>
                  <th className="text-end">Manual Fee Income</th>
                  <th className="text-end">Linked (Auto-Posted)</th>
                  <th className="text-end">Income − Fees Gap</th>
                </tr>
              </thead>
              <tbody>
                {s.branch_summary.map((b) => (
                  <tr key={b.branch_id}>
                    <td className="fw-semibold">{b.branch_name} (#{b.branch_id})</td>
                    <td className="text-end">৳ {formatMoney(b.fees_total)}</td>
                    <td className="text-end">৳ {formatMoney(b.manual_fee_income_total)}</td>
                    <td className="text-end text-info fw-semibold">৳ {formatMoney(b.linked_income_total)}</td>
                    <td className={`text-end fw-semibold ${b.gap === 0 ? "text-success" : "text-danger"}`}>
                      {b.gap >= 0 ? "+" : ""}৳ {formatMoney(b.gap)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tabs + Filters */}
      <div className="tile">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="btn-group btn-group-sm" role="group">
            <button
              type="button"
              className={`btn ${mode === "history" ? "btn-primary" : "btn-outline-primary"}`}
              onClick={() => setMode("history")}
            >
              History (Fees vs Manual Income)
            </button>
            <button
              type="button"
              className={`btn ${mode === "ongoing" ? "btn-primary" : "btn-outline-primary"}`}
              onClick={() => setMode("ongoing")}
            >
              Ongoing (Linked vs Manual from Go-Live)
            </button>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <select
              className="form-select form-select-sm"
              style={{ width: 220 }}
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
            >
              <option value="">All Branches (#1 &amp; #3)</option>
              {(data?.branches || []).map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.bname} (#{b.id})
                </option>
              ))}
            </select>
            <select
              className="form-select form-select-sm"
              style={{ width: 120 }}
              value={year}
              onChange={(e) => setYear(e.target.value)}
            >
              <option value="">All Years</option>
              {(data?.years || []).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-responsive">
          {loading ? (
            <div className="p-4 text-center text-muted">Loading reconciliation...</div>
          ) : (
            <table className="table table-bordered table-hover table-sm align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Month</th>
                  <th>Branch</th>
                  <th className="text-end">Approved Fees</th>
                  <th className="text-end">Auto-Posted (Linked)</th>
                  <th className="text-end">Manual Fee Income</th>
                  <th className="text-end">Total Fee Income</th>
                  <th className="text-end">Gap (Inc − Fee)</th>
                  <th className="text-center">Drilldown</th>
                </tr>
              </thead>
              <tbody>
                {!data || data.rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-muted py-4">
                      {mode === "ongoing"
                        ? `No fee or fee-income entries on or after ${data?.effective_date || "2026-12-20"} yet.`
                        : "No records found."}
                    </td>
                  </tr>
                ) : (
                  data.rows.map((r) => (
                    <tr key={`${r.month}-${r.branch_id}`}>
                      <td className="fw-semibold text-nowrap">{r.month}</td>
                      <td>{r.branch_name} (#{r.branch_id})</td>
                      <td className="text-end">
                        ৳ {formatMoney(r.fees_total)} <span className="small text-muted">({r.fees_count})</span>
                      </td>
                      <td className="text-end text-info fw-semibold">
                        ৳ {formatMoney(r.linked_income_total)} <span className="small text-muted">({r.linked_income_count})</span>
                      </td>
                      <td className="text-end">
                        ৳ {formatMoney(r.manual_income_total)} <span className="small text-muted">({r.manual_income_count})</span>
                      </td>
                      <td className="text-end fw-semibold">৳ {formatMoney(r.income_total)}</td>
                      <td className={`text-end fw-bold ${r.gap === 0 ? "text-success" : "text-danger"}`}>
                        {r.gap >= 0 ? "+" : ""}৳ {formatMoney(r.gap)}
                      </td>
                      <td className="text-center">
                        <button type="button" className="btn btn-sm btn-outline-secondary py-0 px-2" onClick={() => openDrilldown(r)}>
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Drilldown Modal */}
      {(drillLoading || drill) && (
        <div className="innova-admin-modal-backdrop" onClick={() => !drillLoading && setDrill(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "900px", maxHeight: "88vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0">
                {drill ? `Row-wise Reconciliation — ${drill.branch_name} (${drill.month})` : "Loading details..."}
              </h2>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setDrill(null)}>
                Close
              </button>
            </div>
            <div className="innova-admin-modal-body small">
              {drillLoading || !drill ? (
                <div className="p-4 text-center text-muted">Loading...</div>
              ) : (
                <div className="d-flex flex-column gap-3">
                  <div>
                    <div className="fw-bold text-info mb-1">Auto-Posted (Linked): {drill.linked.length}</div>
                    {drill.linked.length > 0 && (
                      <table className="table table-sm table-bordered mb-0">
                        <thead className="table-light">
                          <tr><th>Fee #</th><th>Date</th><th>Student</th><th className="text-end">Amount</th><th>Income #</th></tr>
                        </thead>
                        <tbody>
                          {drill.linked.map((f) => (
                            <tr key={f.id}>
                              <td>#{f.id}</td><td>{f.paiddate}</td><td>{f.sname || "-"}</td>
                              <td className="text-end">৳ {formatMoney(f.paidamount)}</td>
                              <td>
                                <Link href={`/admin/income/${f.linked_income_id}/view`}>#{f.linked_income_id}</Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  <div>
                    <div className="fw-bold text-success mb-1">Matched (Same Date + Amount): {drill.matched.length}</div>
                    {drill.matched.length > 0 && (
                      <table className="table table-sm table-bordered mb-0">
                        <thead className="table-light">
                          <tr><th>Date</th><th>Fee # / Student</th><th>Manual Income #</th><th className="text-end">Amount</th></tr>
                        </thead>
                        <tbody>
                          {drill.matched.map((m, idx) => (
                            <tr key={idx}>
                              <td>{m.fee.paiddate}</td>
                              <td>#{m.fee.id} {m.fee.sname || ""}</td>
                              <td>#{m.income.id} {m.income.recever || m.income.title || ""}</td>
                              <td className="text-end">৳ {formatMoney(m.fee.paidamount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  <div className="row g-3">
                    <div className="col-md-6">
                      <div className="fw-bold text-danger mb-1">Unmatched Fees: {drill.unmatched_fees.length}</div>
                      {drill.unmatched_fees.length === 0 ? (
                        <div className="text-muted">None</div>
                      ) : (
                        <table className="table table-sm table-bordered mb-0">
                          <thead className="table-light"><tr><th>Fee #</th><th>Date</th><th>Student</th><th className="text-end">Amount</th></tr></thead>
                          <tbody>
                            {drill.unmatched_fees.map((f) => (
                              <tr key={f.id}>
                                <td>#{f.id}</td><td>{f.paiddate}</td><td>{f.sname || "-"}</td>
                                <td className="text-end">৳ {formatMoney(f.paidamount)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                    <div className="col-md-6">
                      <div className="fw-bold text-warning mb-1">Unmatched Manual Incomes: {drill.unmatched_manual.length}</div>
                      {drill.unmatched_manual.length === 0 ? (
                        <div className="text-muted">None</div>
                      ) : (
                        <table className="table table-sm table-bordered mb-0">
                          <thead className="table-light"><tr><th>Inc #</th><th>Date</th><th>Category / Note</th><th className="text-end">Amount</th></tr></thead>
                          <tbody>
                            {drill.unmatched_manual.map((i) => (
                              <tr key={i.id}>
                                <td>#{i.id}</td><td>{i.invoiceDate}</td>
                                <td>
                                  <div>{i.category_name || i.title} {i.recever ? `(${i.recever})` : ""}</div>
                                  {i.manual_override_reason && (
                                    <div className="text-muted fst-italic">Reason: {i.manual_override_reason}</div>
                                  )}
                                </td>
                                <td className="text-end">৳ {formatMoney(i.amount)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
