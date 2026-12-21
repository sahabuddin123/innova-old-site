"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AdminShell, { Can, useAdminAuth } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";
import { AdminListTemplate } from "@/components/admin/AdminTemplates";
import { TableSkeleton, UpdatingIndicator, useDelayedLoading } from "@/components/ui/Skeleton";

interface StudentRow {
  id: number;
  sname: string;
  phone?: string;
  image?: string;
  balance?: number | string;
  total_pay?: number;
  total_due?: number;
  IsActive?: number | string;
  IsRegister?: number | string;
  admission_date?: string;
  created_at?: string;
  updated_at?: string;
  students_courses?: { id: number; name: string } | null;
  students_batchs?: { id: number; batchnum: string } | null;
}

interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

const STUDENT_SMS_OPTIONS = [
  { path: "due", label: "Due Remainder" },
  { path: "reminder", label: "Today Class Remainder" },
  { path: "schedule", label: "New Schedule Remainder" },
  { path: "today-postponed", label: "Today Postpond Remainder" },
  { path: "tomorrow-postponed", label: "Tomorrow Postpond Remainder" },
];

const STATUS_TABS = [
  { label: "All Students", value: "" },
  { label: "Regular", value: "1" },
  { label: "Irregular", value: "2" },
  { label: "Complete", value: "3" },
  { label: "Restricted", value: "4" },
  { label: "Postponed", value: "5" },
];

function formatShortDate(val?: string): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  const day = String(d.getDate()).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const yr = String(d.getFullYear()).slice(-2);
  return `${day}-${months[d.getMonth()]}-${yr}`;
}

function StudentsIndexInner() {
  const searchParams = useSearchParams();
  const { can } = useAdminAuth();
  const initialQ = searchParams.get("q") || "";
  const initialStatus = searchParams.get("status") || "";

  const [rows, setRows] = useState<StudentRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [searchInput, setSearchInput] = useState(initialQ);
  const [appliedSearch, setAppliedSearch] = useState(initialQ);

  useEffect(() => {
    setSearchInput(initialQ);
    setAppliedSearch(initialQ);
    setStatusFilter(initialStatus);
    setPage(1);
  }, [initialQ, initialStatus]);
  const [openSmsId, setOpenSmsId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<StudentRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canListStudents = can("student-list");

  const loadStudents = useCallback(
    async (signal?: AbortSignal) => {
      if (!canListStudents) return;
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        params.set("per_page", "15");
        params.set("page", String(page));
        if (statusFilter) params.set("IsActive", statusFilter);
        if (appliedSearch.trim()) params.set("search", appliedSearch.trim());

        const res = await apiFetch<StudentRow[]>(`/admin/students?${params.toString()}`, {
          authRole: "admin",
          signal,
        });
        setRows(Array.isArray(res.data) ? res.data : []);
        const m = res.meta as Partial<PaginationMeta> | undefined;
        setMeta({
          current_page: Number(m?.current_page || page),
          last_page: Number(m?.last_page || 1),
          per_page: Number(m?.per_page || 15),
          total: Number(m?.total || 0),
        });
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load students.");
      } finally {
        setLoading(false);
      }
    },
    [canListStudents, page, statusFilter, appliedSearch]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadStudents(ctrl.signal);
    });
    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [loadStudents]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/students/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMessage(`Student "${deleteTarget.sname}" deleted successfully.`);
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function sendStudentSms(stu: StudentRow, smsPath: string, label: string) {
    setOpenSmsId(null);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/students/${stu.id}/sms/${smsPath}`, { method: "POST", authRole: "admin" });
      setMessage(`${label} SMS sent to ${stu.sname}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send SMS.");
    }
  }

  function renderStatus(val?: number | string) {
    const s = String(val ?? "");
    if (s === "1") return <b className="text-success">Regular</b>;
    if (s === "2") return <b className="text-info">Irregular</b>;
    if (s === "3") return <b className="text-primary">Complete</b>;
    if (s === "4") return <b className="text-danger">Restricted</b>;
    if (s === "5") return <b className="text-warning">Postponed</b>;
    return <b className="text-secondary">Inactive</b>;
  }

  function buildPageNumbers(): number[] {
    const total = meta.last_page;
    const cur = meta.current_page;
    const pages: number[] = [];
    const start = Math.max(1, cur - 2);
    const end = Math.min(total, cur + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  const showInitialSkel = useDelayedLoading(loading && rows.length === 0, 120);
  const isUpdatingRows = loading && rows.length > 0;

  return (
    <>
      <AdminListTemplate
        title="Students"
        subtitle={`${meta.total.toLocaleString("en-US")} active ${meta.total === 1 ? "student" : "students"}`}
        icon="users"
        notice={message}
        error={error}
        actions={
          <Can perm="student-create">
            <Link href="/admin/students/create" className="btn btn-primary">
              + Add Student
            </Link>
          </Can>
        }
        filters={
          <div className="row align-items-center g-2">
            <div className="col-12 col-lg-6 d-flex flex-wrap gap-1">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.value);
                    setPage(1);
                  }}
                  className={`btn btn-sm ${statusFilter === tab.value ? "btn-primary" : "btn-outline-secondary"}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="col-12 col-lg-6">
              <form onSubmit={handleSearchSubmit} className="d-flex gap-1">
                <input
                  type="text"
                  name="q"
                  placeholder="Enter Student name or mobile Number"
                  className="form-control form-control-sm"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm px-3 text-nowrap flex-shrink-0">
                  Search
                </button>
              </form>
            </div>
          </div>
        }
        footer={
          meta.last_page > 1 ? (
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div className="small text-muted">
                Showing {(meta.current_page - 1) * meta.per_page + 1} to{" "}
                {Math.min(meta.current_page * meta.per_page, meta.total)} of {meta.total} students
              </div>
              <nav aria-label="Students pagination">
                <ul className="pagination pagination-sm mb-0">
                  <li className={`page-item ${meta.current_page <= 1 ? "disabled" : ""}`}>
                    <button type="button" className="page-link" onClick={() => setPage((p) => Math.max(1, p - 1))}>
                      Previous
                    </button>
                  </li>
                  {buildPageNumbers().map((num) => (
                    <li key={num} className={`page-item ${meta.current_page === num ? "active" : ""}`}>
                      <button type="button" className="page-link" onClick={() => setPage(num)}>
                        {num}
                      </button>
                    </li>
                  ))}
                  <li className={`page-item ${meta.current_page >= meta.last_page ? "disabled" : ""}`}>
                    <button type="button" className="page-link" onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}>
                      Next
                    </button>
                  </li>
                </ul>
              </nav>
            </div>
          ) : undefined
        }
      >
        {showInitialSkel ? (
          <TableSkeleton rows={8} columns={9} withAvatar />
        ) : (
          <div className={isUpdatingRows ? "p17-table-updating" : ""} aria-busy={loading}>
            {isUpdatingRows && (
              <div className="d-flex justify-content-end mb-2">
                <UpdatingIndicator />
              </div>
            )}
          <table className="table table-hover align-middle mb-0" style={{ fontSize: "0.78rem" }}>
                  <thead>
                    <tr>
                      <th style={{ padding: "10px 6px" }}>#</th>
                      <th style={{ padding: "10px 6px" }}>Photo</th>
                      <th style={{ padding: "10px 6px", minWidth: 145 }}>Student</th>
                      <th style={{ padding: "10px 6px" }}>Batch</th>
                      <th style={{ padding: "10px 6px", minWidth: 115 }}>Course</th>
                      <th style={{ padding: "10px 6px" }}>Status</th>
                      <th style={{ padding: "10px 6px" }} className="text-end">Paid</th>
                      <th style={{ padding: "10px 6px" }} className="text-end">Due</th>
                      <th style={{ padding: "10px 6px" }} className="text-center text-danger">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="text-center text-muted py-4">
                          No students found.
                        </td>
                      </tr>
                    ) : (
                      rows.map((stu, idx) => {
                        const pay = Number(stu.total_pay ?? 0);
                        const due = Number(stu.total_due ?? Number(stu.balance ?? 0) - pay);
                        return (
                          <tr key={stu.id}>
                            <td className="text-nowrap" style={{ padding: "8px 6px" }}>{(meta.current_page - 1) * meta.per_page + idx + 1}</td>
                            <td style={{ padding: "8px 6px" }}>
                              <div className="p13-avatar" style={{ width: 34, height: 34, fontSize: 11.5 }}>
                                <span>
                                  {(stu.sname || "S")
                                    .trim()
                                    .split(/\s+/)
                                    .slice(0, 2)
                                    .map((p) => p[0] || "")
                                    .join("")
                                    .toUpperCase()}
                                </span>
                                {stu.image && (
                                  <img
                                    src={assetUrl(stu.image)}
                                    alt={stu.sname}
                                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                                    onError={(e) => {
                                      (e.currentTarget as HTMLImageElement).style.display = "none";
                                    }}
                                  />
                                )}
                              </div>
                            </td>
                            <td style={{ padding: "8px 6px" }}>
                              <Link href={`/admin/students/${stu.id}/view`} className="text-decoration-none fw-semibold" style={{ color: "var(--p13-text)" }}>
                                {stu.sname}
                              </Link>
                              <div className="small text-muted" style={{ fontSize: "0.72rem" }}>#{stu.id}{stu.phone ? ` · ${stu.phone}` : ""}</div>
                            </td>
                            <td className="text-nowrap" style={{ padding: "8px 6px" }}>{stu.students_batchs?.batchnum || "-"}</td>
                            <td style={{ padding: "8px 6px" }}>{stu.students_courses?.name || "-"}</td>
                            <td className="text-nowrap" style={{ padding: "8px 6px" }}>{renderStatus(stu.IsActive)}</td>
                            <td className="text-nowrap text-end text-success" style={{ padding: "8px 6px" }}>
                              {pay.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                            </td>
                            <td className="text-nowrap text-end" style={{ padding: "8px 6px" }}>
                              <b className={due > 0 ? "text-danger" : "text-muted"}>
                                {due.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                              </b>
                            </td>
                            <td className="text-center text-nowrap" style={{ padding: "8px 6px" }}>
                              <div className="btn-group btn-group-sm position-relative" role="group">
                                <Can perm="sms-send">
                                  <div className="btn-group btn-group-sm position-relative">
                                    <button
                                      type="button"
                                      className="btn btn-primary dropdown-toggle"
                                      title="Send SMS"
                                      onClick={() => setOpenSmsId(openSmsId === stu.id ? null : stu.id)}
                                    >
                                      <FaIcon name="envelope" />
                                    </button>
                                    {openSmsId === stu.id && (
                                      <div
                                        className="dropdown-menu show shadow-sm"
                                        style={{ position: "absolute", right: 0, left: "auto", top: "100%", zIndex: 1050, minWidth: "210px" }}
                                      >
                                        {STUDENT_SMS_OPTIONS.map((opt) => (
                                          <button
                                            key={opt.path}
                                            type="button"
                                            className="dropdown-item small"
                                            onClick={() => sendStudentSms(stu, opt.path, opt.label)}
                                          >
                                            {opt.label}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </Can>
                                <Can anyOf={["student-view", "student-list"]}>
                                  <Link href={`/admin/students/${stu.id}/view`} className="btn btn-info text-white" title="View Student">
                                    <FaIcon name="eye" />
                                  </Link>
                                  <Link href={`/admin/card/${stu.id}/view`} className="btn btn-secondary" title="Student ID Card">
                                    <FaIcon name="identification-card" />
                                  </Link>
                                </Can>
                                {String(stu.IsRegister) === "1" && (
                                  <Can perm="registration-create">
                                    <Link href={`/admin/registration/${stu.id}/create`} className="btn btn-warning text-danger" title="Make Registration">
                                      <FaIcon name="certificate" />
                                    </Link>
                                  </Can>
                                )}
                                <Can perm="student-edit">
                                  <Link href={`/admin/students/${stu.id}/edit`} className="btn btn-primary" title="Edit Student Information">
                                    <FaIcon name="pencil-simple" />
                                  </Link>
                                </Can>
                                <Can perm="student-delete">
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(stu)}
                                    className="btn btn-danger"
                                    title="Delete Student Information"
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
      </AdminListTemplate>

      {deleteTarget && (
        <div className="innova-admin-modal-backdrop" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "420px" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0 text-danger">Confirm Delete Student</h2>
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
                Are you sure you want to delete student <strong>{deleteTarget.sname}</strong> (#{deleteTarget.id})?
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
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function StudentsIndexPage() {
  return (
    <AdminShell activeKey="students">
      <Suspense fallback={<div className="p-5 text-center text-muted">Loading...</div>}>
        <StudentsIndexInner />
      </Suspense>
    </AdminShell>
  );
}
