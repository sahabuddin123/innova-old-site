"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";
import { ModalSkeleton, TableSkeleton } from "@/components/ui/Skeleton";

interface LoanRow {
  id: number;
  bank_name: string;
  shareholder_id: number | null;
  shareholder_name: string;
  branch_name: string;
  loan_amount: number;
  interest_rate: number;
  interest_method: string;
  is_interest_only?: boolean;
  loan_term_months: number;
  emi_amount: number;
  total_payable: number;
  total_paid: number;
  outstanding: number;
  total_savings: number;
  paid_count: number;
  scheduled_count: number;
  overdue_count: number;
  pending_approval_count: number;
  loan_date: string | null;
  maturity_date: string | null;
  computed_status: "active" | "overdue" | "settled";
}

interface PortfolioSummary {
  total_loans: number;
  active_loans: number;
  overdue_loans: number;
  settled_loans: number;
  total_principal: number;
  total_payable: number;
  total_paid: number;
  total_outstanding: number;
  due_this_month: number;
  due_this_month_count: number;
  overdue_amount: number;
  overdue_count: number;
  pending_approval_count: number;
}

function fmtTaka(val: number): string {
  return `৳${Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(`${val.slice(0, 10)}T00:00:00+06:00`);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

function currentMonthIso(): string {
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }).slice(0, 7);
  } catch {
    return new Date().toISOString().slice(0, 7);
  }
}

export default function BankLoansListPage() {
  const [rows, setRows] = useState<LoanRow[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioSummary | null>(null);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 15, total: 0, from: 0, to: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<LoanRow | null>(null);
  const [deletePreview, setDeletePreview] = useState<{
    installments_count: number;
    paid_installments_count: number;
    linked_expenses_count: number;
    linked_expenses_total: number;
  } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Generate Monthly EMIs modal
  const [showGenModal, setShowGenModal] = useState(false);
  const [genMonth, setGenMonth] = useState(currentMonthIso());
  const [genForce, setGenForce] = useState(false);
  const [generating, setGenerating] = useState(false);

  const loadLoans = useCallback(() => {
    setLoading(true);
    setErr("");
    const qs = new URLSearchParams({ page: String(page), per_page: "15" });
    if (search.trim()) qs.set("search", search.trim());
    if (statusFilter) qs.set("status", statusFilter);

    apiFetch<LoanRow[]>(`/admin/bank-loans?${qs.toString()}`, { authRole: "admin" })
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
        const m = (res.meta || {}) as Record<string, unknown>;
        setMeta({
          current_page: Number(m.current_page ?? 1),
          last_page: Number(m.last_page ?? 1),
          per_page: Number(m.per_page ?? 15),
          total: Number(m.total ?? 0),
          from: Number(m.from ?? 0),
          to: Number(m.to ?? 0),
        });
        if (m.portfolio && typeof m.portfolio === "object") {
          setPortfolio(m.portfolio as PortfolioSummary);
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load bank loans."))
      .finally(() => setLoading(false));
  }, [page, search, statusFilter]);

  useEffect(() => {
    const t = setTimeout(loadLoans, 180);
    return () => clearTimeout(t);
  }, [loadLoans]);

  async function openDeleteModal(loan: LoanRow) {
    setDeleteTarget(loan);
    setDeletePreview(null);
    setLoadingPreview(true);
    setErr("");
    try {
      const res = await apiFetch<{
        installments_count: number;
        paid_installments_count: number;
        linked_expenses_count: number;
        linked_expenses_total: number;
      }>(`/admin/bank-loans/${loan.id}/delete-preview`, { authRole: "admin" });
      if (res.data) setDeletePreview(res.data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to inspect loan delete impact.");
    } finally {
      setLoadingPreview(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch<{
        deleted_installments?: number;
        deleted_expenses?: number;
        deleted_expenses_total?: number;
      }>(`/admin/bank-loans/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      const d = res.data;
      setMsg(
        `Deleted loan #${deleteTarget.id} (${deleteTarget.bank_name}) — ${d?.deleted_installments ?? 0} installment(s) and ${d?.deleted_expenses ?? 0} linked expense(s) (${fmtTaka(d?.deleted_expenses_total ?? 0)}) removed.`
      );
      setDeleteTarget(null);
      setDeletePreview(null);
      loadLoans();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to delete loan.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleGenerateNow() {
    setGenerating(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/admin/emi-installments/generate", {
        method: "POST",
        authRole: "admin",
        body: { billing_month: genMonth, force: genForce },
      });
      setMsg(res.message || "Generation check complete.");
      setShowGenModal(false);
      loadLoans();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <AdminShell activeKey="bank-loans">
      <div className="d-sm-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <div>
          <h1 className="h3 mb-1 text-gray-800">
            <FaIcon name="bank" className="me-2" />Bank &amp; NGO Loans
          </h1>
          <div className="small text-muted">
            Monthly installments auto-generate 7 days before month-end (due last day of month) as Pending Approval.
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link href="/admin/emi-installment" className="btn btn-sm btn-outline-primary">
            <FaIcon name="list-checks" className="me-1" />EMI Installments
          </Link>
          <Can perm="installment-generate">
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowGenModal(true)} data-testid="loans-generate-now-btn">
              <FaIcon name="arrows-clockwise" className="me-1" />Generate Now
            </button>
          </Can>
          <Can perm="bank-loan-create">
            <Link href="/admin/bank-loan/create" className="btn btn-sm btn-primary">
              <FaIcon name="plus" className="me-1" />Add Bank Loan
            </Link>
          </Can>
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      {/* Portfolio KPI Cards */}
      {portfolio && (
        <div className="row g-3 mb-4" data-testid="loan-portfolio-kpis">
          <div className="col-6 col-lg-2">
            <div className="card shadow-sm border-start border-primary border-3 h-100">
              <div className="card-body py-2 px-3">
                <div className="text-muted text-uppercase fw-bold" style={{ fontSize: 10 }}>Principal ({portfolio.total_loans})</div>
                <div className="fs-6 fw-bold">{fmtTaka(portfolio.total_principal)}</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-lg-2">
            <div className="card shadow-sm border-start border-info border-3 h-100">
              <div className="card-body py-2 px-3">
                <div className="text-muted text-uppercase fw-bold" style={{ fontSize: 10 }}>Total Payable</div>
                <div className="fs-6 fw-bold">{fmtTaka(portfolio.total_payable)}</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-lg-2">
            <div className="card shadow-sm border-start border-success border-3 h-100">
              <div className="card-body py-2 px-3">
                <div className="text-muted text-uppercase fw-bold" style={{ fontSize: 10 }}>Total Paid</div>
                <div className="fs-6 fw-bold text-success">{fmtTaka(portfolio.total_paid)}</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-lg-2">
            <div className="card shadow-sm border-start border-danger border-3 h-100">
              <div className="card-body py-2 px-3">
                <div className="text-muted text-uppercase fw-bold" style={{ fontSize: 10 }}>Outstanding</div>
                <div className="fs-6 fw-bold text-danger">{fmtTaka(portfolio.total_outstanding)}</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-lg-2">
            <Link href="/admin/emi-installment?overdue=1" className="text-decoration-none">
              <div className="card shadow-sm border-start border-danger border-3 h-100">
                <div className="card-body py-2 px-3">
                  <div className="text-danger text-uppercase fw-bold" style={{ fontSize: 10 }}>Overdue EMIs ({portfolio.overdue_count})</div>
                  <div className="fs-6 fw-bold text-danger">{fmtTaka(portfolio.overdue_amount)}</div>
                </div>
              </div>
            </Link>
          </div>
          <div className="col-6 col-lg-2">
            <Link href="/admin/emi-installment?display_status=pending_approval" className="text-decoration-none">
              <div className="card shadow-sm border-start border-warning border-3 h-100">
                <div className="card-body py-2 px-3">
                  <div className="text-warning-emphasis text-uppercase fw-bold" style={{ fontSize: 10 }}>Awaiting Approval</div>
                  <div className="fs-6 fw-bold text-dark">{portfolio.pending_approval_count} EMI(s)</div>
                </div>
              </div>
            </Link>
          </div>
        </div>
      )}

      <div className="card shadow-sm">
        <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="btn-group btn-group-sm">
            {[
              { v: "", l: "All Loans" },
              { v: "active", l: "Active" },
              { v: "overdue", l: "Overdue" },
              { v: "settled", l: "Settled" },
            ].map((st) => (
              <button
                key={st.v}
                type="button"
                className={`btn ${statusFilter === st.v ? "btn-primary" : "btn-outline-secondary"}`}
                onClick={() => { setStatusFilter(st.v); setPage(1); }}
              >
                {st.l}
              </button>
            ))}
          </div>
          <div className="d-flex gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search bank or shareholder..."
              className="form-control form-control-sm"
              style={{ width: 220 }}
            />
            {(search || statusFilter) && (
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => { setSearch(""); setStatusFilter(""); setPage(1); }}>
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-bordered table-hover align-middle small mb-0 table-sticky-actions" style={{ fontSize: "0.8rem" }}>
            <thead className="table-light">
              <tr>
                <th style={{ width: 38, padding: "10px 6px" }}>#</th>
                <th style={{ padding: "10px 8px" }}>Bank / NGO</th>
                <th style={{ padding: "10px 8px" }} className="d-none d-xxl-table-cell">Shareholder</th>
                <th className="text-end" style={{ padding: "10px 8px" }}>Principal</th>
                <th className="text-end" style={{ padding: "10px 8px" }}>Rate</th>
                <th className="text-end" style={{ padding: "10px 8px" }}>EMI</th>
                <th className="text-center" style={{ padding: "10px 8px" }}>Tenure</th>
                <th className="text-end" style={{ padding: "10px 8px" }}>Paid</th>
                <th className="text-end" style={{ padding: "10px 8px" }}>Outstanding</th>
                <th className="text-center" style={{ padding: "10px 8px" }}>Status</th>
                <th className="text-center" style={{ padding: "10px 8px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 ? (
                <tr><td colSpan={11} className="p-0 border-0"><TableSkeleton rows={6} columns={9} /></td></tr>
              ) : loading && rows.length > 0 ? (
                rows.map((r, idx) => (
                  <tr key={r.id} className="p17-table-updating">
                    <td className="text-muted" style={{ padding: "8px 6px" }}>{(meta.from || 1) + idx}</td>
                    <td style={{ padding: "8px 8px" }}>
                      <div className="fw-semibold">{r.bank_name}</div>
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        #{r.id} · {r.shareholder_name} · {fmtDate(r.loan_date)}
                      </div>
                    </td>
                    <td style={{ padding: "8px 8px" }} className="d-none d-xxl-table-cell">{r.shareholder_name}</td>
                    <td className="text-end fw-semibold text-nowrap">{fmtTaka(r.loan_amount)}</td>
                    <td className="text-end text-nowrap">{r.interest_rate}%</td>
                    <td className="text-end fw-semibold text-nowrap">{fmtTaka(r.emi_amount)}</td>
                    <td className="text-center text-nowrap">{r.is_interest_only ? "CC" : `${r.loan_term_months}m`}</td>
                    <td className="text-end text-success fw-semibold text-nowrap">{fmtTaka(r.total_paid)}</td>
                    <td className="text-end text-danger fw-semibold text-nowrap">{fmtTaka(r.outstanding)}</td>
                    <td className="text-center"><span className="badge bg-primary">Updating</span></td>
                    <td className="text-center text-nowrap" />
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr><td colSpan={11} className="text-center py-4 text-muted">No bank loans found.</td></tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id}>
                    <td className="text-muted" style={{ padding: "8px 6px" }}>{(meta.from || 1) + idx}</td>
                    <td style={{ padding: "8px 8px" }}>
                      <div className="fw-semibold">{r.bank_name}</div>
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        #{r.id} · {r.shareholder_name} · {fmtDate(r.loan_date)}
                      </div>
                    </td>
                    <td style={{ padding: "8px 8px" }} className="d-none d-xxl-table-cell">{r.shareholder_name}</td>
                    <td className="text-end fw-semibold text-nowrap">{fmtTaka(r.loan_amount)}</td>
                    <td className="text-end text-nowrap">
                      {r.interest_rate}%
                      <span className="text-muted ms-1 text-capitalize" style={{ fontSize: 10 }}>({r.interest_method})</span>
                    </td>
                    <td className="text-end fw-semibold text-nowrap">{fmtTaka(r.emi_amount)}</td>
                    <td className="text-center text-nowrap">
                      {r.is_interest_only ? (
                        <>
                          <div className="badge bg-info text-dark">CC / Interest-Only</div>
                          <div className="text-muted" style={{ fontSize: 10 }}>{r.paid_count} yr paid · {fmtTaka(r.emi_amount)}/yr</div>
                        </>
                      ) : (
                        <>
                          <div>{r.loan_term_months}m</div>
                          <div className="text-muted" style={{ fontSize: 10 }}>{r.paid_count}/{r.loan_term_months} paid</div>
                        </>
                      )}
                    </td>
                    <td className="text-end text-success fw-semibold text-nowrap">{fmtTaka(r.total_paid)}</td>
                    <td className="text-end text-danger fw-semibold text-nowrap">{fmtTaka(r.outstanding)}</td>
                    <td className="text-center">
                      {r.computed_status === "settled" ? (
                        <span className="badge bg-success">Settled</span>
                      ) : r.computed_status === "overdue" ? (
                        <span className="badge bg-danger">Overdue</span>
                      ) : (
                        <span className="badge bg-primary">Active</span>
                      )}
                      {r.pending_approval_count > 0 && (
                        <div className="mt-1">
                          <span className="badge bg-warning text-dark" style={{ fontSize: 10 }}>
                            {r.pending_approval_count} pending
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="text-center text-nowrap" style={{ padding: "8px 8px" }}>
                      <div className="p15-act-group">
                        <Link href={`/admin/bank-loan/${r.id}/view`} className="p15-act-btn" title="View Loan & Schedule" aria-label="View Loan & Schedule">
                          <FaIcon name="eye" />
                        </Link>
                        <Link href={`/admin/bank-loan/${r.id}/statement`} className="p15-act-btn" title="Printable Statement" aria-label="Printable Statement">
                          <FaIcon name="file-pdf" />
                        </Link>
                        <Can perm="bank-loan-edit">
                          <Link href={`/admin/bank-loan/${r.id}/edit`} className="p15-act-btn p15-act-primary" title="Edit Loan" aria-label="Edit Loan">
                            <FaIcon name="pencil-simple" />
                          </Link>
                        </Can>
                        <Can perm="bank-loan-delete">
                          <button type="button" className="p15-act-btn p15-act-danger" title="Delete Loan" aria-label="Delete Loan" onClick={() => openDeleteModal(r)}>
                            <FaIcon name="trash" />
                          </button>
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
          <span className="text-muted" data-testid="loans-pagination-label">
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
                <h5 className="modal-title fs-6 fw-bold">Generate Monthly Loan Installments</h5>
                <button type="button" className="btn-close" disabled={generating} onClick={() => setShowGenModal(false)} />
              </div>
              <div className="modal-body small d-flex flex-column gap-3">
                <p className="text-muted mb-0">
                  Generates one installment per active loan for the selected month (due date = last day of month, status = <strong>Generated — Pending Approval</strong>). Duplicate months and Settled loans are skipped automatically.
                </p>
                <div>
                  <label className="form-label fw-semibold">Billing Month</label>
                  <input type="month" value={genMonth} onChange={(e) => setGenMonth(e.target.value)} className="form-control form-control-sm" />
                </div>
                <label className="form-check-label">
                  <input type="checkbox" className="form-check-input me-2" checked={genForce} onChange={(e) => setGenForce(e.target.checked)} />
                  Bypass 7-day pre-month-end window (generate immediately for chosen month)
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={generating} onClick={() => setShowGenModal(false)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-primary" disabled={generating} onClick={handleGenerateNow} data-testid="confirm-generate-btn">
                  {generating ? "Generating..." : "Run Generator"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CASCADE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold text-danger">Confirm Delete Bank Loan (Cascade)</h5>
                <button type="button" className="btn-close" disabled={deleting} onClick={() => { setDeleteTarget(null); setDeletePreview(null); }} />
              </div>
              <div className="modal-body small">
                <p className="mb-2">
                  Are you sure you want to delete <strong>#{deleteTarget.id} — {deleteTarget.bank_name}</strong>?
                </p>
                {loadingPreview ? (
                  <ModalSkeleton lines={3} />
                ) : deletePreview ? (
                  <div className="border rounded p-3 bg-light mb-2">
                    <div className="d-flex justify-content-between mb-1">
                      <span>Installments to delete:</span>
                      <strong>{deletePreview.installments_count} ({deletePreview.paid_installments_count} paid)</strong>
                    </div>
                    <div className="d-flex justify-content-between mb-1">
                      <span>Linked EMI expenses to delete:</span>
                      <strong>{deletePreview.linked_expenses_count}</strong>
                    </div>
                    <div className="d-flex justify-content-between">
                      <span>Total linked expense amount:</span>
                      <strong className="text-danger">{fmtTaka(deletePreview.linked_expenses_total)}</strong>
                    </div>
                  </div>
                ) : null}
                <div className="alert alert-warning py-2 mb-0">
                  All listed installments and linked EMI expenses will be soft-deleted together so Financial Reports stay accurate (no orphan expenses).
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={deleting} onClick={() => { setDeleteTarget(null); setDeletePreview(null); }}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" disabled={deleting || loadingPreview} onClick={confirmDelete} data-testid="confirm-loan-cascade-delete-btn">
                  {deleting ? "Deleting..." : "Confirm Delete All"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
