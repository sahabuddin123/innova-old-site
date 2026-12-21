"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface UserViewData {
  id: number;
  name: string;
  email: string;
  created_at?: string;
  roles?: string[];
  student_id?: number | null;
  student?: {
    id: number;
    sname: string;
    phone?: string | null;
    image?: string | null;
  } | null;
}

export default function ViewUserPage() {
  const params = useParams<{ id: string }>();
  const [user, setUser] = useState<UserViewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [imgBroken, setImgBroken] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true);
      apiFetch<UserViewData>(`/admin/users/${params.id}`, { authRole: "admin" })
        .then((res) => {
          if (active) setUser(res.data || null);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Failed to load user.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });
    return () => {
      active = false;
    };
  }, [params.id]);

  return (
    <AdminShell activeKey="users">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="user" className="me-2" />User Details #{params.id}
        </h1>
        <div className="d-flex gap-2">
          <Link href={`/admin/users/${params.id}/edit`} className="btn btn-primary btn-sm">
            Edit User
          </Link>
          <Link href="/admin/users" className="btn btn-secondary btn-sm">
            Back
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-lg-8 mx-auto">
          <div className="tile">
            {loading ? (
              <div className="p-4 text-center text-muted">Loading...</div>
            ) : !user ? (
              <div className="p-4 text-center text-muted">User not found.</div>
            ) : (
              <div className="d-flex flex-column gap-4">
                <div>
                  <h5 className="fw-bold mb-3 border-bottom pb-2">Account Information</h5>
                  <table className="table table-bordered mb-0">
                    <tbody>
                      <tr>
                        <th style={{ width: 180 }}>Name</th>
                        <td>{user.name}</td>
                      </tr>
                      <tr>
                        <th>Email</th>
                        <td>{user.email}</td>
                      </tr>
                      <tr>
                        <th>Roles</th>
                        <td>
                          {Array.isArray(user.roles) && user.roles.length > 0 ? (
                            user.roles.map((r) => (
                              <span key={r} className="badge bg-success me-1">
                                {r}
                              </span>
                            ))
                          ) : (
                            <span className="badge bg-success">Student</span>
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <h5 className="fw-bold mb-3 border-bottom pb-2">Linked Student</h5>
                  {user.student ? (
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 p-3 rounded border bg-light">
                      <div className="d-flex align-items-center gap-3">
                        {user.student.image && !imgBroken ? (
                          <img
                            src={assetUrl(user.student.image)}
                            alt={user.student.sname}
                            width={60}
                            height={60}
                            className="rounded-circle border"
                            style={{ width: 60, height: 60, objectFit: "cover" }}
                            onError={() => setImgBroken(true)}
                          />
                        ) : (
                          <span
                            className="rounded-circle bg-primary bg-opacity-10 text-primary fw-bold d-inline-flex align-items-center justify-content-center border"
                            style={{ width: 60, height: 60, fontSize: 22 }}
                          >
                            {user.student.sname.charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div>
                          <div className="fw-bold fs-5">{user.student.sname}</div>
                          <div className="text-muted small">
                            Student ID: <strong>#{user.student.id}</strong> &middot; Phone:{" "}
                            <strong>{user.student.phone || "N/A"}</strong>
                          </div>
                        </div>
                      </div>
                      <Link
                        href={`/admin/students/${user.student.id}/view`}
                        className="btn btn-outline-primary btn-sm"
                      >
                        View Student Profile
                      </Link>
                    </div>
                  ) : (
                    <div className="alert alert-warning mb-0">
                      This user is not currently linked to any student record.{" "}
                      <Link href={`/admin/users/${user.id}/edit`} className="alert-link">
                        Link a student
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
