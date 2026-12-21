"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import RolePermissionGrid, { PermissionGroup, PermissionItem } from "@/components/admin/RolePermissionGrid";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface RoleDetail {
  id: number;
  name: string;
  permissions?: PermissionItem[];
}

interface PermissionsMeta {
  groups?: PermissionGroup[];
}

export default function RolesEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [name, setName] = useState("");
  const [originalName, setOriginalName] = useState("");
  const [groups, setGroups] = useState<PermissionGroup[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<RoleDetail>(`/admin/roles/${params.id}`, { authRole: "admin" }),
      apiFetch<PermissionItem[]>("/admin/permissions", { authRole: "admin" }),
    ])
      .then(([roleRes, permRes]) => {
        setName(roleRes.data.name || "");
        setOriginalName(roleRes.data.name || "");
        setSelected((roleRes.data.permissions || []).map((p) => p.name));
        const meta = permRes.meta as PermissionsMeta | undefined;
        if (meta && Array.isArray(meta.groups) && meta.groups.length > 0) {
          setGroups(meta.groups);
        } else {
          setGroups([
            {
              key: "all",
              label: "All Permissions",
              section: "Permissions",
              permissions: Array.isArray(permRes.data) ? permRes.data : [],
            },
          ]);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load role."))
      .finally(() => setLoading(false));
  }, [params.id]);

  const isSuperAdminRole = originalName === "Super Admin";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiFetch(`/admin/roles/${params.id}`, {
        method: "PUT",
        body: { name: name.trim(), permissions: selected },
        authRole: "admin",
      });
      router.push("/admin/roles");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="roles">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="shield-check" className="me-2" />Edit Role
        </h1>
        <Link className="btn btn-outline-secondary btn-sm" href="/admin/roles">
          Back to Roles
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tile">
        <h3 className="tile-title mb-3">Edit Role & Permissions</h3>
        {loading ? (
          <div className="text-muted py-4 text-center">Loading...</div>
        ) : (
          <form onSubmit={handleSubmit}>
            {isSuperAdminRole && (
              <div className="alert alert-info small">
                <strong>Super Admin</strong> has automatic full-system bypass across all modules and cannot be renamed or deleted.
              </div>
            )}

            <div className="mb-4" style={{ maxWidth: 420 }}>
              <label htmlFor="role-name" className="form-label fw-bold">
                Role Name <span className="text-danger">*</span>
              </label>
              <input
                id="role-name"
                type="text"
                className="form-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isSuperAdminRole}
                required
              />
            </div>

            <div className="mb-4">
              <label className="form-label fw-bold d-block">Module Permissions</label>
              <RolePermissionGrid
                groups={groups}
                selected={selected}
                onChange={setSelected}
                disabled={isSuperAdminRole}
              />
            </div>

            <div className="d-flex justify-content-end gap-2 pt-3 border-top">
              <Link href="/admin/roles" className="btn btn-outline-secondary">
                Cancel
              </Link>
              {!isSuperAdminRole && (
                <button type="submit" disabled={saving} className="btn btn-primary px-4">
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </AdminShell>
  );
}
