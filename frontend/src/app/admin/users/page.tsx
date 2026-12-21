"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";
import { TableSkeleton, UpdatingIndicator } from "@/components/ui/Skeleton";

interface UserRow {
  id: number;
  name: string;
  email: string;
  created_at?: string;
  last_login_at?: string | null;
  is_locked?: boolean | number;
  locked_reason?: string | null;
  must_change_password?: boolean | number;
  student_id?: number | null;
  student_name?: string | null;
  student_phone?: string | null;
  student_image?: string | null;
}

interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

function formatDhakaDateTime(val?: string | null): string {
  if (!val) return "Never";
  const s = val.trim();
  // Naive MySQL datetime ("YYYY-MM-DD HH:mm:ss") is already stored in Asia/Dhaka
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s)
    ? `${s.replace(" ", "T")}+06:00`
    : s;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  });
}

function StudentAvatar({ image, name }: { image?: string | null; name?: string | null }) {
  const [broken, setBroken] = useState(false);
  const src = image && !broken ? assetUrl(image) : "";
  if (src) {
    return (
      <img
        src={src}
        alt={name || "User"}
        width={40}
        height={40}
        className="rounded-circle border"
        style={{ width: 40, height: 40, objectFit: "cover" }}
        onError={() => setBroken(true)}
      />
    );
  }
  const initial = (name || "U").trim().charAt(0).toUpperCase() || "U";
  return (
    <span
      className="rounded-circle bg-secondary bg-opacity-10 text-secondary fw-semibold d-inline-flex align-items-center justify-content-center border"
      style={{ width: 40, height: 40, fontSize: 14 }}
    >
      {initial}
    </span>
  );
}

export default function AdminUsersPage() {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Portal Account Controls (Reset Password + Lock/Unlock)
  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [tempPasswordResult, setTempPasswordResult] = useState<{ email: string; temp: string } | null>(null);
  const [lockTarget, setLockTarget] = useState<UserRow | null>(null);
  const [lockReason, setLockReason] = useState("");
  const [ctrlBusy, setCtrlBusy] = useState(false);

  const reqSeqRef = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const loadUsers = useCallback(
    async (signal?: AbortSignal) => {
      const seq = ++reqSeqRef.current;
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams();
        qs.set("per_page", "25");
        qs.set("page", String(page));
        if (debouncedSearch) qs.set("search", debouncedSearch);

        const res = await apiFetch<UserRow[]>(`/admin/users?${qs.toString()}`, {
          authRole: "admin",
          signal,
        });
        if (signal?.aborted || seq !== reqSeqRef.current) return;
        setRows(Array.isArray(res.data) ? res.data : []);
        setMeta((res.meta as PaginationMeta) || null);
      } catch (err) {
        if (signal?.aborted || (err as { name?: string })?.name === "AbortError") return;
        if (seq !== reqSeqRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load users.");
      } finally {
        if (!signal?.aborted && seq === reqSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [page, debouncedSearch]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      void loadUsers(ctrl.signal);
    }, 0);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [loadUsers]);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/users/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMessage(`User #${deleteTarget.id} deleted successfully.`);
      setDeleteTarget(null);
      loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  async function confirmResetPassword() {
    if (!resetTarget) return;
    setCtrlBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<{ temp_password: string; email: string }>(
        `/admin/users/${resetTarget.id}/reset-password`,
        { method: "POST", authRole: "admin", body: {} }
      );
      setTempPasswordResult({
        email: res.data?.email || resetTarget.email,
        temp: res.data?.temp_password || "",
      });
      setResetTarget(null);
      loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed.");
    } finally {
      setCtrlBusy(false);
    }
  }

  async function confirmToggleLock() {
    if (!lockTarget) return;
    setCtrlBusy(true);
    setError("");
    setMessage("");
    const willLock = !Boolean(lockTarget.is_locked);
    try {
      const res = await apiFetch(`/admin/users/${lockTarget.id}/toggle-lock`, {
        method: "POST",
        authRole: "admin",
        body: { is_locked: willLock, locked_reason: willLock ? lockReason.trim() || undefined : undefined },
      });
      setMessage(res.message || (willLock ? "Account locked." : "Account unlocked."));
      setLockTarget(null);
      setLockReason("");
      loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update account lock status.");
    } finally {
      setCtrlBusy(false);
    }
  }

  const perPage = meta?.per_page || 25;
  const currentPage = meta?.current_page || page;
  const serialOffset = (currentPage - 1) * perPage;

  return (
    <AdminShell activeKey="users">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="users" className="me-2" />All Users (Student Portal Accounts)
        </h1>
        <Can perm="user-create">
          <Link href="/admin/users/create" className="btn btn-primary">
            + Create New User
          </Link>
        </Can>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {tempPasswordResult && (
        <div className="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2" data-testid="users-temp-password-banner">
          <div>
            <strong>Temporary Password Generated (shown once):</strong>{" "}
            for <code>{tempPasswordResult.email}</code> →{" "}
            <code className="fs-6 px-2 py-1 bg-white rounded border">{tempPasswordResult.temp}</code>
            <span className="ms-2 small text-muted">Student will be forced to change password on next login.</span>
          </div>
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-sm btn-dark"
              onClick={() => navigator.clipboard?.writeText(tempPasswordResult.temp)}
            >
              Copy Password
            </button>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setTempPasswordResult(null)}>
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="tile">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="small text-muted">
            {meta ? `${meta.total} total users` : `${rows.length} users`}
          </div>

          <div className="d-flex align-items-center gap-2" style={{ maxWidth: "340px", width: "100%" }}>
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search name, email, phone, or student ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            {search && (
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary text-nowrap"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="table-responsive">
          {loading && rows.length === 0 ? (
            <TableSkeleton rows={8} columns={8} withAvatar />
          ) : (
            <div className={loading && rows.length > 0 ? "p17-table-updating" : ""} aria-busy={loading}>
              {loading && rows.length > 0 && (
                <div className="d-flex justify-content-end mb-2">
                  <UpdatingIndicator />
                </div>
              )}
            <table className="table table-bordered table-hover align-middle small table-sticky-actions" style={{ fontSize: "0.8rem" }}>
              <thead className="table-light">
                <tr>
                  <th style={{ width: 42, padding: "10px 6px" }}>No</th>
                  <th style={{ width: 52, padding: "10px 6px" }}>Photo</th>
                  <th style={{ padding: "10px 8px" }}>Name &amp; Linked Student</th>
                  <th style={{ padding: "10px 8px" }}>Phone</th>
                  <th style={{ padding: "10px 8px" }}>Email</th>
                  <th style={{ padding: "10px 8px" }}>Status</th>
                  <th style={{ padding: "10px 8px" }}>Last Login</th>
                  <th className="text-center" style={{ padding: "10px 8px" }}>
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-muted py-4">
                      {debouncedSearch
                        ? `No users found matching "${debouncedSearch}".`
                        : "No users found."}
                    </td>
                  </tr>
                ) : (
                  rows.map((row, idx) => {
                    const locked = Boolean(row.is_locked);
                    const mustChange = Boolean(row.must_change_password);
                    return (
                      <tr key={row.id}>
                        <td className="text-nowrap fw-semibold">{serialOffset + idx + 1}</td>
                        <td>
                          <StudentAvatar image={row.student_image} name={row.student_name || row.name} />
                        </td>
                        <td>
                          <div className="fw-semibold">{row.name}</div>
                          <div className="small mt-1">
                            {row.student_id ? (
                              <Link
                                href={`/admin/students/${row.student_id}/view`}
                                className="badge bg-info-subtle text-info-emphasis border text-decoration-none"
                              >
                                Student #{row.student_id}
                                {row.student_name && row.student_name !== row.name ? ` · ${row.student_name}` : ""}
                              </Link>
                            ) : (
                              <span className="badge bg-warning-subtle text-warning-emphasis border">
                                Unlinked
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="text-nowrap">{row.student_phone || "-"}</td>
                        <td>{row.email}</td>
                        <td>
                          {locked ? (
                            <div>
                              <span className="badge bg-danger">Locked</span>
                              {row.locked_reason && (
                                <div className="text-muted" style={{ fontSize: 11 }}>{row.locked_reason}</div>
                              )}
                            </div>
                          ) : (
                            <span className="badge bg-success">Active</span>
                          )}
                          {mustChange && (
                            <div className="mt-1">
                              <span className="badge bg-warning text-dark" style={{ fontSize: 10 }}>Force PW Change</span>
                            </div>
                          )}
                        </td>
                        <td className="text-nowrap text-muted">{formatDhakaDateTime(row.last_login_at)}</td>
                        <td className="text-center text-nowrap" style={{ padding: "8px 8px" }}>
                          <div className="p15-act-group" role="group">
                            <Can anyOf={["user-view", "user-list"]}>
                              <Link href={`/admin/users/${row.id}/view`} className="p15-act-btn" title="View User" aria-label="View User">
                                <FaIcon name="eye" />
                              </Link>
                            </Can>
                            <Can perm="user-edit">
                              <Link href={`/admin/users/${row.id}/edit`} className="p15-act-btn p15-act-primary" title="Edit User" aria-label="Edit User">
                                <FaIcon name="pencil-simple" />
                              </Link>
                              <button
                                type="button"
                                className="p15-act-btn p15-act-warning"
                                title="Reset Portal Password"
                                aria-label="Reset Portal Password"
                                onClick={() => setResetTarget(row)}
                              >
                                <FaIcon name="key" />
                              </button>
                              <button
                                type="button"
                                className={`p15-act-btn ${locked ? "p15-act-success" : "p15-act-danger"}`}
                                title={locked ? "Unlock Portal Access" : "Lock Portal Access"}
                                aria-label={locked ? "Unlock Portal Access" : "Lock Portal Access"}
                                onClick={() => {
                                  setLockTarget(row);
                                  setLockReason(row.locked_reason || "");
                                }}
                              >
                                <FaIcon name={locked ? "lock-open" : "lock"} />
                              </button>
                            </Can>
                            <Can perm="user-delete">
                              <button
                                type="button"
                                className="p15-act-btn p15-act-danger"
                                title="Delete User"
                                aria-label="Delete User"
                                onClick={() => setDeleteTarget(row)}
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
          <div className="d-flex justify-content-between align-items-center mt-3">
            <span className="small text-muted">
              Page {meta.current_page} of {meta.last_page} ({meta.total} total)
            </span>
            <div className="btn-group btn-group-sm">
              <button
                type="button"
                disabled={meta.current_page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn btn-outline-secondary"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={meta.current_page >= meta.last_page}
                onClick={() => setPage((p) => p + 1)}
                className="btn btn-outline-secondary"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-semibold">Reset Student Portal Password</h5>
                <button type="button" className="btn-close" disabled={ctrlBusy} onClick={() => setResetTarget(null)} />
              </div>
              <div className="modal-body small">
                Generate a one-time temporary password for <strong>{resetTarget.name}</strong> ({resetTarget.email})?
                Existing portal sessions will be revoked and the student will be required to change their password after logging in.
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={ctrlBusy} onClick={() => setResetTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-warning text-dark fw-semibold" disabled={ctrlBusy} onClick={confirmResetPassword}>
                  {ctrlBusy ? "Resetting..." : "Generate Temp Password"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lock / Unlock Modal */}
      {lockTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-semibold">
                  {lockTarget.is_locked ? "Unlock Portal Access" : "Lock Portal Access"} — {lockTarget.name}
                </h5>
                <button type="button" className="btn-close" disabled={ctrlBusy} onClick={() => setLockTarget(null)} />
              </div>
              <div className="modal-body small">
                {lockTarget.is_locked ? (
                  <p className="mb-0">Restore student portal login access for <strong>{lockTarget.email}</strong>?</p>
                ) : (
                  <>
                    <p className="mb-2">Locking revokes active tokens and blocks portal login for <strong>{lockTarget.email}</strong>.</p>
                    <label className="form-label fw-semibold">Reason (optional, shown to student)</label>
                    <input
                      type="text"
                      value={lockReason}
                      onChange={(e) => setLockReason(e.target.value)}
                      placeholder="e.g. Fee verification pending..."
                      className="form-control form-control-sm"
                    />
                  </>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={ctrlBusy} onClick={() => setLockTarget(null)}>Cancel</button>
                <button
                  type="button"
                  className={`btn btn-sm ${lockTarget.is_locked ? "btn-success" : "btn-danger"}`}
                  disabled={ctrlBusy}
                  onClick={confirmToggleLock}
                >
                  {ctrlBusy ? "Updating..." : lockTarget.is_locked ? "Confirm Unlock" : "Confirm Lock"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-semibold">Confirm Delete User</h5>
                <button type="button" className="btn-close" disabled={deleting} onClick={() => setDeleteTarget(null)} />
              </div>
              <div className="modal-body">
                Are you sure you want to delete user <strong>{deleteTarget.name}</strong> ({deleteTarget.email})? The linked student profile will remain intact.
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</button>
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
