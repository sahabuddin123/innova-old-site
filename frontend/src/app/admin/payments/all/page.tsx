"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import {
  downloadPayslipPdf,
  formatMoney,
  formatShortDate,
  getPaymentMethodLabel,
  getPaymentTypeLabel,
  isPendingFeeStatus,
} from "@/lib/feeHelpers";
import { FaIcon } from "@/components/admin/FaIcon";
import { TableSkeleton, UpdatingIndicator, useDelayedLoading } from "@/components/ui/Skeleton";

interface FeeTransactionRow {
  id: number;
  student_id: number;
  branch_id?: number | null;
  branch_name?: string | null;
  linked_income_id?: number | null;
  paidamount: number | string;
  paymentType: string | number;
  channel?: number | string | null;
  paiddate?: string | null;
  paidremark?: string | null;
  trxID?: string | null;
  status?: number | string | null;
  method_label?: string;
  type_label?: string;
  student?: {
    id: number;
    sname?: string;
    phone?: string;
    image?: string | null;
  } | null;
}

interface CollectionBranch {
  id: number;
  bname: string;
}

interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export default function PaymentsAllPage() {
  const [rows, setRows] = useState<FeeTransactionRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "0" | "1">("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [approveTarget, setApproveTarget] = useState<FeeTransactionRow | null>(null);
  const [approveBranches, setApproveBranches] = useState<CollectionBranch[]>([]);
  const [approveBranchId, setApproveBranchId] = useState<string>("");
  const [revertTarget, setRevertTarget] = useState<FeeTransactionRow | null>(null);
  const [reverting, setReverting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FeeTransactionRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams();
        qs.set("per_page", "25");
        qs.set("page", String(page));
        if (debouncedSearch) qs.set("search", debouncedSearch);
        if (statusFilter !== "") qs.set("status", statusFilter);
        if (dateFrom) qs.set("from", dateFrom);
        if (dateTo) qs.set("to", dateTo);

        const res = await apiFetch<FeeTransactionRow[]>(`/admin/fees?${qs.toString()}`, {
          authRole: "admin",
          signal,
        });
        setRows(Array.isArray(res.data) ? res.data : []);
        setMeta((res.meta as PaginationMeta) || null);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load transactions.");
      } finally {
        setLoading(false);
      }
    },
    [page, debouncedSearch, statusFilter, dateFrom, dateTo]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    loadData(ctrl.signal);
    return () => ctrl.abort();
  }, [loadData]);

  async function openApproveModal(row: FeeTransactionRow) {
    setApproveTarget(row);
    setApproveBranchId(row.branch_id ? String(row.branch_id) : "");
    setError("");
    try {
      const res = await apiFetch<{ branches: CollectionBranch[]; default_branch_id: number }>(
        `/admin/fees/collection-branches?student_id=${row.student_id}`,
        { authRole: "admin" }
      );
      const list = Array.isArray(res.data?.branches) ? res.data.branches : [];
      setApproveBranches(list);
      if (!row.branch_id && res.data?.default_branch_id) {
        setApproveBranchId(String(res.data.default_branch_id));
      }
    } catch {
      setApproveBranches([
        { id: 1, bname: "হেড অফিস" },
        { id: 3, bname: "খাসেরহাট অফিস" },
      ]);
      if (!row.branch_id) setApproveBranchId("1");
    }
  }

  async function confirmApprove() {
    if (!approveTarget) return;
    setApprovingId(approveTarget.id);
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<{
        auto_posted_income_id?: number | null;
        student_totals?: { total_paid: number; total_due: number };
      }>(`/admin/fees/${approveTarget.id}/status`, {
        method: "PATCH",
        body: {
          status: 0,
          branch_id: approveBranchId ? Number(approveBranchId) : undefined,
        },
        authRole: "admin",
      });
      const totals = res.data?.student_totals;
      const incId = res.data?.auto_posted_income_id;
      const suffix =
        (incId ? ` Auto-posted to Income #${incId}.` : "") +
        (totals ? ` Total Paid: ৳${formatMoney(totals.total_paid)}, Due: ৳${formatMoney(totals.total_due)}.` : "");
      setMessage(`Transaction #${approveTarget.id} approved and marked Paid.${suffix}`);
      setApproveTarget(null);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approve failed.");
    } finally {
      setApprovingId(null);
    }
  }

  async function confirmRevert() {
    if (!revertTarget) return;
    setReverting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/fees/${revertTarget.id}/status`, {
        method: "PATCH",
        body: { status: 1 },
        authRole: "admin",
      });
      setMessage(
        `Transaction #${revertTarget.id} reverted to Pending.` +
          (revertTarget.linked_income_id ? ` Linked Income #${revertTarget.linked_income_id} removed.` : "")
      );
      setRevertTarget(null);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revert failed.");
    } finally {
      setReverting(false);
    }
  }

  async function handleDownload(id: number) {
    setDownloadingId(id);
    setError("");
    try {
      await downloadPayslipPdf(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF download failed.");
    } finally {
      setDownloadingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<{
        removed_linked_income?: boolean;
        student_totals?: { total_paid: number; total_due: number };
      }>(`/admin/fees/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      const totals = res.data?.student_totals;
      const suffix =
        (res.data?.removed_linked_income ? " Linked Income removed." : "") +
        (totals ? ` Total Paid: ৳${formatMoney(totals.total_paid)}, Due: ৳${formatMoney(totals.total_due)}.` : "");
      setMessage(`Transaction #${deleteTarget.id} deleted successfully.${suffix}`);
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  const showFeeSkel = useDelayedLoading(loading && rows.length === 0, 120);
  const isFeeUpdating = loading && rows.length > 0;

  return (
    <AdminShell activeKey="fees">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="p14-page-title mb-0">
          <FaIcon name="credit-card" />
          <span>All Fee Transactions</span>
        </h1>
        <div className="d-flex flex-wrap gap-2">
          <Link href="/admin/payments" className="btn btn-secondary btn-sm text-nowrap">
            Students List
          </Link>
          <Can perm="fees-create">
            <Link href="/admin/payments/0/create" className="btn btn-primary btn-sm text-nowrap">
              + Collect Fee
            </Link>
          </Can>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tile">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="d-flex flex-wrap align-items-center gap-2">
            {[
              { label: "All", val: "" as const },
              { label: "Paid / Approved", val: "0" as const },
              { label: "Pending", val: "1" as const },
            ].map((sf) => (
              <button
                key={sf.label}
                type="button"
                onClick={() => {
                  setStatusFilter(sf.val);
                  setPage(1);
                }}
                className={`btn btn-sm ${statusFilter === sf.val ? "btn-primary" : "btn-outline-secondary"}`}
              >
                {sf.label}
              </button>
            ))}
            <span className="small text-muted ms-1">
              {meta ? `${meta.total} total records` : `${rows.length} records`}
            </span>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <input
              type="date"
              aria-label="From date"
              className="form-control form-control-sm"
              style={{ width: 140 }}
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
            />
            <input
              type="date"
              aria-label="To date"
              className="form-control form-control-sm"
              style={{ width: 140 }}
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
            />
            <input
              type="search"
              className="form-control form-control-sm"
              style={{ width: 240 }}
              placeholder="Search Tnx ID, student, remark..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div className="table-responsive">
          {showFeeSkel ? (
            <TableSkeleton rows={8} columns={9} />
          ) : (
            <div className={isFeeUpdating ? "p17-table-updating" : ""} aria-busy={loading}>
              {isFeeUpdating && (
                <div className="d-flex justify-content-end mb-2">
                  <UpdatingIndicator />
                </div>
              )}
            <table className="table table-bordered table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Tnx ID</th>
                  <th>Student</th>
                  <th className="text-end">Pay Amount</th>
                  <th>Method</th>
                  <th>Branch / Income</th>
                  <th>Remarks</th>
                  <th>Pay Date</th>
                  <th>Status</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center text-muted py-4">
                      No transactions found.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    const pending = isPendingFeeStatus(row.status);
                    const methodLabel = row.method_label || getPaymentMethodLabel(row.channel);
                    const typeLabel = row.type_label || getPaymentTypeLabel(row.paymentType);
                    return (
                      <tr key={row.id}>
                        <td className="text-nowrap">
                          <div className="fw-semibold">#{row.id}</div>
                          {row.trxID && <div className="small text-muted">{row.trxID}</div>}
                        </td>
                        <td style={{ minWidth: 165 }}>
                          {row.student ? (
                            <div className="d-flex align-items-center gap-2">
                              {row.student.image && (
                                <img
                                  src={assetUrl(row.student.image)}
                                  alt=""
                                  style={{ width: 32, height: 32, objectFit: "cover", borderRadius: 6 }}
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).style.display = "none";
                                  }}
                                />
                              )}
                              <div>
                                <Link
                                  href={`/admin/payments/student/${row.student.id}/view`}
                                  className="fw-semibold text-decoration-none"
                                >
                                  {row.student.sname || `Student #${row.student_id}`}
                                </Link>
                                {row.student.phone && <div className="small text-muted">{row.student.phone}</div>}
                              </div>
                            </div>
                          ) : (
                            <span>#{row.student_id}</span>
                          )}
                        </td>
                        <td className="text-end text-nowrap fw-semibold">৳ {formatMoney(row.paidamount)}</td>
                        <td className="text-nowrap">
                          <div>{methodLabel}</div>
                          <div className="small text-muted">{typeLabel}</div>
                        </td>
                        <td className="text-nowrap small">
                          <div>{row.branch_name || (row.branch_id ? `Branch #${row.branch_id}` : <span className="text-muted">Historical</span>)}</div>
                          {row.linked_income_id ? (
                            <Link href={`/admin/income/${row.linked_income_id}/view`} className="badge bg-info-subtle text-info border text-decoration-none">
                              Income #{row.linked_income_id}
                            </Link>
                          ) : null}
                        </td>
                        <td style={{ minWidth: 140 }}>{row.paidremark?.trim() || row.trxID || "-"}</td>
                        <td className="text-nowrap">{formatShortDate(row.paiddate)}</td>
                        <td className="text-nowrap">
                          {pending ? (
                            <span className="badge bg-warning text-dark">Pending</span>
                          ) : (
                            <span className="badge bg-success">Paid / Approved</span>
                          )}
                        </td>
                        <td className="text-center text-nowrap">
                          <div className="p15-act-group" role="group">
                            {pending ? (
                              <Can perm="fees-approve">
                                <button
                                  type="button"
                                  className="p15-act-btn p15-act-success"
                                  disabled={approvingId === row.id}
                                  onClick={() => openApproveModal(row)}
                                  title="Approve & Mark Paid"
                                  aria-label="Approve & Mark Paid"
                                >
                                  <FaIcon name="check-circle" />
                                </button>
                              </Can>
                            ) : (
                              row.linked_income_id && (
                                <Can perm="fees-approve">
                                  <button
                                    type="button"
                                    className="p15-act-btn p15-act-warning"
                                    onClick={() => setRevertTarget(row)}
                                    title="Revert to Pending (removes linked Income)"
                                    aria-label="Revert to Pending"
                                  >
                                    <FaIcon name="arrows-clockwise" />
                                  </button>
                                </Can>
                              )
                            )}
                            <Can anyOf={["fees-view", "fees-list", "fees-log"]}>
                              <Link href={`/admin/payments/${row.id}/view`} className="p15-act-btn" title="View Payslip" aria-label="View Payslip">
                                <FaIcon name="receipt" />
                              </Link>
                              <button
                                type="button"
                                className="p15-act-btn p15-act-success"
                                disabled={downloadingId === row.id}
                                onClick={() => handleDownload(row.id)}
                                title="Download PDF"
                                aria-label="Download PDF"
                              >
                                <FaIcon name="file-pdf" />
                              </button>
                            </Can>
                            <Can perm="fees-edit">
                              <Link href={`/admin/payments/${row.id}/edit`} className="p15-act-btn p15-act-primary" title="Edit Fee" aria-label="Edit Fee">
                                <FaIcon name="pencil-simple" />
                              </Link>
                            </Can>
                            <Can perm="fees-delete">
                              <button
                                type="button"
                                className="p15-act-btn p15-act-danger"
                                onClick={() => setDeleteTarget(row)}
                                title="Delete Fee"
                                aria-label="Delete Fee"
                              >
                                <FaIcon name="trash" />
                              </button>
                            </Can>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
          )}
        </div>

        {meta && meta.last_page > 1 && (
          <div className="d-flex justify-content-between align-items-center mt-3 small text-muted">
            <span>
              Page {meta.current_page} of {meta.last_page} ({meta.total} total)
            </span>
            <div className="btn-group">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn btn-sm btn-outline-secondary">
                Prev
              </button>
              <button
                type="button"
                disabled={page >= meta.last_page}
                onClick={() => setPage((p) => p + 1)}
                className="btn btn-sm btn-outline-secondary"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {approveTarget && (
        <div className="innova-admin-modal-backdrop" onClick={() => !approvingId && setApproveTarget(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "460px" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0 text-success">Approve Fee Transaction #{approveTarget.id}</h2>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={Boolean(approvingId)}
                onClick={() => setApproveTarget(null)}
              >
                Close
              </button>
            </div>
            <div className="innova-admin-modal-body">
              <p className="mb-2 small">
                Student: <strong>{approveTarget.student?.sname || `#${approveTarget.student_id}`}</strong> — Amount:{" "}
                <strong>৳ {formatMoney(approveTarget.paidamount)}</strong> ({formatShortDate(approveTarget.paiddate)})
              </p>
              <div className="mb-3">
                <label className="form-label fw-semibold small mb-1" htmlFor="approve_branch_id">
                  Collecting Branch (Auto-Post Target) *
                </label>
                <select
                  id="approve_branch_id"
                  className="form-select form-select-sm"
                  value={approveBranchId}
                  onChange={(e) => setApproveBranchId(e.target.value)}
                >
                  {approveBranches.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.bname} (#{b.id})
                    </option>
                  ))}
                </select>
                <div className="form-text small">
                  Fees on/after go-live date auto-post to Income in this branch. Historical fees are skipped.
                </div>
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  disabled={Boolean(approvingId)}
                  onClick={() => setApproveTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-success"
                  disabled={Boolean(approvingId) || !approveBranchId}
                  onClick={confirmApprove}
                >
                  {approvingId ? "Approving..." : "Confirm Approve"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {revertTarget && (
        <div className="innova-admin-modal-backdrop" onClick={() => !reverting && setRevertTarget(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "430px" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0 text-warning">Revert Fee Transaction #{revertTarget.id}</h2>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={reverting}
                onClick={() => setRevertTarget(null)}
              >
                Close
              </button>
            </div>
            <div className="innova-admin-modal-body">
              <p className="mb-2 small">
                Revert <strong>#{revertTarget.id}</strong> (<strong>৳ {formatMoney(revertTarget.paidamount)}</strong>) to{" "}
                <strong>Pending</strong>?
              </p>
              {revertTarget.linked_income_id && (
                <div className="alert alert-warning py-2 small mb-3">
                  Linked Income <strong>#{revertTarget.linked_income_id}</strong> will be soft-deleted automatically.
                  Re-approving later restores the same linked income row.
                </div>
              )}
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  disabled={reverting}
                  onClick={() => setRevertTarget(null)}
                >
                  Cancel
                </button>
                <button type="button" className="btn btn-sm btn-warning" disabled={reverting} onClick={confirmRevert}>
                  {reverting ? "Reverting..." : "Confirm Revert"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="innova-admin-modal-backdrop" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "430px" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0 text-danger">Delete Fee Transaction</h2>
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
              <p className="mb-2">
                Are you sure you want to delete transaction <strong>#{deleteTarget.id}</strong> (
                <strong>৳ {formatMoney(deleteTarget.paidamount)}</strong>
                {deleteTarget.student?.sname ? ` — ${deleteTarget.student.sname}` : ""})?
              </p>
              <p className="small text-muted mb-3">Deleting this transaction will update the student&apos;s paid and due totals.</p>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </button>
                <button type="button" className="btn btn-sm btn-danger" disabled={deleting} onClick={confirmDelete}>
                  {deleting ? "Deleting..." : "Confirm Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
