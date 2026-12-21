"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";
import { AdminListTemplate } from "@/components/admin/AdminTemplates";
import { TableSkeleton } from "@/components/ui/Skeleton";

interface ShareholderRow {
  id: number;
  name: string;
  designation?: string;
  phone?: string;
  email?: string;
  shareType?: string | number;
  isActive?: number | string | boolean;
  image?: string;
  updated_at?: string;
}

function formatDate(val?: string): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
}

export default function ShareholderIndexPage() {
  const [rows, setRows] = useState<ShareholderRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ShareholderRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  async function loadRows(q = "") {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ per_page: "100" });
      if (q.trim()) qs.set("search", q.trim());
      const res = await apiFetch<ShareholderRow[]>(`/admin/shareholders?${qs.toString()}`, { authRole: "admin" });
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load shareholders.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRows();
  }, []);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/shareholders/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMessage(`Shareholder "${deleteTarget.name}" deleted successfully.`);
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  function renderShareType(val?: string | number) {
    const s = String(val ?? "");
    if (s === "1") return <span className="text-success fw-medium">Shareholder</span>;
    if (s === "2") return <span className="text-primary fw-medium">Investor</span>;
    if (s === "3") return <span className="text-dark fw-medium">Owner</span>;
    return <span>{s || "-"}</span>;
  }

  function renderStatus(val?: number | string | boolean) {
    const s = val === true ? "1" : val === false ? "0" : String(val ?? "");
    if (s === "1") return <span className="badge bg-success">Active</span>;
    if (s === "2") return <span className="badge bg-info text-dark">Pending</span>;
    if (s === "3") return <span className="badge bg-warning text-dark">Postponed</span>;
    return <span className="badge bg-danger">Inactive</span>;
  }

  return (
    <AdminShell activeKey="shareholders">
      <AdminListTemplate
        title="All Investors"
        subtitle={`${rows.length} investors & shareholders`}
        icon="users"
        notice={message}
        error={error}
        actions={
          <Can perm="shareholder-create">
            <Link href="/admin/shareholder/create" className="btn btn-primary">
              Add New
            </Link>
          </Can>
        }
        filters={
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <form
              className="d-flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                loadRows(search);
              }}
            >
              <input
                type="text"
                className="form-control form-control-sm"
                style={{ minWidth: 240 }}
                placeholder="Search name, phone, email, bank..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button type="submit" className="btn btn-sm btn-primary text-nowrap flex-shrink-0">
                Search
              </button>
              {search && (
                <button
                  type="button"
                  className="btn btn-sm btn-secondary text-nowrap flex-shrink-0"
                  onClick={() => {
                    setSearch("");
                    loadRows("");
                  }}
                >
                  Reset
                </button>
              )}
            </form>
            <div className="small text-muted">Total: {rows.length}</div>
          </div>
        }
      >
        {loading ? (
          <TableSkeleton rows={6} columns={8} withAvatar />
        ) : (
          <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>#</th>
                      <th>Image</th>
                      <th>Name</th>
                      <th>Designation</th>
                      <th>Phone</th>
                      <th>Investor Type</th>
                      <th>Status</th>
                      <th>Last Update</th>
                      <th style={{ minWidth: "260px" }} className="text-center">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item, idx) => (
                      <tr key={item.id}>
                        <td>{idx + 1}</td>
                        <td>
                          {item.image && !brokenImages[item.id] ? (
                            <img
                              src={assetUrl(item.image)}
                              alt={item.name}
                              style={{ width: "54px", height: "54px", borderRadius: 6, objectFit: "cover" }}
                              onError={() => setBrokenImages((prev) => ({ ...prev, [item.id]: true }))}
                            />
                          ) : (
                            <div
                              className="rounded bg-light border text-muted d-inline-flex align-items-center justify-content-center fw-semibold small"
                              style={{ width: 54, height: 54 }}
                            >
                              {(item.name || "?").slice(0, 2).toUpperCase()}
                            </div>
                          )}
                        </td>
                        <td className="fw-semibold">{item.name}</td>
                        <td>{item.designation || "-"}</td>
                        <td className="text-nowrap">{item.phone || "-"}</td>
                        <td>{renderShareType(item.shareType)}</td>
                        <td>{renderStatus(item.isActive)}</td>
                        <td className="text-nowrap">{formatDate(item.updated_at)}</td>
                        <td className="text-center text-nowrap">
                          <div className="btn-group" role="group">
                            <Can perm="investment-withdraw-create">
                              <Link
                                href={`/admin/investment-withdraw/${item.id}/create`}
                                className="btn btn-sm btn-success"
                                title="Investment Withdraw"
                              >
                                <FaIcon name="money" />
                              </Link>
                            </Can>
                            <Can perm="dividend-withdraw-create">
                              <Link
                                href={`/admin/dividend-withdraw/${item.id}/create`}
                                className="btn btn-sm btn-info text-white"
                                title="Dividend Withdraw"
                              >
                                <FaIcon name="coins" />
                              </Link>
                            </Can>
                            <Can perm="investment-create">
                              <Link
                                href={`/admin/investment/${item.id}/create`}
                                className="btn btn-sm btn-warning"
                                title="Make Investments"
                              >
                                <FaIcon name="currency-dollar" />
                              </Link>
                            </Can>
                            <Can anyOf={["investment-view", "investment-list"]}>
                              <Link
                                href={`/admin/investment/${item.id}/view`}
                                className="btn btn-sm btn-secondary"
                                title="View Investments"
                              >
                                <FaIcon name="desktop" />
                              </Link>
                              <Link
                                href={`/admin/investment/${item.id}/statement`}
                                className="btn btn-sm btn-success"
                                title="Investment and Withdrawal Statement"
                              >
                                <FaIcon name="file-text" />
                              </Link>
                            </Can>
                            <Can anyOf={["shareholder-view", "shareholder-list"]}>
                              <Link
                                href={`/admin/shareholder/${item.id}/view`}
                                className="btn btn-sm btn-info text-white"
                                title="View"
                              >
                                <FaIcon name="eye" />
                              </Link>
                            </Can>
                            <Can perm="shareholder-edit">
                              <Link
                                href={`/admin/shareholder/${item.id}/edit`}
                                className="btn btn-sm btn-primary"
                                title="Edit Information"
                              >
                                <FaIcon name="pencil-simple" />
                              </Link>
                            </Can>
                            <Can perm="shareholder-delete">
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                className="btn btn-sm btn-danger"
                                title="Delete Information"
                              >
                                <FaIcon name="trash" />
                              </button>
                            </Can>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={9} className="text-center text-muted py-4">
                          No investors found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
      </AdminListTemplate>

      {deleteTarget && (
        <div className="innova-admin-modal-backdrop" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "420px" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0 text-danger">Confirm Delete Investor</h2>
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
                Are you sure you want to delete <strong>{deleteTarget.name}</strong> (ID #{deleteTarget.id})?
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
