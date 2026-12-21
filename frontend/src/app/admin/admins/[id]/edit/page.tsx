"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface RoleItem {
  id: number;
  name: string;
}

interface AdminUser {
  id: number;
  name: string;
  email: string;
  roles?: RoleItem[];
}

export default function AdminsEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<AdminUser>(`/admin/admins/${params.id}`, { authRole: "admin" }),
      apiFetch<RoleItem[]>("/admin/roles?per_page=100", { authRole: "admin" }),
    ])
      .then(([uRes, rRes]) => {
        setName(uRes.data.name || "");
        setEmail(uRes.data.email || "");
        setSelectedRoles((uRes.data.roles || []).map((r) => r.name));
        setRoles(Array.isArray(rRes.data) ? rRes.data : []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load admin."))
      .finally(() => setLoading(false));
  }, [params.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password && password !== confirmPassword) {
      setError("Password and Confirm Password do not match.");
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = { name, email, roles: selectedRoles };
      if (password) payload.password = password;
      await apiFetch(`/admin/admins/${params.id}`, { method: "PUT", body: payload, authRole: "admin" });
      router.push("/admin/admins");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="admins">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="users" className="me-2" />Edit Admin
        </h1>
        <Link className="btn btn-primary" href="/admin/admins">
          Back
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-8 mx-auto">
          <div className="tile">
            <h3 className="tile-title">Edit Admin User</h3>
            {loading ? (
              <div className="text-muted">Loading...</div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label className="form-label fw-bold">Name:</label>
                  <input type="text" className="form-control" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold">Email:</label>
                  <input type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold">Password:</label>
                  <input type="password" className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold">Confirm Password:</label>
                  <input type="password" className="form-control" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm Password" />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold">Role:</label>
                  <select
                    multiple
                    className="form-control"
                    style={{ minHeight: "120px" }}
                    value={selectedRoles}
                    onChange={(e) => setSelectedRoles(Array.from(e.target.selectedOptions, (o) => o.value))}
                    required
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-center">
                  <button type="submit" disabled={saving} className="btn btn-primary">
                    {saving ? "Submitting..." : "Submit"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
