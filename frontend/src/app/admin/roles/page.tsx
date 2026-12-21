"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";
import { AdminListTemplate } from "@/components/admin/AdminTemplates";
import { TableSkeleton } from "@/components/ui/Skeleton";

interface RoleRow {
  id: number;
  name: string;
  permissions_count?: number;
  permissions?: Array<{ id: number; name: string }>;
}

function RolesIndexInner() {
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<RoleRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<RoleRow[]>("/admin/roles?per_page=100", { authRole: "admin" })
      .then((res) => {
        if (active) setRoles(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load roles.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/roles/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMessage(`Role "${deleteTarget.name}" deleted successfully.`);
      setRoles((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <AdminListTemplate
        title="All Roles"
        subtitle={`${roles.length} RBAC roles configured`}
        icon="shield-check"
        notice={message}
        error={error}
        actions={
          <Can perm="role-create">
            <Link className="btn btn-primary" href="/admin/roles/create">
              + Create New Role
            </Link>
          </Can>
        }
      >
        {loading ? (
          <TableSkeleton rows={5} columns={4} />
        ) : (
          <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th style={{ width: "6%" }}>SL.</th>
                    <th style={{ width: "44%" }}>Role Name</th>
                    <th style={{ width: "20%" }}>Permissions</th>
                    <th style={{ width: "30%" }} className="text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {roles.map((role, idx) => {
                    const isSuperAdmin = role.name === "Super Admin";
                    return (
                      <tr key={role.id}>
                        <td>{idx + 1}</td>
                        <td className="fw-semibold">
                          {role.name}
                          {isSuperAdmin && (
                            <span className="badge bg-warning text-dark ms-2">Protected</span>
                          )}
                        </td>
                        <td>
                          <span className="badge bg-primary-subtle text-primary border">
                            {role.permissions_count ?? role.permissions?.length ?? 0} permissions
                          </span>
                        </td>
                        <td className="text-center text-nowrap">
                          <div className="p15-act-group" role="group">
                            <Can anyOf={["role-view", "role-list"]}>
                              <Link className="p15-act-btn" href={`/admin/roles/${role.id}/view`} title="Show Role" aria-label="Show Role">
                                <FaIcon name="eye" />
                              </Link>
                            </Can>
                            <Can perm="role-edit">
                              <Link className="p15-act-btn p15-act-primary" href={`/admin/roles/${role.id}/edit`} title="Edit Role" aria-label="Edit Role">
                                <FaIcon name="pencil-simple" />
                              </Link>
                            </Can>
                            {!isSuperAdmin && (
                              <Can perm="role-delete">
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(role)}
                                  className="p15-act-btn p15-act-danger"
                                  title="Delete Role"
                                  aria-label="Delete Role"
                                >
                                  <FaIcon name="trash" />
                                </button>
                              </Can>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {roles.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center text-muted py-4">
                        No roles found.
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
              <h2 className="h6 fw-bold mb-0 text-danger">Confirm Delete Role</h2>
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
                Are you sure you want to delete the role <strong>{deleteTarget.name}</strong>? Admins assigned only to
                this role will lose its permissions.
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
                  {deleting ? "Deleting..." : "Delete Role"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function RolesIndexPage() {
  return (
    <AdminShell activeKey="roles">
      <RolesIndexInner />
    </AdminShell>
  );
}
