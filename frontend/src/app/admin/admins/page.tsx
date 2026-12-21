"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import AdminShell, { Can, useAdminAuth } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface AdminRow {
  id: number;
  name: string;
  email: string;
  created_at?: string;
  roles?: Array<{ id: number; name: string }>;
}

interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  super_admin_count?: number;
}

type SortBy = "id" | "name" | "email" | "created_at";
type SortDir = "asc" | "desc";

function formatDate(val?: string): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function AdminsIndexInner() {
  const { admin: currentAdmin } = useAdminAuth();
  const [rows, setRows] = useState<AdminRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, per_page: 10, total: 0, super_admin_count: 1 });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("id");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const reqSeqRef = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const loadAdmins = useCallback(
    async (signal?: AbortSignal) => {
      const seq = ++reqSeqRef.current;
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams();
        qs.set("per_page", String(perPage));
        qs.set("page", String(page));
        qs.set("sort_by", sortBy);
        qs.set("sort_dir", sortDir);
        if (debouncedSearch) qs.set("search", debouncedSearch);

        const res = await apiFetch<AdminRow[]>(`/admin/admins?${qs.toString()}`, {
          authRole: "admin",
          signal,
        });
        if (signal?.aborted || seq !== reqSeqRef.current) return;
        setRows(Array.isArray(res.data) ? res.data : []);
        const m = res.meta as Partial<PaginationMeta> | undefined;
        setMeta({
          current_page: Number(m?.current_page || page),
          last_page: Number(m?.last_page || 1),
          per_page: Number(m?.per_page || perPage),
          total: Number(m?.total || 0),
          super_admin_count: typeof m?.super_admin_count === "number" ? m.super_admin_count : undefined,
        });
      } catch (err) {
        if (signal?.aborted || (err as { name?: string })?.name === "AbortError") return;
        if (seq !== reqSeqRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load admins.");
      } finally {
        if (!signal?.aborted && seq === reqSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [page, perPage, sortBy, sortDir, debouncedSearch]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      void loadAdmins(ctrl.signal);
    }, 0);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [loadAdmins]);

  function handleHeaderSort(col: SortBy) {
    setPage(1);
    if (sortBy === col) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir(col === "name" || col === "email" ? "asc" : "desc");
    }
  }

  function renderSortIndicator(col: SortBy) {
    if (sortBy !== col) return <span className="text-muted ms-1 opacity-50">↕</span>;
    return <span className="text-primary ms-1">{sortDir === "asc" ? "▲" : "▼"}</span>;
  }

  function handleReset() {
    setSearch("");
    setDebouncedSearch("");
    setSortBy("id");
    setSortDir("desc");
    setPerPage(10);
    setPage(1);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/admins/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMessage(`Admin "${deleteTarget.name}" deleted successfully.`);
      setDeleteTarget(null);
      void loadAdmins();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const startIndex = (meta.current_page - 1) * meta.per_page;
  const showingFrom = meta.total === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(meta.current_page * meta.per_page, meta.total);

  function buildPageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, meta.current_page - 2);
    const end = Math.min(meta.last_page, meta.current_page + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  return (
    <>
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="users" className="me-2" />All Admins
        </h1>
        <Can perm="admin-create">
          <Link className="btn btn-success" href="/admin/admins/create">
            + Create New Admin
          </Link>
        </Can>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-12 mx-auto">
          <div className="tile">
            {/* Search, Sort & Page Size Toolbar */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <form
                className="d-flex align-items-center gap-2 flex-wrap"
                onSubmit={(e) => {
                  e.preventDefault();
                  setDebouncedSearch(search.trim());
                  setPage(1);
                }}
              >
                <input
                  type="text"
                  className="form-control form-control-sm"
                  style={{ width: 260, maxWidth: "100%" }}
                  placeholder="Search by admin name or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button type="submit" className="btn btn-sm btn-primary text-nowrap flex-shrink-0">
                  Search
                </button>
                {(search || sortBy !== "id" || sortDir !== "desc" || perPage !== 10) && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary text-nowrap flex-shrink-0"
                    onClick={handleReset}
                  >
                    Reset
                  </button>
                )}
              </form>

              <div className="d-flex align-items-center gap-2 flex-wrap">
                <label className="small text-muted mb-0 d-flex align-items-center gap-1">
                  <span>Sort:</span>
                  <select
                    aria-label="Sort admins"
                    className="form-select form-select-sm"
                    style={{ width: "auto" }}
                    value={`${sortBy}:${sortDir}`}
                    onChange={(e) => {
                      const [col, dir] = e.target.value.split(":") as [SortBy, SortDir];
                      setSortBy(col);
                      setSortDir(dir);
                      setPage(1);
                    }}
                  >
                    <option value="id:desc">Newest ID</option>
                    <option value="created_at:desc">Created (Newest)</option>
                    <option value="created_at:asc">Created (Oldest)</option>
                    <option value="name:asc">Name (A–Z)</option>
                    <option value="name:desc">Name (Z–A)</option>
                    <option value="email:asc">Email (A–Z)</option>
                  </select>
                </label>

                <label className="small text-muted mb-0 d-flex align-items-center gap-1">
                  <span>Show:</span>
                  <select
                    aria-label="Rows per page"
                    className="form-select form-select-sm"
                    style={{ width: "auto" }}
                    value={String(perPage)}
                    onChange={(e) => {
                      setPerPage(Number(e.target.value));
                      setPage(1);
                    }}
                  >
                    <option value="5">5</option>
                    <option value="10">10</option>
                    <option value="25">25</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="table-responsive">
              {loading ? (
                <div className="p-4 text-center text-muted">Loading...</div>
              ) : (
                <table className="table table-bordered table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: "60px" }}>No</th>
                      <th>
                        <button
                          type="button"
                          onClick={() => handleHeaderSort("name")}
                          style={{
                            background: "transparent",
                            border: "none",
                            padding: 0,
                            color: "inherit",
                            fontWeight: "inherit",
                            fontSize: "inherit",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <span>Name</span> {renderSortIndicator("name")}
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          onClick={() => handleHeaderSort("email")}
                          style={{
                            background: "transparent",
                            border: "none",
                            padding: 0,
                            color: "inherit",
                            fontWeight: "inherit",
                            fontSize: "inherit",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <span>Email</span> {renderSortIndicator("email")}
                        </button>
                      </th>
                      <th>Roles</th>
                      <th className="text-nowrap">
                        <button
                          type="button"
                          onClick={() => handleHeaderSort("created_at")}
                          style={{
                            background: "transparent",
                            border: "none",
                            padding: 0,
                            color: "inherit",
                            fontWeight: "inherit",
                            fontSize: "inherit",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <span>Created</span> {renderSortIndicator("created_at")}
                        </button>
                      </th>
                      <th style={{ width: "210px" }} className="text-center">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((user, idx) => {
                      const roles = user.roles || [];
                      const isSelf = currentAdmin !== null && Number(user.id) === Number(currentAdmin.id);
                      const isSuperAdminRow = roles.some((r) => r.name === "Super Admin");
                      const superAdminTotal =
                        typeof meta.super_admin_count === "number"
                          ? meta.super_admin_count
                          : rows.filter((r) => (r.roles || []).some((role) => role.name === "Super Admin")).length;
                      const isLastSuperAdmin = isSuperAdminRow && superAdminTotal <= 1;
                      const deleteDisabled = isSelf || isLastSuperAdmin;
                      const deleteReason = isSelf
                        ? "You cannot delete your own active account."
                        : isLastSuperAdmin
                          ? "Cannot delete the last remaining Super Admin."
                          : "Delete admin";
                      return (
                        <tr key={user.id}>
                          <td>{startIndex + idx + 1}</td>
                          <td className="fw-semibold">
                            {user.name}
                            {isSelf && <span className="badge bg-info-subtle text-info-emphasis border ms-2">You</span>}
                          </td>
                          <td>{user.email}</td>
                          <td>
                            {roles.length === 0 ? (
                              <span className="badge bg-secondary-subtle text-secondary border">No role assigned</span>
                            ) : (
                              <div className="d-flex flex-wrap gap-1">
                                {roles.map((r) => {
                                  const isSuper = r.name === "Super Admin";
                                  return (
                                    <span
                                      key={r.id || r.name}
                                      className={`badge ${
                                        isSuper
                                          ? "bg-warning text-dark border border-warning-subtle"
                                          : "bg-success-subtle text-success border border-success-subtle"
                                      }`}
                                    >
                                      {isSuper && <FaIcon name="shield-star" className="me-1" />}
                                      {r.name}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                          <td className="text-nowrap small text-muted">{formatDate(user.created_at)}</td>
                          <td className="text-center text-nowrap">
                            <div className="btn-group btn-group-sm" role="group">
                              <Can anyOf={["admin-view", "admin-list"]}>
                                <Link className="btn btn-info text-white" href={`/admin/admins/${user.id}/view`}>
                                  Show
                                </Link>
                              </Can>
                              <Can perm="admin-edit">
                                <Link className="btn btn-primary" href={`/admin/admins/${user.id}/edit`}>
                                  Edit
                                </Link>
                              </Can>
                              <Can perm="admin-delete">
                                <button
                                  type="button"
                                  disabled={deleteDisabled}
                                  title={deleteReason}
                                  onClick={() => !deleteDisabled && setDeleteTarget(user)}
                                  className={`btn btn-danger ${deleteDisabled ? "opacity-50" : ""}`}
                                >
                                  Delete
                                </button>
                              </Can>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center text-muted py-4">
                          {debouncedSearch
                            ? `No admins matched "${debouncedSearch}".`
                            : "No admins found."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {/* Footer Pagination */}
            <div className="d-flex flex-wrap justify-content-between align-items-center mt-3 gap-2">
              <div className="small text-muted">
                Showing {showingFrom} to {showingTo} of {meta.total} admin{meta.total === 1 ? "" : "s"}
              </div>
              {meta.last_page > 1 && (
                <nav aria-label="Admins pagination">
                  <ul className="pagination pagination-sm mb-0">
                    <li className={`page-item ${meta.current_page <= 1 ? "disabled" : ""}`}>
                      <button
                        type="button"
                        className="page-link"
                        disabled={meta.current_page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </button>
                    </li>
                    {buildPageNumbers().map((num) => (
                      <li key={num} className={`page-item ${meta.current_page === num ? "active" : ""}`}>
                        <button type="button" className="page-link" onClick={() => setPage(num)}>
                          {num}
                        </button>
                      </li>
                    ))}
                    <li className={`page-item ${meta.current_page >= meta.last_page ? "disabled" : ""}`}>
                      <button
                        type="button"
                        className="page-link"
                        disabled={meta.current_page >= meta.last_page}
                        onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                      >
                        Next
                      </button>
                    </li>
                  </ul>
                </nav>
              )}
            </div>
          </div>
        </div>
      </div>

      {deleteTarget && (
        <div className="innova-admin-modal-backdrop" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "420px" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0 text-danger">Confirm Delete Admin</h2>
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
                Are you sure you want to delete admin account <strong>{deleteTarget.name}</strong> ({deleteTarget.email})?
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
                  {deleting ? "Deleting..." : "Delete Admin"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function AdminsIndexPage() {
  return (
    <AdminShell activeKey="admins">
      <AdminsIndexInner />
    </AdminShell>
  );
}
