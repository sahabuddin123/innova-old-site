"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import {
  ADMISSION_STATUS_OPTIONS,
  AdmissionStatusKey,
  buildStudentConvertHref,
  formatAdmissionDate,
  getAdmissionStatusMeta,
  getClassTypeLabel,
} from "@/lib/admissionHelpers";
import { FaIcon } from "@/components/admin/FaIcon";
import { TableSkeleton, UpdatingIndicator } from "@/components/ui/Skeleton";

interface AdmissionRow {
  id: number;
  username: string;
  phone: string;
  email?: string | null;
  message?: string | null;
  courseId?: number | null;
  course_name?: string | null;
  course?: { id: number; name: string } | null;
  courseType?: number | string | null;
  class_type_label?: string;
  status?: AdmissionStatusKey;
  status_label?: string;
  created_at?: string | null;
}

interface CourseOption {
  id: number;
  name: string;
}

interface AdmissionMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  status_counts?: Record<string, number>;
}

function OnlineAdmissionInner() {
  const [rows, setRows] = useState<AdmissionRow[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [meta, setMeta] = useState<AdmissionMeta | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [courseFilter, setCourseFilter] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdmissionRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    apiFetch<CourseOption[]>("/admin/courses?per_page=100", { authRole: "admin" })
      .then((res) => setCourses(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams();
        qs.set("per_page", "25");
        qs.set("page", String(page));
        if (debouncedSearch) qs.set("search", debouncedSearch);
        if (statusFilter) qs.set("status", statusFilter);
        if (courseFilter) qs.set("courseId", courseFilter);

        const res = await apiFetch<AdmissionRow[]>(`/admin/admissions?${qs.toString()}`, {
          authRole: "admin",
          signal,
        });
        setRows(Array.isArray(res.data) ? res.data : []);
        setMeta((res.meta as AdmissionMeta) || null);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load online admissions.");
      } finally {
        setLoading(false);
      }
    },
    [page, debouncedSearch, statusFilter, courseFilter]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadData(ctrl.signal);
    });
    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [loadData]);

  async function handleInlineStatusChange(row: AdmissionRow, nextStatus: AdmissionStatusKey) {
    if (row.status === nextStatus) return;
    setUpdatingId(row.id);
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<{ item?: AdmissionRow; status_counts?: Record<string, number> }>(
        `/admin/admissions/${row.id}/status`,
        {
          method: "PATCH",
          body: { status: nextStatus },
          authRole: "admin",
        }
      );
      const updated = res.data?.item;
      const newCounts = res.data?.status_counts;
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? updated || { ...r, status: nextStatus } : r))
      );
      if (newCounts) {
        setMeta((prev) => (prev ? { ...prev, status_counts: newCounts } : prev));
      }
      const label = getAdmissionStatusMeta(nextStatus).label;
      setMessage(`Lead #${row.id} (${row.username}) moved to "${label}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/admissions/${deleteTarget.id}`, {
        method: "DELETE",
        authRole: "admin",
      });
      setMessage(`Admission lead #${deleteTarget.id} deleted successfully.`);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  const counts = meta?.status_counts || {};

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="p14-page-title mb-0">
          <FaIcon name="user-plus" />
          <span>Online Admission Pipeline</span>
        </h1>
        <Can perm="admission-create">
          <Link href="/admin/admission/create" className="btn btn-primary btn-sm text-nowrap">
            + Add New Admission
          </Link>
        </Can>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tile">
        {/* Pipeline Status Tabs with Per-Status Counts */}
        <div className="d-flex flex-wrap gap-2 mb-3">
          <button
            type="button"
            onClick={() => {
              setStatusFilter("");
              setPage(1);
            }}
            className={`btn btn-sm ${statusFilter === "" ? "btn-primary" : "btn-outline-secondary"}`}
          >
            All ({counts.all ?? meta?.total ?? rows.length})
          </button>
          {ADMISSION_STATUS_OPTIONS.map((st) => (
            <button
              key={st.value}
              type="button"
              onClick={() => {
                setStatusFilter(st.value);
                setPage(1);
              }}
              className={`btn btn-sm ${statusFilter === st.value ? "btn-primary" : "btn-outline-secondary"}`}
            >
              {st.label} ({counts[st.value] ?? 0})
            </button>
          ))}
        </div>

        {/* Course Filter + Name/Phone Search */}
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="small text-muted">
            {meta ? `Showing ${rows.length} of ${meta.total} leads` : `${rows.length} leads`}
          </div>
          <div className="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center gap-2 w-100 w-md-auto" style={{ maxWidth: 460 }}>
            <select
              aria-label="Filter by course"
              className="form-select form-select-sm flex-grow-1"
              style={{ minWidth: 160 }}
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="search"
              className="form-control form-control-sm flex-grow-1"
              style={{ minWidth: 180 }}
              placeholder="Search name, phone, email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div className="table-responsive">
          {loading && rows.length === 0 ? (
            <TableSkeleton rows={7} columns={8} />
          ) : (
            <div className={loading && rows.length > 0 ? "p17-table-updating" : ""} aria-busy={loading}>
              {loading && rows.length > 0 && (
                <div className="d-flex justify-content-end mb-2">
                  <UpdatingIndicator />
                </div>
              )}
            <table className="table table-bordered table-hover align-middle mb-0 table-sticky-actions">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Course</th>
                  <th>Class Type</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th className="text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-muted py-4">
                      No leads found matching current filters.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    const stMeta = getAdmissionStatusMeta(row.status);
                    const classType = row.class_type_label || getClassTypeLabel(row.courseType);
                    const courseName = row.course_name || row.course?.name || (row.courseId ? `Course #${row.courseId}` : "-");
                    const isAdmitted = row.status === "admitted";
                    return (
                      <tr key={row.id}>
                        <td className="text-nowrap fw-semibold">#{row.id}</td>
                        <td>
                          <div className="fw-semibold">{row.username}</div>
                          {row.email && <div className="small text-muted">{row.email}</div>}
                          {row.message && (
                            <div className="small text-muted fst-italic text-truncate" style={{ maxWidth: 220 }} title={row.message}>
                              &ldquo;{row.message}&rdquo;
                            </div>
                          )}
                        </td>
                        <td className="text-nowrap">{row.phone}</td>
                        <td>{courseName}</td>
                        <td className="text-nowrap">
                          <span className={`badge ${classType === "Online" ? "bg-info text-white" : "bg-light text-dark border"}`}>
                            {classType}
                          </span>
                        </td>
                        <td className="text-nowrap">{formatAdmissionDate(row.created_at)}</td>
                        <td className="text-nowrap" style={{ minWidth: 158 }}>
                          <div className="d-flex flex-column gap-1">
                            <span className={`badge ${stMeta.badgeClass} align-self-start`}>{stMeta.label}</span>
                            <Can perm="admission-edit">
                              <select
                                aria-label={`Change status for ${row.username}`}
                                className="form-select form-select-sm"
                                disabled={updatingId === row.id}
                                value={stMeta.value}
                                onChange={(e) => handleInlineStatusChange(row, e.target.value as AdmissionStatusKey)}
                              >
                                {ADMISSION_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </Can>
                          </div>
                        </td>
                        <td className="text-center text-nowrap">
                          <div className="p15-act-group" role="group">
                            {isAdmitted && (
                              <Can perm="student-create">
                                <Link
                                  href={buildStudentConvertHref(row)}
                                  className="p15-act-btn p15-act-success"
                                  title="Convert lead into a student"
                                  aria-label="Convert lead into a student"
                                >
                                  <FaIcon name="user-plus" />
                                </Link>
                              </Can>
                            )}
                            <Can perm="admission-edit">
                              <Link
                                href={`/admin/admission/${row.id}/edit`}
                                className="p15-act-btn p15-act-primary"
                                title="Edit Lead"
                                aria-label="Edit Lead"
                              >
                                <FaIcon name="pencil-simple" />
                              </Link>
                            </Can>
                            <Can perm="admission-delete">
                              <button
                                type="button"
                                className="p15-act-btn p15-act-danger"
                                title="Delete Lead"
                                aria-label="Delete Lead"
                                onClick={() => setDeleteTarget(row)}
                              >
                                <FaIcon name="trash" />
                              </button>
                            </Can>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
          )}
        </div>

        {meta && meta.last_page > 1 && (
          <div className="d-flex justify-content-between align-items-center mt-3 small text-muted">
            <span>
              Page {meta.current_page} of {meta.last_page} ({meta.total} total)
            </span>
            <div className="btn-group">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn btn-sm btn-outline-secondary"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= meta.last_page}
                onClick={() => setPage((p) => p + 1)}
                className="btn btn-sm btn-outline-secondary"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {deleteTarget && (
        <div className="innova-admin-modal-backdrop" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "430px" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0 text-danger">Delete Admission Lead</h2>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Close
              </button>
            </div>
            <div className="innova-admin-modal-body">
              <p className="mb-3">
                Are you sure you want to delete admission lead <strong>#{deleteTarget.id}</strong> (
                <strong>{deleteTarget.username}</strong> — {deleteTarget.phone})?
              </p>
              <div className="d-flex justify-content-end gap-2">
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
    </>
  );
}

export default function OnlineAdmissionPipelinePage() {
  return (
    <AdminShell activeKey="admissions">
      <OnlineAdmissionInner />
    </AdminShell>
  );
}
