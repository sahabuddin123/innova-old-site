"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import {
  FinanceEntryStatusBadge,
  InvoiceImageWithFallback,
  formatFinanceAmount,
  formatFinanceDate,
} from "@/components/admin/FinanceEntryStatusBadge";
import { FaIcon } from "@/components/admin/FaIcon";
import { TableSkeleton, UpdatingIndicator } from "@/components/ui/Skeleton";

interface BranchOption {
  id: number;
  bname: string;
}

interface CategoryOption {
  id: number;
  branch_id?: number | null;
  categoris: string;
}

interface FinanceRecord {
  id: number;
  branch_id?: number | null;
  categoris_id?: number | null;
  bookNO?: string | null;
  invoiceID?: string | null;
  invoiceDate?: string | null;
  createDate?: string | null;
  title?: string | null;
  seller?: string | null;
  recever?: string | null;
  description?: string | null;
  amount?: string | number | null;
  IsActive?: number | null;
  image?: string | null;
  branches?: { id: number; bname: string } | null;
  income_category?: { id: number; categoris: string } | null;
  expanse_category?: { id: number; categoris: string } | null;
}

interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

interface FinanceListPageProps {
  kind: "income" | "expense";
}

export default function FinanceListPage({ kind }: FinanceListPageProps) {
  const isIncome = kind === "income";
  const endpoint = isIncome ? "/admin/incomes" : "/admin/expenses";
  const catEndpoint = isIncome ? "/admin/income-categories" : "/admin/expense-categories";
  const basePath = isIncome ? "/admin/income" : "/admin/expance";
  const activeKey = isIncome ? "incomes" : "expenses";
  const pageTitle = isIncome ? "Income" : "Expense";

  const [rows, setRows] = useState<FinanceRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);

  const [branchFilter, setBranchFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [loadingCats, setLoadingCats] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [shortViewRow, setShortViewRow] = useState<FinanceRecord | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    apiFetch<BranchOption[]>("/admin/branches?per_page=500", { authRole: "admin" })
      .then((res) => setBranches(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  // Branch -> Category cascade for filter dropdown
  useEffect(() => {
    if (!branchFilter) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setLoadingCats(true);
    });
    apiFetch<CategoryOption[]>(`${catEndpoint}?branch_id=${encodeURIComponent(branchFilter)}&per_page=500`, {
      authRole: "admin",
    })
      .then((res) => {
        if (active) setCategories(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (active) setCategories([]);
      })
      .finally(() => {
        if (active) setLoadingCats(false);
      });
    return () => {
      active = false;
    };
  }, [branchFilter, catEndpoint]);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams();
        qs.set("per_page", "25");
        qs.set("page", String(page));
        if (branchFilter) qs.set("branch_id", branchFilter);
        if (categoryFilter) qs.set("categoris_id", categoryFilter);
        if (statusFilter) qs.set("IsActive", statusFilter);
        if (fromDate) qs.set("from", fromDate);
        if (toDate) qs.set("to", toDate);
        if (debouncedSearch) qs.set("search", debouncedSearch);

        const res = await apiFetch<FinanceRecord[]>(`${endpoint}?${qs.toString()}`, {
          authRole: "admin",
          signal,
        });
        setRows(Array.isArray(res.data) ? res.data : []);
        setMeta((res.meta as PaginationMeta) || null);
      } catch (err) {
        if (signal?.aborted || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load records.");
      } finally {
        setLoading(false);
      }
    },
    [endpoint, page, branchFilter, categoryFilter, statusFilter, fromDate, toDate, debouncedSearch]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void loadData(ctrl.signal);
      }
    });
    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [loadData]);

  async function confirmDelete() {
    if (!deleteTargetId) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`${endpoint}/${deleteTargetId}`, { method: "DELETE", authRole: "admin" });
      setMessage(`${pageTitle} #${deleteTargetId} deleted successfully.`);
      setDeleteTargetId(null);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  function resetFilters() {
    setBranchFilter("");
    setCategories([]);
    setCategoryFilter("");
    setStatusFilter("");
    setFromDate("");
    setToDate("");
    setSearch("");
    setPage(1);
  }

  const getCategoryName = (row: FinanceRecord) =>
    (isIncome ? row.income_category?.categoris : row.expanse_category?.categoris) || "-";

  const permPrefix = isIncome ? "income" : "expanse";

  return (
    <AdminShell activeKey={activeKey}>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="p14-page-title mb-0">
          <FaIcon name={isIncome ? "arrow-circle-down-left" : "arrow-circle-up-right"} />
          <span>{pageTitle}</span>
        </h1>
        <Can perm={`${permPrefix}-create`}>
          <Link href={`${basePath}/create`} className="btn btn-primary text-nowrap">
            + {isIncome ? "Add Income" : "Add Expense"}
          </Link>
        </Can>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tile">
        {/* Filter bar */}
        <div className="row g-2 align-items-end mb-3">
          <div className="col-md-2">
            <label htmlFor="filter-branch" className="form-label small fw-semibold mb-1">
              শাখা (Branch)
            </label>
            <select
              id="filter-branch"
              className="form-select form-select-sm"
              value={branchFilter}
              onChange={(e) => {
                const next = e.target.value;
                setBranchFilter(next);
                setCategoryFilter("");
                if (!next) setCategories([]);
                setPage(1);
              }}
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.bname}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-2">
            <label htmlFor="filter-category" className="form-label small fw-semibold mb-1">
              খাত (Category)
            </label>
            <select
              id="filter-category"
              className="form-select form-select-sm"
              value={categoryFilter}
              disabled={!branchFilter || loadingCats}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">
                {!branchFilter ? "Select branch first" : loadingCats ? "Loading..." : "All Branch Categories"}
              </option>
              {categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.categoris}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-2">
            <label htmlFor="filter-status" className="form-label small fw-semibold mb-1">
              স্ট্যাটাস (Status)
            </label>
            <select
              id="filter-status"
              className="form-select form-select-sm"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Status</option>
              <option value="1">Pending</option>
              <option value="2">Accept</option>
              <option value="3">Restricted</option>
            </select>
          </div>

          <div className="col-md-2">
            <label htmlFor="filter-from" className="form-label small fw-semibold mb-1">
              From Date
            </label>
            <input
              id="filter-from"
              type="date"
              className="form-control form-control-sm"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="col-md-2">
            <label htmlFor="filter-to" className="form-label small fw-semibold mb-1">
              To Date
            </label>
            <input
              id="filter-to"
              type="date"
              className="form-control form-control-sm"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="col-md-2">
            <label htmlFor="filter-search" className="form-label small fw-semibold mb-1">
              Search
            </label>
            <div className="d-flex gap-1">
              <input
                id="filter-search"
                type="search"
                className="form-control form-control-sm"
                placeholder="Search title, invoice..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
              {(branchFilter || categoryFilter || statusFilter || fromDate || toDate || search) && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  title="Reset filters"
                  onClick={resetFilters}
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="small text-muted mb-2">
          {meta ? `${meta.total.toLocaleString()} total records` : `${rows.length} records`}
        </div>

        <div className="table-responsive">
          {loading && rows.length === 0 ? (
            <TableSkeleton rows={8} columns={isIncome ? 10 : 9} />
          ) : (
            <div className={loading && rows.length > 0 ? "p17-table-updating" : ""} aria-busy={loading}>
              {loading && rows.length > 0 && (
                <div className="d-flex justify-content-end mb-2">
                  <UpdatingIndicator />
                </div>
              )}
            <table className="table table-bordered table-hover align-middle table-sticky-actions">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  {isIncome && <th>বই নং</th>}
                  <th>মেমো নং</th>
                  <th>মেমো তারিখ</th>
                  <th>শিরোনাম</th>
                  <th>খাতের নাম</th>
                  <th>শাখার নাম</th>
                  <th className="text-end">টাকার পরিমাণ</th>
                  <th>স্ট্যাটাস</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={isIncome ? 10 : 9} className="text-center text-muted py-4">
                      No records found.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      <td className="text-nowrap">{row.id}</td>
                      {isIncome && <td className="text-nowrap">{row.bookNO || "-"}</td>}
                      <td className="text-nowrap">{row.invoiceID || "-"}</td>
                      <td className="text-nowrap">{formatFinanceDate(row.invoiceDate)}</td>
                      <td style={{ minWidth: "150px" }}>{row.title || "-"}</td>
                      <td>
                        <span className="badge bg-light text-dark border">{getCategoryName(row)}</span>
                      </td>
                      <td>
                        <span className="badge bg-primary-subtle text-primary border border-primary-subtle">
                          {row.branches?.bname || "-"}
                        </span>
                      </td>
                      <td className="text-end text-nowrap fw-semibold">{formatFinanceAmount(row.amount)}</td>
                      <td className="text-nowrap">
                        <FinanceEntryStatusBadge value={row.IsActive} />
                      </td>
                      <td className="text-center text-nowrap">
                        <div className="p15-act-group" role="group">
                          <Can anyOf={[`${permPrefix}-view`, `${permPrefix}-list`]}>
                            <button
                              type="button"
                              className="p15-act-btn p15-act-success"
                              title="Quick Short View"
                              aria-label="Quick Short View"
                              onClick={() => setShortViewRow(row)}
                            >
                              <FaIcon name="list-checks" />
                            </button>
                            <Link href={`${basePath}/${row.id}/view`} className="p15-act-btn" title="View Voucher" aria-label="View Voucher">
                              <FaIcon name="eye" />
                            </Link>
                          </Can>
                          <Can perm={`${permPrefix}-edit`}>
                            <Link href={`${basePath}/${row.id}/edit`} className="p15-act-btn p15-act-primary" title="Edit Entry" aria-label="Edit Entry">
                              <FaIcon name="pencil-simple" />
                            </Link>
                          </Can>
                          <Can perm={`${permPrefix}-delete`}>
                            <button
                              type="button"
                              className="p15-act-btn p15-act-danger"
                              title="Delete Entry"
                              aria-label="Delete Entry"
                              onClick={() => setDeleteTargetId(row.id)}
                            >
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
          )}
        </div>

        {meta && meta.last_page > 1 && (
          <div className="d-flex justify-content-between align-items-center mt-3">
            <div className="small text-muted">
              Page {meta.current_page} of {meta.last_page} ({meta.total.toLocaleString()} total)
            </div>
            <div className="btn-group btn-group-sm">
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={meta.current_page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={meta.current_page >= meta.last_page}
                onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Short View Modal */}
      {shortViewRow && (
        <div
          className="modal fade show d-block"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: "rgba(15, 23, 42, 0.55)" }}
          onClick={() => setShortViewRow(null)}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  {isIncome ? "Income" : "Expense"} Short View — #{shortViewRow.id}
                </h5>
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setShortViewRow(null)} />
              </div>
              <div className="modal-body">
                <div className="row g-3 align-items-start">
                  <div className="col-md-4">
                    <InvoiceImageWithFallback
                      src={shortViewRow.image}
                      alt={shortViewRow.title || `Invoice #${shortViewRow.id}`}
                      height={220}
                    />
                  </div>
                  <div className="col-md-8">
                    <table className="table table-bordered table-sm mb-0">
                      <tbody>
                        <tr>
                          <th className="bg-light" style={{ width: "42%" }}>
                            {isIncome ? "Sell / Collect Date" : "Buy Date"}
                          </th>
                          <td>{formatFinanceDate(shortViewRow.invoiceDate)}</td>
                        </tr>
                        <tr>
                          <th className="bg-light">Invoice ID</th>
                          <td>{shortViewRow.invoiceID || "-"}</td>
                        </tr>
                        {isIncome && (
                          <tr>
                            <th className="bg-light">Book No</th>
                            <td>{shortViewRow.bookNO || "-"}</td>
                          </tr>
                        )}
                        <tr>
                          <th className="bg-light">{isIncome ? "Buyer / Received From" : "Buyer / Paid To"}</th>
                          <td>{shortViewRow.recever || "-"}</td>
                        </tr>
                        <tr>
                          <th className="bg-light">{isIncome ? "Seller / Accounts Name" : "Seller Name"}</th>
                          <td>{shortViewRow.seller || "-"}</td>
                        </tr>
                        <tr>
                          <th className="bg-light">Invoice / Payslip Title</th>
                          <td>{shortViewRow.title || "-"}</td>
                        </tr>
                        <tr>
                          <th className="bg-light">Branch / Category</th>
                          <td>
                            {shortViewRow.branches?.bname || "-"} / {getCategoryName(shortViewRow)}
                          </td>
                        </tr>
                        <tr>
                          <th className="bg-light">Total Amount</th>
                          <td className="fw-bold text-primary">{formatFinanceAmount(shortViewRow.amount)} BDT</td>
                        </tr>
                        <tr>
                          <th className="bg-light">Status</th>
                          <td>
                            <FinanceEntryStatusBadge value={shortViewRow.IsActive} />
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <Link href={`${basePath}/${shortViewRow.id}/view`} className="btn btn-outline-info">
                  Full View
                </Link>
                <button type="button" className="btn btn-secondary" onClick={() => setShortViewRow(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Styled Delete Confirmation Modal */}
      {deleteTargetId !== null && (
        <div
          className="modal fade show d-block"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: "rgba(15, 23, 42, 0.55)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title text-danger">
                  <FaIcon name="warning-circle" className="me-2" />Confirm Delete
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  disabled={deleting}
                  onClick={() => setDeleteTargetId(null)}
                />
              </div>
              <div className="modal-body">
                Are you sure you want to delete {pageTitle} record <strong>#{deleteTargetId}</strong>?
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={deleting}
                  onClick={() => setDeleteTargetId(null)}
                >
                  Cancel
                </button>
                <button type="button" className="btn btn-danger" disabled={deleting} onClick={confirmDelete}>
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
