"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import RolePermissionGrid, { PermissionGroup, PermissionItem } from "@/components/admin/RolePermissionGrid";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface PermissionsMeta {
  groups?: PermissionGroup[];
}

export default function RolesCreatePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [groups, setGroups] = useState<PermissionGroup[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<PermissionItem[]>("/admin/permissions", { authRole: "admin" })
      .then((res) => {
        const meta = res.meta as PermissionsMeta | undefined;
        if (meta && Array.isArray(meta.groups) && meta.groups.length > 0) {
          setGroups(meta.groups);
        } else {
          const list = Array.isArray(res.data) ? res.data : [];
          setGroups([
            {
              key: "all",
              label: "All Permissions",
              section: "Permissions",
              permissions: list,
            },
          ]);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load permissions."))
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiFetch("/admin/roles", {
        method: "POST",
        body: { name: name.trim(), permissions: selected },
        authRole: "admin",
      });
      router.push("/admin/roles");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create role.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="roles">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="shield-check" className="me-2" />Create New Role
        </h1>
        <Link className="btn btn-outline-secondary btn-sm" href="/admin/roles">
          Back to Roles
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tile">
        <h3 className="tile-title mb-3">Role Details & Permissions</h3>
        {loading ? (
          <div className="text-muted py-4 text-center">Loading permissions...</div>
        ) : (
          <form onSubmit={handleSubmit}>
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
                placeholder="e.g. Branch Manager"
                required
              />
            </div>

            <div className="mb-4">
              <label className="form-label fw-bold d-block">Module Permissions</label>
              <RolePermissionGrid groups={groups} selected={selected} onChange={setSelected} />
            </div>

            <div className="d-flex justify-content-end gap-2 pt-3 border-top">
              <Link href="/admin/roles" className="btn btn-outline-secondary">
                Cancel
              </Link>
              <button type="submit" disabled={saving} className="btn btn-primary px-4">
                {saving ? "Creating..." : "Create Role"}
              </button>
            </div>
          </form>
        )}
      </div>
    </AdminShell>
  );
}
