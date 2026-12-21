"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface CourseCatgRow {
  id: number;
  CourseCategoris: string;
  IsActive: number | string | boolean;
  created_at?: string;
  updated_at?: string;
}

function formatDateTime(val?: string): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export default function CourseCatgIndexPage() {
  const [rows, setRows] = useState<CourseCatgRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<CourseCatgRow[]>("/admin/course-categories?per_page=100", { authRole: "admin" })
      .then((res) => setRows(Array.isArray(res.data) ? res.data : []))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load course categories."))
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(id: number) {
    if (!confirm("Are you sure you want to delete this course category?")) return;
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/course-categories/${id}`, { method: "DELETE", authRole: "admin" });
      setMessage("Course category deleted successfully.");
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  const filtered = rows.filter((r) => !search.trim() || (r.CourseCategoris || "").toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <AdminShell activeKey="course-categories">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="book-open" className="me-2" />Course Categories
        </h1>
        <Link href="/admin/coursecatg/create" className="btn btn-primary">
          Add Course Category
        </Link>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-12">
          <div className="tile">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div className="small text-muted">Showing {filtered.length} entries</div>
              <input
                type="search"
                className="form-control form-control-sm"
                style={{ maxWidth: "240px" }}
                placeholder="Search category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="tile-body table-responsive">
              {loading ? (
                <div className="p-4 text-center text-muted">Loading...</div>
              ) : (
                <table className="table table-bordered align-middle">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Category Name</th>
                      <th>Status</th>
                      <th>Create At</th>
                      <th>Last Update</th>
                      <th style={{ width: "110px" }} className="text-center text-danger">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((course, idx) => {
                      const active = String(course.IsActive) === "1" || course.IsActive === true;
                      return (
                        <tr key={course.id}>
                          <td>{idx + 1}</td>
                          <td>{course.CourseCategoris}</td>
                          <td>
                            <b className={active ? "text-success" : "text-danger"}>{active ? "Active" : "Deactive"}</b>
                          </td>
                          <td className="text-nowrap">{formatDateTime(course.created_at)}</td>
                          <td className="text-nowrap">{formatDateTime(course.updated_at)}</td>
                          <td className="text-center text-nowrap">
                            <div className="btn-group btn-group-sm" role="group">
                              <Link href={`/admin/coursecatg/${course.id}/edit`} className="btn btn-primary" title="Edit">
                                <FaIcon name="pencil-simple" />
                              </Link>
                              <button type="button" onClick={() => handleDelete(course.id)} className="btn btn-danger" title="Delete">
                                <FaIcon name="trash" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center text-muted py-3">
                          No course categories found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
