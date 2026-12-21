"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import CourseModulesPanel from "@/components/admin/CourseModulesPanel";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface CourseDetail {
  id: number;
  name: string;
  coursefee?: string | number;
  courseduration?: string | number;
  totalmoduls?: string;
  totalproject?: string;
  created_at?: string;
  updated_at?: string;
  description?: string;
  image?: string;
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

export default function CoursesViewPage() {
  const params = useParams<{ id: string }>();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<CourseDetail>(`/admin/courses/${params.id}`, { authRole: "admin" })
      .then((res) => setCourse(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load course details."));
  }, [params.id]);

  return (
    <AdminShell activeKey="courses">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="book-open" className="me-2" />Course Details
        </h1>
        <div className="d-flex gap-2">
          <Link href="/admin/courses" className="btn btn-success">
            All Courses
          </Link>
          <Link href="/admin/courses/create" className="btn btn-primary">
            Add Courses
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-12">
          <div className="tile">
            <div className="tile-body table-responsive">
              {!course ? (
                <div className="p-4 text-center text-muted">Loading...</div>
              ) : (
                <table className="table table-hover table-bordered align-middle mb-0">
                  <tbody>
                    <tr>
                      <th style={{ width: "220px" }}>Course Name</th>
                      <td className="fw-semibold">{course.name}</td>
                    </tr>
                    <tr>
                      <th>Course Fee</th>
                      <td className="fw-semibold">{course.coursefee ? `${course.coursefee} BDT` : "-"}</td>
                    </tr>
                    <tr>
                      <th>Course Durations</th>
                      <td>{course.courseduration ? `${course.courseduration} Months` : "-"}</td>
                    </tr>
                    <tr>
                      <th>Total Moduls</th>
                      <td>{course.totalmoduls || "-"}</td>
                    </tr>
                    <tr>
                      <th>Total Projects</th>
                      <td>{course.totalproject || "-"}</td>
                    </tr>
                    <tr>
                      <th>Create Time</th>
                      <td>{formatDateTime(course.created_at)}</td>
                    </tr>
                    <tr>
                      <th>Last Update</th>
                      <td>{formatDateTime(course.updated_at)}</td>
                    </tr>
                    <tr>
                      <th>Description</th>
                      <td>
                        {course.description ? (
                          <div dangerouslySetInnerHTML={{ __html: course.description }} />
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                    <tr>
                      <th>Featured Image</th>
                      <td>
                        {course.image ? (
                          <figure className="mt-2 mb-0" style={{ width: "180px" }}>
                            <img
                              src={assetUrl(course.image)}
                              className="img-fluid rounded"
                              alt={course.name}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = "none";
                              }}
                            />
                          </figure>
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* P11 Phase B: Course Modules / Units of Competency Template */}
      <CourseModulesPanel courseId={params.id} />
    </AdminShell>
  );
}
