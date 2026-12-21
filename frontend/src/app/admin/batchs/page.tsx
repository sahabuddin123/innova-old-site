"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface BatchRow {
  id: number;
  course_id?: number | null;
  branch_id?: number | null;
  course_name?: string | null;
  branch_name?: string | null;
  batchnum: string;
  totalseat?: number | string;
  active_seats?: number;
  total_students?: number;
  seat_capacity?: number;
  is_full?: boolean;
  is_over_capacity?: boolean;
  mixed_course_count?: number;
  startdate?: string;
  enddate?: string;
  status?: string;
  IsActive: number | string;
  created_at?: string;
  updated_at?: string;
}

function formatDate(val?: string): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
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

const SMS_OPTIONS = [
  { path: "due", label: "Due Remainder" },
  { path: "today-reminder", label: "Today Class Remainder" },
  { path: "new-schedule", label: "New Schedule Remainder" },
  { path: "today-postponed", label: "Today Postpond Remainder" },
  { path: "tomorrow-postponed", label: "Tomorrow Postpond Remainder" },
];

function BatchsIndexInner() {
  const searchParams = useSearchParams();
  const initialIsActive = searchParams.get("IsActive") ?? searchParams.get("status") ?? "";
  const [rows, setRows] = useState<BatchRow[]>([]);
  const [courses, setCourses] = useState<Array<{ id: number; name: string }>>([]);
  const [branches, setBranches] = useState<Array<{ id: number; bname: string }>>([]);
  const [courseFilter, setCourseFilter] = useState<string>("");
  const [branchFilter, setBranchFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>(initialIsActive);

  useEffect(() => {
    setStatusFilter(initialIsActive);
  }, [initialIsActive]);
  const [search, setSearch] = useState("");
  const [openSmsId, setOpenSmsId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<Array<{ id: number; name: string }>>("/admin/courses?per_page=100", { authRole: "admin" })
      .then((r) => setCourses(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
    apiFetch<Array<{ id: number; bname: string }>>("/admin/branches?per_page=50", { authRole: "admin" })
      .then((r) => setBranches(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams({ per_page: "100" });
    if (statusFilter !== "") qs.set("IsActive", statusFilter);
    if (courseFilter !== "") qs.set("course_id", courseFilter);
    if (branchFilter !== "") qs.set("branch_id", branchFilter);
    apiFetch<BatchRow[]>(`/admin/batches?${qs.toString()}`, { authRole: "admin" })
      .then((res) => setRows(Array.isArray(res.data) ? res.data : []))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load batches."))
      .finally(() => setLoading(false));
  }, [statusFilter, courseFilter, branchFilter]);

  async function handleDelete(id: number) {
    if (!confirm("Are you sure you want to delete this batch?")) return;
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/batches/${id}`, { method: "DELETE", authRole: "admin" });
      setMessage("Batch deleted successfully.");
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function sendGroupSms(batch: BatchRow, smsPath: string, label: string) {
    setOpenSmsId(null);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/batches/${batch.id}/sms/${smsPath}`, { method: "POST", authRole: "admin" });
      setMessage(`${label} SMS sent for batch ${batch.batchnum}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send group SMS.");
    }
  }

  function renderStatus(val: number | string) {
    const s = String(val);
    if (s === "1") return <b className="text-success">Running</b>;
    if (s === "2") return <b className="text-info">Upcoming</b>;
    if (s === "3") return <b className="text-primary">Complete</b>;
    return <b className="text-danger">Postponed</b>;
  }

  const filtered = rows.filter((r) => !search.trim() || (r.batchnum || "").toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <AdminShell activeKey="batches">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="chalkboard-teacher" className="me-2" />Batches
        </h1>
        <Can perm="batch-create">
          <Link href="/admin/batchs/create" className="btn btn-primary">
            Add Batch
          </Link>
        </Can>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-12">
          <div className="tile">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div className="d-flex flex-wrap gap-1">
                {[
                  { label: "All Batches", value: "" },
                  { label: "Running", value: "1" },
                  { label: "Upcoming", value: "2" },
                  { label: "Complete", value: "3" },
                  { label: "Postponed", value: "0" },
                ].map((f) => (
                  <button
                    key={f.label}
                    type="button"
                    onClick={() => setStatusFilter(f.value)}
                    className={`btn btn-sm ${statusFilter === f.value ? "btn-primary" : "btn-outline-secondary"}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="d-flex flex-wrap gap-2">
                <select className="form-select form-select-sm" style={{ maxWidth: 210 }} value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
                  <option value="">All Courses</option>
                  {courses.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
                </select>
                <select className="form-select form-select-sm" style={{ maxWidth: 160 }} value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
                  <option value="">All Branches</option>
                  {branches.map((b) => <option key={b.id} value={String(b.id)}>{b.bname}</option>)}
                </select>
                <input
                  type="search"
                  className="form-control form-control-sm"
                  style={{ maxWidth: "200px" }}
                  placeholder="Search batch..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="tile-body table-responsive" style={{ minHeight: "260px" }}>
              {loading ? (
                <div className="p-4 text-center text-muted">Loading...</div>
              ) : (
                <table className="table table-bordered align-middle">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Batch Name</th>
                      <th>Course</th>
                      <th>Branch</th>
                      <th>Seats (Active / Cap)</th>
                      <th>Start Date</th>
                      <th>End Date</th>
                      <th>Status</th>
                      <th style={{ width: "160px" }} className="text-center text-danger">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((course, idx) => {
                      const act = Number(course.active_seats ?? 0);
                      const cap = Number(course.seat_capacity ?? course.totalseat ?? 0);
                      return (
                      <tr key={course.id}>
                        <td className="text-nowrap">{idx + 1}</td>
                        <td className="text-nowrap fw-semibold">
                          {course.batchnum}
                          {Number(course.mixed_course_count ?? 0) > 1 && (
                            <span className="badge bg-secondary-subtle text-secondary ms-1" style={{ fontSize: 10 }} title="Legacy shared-class batch">
                              Mixed ({course.mixed_course_count})
                            </span>
                          )}
                        </td>
                        <td style={{ maxWidth: 220 }}>
                          {course.course_name || <span className="text-muted">Unassigned</span>}
                        </td>
                        <td className="text-nowrap">{course.branch_name || "-"}</td>
                        <td className="text-nowrap">
                          <span className={`badge ${course.is_over_capacity ? "bg-dark" : course.is_full ? "bg-danger" : "bg-success"}`}>
                            {act} / {cap}
                          </span>
                          {course.is_over_capacity && <span className="text-danger small ms-1 fw-semibold">OVER</span>}
                          {!course.is_over_capacity && course.is_full && <span className="text-danger small ms-1 fw-semibold">FULL</span>}
                          <div className="text-muted" style={{ fontSize: 10 }}>{course.total_students ?? 0} total</div>
                        </td>
                        <td className="text-nowrap">{formatDate(course.startdate)}</td>
                        <td className="text-nowrap">{formatDate(course.enddate)}</td>
                        <td className="text-nowrap">{renderStatus(course.IsActive)}</td>
                        <td className="text-center text-nowrap">
                          <div className="btn-group btn-group-sm position-relative" role="group">
                            {String(course.IsActive) !== "2" && (
                              <Can anyOf={["batch-view", "batch-list"]}>
                                <Link href={`/admin/batchs/${course.id}/view`} className="btn btn-info text-white" title="View Batch Students">
                                  <FaIcon name="eye" />
                                </Link>
                              </Can>
                            )}
                            <Can perm="batch-edit">
                              <Link href={`/admin/batchs/${course.id}/edit`} className="btn btn-primary" title="Edit">
                                <FaIcon name="pencil-simple" />
                              </Link>
                            </Can>
                            <Can perm="batch-delete">
                              <button type="button" onClick={() => handleDelete(course.id)} className="btn btn-danger" title="Delete">
                                <FaIcon name="trash" />
                              </button>
                            </Can>
                            <Can perm="sms-send">
                              <div className="btn-group btn-group-sm position-relative">
                                <button
                                  type="button"
                                  className="btn btn-primary dropdown-toggle"
                                  title="Group SMS"
                                  onClick={() => setOpenSmsId((prev) => (prev === course.id ? null : course.id))}
                                >
                                  <FaIcon name="envelope" />
                                </button>
                                {openSmsId === course.id && (
                                  <div
                                    className="dropdown-menu show shadow-sm"
                                    style={{ position: "absolute", right: 0, top: "100%", zIndex: 1050, minWidth: "220px" }}
                                  >
                                    {SMS_OPTIONS.map((opt) => (
                                      <button
                                        key={opt.path}
                                        type="button"
                                        className="dropdown-item small"
                                        onClick={() => sendGroupSms(course, opt.path, opt.label)}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </Can>
                          </div>
                        </td>
                      </tr>
                    );})}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={9} className="text-center text-muted py-3">
                          No batches found.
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

export default function BatchsIndexPage() {
  return (
    <Suspense fallback={<div className="p-5 text-center text-muted">Loading...</div>}>
      <BatchsIndexInner />
    </Suspense>
  );
}
