"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";
import { AdminListTemplate } from "@/components/admin/AdminTemplates";
import { TableSkeleton } from "@/components/ui/Skeleton";

interface CourseRow {
  id: number;
  name: string;
  image?: string;
  courseduration?: string | number;
  totalmoduls?: string | number;
  coursefee?: string | number;
  created_at?: string;
  updated_at?: string;
}

function formatDate(val?: string): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
}

export default function CoursesIndexPage() {
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<CourseRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    apiFetch<CourseRow[]>("/admin/courses?per_page=100", { authRole: "admin" })
      .then((res) => setCourses(Array.isArray(res.data) ? res.data : []))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load courses."))
      .finally(() => setLoading(false));
  }, []);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/courses/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMessage(`Course #${deleteTarget.id} deleted successfully.`);
      setCourses((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  const filtered = courses.filter((c) => !search.trim() || (c.name || "").toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <AdminShell activeKey="courses">
      <AdminListTemplate
        title="Courses"
        subtitle={`${filtered.length} courses`}
        icon="book-bookmark"
        notice={message}
        error={error}
        actions={
          <Can perm="course-create">
            <Link href="/admin/courses/create" className="btn btn-primary">
              Add Courses
            </Link>
          </Can>
        }
        filters={
          <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
            <div className="small text-muted">Showing {filtered.length} courses</div>
            <input
              type="search"
              className="form-control form-control-sm"
              style={{ maxWidth: "260px" }}
              placeholder="Search courses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        }
      >
        {loading ? (
          <TableSkeleton rows={7} columns={8} withAvatar />
        ) : (
          <table className="table table-hover align-middle mb-0" style={{ fontSize: "0.82rem" }}>
                  <thead>
                    <tr>
                      <th style={{ padding: "10px 8px" }}>#</th>
                      <th style={{ padding: "10px 8px" }}>Image</th>
                      <th style={{ padding: "10px 8px", minWidth: 165 }}>Course Name</th>
                      <th style={{ padding: "10px 8px" }}>Duration</th>
                      <th style={{ padding: "10px 8px" }}>Modules</th>
                      <th style={{ padding: "10px 8px" }}>Fee</th>
                      <th style={{ padding: "10px 8px" }}>Updated</th>
                      <th style={{ padding: "10px 8px" }} className="text-center text-danger">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((course, idx) => (
                      <tr key={course.id}>
                        <td className="text-nowrap" style={{ padding: "10px 8px" }}>{idx + 1}</td>
                        <td style={{ padding: "10px 8px" }}>
                          {course.image ? (
                            <img
                              src={assetUrl(course.image)}
                              alt={course.name}
                              style={{ width: 56, height: 40, objectFit: "cover", borderRadius: 6 }}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = "none";
                              }}
                            />
                          ) : (
                            "-"
                          )}
                        </td>
                        <td style={{ padding: "10px 8px" }} className="fw-medium">{course.name}</td>
                        <td className="text-nowrap" style={{ padding: "10px 8px" }}>{course.courseduration ? `${course.courseduration} Mo` : "-"}</td>
                        <td className="text-nowrap" style={{ padding: "10px 8px" }}>{course.totalmoduls || "-"}</td>
                        <td className="text-nowrap fw-semibold" style={{ padding: "10px 8px" }}>{course.coursefee ? `৳${Number(course.coursefee).toLocaleString("en-US", { maximumFractionDigits: 0 })}` : "-"}</td>
                        <td className="text-nowrap" style={{ padding: "10px 8px" }}>{formatDate(course.updated_at || course.created_at)}</td>
                        <td className="text-center text-nowrap" style={{ padding: "10px 8px" }}>
                          <div className="btn-group btn-group-sm" role="group">
                            <Can anyOf={["course-view", "course-list"]}>
                              <Link href={`/admin/courses/${course.id}/view`} className="btn btn-info text-white" title="View">
                                <FaIcon name="eye" />
                              </Link>
                            </Can>
                            <Can perm="course-edit">
                              <Link href={`/admin/courses/${course.id}/edit`} className="btn btn-primary" title="Edit">
                                <FaIcon name="pencil-simple" />
                              </Link>
                            </Can>
                            <Can perm="course-delete">
                              <button type="button" onClick={() => setDeleteTarget(course)} className="btn btn-danger" title="Delete">
                                <FaIcon name="trash" />
                              </button>
                            </Can>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={8} className="text-center text-muted py-3">
                          No courses found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
      </AdminListTemplate>

      {deleteTarget && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-semibold">Confirm Delete Course</h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                />
              </div>
              <div className="modal-body">
                Are you sure you want to delete course{" "}
                <strong>{deleteTarget.name}</strong>?
              </div>
              <div className="modal-footer">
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
