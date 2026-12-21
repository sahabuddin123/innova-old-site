"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface AdminUser {
  id: number;
  name: string;
  email: string;
  roles?: Array<{ id: number; name: string }>;
}

export default function AdminsViewPage() {
  const params = useParams<{ id: string }>();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<AdminUser>(`/admin/admins/${params.id}`, { authRole: "admin" })
      .then((res) => setUser(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load admin."));
  }, [params.id]);

  return (
    <AdminShell activeKey="admins">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="users" className="me-2" />Show Admin
        </h1>
        <Link className="btn btn-primary" href="/admin/admins">
          Back
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-8 mx-auto">
          <div className="tile">
            {!user ? (
              <div className="text-muted">Loading...</div>
            ) : (
              <>
                <div className="mb-3">
                  <strong>Name:</strong> {user.name}
                </div>
                <div className="mb-3">
                  <strong>Email:</strong> {user.email}
                </div>
                <div className="mb-3">
                  <strong>Roles:</strong>{" "}
                  {(user.roles || []).map((r) => (
                    <span key={r.id || r.name} className="badge bg-success me-1">
                      {r.name}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
