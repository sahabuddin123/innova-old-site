"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FaIcon } from "@/components/admin/FaIcon";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { ADMIN_MODULES, AdminModule, AdminRowAction } from "@/components/admin/adminModules";
import { MODULE_PERMISSIONS } from "@/lib/adminPermissions";
import { apiFetch, assetUrl } from "@/lib/api";
import { stripHtmlTags } from "@/lib/sanitizeHtml";
import { TableSkeleton, UpdatingIndicator } from "@/components/ui/Skeleton";

interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

function formatDateCell(val: unknown): string {
  if (!val) return "-";
  const str = String(val).trim();
  if (!str || str === "0000-00-00" || str.startsWith("1970-01-01")) return "-";
  // Date-only strings (YYYY-MM-DD) parsed locally to avoid UTC day shift
  const ymdOnly = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymdOnly) {
    const yr = Number(ymdOnly[1]);
    if (yr < 1980) return "-";
    const d = new Date(yr, Number(ymdOnly[2]) - 1, Number(ymdOnly[3]));
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    }
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime()) || d.getFullYear() < 1980) return "-";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

function formatCurrency(val: unknown): string {
  if (val === null || val === undefined || String(val).trim() === "") return "-";
  const num = Number(val);
  if (Number.isNaN(num)) return "-";
  return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function renderBranchType(val: unknown) {
  const s = String(val ?? "").trim();
  if (s === "1") return <span className="badge bg-primary-subtle text-primary border border-primary-subtle">Training Center</span>;
  if (s === "2") return <span className="badge bg-info-subtle text-info-emphasis border border-info-subtle">Shop</span>;
  return s || "-";
}

function renderGalleryType(val: unknown) {
  const s = String(val ?? "").trim();
  if (s === "0") return <span className="badge bg-primary-subtle text-primary border border-primary-subtle">আমাদের প্রিমিসেস</span>;
  if (s === "1") return <span className="badge bg-info-subtle text-info-emphasis border border-info-subtle">ফেয়ারওয়েল</span>;
  if (s === "2") return <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle">ইভেন্ট</span>;
  return s || "-";
}

function renderConcernType(val: unknown) {
  const s = String(val ?? "value").trim().toLowerCase();
  if (s === "company") return <span className="badge bg-primary text-white">Sister Company</span>;
  return <span className="badge bg-secondary-subtle text-secondary border">Value Card</span>;
}

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  if (!path.includes(".")) return obj[path];
  return path.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object" && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

function renderStatus(val: unknown) {
  const s = val === true ? "1" : val === false ? "0" : String(val ?? "").trim();
  const lower = s.toLowerCase();
  const pretty = s ? s.charAt(0).toUpperCase() + s.slice(1) : "N/A";
  if (s === "1" || lower === "active" || lower === "paid" || lower === "approved" || lower === "complete") {
    return <span className="badge bg-success">{s === "1" ? "Active" : pretty}</span>;
  }
  if (s === "2" || lower === "pending" || lower === "upcoming" || lower === "irregular") {
    return <span className="badge bg-warning text-dark">{s === "2" ? "Pending" : pretty}</span>;
  }
  if (s === "3" || lower === "postponded" || lower === "postponed" || lower === "running") {
    return <span className="badge bg-info text-white">{s === "3" || lower === "postponded" ? "Postponed" : pretty}</span>;
  }
  return <span className="badge bg-danger">{s === "0" ? "Inactive" : pretty}</span>;
}

interface AdminCrudListPageProps {
  moduleKey: string;
  title?: string;
  basePath: string;
  initialFilterParam?: string;
  initialFilterValue?: string;
  createPath?: string;
  showView?: boolean;
  showEdit?: boolean;
}

export default function AdminCrudListPage({
  moduleKey,
  title,
  basePath,
  initialFilterParam,
  initialFilterValue,
  createPath,
  showView = true,
  showEdit = true,
}: AdminCrudListPageProps) {
  const mod: AdminModule | undefined = useMemo(() => ADMIN_MODULES.find((m) => m.key === moduleKey), [moduleKey]);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterParam, setFilterParam] = useState(initialFilterParam || "");
  const [filterValue, setFilterValue] = useState(initialFilterValue || "");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteTargetId, setDeleteTargetId] = useState<unknown>(null);
  const [deleting, setDeleting] = useState(false);
  const [smsRow, setSmsRow] = useState<{ prefix: "students" | "batches"; id: unknown; label: string } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      if (!mod) return;
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams();
        qs.set("per_page", "25");
        qs.set("page", String(page));
        if (debouncedSearch) qs.set("search", debouncedSearch);
        if (filterParam && filterValue !== "") qs.set(filterParam, filterValue);
        const res = await apiFetch<Array<Record<string, unknown>>>(`${mod.endpoint}?${qs.toString()}`, {
          authRole: "admin",
          signal,
        });
        setRows(Array.isArray(res.data) ? res.data : []);
        setMeta((res.meta as PaginationMeta) || null);
      } catch (err) {
        if (signal?.aborted || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load records.");
      } finally {
        setLoading(false);
      }
    },
    [mod, page, debouncedSearch, filterParam, filterValue]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    loadData(ctrl.signal);
    return () => ctrl.abort();
  }, [loadData]);

  async function confirmDelete() {
    if (!mod || !deleteTargetId) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`${mod.endpoint}/${deleteTargetId}`, { method: "DELETE", authRole: "admin" });
      setMessage(`Record #${deleteTargetId} deleted successfully.`);
      setRows((prev) => prev.filter((r) => r.id !== deleteTargetId));
      setDeleteTargetId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleAction(action: AdminRowAction, row: Record<string, unknown>) {
    if (!mod || !row.id) return;
    const id = row.id;
    setError("");
    setMessage("");
    try {
      if (action === "approve" || action === "reject") {
        await apiFetch(`${mod.endpoint}/${id}/${action}`, { method: "POST", authRole: "admin" });
        setMessage(`Record #${id} ${action}d successfully.`);
        loadData();
      } else if (action === "markPaid") {
        await apiFetch(`/admin/emi-installments/${id}/mark-paid`, { method: "POST", authRole: "admin" });
        setMessage(`EMI #${id} marked as paid.`);
        loadData();
      } else if (action === "feeApprove") {
        await apiFetch(`/admin/fees/${id}/status`, { method: "PATCH", body: { status: 0 }, authRole: "admin" });
        setMessage(`Fee #${id} approved.`);
        loadData();
      } else if (action === "smsMenu") {
        setSmsRow({ prefix: mod.smsPrefix || "students", id, label: String(row.sname || row.batchnum || `#${id}`) });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  if (!mod) {
    return (
      <AdminShell activeKey={moduleKey}>
        <div className="alert alert-danger">Module &quot;{moduleKey}&quot; not found.</div>
      </AdminShell>
    );
  }

  const addHref = createPath || `${basePath}/create`;
  const modPerms = MODULE_PERMISSIONS[moduleKey];

  return (
    <AdminShell activeKey={moduleKey}>
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name={mod.icon.replace(/^ph-/, "")} className="me-2" />
          {title || mod.label}
        </h1>
        {mod.canCreate && (
          <Can anyOf={modPerms?.create}>
            <Link href={addHref} className="btn btn-primary">
              + Add New
            </Link>
          </Can>
        )}
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tile">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          {mod.statusFilters && mod.statusFilters.length > 0 ? (
            <div className="d-flex flex-wrap gap-2">
              {mod.statusFilters.map((sf) => {
                const isActive = (!filterValue && sf.value === "") || (filterParam === sf.param && filterValue === sf.value);
                return (
                  <button
                    key={sf.label}
                    type="button"
                    onClick={() => {
                      setFilterParam(sf.param);
                      setFilterValue(sf.value);
                      setPage(1);
                    }}
                    className={`btn btn-sm ${isActive ? "btn-primary" : "btn-outline-secondary"}`}
                  >
                    {sf.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="small text-muted">{meta ? `${meta.total} total records` : `${rows.length} records`}</div>
          )}

          <input
            type="search"
            className="form-control form-control-sm"
            style={{ maxWidth: "240px" }}
            placeholder={`Search ${mod.label}...`}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="table-responsive">
          {loading && rows.length === 0 ? (
            <TableSkeleton rows={6} columns={mod.columns.length + 1} />
          ) : (
            <div className={loading && rows.length > 0 ? "p17-table-updating" : ""} aria-busy={loading}>
              {loading && rows.length > 0 && (
                <div className="d-flex justify-content-end mb-2">
                  <UpdatingIndicator />
                </div>
              )}
            <table className="table table-bordered table-hover align-middle">
              <thead className="table-light">
                <tr>
                  {mod.columns.map((c) => (
                    <th key={c.key}>{c.label}</th>
                  ))}
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={mod.columns.length + 1} className="text-center text-muted py-4">
                      No records found.
                    </td>
                  </tr>
                ) : (
                  rows.map((row, idx) => (
                    <tr key={String(row.id || idx)}>
                      {mod.columns.map((c) => {
                        const val = getNestedValue(row, c.key);
                        if (c.type === "image") {
                          return (
                            <td key={c.key}>
                              {val ? (
                                <img
                                  src={assetUrl(String(val))}
                                  alt=""
                                  style={{ width: 42, height: 42, objectFit: "cover", borderRadius: 6 }}
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).style.display = "none";
                                  }}
                                />
                              ) : (
                                "-"
                              )}
                            </td>
                          );
                        }
                        if (c.type === "status") return <td key={c.key} className="text-nowrap">{renderStatus(val)}</td>;
                        if (c.type === "currency") return <td key={c.key} className="text-end text-nowrap">{formatCurrency(val)}</td>;
                        if (c.type === "date") return <td key={c.key} className="text-nowrap">{formatDateCell(val)}</td>;
                        if (c.type === "branchType") return <td key={c.key} className="text-nowrap">{renderBranchType(val)}</td>;
                        if (c.type === "galleryType") return <td key={c.key} className="text-nowrap">{renderGalleryType(val)}</td>;
                        if (c.type === "concernType") return <td key={c.key} className="text-nowrap">{renderConcernType(val)}</td>;
                        const isNoWrap = c.key === "id" || c.key.includes("phone") || c.key.includes("batch") || c.key === "trxID";
                        const isTitleField =
                          mod.key === "sliders" ||
                          c.key === "title" ||
                          c.key === "subTitle" ||
                          c.key === "heading" ||
                          c.key === "name" ||
                          c.key === "shortTitle" ||
                          c.key === "LongTitle";
                        const displayVal =
                          val !== null && val !== undefined && String(val) !== ""
                            ? isTitleField
                              ? stripHtmlTags(val)
                              : String(val)
                            : "-";
                        return (
                          <td key={c.key} className={isNoWrap ? "text-nowrap" : undefined} style={!isNoWrap ? { minWidth: "120px" } : undefined}>
                            {displayVal}
                          </td>
                        );
                      })}
                      <td className="text-center text-nowrap">
                        <div className="p15-act-group" role="group">
                          {showView && (
                            <Can anyOf={modPerms?.view}>
                              <Link href={`${basePath}/${row.id}/view`} className="p15-act-btn" title="View" aria-label="View">
                                <FaIcon name="eye" />
                              </Link>
                            </Can>
                          )}
                          {showEdit && mod.canEdit && (
                            <Can anyOf={modPerms?.edit}>
                              <Link href={`${basePath}/${row.id}/edit`} className="p15-act-btn p15-act-primary" title="Edit" aria-label="Edit">
                                <FaIcon name="pencil-simple" />
                              </Link>
                            </Can>
                          )}
                          {(mod.rowActions || []).map((act) => {
                            if (act === "studentIdCard") {
                              return (
                                <Can key={act} anyOf={["student-view", "student-list"]}>
                                  <Link href={`/admin/idcard/${row.id}`} className="btn btn-sm btn-secondary">
                                    ID Card
                                  </Link>
                                </Can>
                              );
                            }
                            if (act === "staffIdCard") {
                              return (
                                <Can key={act} anyOf={["stuff-view", "stuff-list"]}>
                                  <Link href={`/admin/stuffidcard/${row.id}`} className="btn btn-sm btn-secondary">
                                    ID Card
                                  </Link>
                                </Can>
                              );
                            }
                            if (act === "collectFee") {
                              return (
                                <Can key={act} perm="fees-create">
                                  <Link href={`/admin/payments/${row.id}/create`} className="btn btn-sm btn-success">
                                    Pay Fee
                                  </Link>
                                </Can>
                              );
                            }
                            if (act === "viewStudentPayments") {
                              return (
                                <Can key={act} anyOf={["fees-view", "fees-list", "fees-log"]}>
                                  <Link href={`/admin/payments/student/${row.id}/view`} className="btn btn-sm btn-info text-white">
                                    View Payments
                                  </Link>
                                </Can>
                              );
                            }
                            if (act === "makeRegistration") {
                              return (
                                <Can key={act} perm="registration-create">
                                  <Link href={`/admin/registration/${row.id}/create`} className="btn btn-sm btn-warning text-dark">
                                    Make Reg
                                  </Link>
                                </Can>
                              );
                            }
                            if (act === "makeBtebCertificate") {
                              const hasCert = Boolean(row.has_bteb_certificate && row.bteb_certificate_id);
                              if (hasCert) {
                                return (
                                  <Can key={act} anyOf={["certificate-view", "certificate-list"]}>
                                    <Link
                                      href={`/admin/certificate/${row.bteb_certificate_id}/view`}
                                      className="btn btn-sm btn-success"
                                      title={`View existing BTEB certificate ${String(row.bteb_certificate_no || "")}`}
                                    >
                                      View Cert
                                    </Link>
                                  </Can>
                                );
                              }
                              return (
                                <Can key={act} perm="certificate-create">
                                  <Link
                                    href={`/admin/certificate/create?registration_id=${row.id}`}
                                    className="btn btn-sm btn-warning text-dark"
                                  >
                                    Make Certificate
                                  </Link>
                                </Can>
                              );
                            }
                            if (act === "feePayslip") {
                              return (
                                <Can key={act} anyOf={["fees-view", "fees-list", "fees-log"]}>
                                  <Link href={`/admin/payments/${row.id}/view`} className="btn btn-sm btn-secondary">
                                    Payslip
                                  </Link>
                                </Can>
                              );
                            }
                            if (act === "icbdPrint") {
                              return (
                                <Can key={act} anyOf={["certificate-icbd-view", "certificate-icbd-list"]}>
                                  <Link href={`/admin/certificate-icbd/${row.id}/print`} className="btn btn-sm btn-secondary">
                                    Print
                                  </Link>
                                </Can>
                              );
                            }
                            if (act === "loanStatement") {
                              return (
                                <Can key={act} anyOf={["bank-loan-view", "bank-loan-list"]}>
                                  <Link href={`/admin/bank-loan/${row.id}/statement`} className="btn btn-sm btn-success">
                                    Statement
                                  </Link>
                                </Can>
                              );
                            }
                            const actionPerms =
                              act === "smsMenu"
                                ? ["sms-send"]
                                : act === "feeApprove"
                                ? ["fees-approve"]
                                : modPerms?.edit;
                            return (
                              <Can key={act} anyOf={actionPerms}>
                                <button
                                  type="button"
                                  onClick={() => handleAction(act, row)}
                                  className="btn btn-sm btn-outline-secondary"
                                >
                                  {act === "approve"
                                    ? "Approve"
                                    : act === "reject"
                                    ? "Reject"
                                    : act === "markPaid"
                                    ? "Mark Paid"
                                    : act === "feeApprove"
                                    ? "Approve"
                                    : act === "smsMenu"
                                    ? "SMS"
                                    : act}
                                </button>
                              </Can>
                            );
                          })}
                          {mod.canDelete && (
                            <Can anyOf={modPerms?.delete}>
                              <button type="button" onClick={() => setDeleteTargetId(row.id)} className="p15-act-btn p15-act-danger" title="Delete" aria-label="Delete">
                                <FaIcon name="trash" />
                              </button>
                            </Can>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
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
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn btn-sm btn-outline-secondary">
                Prev
              </button>
              <button type="button" disabled={page >= meta.last_page} onClick={() => setPage((p) => p + 1)} className="btn btn-sm btn-outline-secondary">
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {deleteTargetId !== null && (
        <div className="innova-admin-modal-backdrop" onClick={() => !deleting && setDeleteTargetId(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "420px" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0 text-danger">Confirm Delete</h2>
              <button type="button" className="btn btn-sm btn-outline-secondary" disabled={deleting} onClick={() => setDeleteTargetId(null)}>
                Close
              </button>
            </div>
            <div className="innova-admin-modal-body">
              <p className="mb-3">Are you sure you want to delete record #{String(deleteTargetId)}? This action cannot be undone.</p>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-sm btn-secondary" disabled={deleting} onClick={() => setDeleteTargetId(null)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-sm btn-danger" disabled={deleting} onClick={confirmDelete}>
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {smsRow && (
        <div className="innova-admin-modal-backdrop" onClick={() => setSmsRow(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "420px" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0">Send SMS • {smsRow.label}</h2>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setSmsRow(null)}>
                Close
              </button>
            </div>
            <div className="innova-admin-modal-body d-flex flex-column gap-2">
              {(smsRow.prefix === "students"
                ? [
                    { path: "due", label: "Due Remainder" },
                    { path: "reminder", label: "Today Class Remainder" },
                    { path: "schedule", label: "New Schedule Remainder" },
                    { path: "today-postponed", label: "Today Postpond Remainder" },
                    { path: "tomorrow-postponed", label: "Tomorrow Postpond Remainder" },
                  ]
                : [
                    { path: "due", label: "Due Remainder" },
                    { path: "today-reminder", label: "Today Class Remainder" },
                    { path: "new-schedule", label: "New Schedule Remainder" },
                    { path: "today-postponed", label: "Today Postpond Remainder" },
                    { path: "tomorrow-postponed", label: "Tomorrow Postpond Remainder" },
                  ]
              ).map((opt) => (
                <button
                  key={opt.path}
                  type="button"
                  className="btn btn-outline-secondary btn-sm text-start fw-semibold"
                  onClick={async () => {
                    try {
                      await apiFetch(`/admin/${smsRow.prefix}/${smsRow.id}/sms/${opt.path}`, { method: "POST", authRole: "admin" });
                      setMessage(`${opt.label} SMS sent for ${smsRow.label}.`);
                      setSmsRow(null);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "SMS send failed.");
                    }
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
