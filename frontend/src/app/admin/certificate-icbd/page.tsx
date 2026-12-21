"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { IcbdCancelModal, IcbdDeleteModal, IcbdDeliverModal } from "@/components/admin/IcbdWorkflowModals";
import { apiFetch, assetUrl } from "@/lib/api";
import {
  ICBD_STATUS_PRINTING_QUEUE,
  ICBD_STATUS_TABS,
  ICBD_STATUS_WAITING,
  IcbdCertificateRow,
  IcbdStatusCode,
  IcbdStatusCounts,
  computeInitials,
  formatIcbdDate,
  getIcbdStatusMeta,
} from "@/lib/icbdCertificateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";
import { TableSkeleton, UpdatingIndicator } from "@/components/ui/Skeleton";

interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  status_counts?: IcbdStatusCounts;
}

const DEFAULT_COUNTS: IcbdStatusCounts = {
  all: 0,
  printing_queue: 0,
  waiting: 0,
  delivered: 0,
  cancelled: 0,
};

function StudentThumb({ image, name }: { image?: string | null; name?: string | null }) {
  const [broken, setBroken] = useState(false);
  const src = image && !broken ? assetUrl(image) : "";
  if (src) {
    return (
      <img
        src={src}
        alt={name || "Student"}
        width={38}
        height={38}
        className="rounded-circle border flex-shrink-0"
        style={{ width: 38, height: 38, objectFit: "cover" }}
        onError={() => setBroken(true)}
      />
    );
  }
  return (
    <span
      className="rounded-circle bg-primary bg-opacity-10 text-primary fw-semibold d-inline-flex align-items-center justify-content-center border flex-shrink-0"
      style={{ width: 38, height: 38, fontSize: 13 }}
    >
      {computeInitials(name)}
    </span>
  );
}

export default function IcbdCertificateListPage() {
  const [rows, setRows] = useState<IcbdCertificateRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [counts, setCounts] = useState<IcbdStatusCounts>(DEFAULT_COUNTS);

  const [statusFilter, setStatusFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [perPage, setPerPage] = useState(20);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [deliverTarget, setDeliverTarget] = useState<IcbdCertificateRow | null>(null);
  const [cancelTarget, setCancelTarget] = useState<IcbdCertificateRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<IcbdCertificateRow | null>(null);

  const reqSeqRef = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const loadCertificates = useCallback(
    async (signal?: AbortSignal) => {
      const seq = ++reqSeqRef.current;
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams();
        qs.set("per_page", String(perPage));
        qs.set("page", String(page));
        if (statusFilter !== "") qs.set("is_active", statusFilter);
        if (debouncedSearch) qs.set("search", debouncedSearch);

        const res = await apiFetch<IcbdCertificateRow[]>(`/admin/certificates-icbd?${qs.toString()}`, {
          authRole: "admin",
          signal,
        });
        if (signal?.aborted || seq !== reqSeqRef.current) return;

        setRows(Array.isArray(res.data) ? res.data : []);
        const m = res.meta as Partial<PaginationMeta> | undefined;
        setMeta({
          current_page: Number(m?.current_page || page),
          last_page: Number(m?.last_page || 1),
          per_page: Number(m?.per_page || perPage),
          total: Number(m?.total || 0),
        });
        if (m?.status_counts) {
          setCounts(m.status_counts);
        }
      } catch (err) {
        if (signal?.aborted || (err as { name?: string })?.name === "AbortError") return;
        if (seq !== reqSeqRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load ICBD certificates.");
      } finally {
        if (!signal?.aborted && seq === reqSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [page, perPage, statusFilter, debouncedSearch]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      void loadCertificates(ctrl.signal);
    }, 0);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [loadCertificates]);

  async function handleQuickTransition(cert: IcbdCertificateRow, targetStatus: IcbdStatusCode) {
    setBusyId(cert.id);
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<IcbdCertificateRow>(`/admin/certificates-icbd/${cert.id}/status`, {
        method: "PATCH",
        authRole: "admin",
        body: { is_active: targetStatus },
      });
      const nextCounts = (res.meta as { status_counts?: IcbdStatusCounts } | undefined)?.status_counts;
      if (nextCounts) setCounts(nextCounts);
      setMessage(res.message || "Certificate status updated.");
      void loadCertificates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed.");
    } finally {
      setBusyId(null);
    }
  }

  function handleReset() {
    setSearch("");
    setDebouncedSearch("");
    setStatusFilter("");
    setPerPage(20);
    setPage(1);
  }

  const startIndex = (meta.current_page - 1) * meta.per_page;
  const showingFrom = meta.total === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(meta.current_page * meta.per_page, meta.total);

  function buildPageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, meta.current_page - 2);
    const end = Math.min(meta.last_page, meta.current_page + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  return (
    <AdminShell activeKey="certificates-icbd">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="seal-check" className="me-2" />ICBD Certificates
        </h1>
        <Can perm="certificate-icbd-create">
          <Link href="/admin/certificate-icbd/create" className="btn btn-primary">
            <FaIcon name="plus" />Create ICBD Certificate
          </Link>
        </Can>
      </div>

      {message && (
        <div className="alert alert-success alert-dismissible fade show py-2" role="alert">
          {message}
          <button type="button" className="btn-close py-2" aria-label="Close" onClick={() => setMessage("")}></button>
        </div>
      )}
      {error && (
        <div className="alert alert-danger alert-dismissible fade show py-2" role="alert">
          {error}
          <button type="button" className="btn-close py-2" aria-label="Close" onClick={() => setError("")}></button>
        </div>
      )}

      <div className="tile">
        {/* Status Filter Tabs with Counts */}
        <div className="d-flex flex-wrap gap-2 pb-3 mb-3 border-bottom" role="tablist" aria-label="Certificate status filters">
          {ICBD_STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            const tabCount = counts[tab.countKey] ?? 0;
            return (
              <button
                key={tab.countKey}
                type="button"
                role="tab"
                aria-selected={active}
                className={`btn btn-sm d-inline-flex align-items-center gap-2 ${
                  active ? "btn-primary" : "btn-outline-secondary"
                }`}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
              >
                <span>{tab.label}</span>
                <span className={`badge rounded-pill ${active ? "bg-white text-primary" : tab.pillClass}`}>
                  {tabCount}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Page Size Toolbar */}
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <form
            className="d-flex align-items-center gap-2 flex-wrap"
            onSubmit={(e) => {
              e.preventDefault();
              setDebouncedSearch(search.trim());
              setPage(1);
            }}
          >
            <input
              type="text"
              className="form-control form-control-sm"
              style={{ width: 260, maxWidth: "100%" }}
              placeholder="Search cert, student, batch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit" className="btn btn-sm btn-primary text-nowrap flex-shrink-0">
              Search
            </button>
            {(search || statusFilter !== "" || perPage !== 20) && (
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary text-nowrap flex-shrink-0"
                onClick={handleReset}
              >
                Reset
              </button>
            )}
          </form>

          <label className="small text-muted mb-0 d-flex align-items-center gap-1">
            <span>Show:</span>
            <select
              aria-label="Rows per page"
              className="form-select form-select-sm"
              style={{ width: "auto" }}
              value={String(perPage)}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
          </label>
        </div>

        <div className="table-responsive">
          {loading && rows.length === 0 ? (
            <TableSkeleton rows={7} columns={9} withAvatar />
          ) : (
            <div className={loading && rows.length > 0 ? "p17-table-updating" : ""} aria-busy={loading}>
              {loading && rows.length > 0 && (
                <div className="d-flex justify-content-end mb-2">
                  <UpdatingIndicator />
                </div>
              )}
            <table className="table table-bordered table-hover align-middle mb-0 table-sticky-actions" style={{ fontSize: "0.8rem" }}>
              <thead className="table-light">
                <tr>
                  <th style={{ width: 42, padding: "10px 8px" }}>#</th>
                  <th className="text-nowrap" style={{ padding: "10px 8px" }}>Cert No</th>
                  <th style={{ minWidth: 165, padding: "10px 8px" }}>Student</th>
                  <th style={{ minWidth: 145 }}>Course / Batch</th>
                  <th className="text-nowrap">Result</th>
                  <th className="text-nowrap">Issue</th>
                  <th>Receiver</th>
                  <th className="text-nowrap">Delivered</th>
                  <th className="text-nowrap">Status</th>
                  <Can perm="certificate-icbd-edit">
                    <th className="text-nowrap" style={{ minWidth: 230 }}>Workflow</th>
                  </Can>
                  <th className="text-end text-nowrap">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((cert, idx) => {
                  const statusMeta = getIcbdStatusMeta(cert.is_active);
                  const statusCode = statusMeta.code;
                  const isBusy = busyId === cert.id;
                  const totalHours =
                    Number(cert.theory_hours || 0) +
                    Number(cert.practical_hours || 0) +
                    Number(cert.intern_hours || 0);

                  return (
                    <tr key={cert.id}>
                      <td>{startIndex + idx + 1}</td>
                      <td className="fw-bold text-primary text-nowrap">{cert.certificate_no || `#${cert.id}`}</td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <StudentThumb image={cert.student?.image} name={cert.student?.sname} />
                          <div>
                            <div className="fw-semibold">{cert.student?.sname || `Student #${cert.student_id}`}</div>
                            <div className="small text-muted">
                              ID #{cert.student_id}
                              {cert.student?.phone ? ` • ${cert.student.phone}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="fw-medium small">{cert.course?.name || `Course #${cert.course_id}`}</div>
                        <div className="small text-muted">
                          Batch: {cert.batch?.batchnum || `#${cert.batch_id}`}
                        </div>
                      </td>
                      <td className="text-nowrap">
                        <div className="fw-semibold">{cert.result || "-"}</div>
                        {totalHours > 0 && <div className="small text-muted">{totalHours}h</div>}
                      </td>
                      <td className="text-nowrap small">{formatIcbdDate(cert.issue_date)}</td>
                      <td className="small">
                        {cert.certificate_receiver ? (
                          <span className="fw-medium">{cert.certificate_receiver}</span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="text-nowrap small">{formatIcbdDate(cert.delivery_date)}</td>
                      <td className="text-nowrap">
                        <span className={`badge ${statusMeta.badgeClass}`}>
                          <FaIcon name={statusMeta.icon.replace(/^ph-/, "")} className="me-1" />
                          {statusMeta.label}
                        </span>
                      </td>

                      <Can perm="certificate-icbd-edit">
                        <td className="text-nowrap">
                          <div className="d-flex flex-wrap gap-1">
                            {statusCode !== 1 && (
                              <button
                                type="button"
                                className="btn btn-sm btn-success"
                                style={{ height: 30, minHeight: 30, padding: "0 10px", fontSize: 11.5 }}
                                disabled={isBusy}
                                title="Mark as Delivered (requires receiver & date)"
                                onClick={() => setDeliverTarget(cert)}
                              >
                                Deliver
                              </button>
                            )}
                            {statusCode !== 2 && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-info"
                                style={{ height: 30, minHeight: 30, padding: "0 10px", fontSize: 11.5 }}
                                disabled={isBusy}
                                title="Move to Waiting"
                                onClick={() => void handleQuickTransition(cert, ICBD_STATUS_WAITING)}
                              >
                                Waiting
                              </button>
                            )}
                            {statusCode !== 3 && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-warning text-dark"
                                style={{ height: 30, minHeight: 30, padding: "0 10px", fontSize: 11.5 }}
                                disabled={isBusy}
                                title="Return to Printing Queue"
                                onClick={() => void handleQuickTransition(cert, ICBD_STATUS_PRINTING_QUEUE)}
                              >
                                Queue
                              </button>
                            )}
                            {statusCode !== 4 && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                style={{ height: 30, minHeight: 30, padding: "0 10px", fontSize: 11.5 }}
                                disabled={isBusy}
                                title="Mark Cancelled"
                                onClick={() => setCancelTarget(cert)}
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </Can>

                      <td className="text-center text-nowrap" style={{ padding: "8px 8px" }}>
                        <div className="p15-act-group" role="group">
                          <Can anyOf={["certificate-icbd-view", "certificate-icbd-list"]}>
                            <Link
                              href={`/admin/certificate-icbd/${cert.id}/view`}
                              className="p15-act-btn"
                              title="View Certificate"
                              aria-label="View Certificate"
                            >
                              <FaIcon name="eye" />
                            </Link>
                            <Link
                              href={`/admin/certificate-icbd/${cert.id}/print`}
                              className="p15-act-btn"
                              title="Print Certificate"
                              aria-label="Print Certificate"
                            >
                              <FaIcon name="printer" />
                            </Link>
                          </Can>
                          <Can perm="certificate-icbd-edit">
                            <Link
                              href={`/admin/certificate-icbd/${cert.id}/edit`}
                              className="p15-act-btn p15-act-primary"
                              title="Edit Certificate"
                              aria-label="Edit Certificate"
                            >
                              <FaIcon name="pencil-simple" />
                            </Link>
                          </Can>
                          <Can perm="certificate-icbd-delete">
                            <button
                              type="button"
                              className="p15-act-btn p15-act-danger"
                              title="Delete Certificate"
                              aria-label="Delete Certificate"
                              onClick={() => setDeleteTarget(cert)}
                            >
                              <FaIcon name="trash" />
                            </button>
                          </Can>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={11} className="text-center text-muted py-4">
                      {debouncedSearch || statusFilter !== ""
                        ? "No ICBD certificates match the current filter."
                        : "No ICBD certificates found."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
          )}
        </div>

        {/* Footer Pagination */}
        <div className="d-flex flex-wrap justify-content-between align-items-center mt-3 gap-2">
          <div className="small text-muted">
            Showing {showingFrom} to {showingTo} of {meta.total} certificate{meta.total === 1 ? "" : "s"}
          </div>
          {meta.last_page > 1 && (
            <nav aria-label="ICBD certificates pagination">
              <ul className="pagination pagination-sm mb-0">
                <li className={`page-item ${meta.current_page <= 1 ? "disabled" : ""}`}>
                  <button
                    type="button"
                    className="page-link"
                    disabled={meta.current_page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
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
                  <button
                    type="button"
                    className="page-link"
                    disabled={meta.current_page >= meta.last_page}
                    onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                  >
                    Next
                  </button>
                </li>
              </ul>
            </nav>
          )}
        </div>
      </div>

      {/* Styled Workflow & Delete Modals */}
      <IcbdDeliverModal
        certificate={deliverTarget}
        onClose={() => setDeliverTarget(null)}
        onSuccess={(_updated, nextCounts, msg) => {
          if (nextCounts) setCounts(nextCounts);
          if (msg) setMessage(msg);
          void loadCertificates();
        }}
      />

      <IcbdCancelModal
        certificate={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onSuccess={(_updated, nextCounts, msg) => {
          if (nextCounts) setCounts(nextCounts);
          if (msg) setMessage(msg);
          void loadCertificates();
        }}
      />

      <IcbdDeleteModal
        certificate={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onSuccess={(_deletedId, nextCounts, msg) => {
          if (nextCounts) setCounts(nextCounts);
          if (msg) setMessage(msg);
          void loadCertificates();
        }}
      />
    </AdminShell>
  );
}
