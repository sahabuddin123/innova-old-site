"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";
import { TableSkeleton } from "@/components/ui/Skeleton";

interface UnifiedStatus {
  code: string;
  label: string;
  label_bn: string;
  badge: string;
  blocks_certificate: boolean;
  has_override?: boolean;
  override_reason?: string | null;
}

interface RegistrationRow {
  id: number;
  student_id: number;
  session_id: number;
  ExamName?: string | number | null;
  ExamBoard?: string | number | null;
  ExamRoll?: string | null;
  ExamReg?: string | null;
  balance?: number | string | null;
  IsActive?: number | string | null;
  fee_override_reason?: string | null;
  regDate?: string | null;
  reg_paid?: number;
  reg_due?: number;
  unified_status?: UnifiedStatus;
  has_bteb_certificate?: boolean;
  bteb_certificate_id?: number | null;
  bteb_certificate_no?: string | null;
  students_info?: {
    id: number;
    sname: string;
    phone?: string | null;
    students_courses?: { id: number; name: string } | null;
    students_batchs?: { id: number; batchnum: string } | null;
  } | null;
  students_sessions?: { id: number; sessionName: string } | null;
}

const EXAM_NAME_MAP: Record<string, string> = { "1": "JSC", "2": "JDC", "3": "SSC", "4": "Dakhil" };
const EXAM_BOARD_MAP: Record<string, string> = {
  "1": "Barisal", "2": "Chittagong", "3": "Comilla", "4": "Dhaka",
  "5": "Dinajpur", "6": "Jessore", "7": "Mymensingh", "8": "Rajshahi",
  "9": "Sylhet", "10": "Madrasah", "11": "Technical", "12": "DIBS(Dhaka)",
};

function RegistrationsListInner() {
  const searchParams = useSearchParams();
  const initialUnpaid = searchParams.get("unpaid") === "1";

  const [rows, setRows] = useState<RegistrationRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });
  const [page, setPage] = useState(1);
  const [filterMode, setFilterMode] = useState<"all" | "unpaid" | "approved" | "pending">(initialUnpaid ? "unpaid" : "all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Approve / Fee Override modal
  const [approveRow, setApproveRow] = useState<RegistrationRow | null>(null);
  const [approveFee, setApproveFee] = useState("");
  const [overrideEnabled, setOverrideEnabled] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [approving, setApproving] = useState(false);
  const [approveErr, setApproveErr] = useState("");

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<RegistrationRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(() => {
    setLoading(true);
    setErr("");
    const qs = new URLSearchParams({ per_page: "25", page: String(page) });
    if (filterMode === "unpaid") qs.set("unpaid", "1");
    else if (filterMode === "approved") qs.set("IsActive", "1");
    else if (filterMode === "pending") qs.set("IsActive", "2");
    if (search.trim()) qs.set("search", search.trim());

    apiFetch<RegistrationRow[]>(`/admin/registrations?${qs.toString()}`, { authRole: "admin" })
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
        if (res.meta) {
          setMeta({
            current_page: Number(res.meta.current_page ?? 1),
            last_page: Number(res.meta.last_page ?? 1),
            per_page: Number(res.meta.per_page ?? 25),
            total: Number(res.meta.total ?? 0),
          });
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load registrations."))
      .finally(() => setLoading(false));
  }, [page, filterMode, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function submitApprove() {
    if (!approveRow) return;
    setApproveErr("");
    setApproving(true);
    try {
      const feeNum = approveFee.trim() !== "" ? Number(approveFee) : Number(approveRow.balance ?? 0);
      await apiFetch(`/admin/registrations/${approveRow.id}/approve`, {
        method: "POST",
        authRole: "admin",
        body: {
          balance: Number.isNaN(feeNum) ? undefined : feeNum,
          fee_override_reason: overrideReason.trim(),
        },
      });
      setMsg(`Registration #${approveRow.id} approved.`);
      setApproveRow(null);
      setApproveFee("");
      setOverrideEnabled(false);
      setOverrideReason("");
      loadData();
    } catch (e) {
      setApproveErr(e instanceof Error ? e.message : "Approval failed.");
    } finally {
      setApproving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setErr("");
    try {
      await apiFetch(`/admin/registrations/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMsg(`Registration #${deleteTarget.id} deleted.`);
      setDeleteTarget(null);
      loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  const serialOffset = (meta.current_page - 1) * meta.per_page;

  return (
    <AdminShell activeKey="registrations">
      <div className="d-sm-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="identification-card" className="me-2" />BTEB / NSDA Registrations ({meta.total})
        </h1>
        <Can perm="registration-create">
          <Link href="/admin/registration/create" className="btn btn-primary btn-sm">
            + Add Registration
          </Link>
        </Can>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div className="btn-group btn-group-sm">
              {[
                { key: "all", label: "All" },
                { key: "unpaid", label: "Unpaid Reg Fee" },
                { key: "approved", label: "Approved" },
                { key: "pending", label: "Pending" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setFilterMode(t.key as typeof filterMode);
                    setPage(1);
                  }}
                  className={`btn ${filterMode === t.key ? "btn-primary" : "btn-outline-primary"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="d-flex gap-2" style={{ maxWidth: 320, width: "100%" }}>
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search student, phone, roll, reg..."
                className="form-control form-control-sm"
              />
              {search && (
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => { setSearch(""); setPage(1); }}>
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-bordered table-hover align-middle small mb-0 table-sticky-actions">
              <thead className="table-light">
                <tr>
                  <th>#</th>
                  <th>Student</th>
                  <th>Course / Batch</th>
                  <th>Session</th>
                  <th>Exam / Board</th>
                  <th>Reg Fee / Paid / Due</th>
                  <th>Unified Status</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} className="p-0 border-0"><TableSkeleton rows={7} columns={8} /></td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">No registrations found.</td></tr>
                ) : (
                  rows.map((r, idx) => {
                    const stu = r.students_info;
                    const examName = r.ExamName ? EXAM_NAME_MAP[String(r.ExamName)] || String(r.ExamName) : "-";
                    const examBoard = r.ExamBoard ? EXAM_BOARD_MAP[String(r.ExamBoard)] || String(r.ExamBoard) : "-";
                    const feeTotal = Number(r.balance ?? 0);
                    const feePaid = Number(r.reg_paid ?? 0);
                    const feeDue = Number(r.reg_due ?? Math.max(0, feeTotal - feePaid));
                    const u = r.unified_status;
                    const badgeCls =
                      u?.badge === "success" ? "bg-success"
                        : u?.badge === "danger" ? "bg-danger"
                        : u?.badge === "info" ? "bg-info text-dark"
                        : u?.badge === "warning" ? "bg-warning text-dark"
                        : "bg-secondary";

                    return (
                      <tr key={r.id}>
                        <td>{serialOffset + idx + 1}</td>
                        <td>
                          <Link href={`/admin/students/${r.student_id}/view`} className="fw-semibold text-decoration-none">
                            #{r.student_id} {stu?.sname || "-"}
                          </Link>
                          <div className="text-muted">{stu?.phone || ""}</div>
                        </td>
                        <td>
                          {stu?.students_courses?.name || "-"}
                          <div className="text-muted">{stu?.students_batchs?.batchnum || ""}</div>
                        </td>
                        <td>{r.students_sessions?.sessionName || `#${r.session_id}`}</td>
                        <td>
                          <div className="fw-semibold">{examName} · {examBoard}</div>
                          <div className="text-muted">Roll: {r.ExamRoll || "-"} / Reg: {r.ExamReg || "-"}</div>
                        </td>
                        <td className="text-nowrap">
                          <div>Fee: <strong>৳{feeTotal.toLocaleString("en-US")}</strong></div>
                          <div className="text-success">Paid: ৳{feePaid.toLocaleString("en-US")}</div>
                          <div className={feeDue > 0 ? "text-danger fw-bold" : "text-muted"}>
                            Due: ৳{feeDue.toLocaleString("en-US")}
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${badgeCls}`}>{u?.label || "Pending"}</span>
                          {r.fee_override_reason && (
                            <div className="text-muted mt-1" style={{ fontSize: 11 }}>
                              Override: {r.fee_override_reason}
                            </div>
                          )}
                        </td>
                        <td className="text-center text-nowrap">
                          <div className="p15-act-group">
                            <Can perm="registration-edit">
                              {u?.code !== "approved_paid" && u?.code !== "approved_override" && (
                                <button
                                  type="button"
                                  className="p15-act-btn p15-act-success"
                                  title="Approve Registration"
                                  aria-label="Approve Registration"
                                  data-testid={`approve-reg-${r.id}`}
                                  onClick={() => {
                                    setApproveRow(r);
                                    setApproveFee(String(r.balance ?? 1500));
                                    setOverrideEnabled(false);
                                    setOverrideReason(r.fee_override_reason || "");
                                    setApproveErr("");
                                  }}
                                >
                                  <FaIcon name="check-circle" />
                                </button>
                              )}
                            </Can>
                            <Can anyOf={["registration-view", "registration-list"]}>
                              <Link href={`/admin/registration/${r.id}/view`} className="p15-act-btn" title="View Registration" aria-label="View Registration">
                                <FaIcon name="eye" />
                              </Link>
                            </Can>
                            <Can perm="registration-edit">
                              <Link href={`/admin/registration/${r.id}/edit`} className="p15-act-btn p15-act-primary" title="Edit Registration" aria-label="Edit Registration">
                                <FaIcon name="pencil-simple" />
                              </Link>
                            </Can>
                            <Can perm="registration-delete">
                              <button type="button" className="p15-act-btn p15-act-danger" title="Delete Registration" aria-label="Delete Registration" onClick={() => setDeleteTarget(r)}>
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

          {meta.last_page > 1 && (
            <div className="d-flex justify-content-between align-items-center mt-3 small">
              <span className="text-muted">Page {meta.current_page} of {meta.last_page} ({meta.total} total)</span>
              <div className="btn-group btn-group-sm">
                <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
                <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Approve / Unpaid Fee Override Modal */}
      {approveRow && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-semibold">Approve Registration #{approveRow.id}</h5>
                <button type="button" className="btn-close" disabled={approving} onClick={() => setApproveRow(null)} />
              </div>
              <div className="modal-body small">
                <p className="mb-2">
                  Student: <strong>#{approveRow.student_id} {approveRow.students_info?.sname}</strong>
                </p>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Assigned BTEB Registration Fee (BDT)</label>
                  <div className="input-group input-group-sm">
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={approveFee}
                      onChange={(e) => setApproveFee(e.target.value)}
                      placeholder={String(approveRow.balance ?? 1500)}
                      className="form-control"
                    />
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setApproveFee("0")}
                    >
                      Set Free (৳0)
                    </button>
                  </div>
                  <div className="form-text">
                    Current: ৳{Number(approveRow.balance ?? 0).toLocaleString("en-US")} · Paid: ৳{Number(approveRow.reg_paid ?? 0).toLocaleString("en-US")}
                  </div>
                </div>

                {(Number(approveRow.reg_due ?? 0) > 0 || (approveFee.trim() !== "" && Number(approveFee) !== Number(approveRow.balance ?? 0))) ? (
                  <div className="mb-2">
                    <div className="alert alert-warning py-2 mb-2">
                      <strong>Reason required</strong> when changing fee (including Free / ৳0) or approving with unpaid balance.
                    </div>
                    <label className="form-label fw-semibold">Fee / Override Reason * (min 5 characters)</label>
                    <input
                      type="text"
                      value={overrideReason}
                      onChange={(e) => {
                        setOverrideReason(e.target.value);
                        if (e.target.value.trim().length > 0) setOverrideEnabled(true);
                      }}
                      placeholder="e.g. Scholarship waiver / Director approved"
                      className="form-control form-control-sm"
                    />
                  </div>
                ) : (
                  <div className="alert alert-success mb-2">
                    Registration fee is fully paid (৳0 due). Ready to approve.
                  </div>
                )}

                {approveErr && <div className="alert alert-danger py-2 mb-0 mt-2">{approveErr}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={approving} onClick={() => setApproveRow(null)}>Cancel</button>
                <button
                  type="button"
                  className="btn btn-sm btn-success"
                  disabled={approving}
                  onClick={submitApprove}
                >
                  {approving ? "Approving..." : Number(approveRow.reg_due ?? 0) > 0 && overrideEnabled ? "Approve with Override" : "Approve Registration"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Styled Delete Modal */}
      {deleteTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-semibold">Confirm Delete Registration</h5>
                <button type="button" className="btn-close" disabled={deleting} onClick={() => setDeleteTarget(null)} />
              </div>
              <div className="modal-body small">
                Delete registration <strong>#{deleteTarget.id}</strong> for student <strong>{deleteTarget.students_info?.sname || `#${deleteTarget.student_id}`}</strong>?
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" disabled={deleting} onClick={confirmDelete}>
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

export default function RegistrationsListPage() {
  return (
    <Suspense fallback={<AdminShell activeKey="registrations"><div className="p-4 text-center text-muted">Loading...</div></AdminShell>}>
      <RegistrationsListInner />
    </Suspense>
  );
}
