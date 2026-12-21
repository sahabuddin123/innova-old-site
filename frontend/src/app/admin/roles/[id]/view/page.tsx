"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface RoleDetail {
  id: number;
  name: string;
  permissions?: Array<{ id: number; name: string }>;
}

export default function RolesViewPage() {
  const params = useParams<{ id: string }>();
  const [role, setRole] = useState<RoleDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<RoleDetail>(`/admin/roles/${params.id}`, { authRole: "admin" })
      .then((res) => setRole(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load role."));
  }, [params.id]);

  return (
    <AdminShell activeKey="roles">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="shield-check" className="me-2" />Show Role
        </h1>
        <div className="d-flex gap-2">
          {role && (
            <Can perm="role-edit">
              <Link className="btn btn-primary btn-sm" href={`/admin/roles/${role.id}/edit`}>
                Edit Role
              </Link>
            </Can>
          )}
          <Link className="btn btn-outline-secondary btn-sm" href="/admin/roles">
            Back
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tile">
        {!role ? (
          <div className="text-muted">Loading...</div>
        ) : (
          <>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3 pb-2 border-bottom">
              <strong className="fs-5">{role.name}</strong>
              {role.name === "Super Admin" && <span className="badge bg-warning text-dark">Full Bypass Protected</span>}
              <span className="badge bg-primary-subtle text-primary border">
                {(role.permissions || []).length} Permissions
              </span>
            </div>
            <div>
              <div className="fw-semibold small text-muted mb-2">Assigned Permissions:</div>
              {(role.permissions || []).length === 0 ? (
                <span className="text-muted">None</span>
              ) : (
                <div className="d-flex flex-wrap gap-1">
                  {(role.permissions || []).map((p) => (
                    <span key={p.id || p.name} className="badge bg-success-subtle text-success-emphasis border">
                      {p.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
