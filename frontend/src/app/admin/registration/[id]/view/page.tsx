"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface RegistrationDetail {
  id: number;
  student_id: number;
  session_id: number;
  ExamName?: string | number | null;
  ExamBoard?: string | number | null;
  ExamSession?: string | null;
  ExamRoll?: string | null;
  ExamReg?: string | null;
  PassYear?: string | null;
  Result?: string | null;
  balance?: number | string | null;
  IsActive?: number | string | null;
  fee_override_reason?: string | null;
  regDate?: string | null;
  reg_paid?: number;
  reg_due?: number;
  unified_status?: {
    code: string;
    label: string;
    badge: string;
    blocks_certificate: boolean;
    override_reason?: string | null;
  };
  has_bteb_certificate?: boolean;
  bteb_certificate_id?: number | null;
  bteb_certificate?: { id: number; regNo?: string | null; cno?: string | null; Result?: string | null } | null;
  students_info?: {
    id: number;
    sname: string;
    phone?: string | null;
    dob?: string | null;
    gender?: number | string | null;
    f_name?: string | null;
    m_name?: string | null;
    image?: string | null;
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

export default function RegistrationViewPage() {
  const params = useParams<{ id: string }>();
  const [reg, setReg] = useState<RegistrationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [showApprove, setShowApprove] = useState(false);
  const [overrideEnabled, setOverrideEnabled] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [approving, setApproving] = useState(false);
  const [approveErr, setApproveErr] = useState("");

  function reload() {
    setLoading(true);
    apiFetch<RegistrationDetail>(`/admin/registrations/${params.id}`, { authRole: "admin" })
      .then((res) => setReg(res.data || null))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load registration."))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    reload();
  }, [params.id]);

  async function submitApprove() {
    if (!reg) return;
    setApproving(true);
    setApproveErr("");
    try {
      await apiFetch(`/admin/registrations/${reg.id}/approve`, {
        method: "POST",
        authRole: "admin",
        body: { fee_override_reason: overrideEnabled ? overrideReason.trim() : "" },
      });
      setMsg("Registration approved successfully.");
      setShowApprove(false);
      setOverrideEnabled(false);
      setOverrideReason("");
      reload();
    } catch (e) {
      setApproveErr(e instanceof Error ? e.message : "Approval failed.");
    } finally {
      setApproving(false);
    }
  }

  const stu = reg?.students_info;
  const examName = reg?.ExamName ? EXAM_NAME_MAP[String(reg.ExamName)] || String(reg.ExamName) : "-";
  const examBoard = reg?.ExamBoard ? EXAM_BOARD_MAP[String(reg.ExamBoard)] || String(reg.ExamBoard) : "-";

  return (
    <AdminShell activeKey="registrations">
      <div className="d-sm-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="identification-card" className="me-2" />
          BTEB Registration #{params.id}
        </h1>
        <div className="d-flex flex-wrap gap-2">
          {reg?.has_bteb_certificate && reg.bteb_certificate_id ? (
            <Can anyOf={["certificate-view", "certificate-list"]}>
              <Link href={`/admin/certificate/${reg.bteb_certificate_id}/view`} className="btn btn-success btn-sm">
                <FaIcon name="certificate" className="me-1" />
                View BTEB Certificate {reg.bteb_certificate?.cno ? `(${reg.bteb_certificate.cno})` : ""}
              </Link>
            </Can>
          ) : reg ? (
            <Can perm="certificate-create">
              <Link
                href={`/admin/certificate/create?registration_id=${reg.id}`}
                className="btn btn-warning text-dark btn-sm fw-semibold"
              >
                <FaIcon name="certificate" className="me-1" />Make Certificate
              </Link>
            </Can>
          ) : null}
          <Can perm="registration-edit">
            {reg && reg.unified_status?.code !== "approved_paid" && reg.unified_status?.code !== "approved_override" && (
              <button
                type="button"
                className="btn btn-success btn-sm"
                onClick={() => {
                  setShowApprove(true);
                  setOverrideEnabled(false);
                  setOverrideReason(reg.fee_override_reason || "");
                  setApproveErr("");
                }}
              >
                <FaIcon name="check-circle" className="me-1" />Approve Registration
              </button>
            )}
            <Link href={`/admin/registration/${params.id}/edit`} className="btn btn-primary btn-sm">
              Edit
            </Link>
          </Can>
          <Link href="/admin/registration" className="btn btn-secondary btn-sm">
            Back to List
          </Link>
        </div>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="tile p-4 text-center text-muted">Loading...</div>
      ) : !reg ? (
        <div className="tile p-4 text-center text-muted">Registration not found.</div>
      ) : (
        <div className="row g-4">
          <div className="col-lg-4">
            <div className="card shadow-sm">
              <div className="card-body text-center">
                {stu?.image ? (
                  <img
                    src={assetUrl(stu.image)}
                    alt={stu.sname}
                    className="rounded-circle img-thumbnail mb-2"
                    style={{ width: 120, height: 120, objectFit: "cover" }}
                  />
                ) : null}
                <h5 className="fw-bold mb-1">{stu?.sname || `Student #${reg.student_id}`}</h5>
                <div className="small text-muted mb-2">Student ID: #{reg.student_id}</div>
                <div className="badge bg-primary mb-2">{stu?.students_courses?.name || "Course N/A"}</div>
                <div className="small text-muted">Batch: {stu?.students_batchs?.batchnum || "-"}</div>
                <div className="small text-muted">Session: {reg.students_sessions?.sessionName || `#${reg.session_id}`}</div>
                <hr className="my-2" />
                <div className="small">
                  <div className="mb-1">
                    <span className={`badge ${reg.unified_status?.badge === "success" ? "bg-success" : reg.unified_status?.badge === "danger" ? "bg-danger" : reg.unified_status?.badge === "info" ? "bg-info text-dark" : "bg-warning text-dark"}`}>
                      {reg.unified_status?.label || "Pending"}
                    </span>
                  </div>
                  <div>Reg Fee: <strong>৳{Number(reg.balance ?? 0).toLocaleString("en-US")}</strong></div>
                  <div className="text-success">Paid: ৳{Number(reg.reg_paid ?? 0).toLocaleString("en-US")}</div>
                  <div className={Number(reg.reg_due ?? 0) > 0 ? "text-danger fw-bold" : "text-muted"}>
                    Due: ৳{Number(reg.reg_due ?? 0).toLocaleString("en-US")}
                  </div>
                  {reg.fee_override_reason && (
                    <div className="text-muted mt-1" style={{ fontSize: 11 }}>
                      Override: {reg.fee_override_reason}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-8">
            <div className="card shadow-sm">
              <div className="card-header bg-primary py-2">
                <h6 className="mb-0 fw-bold text-white">Registration &amp; Board Exam Details (Admin Full View)</h6>
              </div>
              <div className="card-body small">
                <div className="row g-2">
                  <div className="col-sm-3 fw-semibold text-muted">Board Exam</div>
                  <div className="col-sm-3">{examName}</div>
                  <div className="col-sm-3 fw-semibold text-muted">Board</div>
                  <div className="col-sm-3">{examBoard}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-3 fw-semibold text-muted">Roll No</div>
                  <div className="col-sm-3">{reg.ExamRoll || "-"}</div>
                  <div className="col-sm-3 fw-semibold text-muted">Reg No</div>
                  <div className="col-sm-3">{reg.ExamReg || "-"}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-3 fw-semibold text-muted">Exam Session</div>
                  <div className="col-sm-3">{reg.ExamSession || "-"}</div>
                  <div className="col-sm-3 fw-semibold text-muted">Passing Year</div>
                  <div className="col-sm-3">{reg.PassYear || "-"}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-3 fw-semibold text-muted">GPA / Result</div>
                  <div className="col-sm-3">{reg.Result || "-"}</div>
                  <div className="col-sm-3 fw-semibold text-muted">Registration Date</div>
                  <div className="col-sm-3">{reg.regDate || "-"}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-3 fw-semibold text-muted">Student Phone</div>
                  <div className="col-sm-3">{stu?.phone || "-"}</div>
                  <div className="col-sm-3 fw-semibold text-muted">Date of Birth</div>
                  <div className="col-sm-3">{stu?.dob || "-"}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-3 fw-semibold text-muted">Father&apos;s Name</div>
                  <div className="col-sm-3">{stu?.f_name || "-"}</div>
                  <div className="col-sm-3 fw-semibold text-muted">Mother&apos;s Name</div>
                  <div className="col-sm-3">{stu?.m_name || "-"}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showApprove && reg && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-semibold">Approve Registration #{reg.id}</h5>
                <button type="button" className="btn-close" disabled={approving} onClick={() => setShowApprove(false)} />
              </div>
              <div className="modal-body small">
                {Number(reg.reg_due ?? 0) > 0 ? (
                  <>
                    <div className="alert alert-warning">
                      <strong>Unpaid Registration Fee (Due: ৳{Number(reg.reg_due ?? 0).toLocaleString("en-US")})</strong>
                      <div className="mt-1">Blocked by default. Check override below and provide a mandatory reason (min 5 chars) to approve.</div>
                    </div>
                    <div className="form-check mb-2">
                      <input id="view-reg-override" type="checkbox" className="form-check-input" checked={overrideEnabled} onChange={(e) => setOverrideEnabled(e.target.checked)} />
                      <label htmlFor="view-reg-override" className="form-check-label fw-semibold">Override unpaid fee block</label>
                    </div>
                    {overrideEnabled && (
                      <input type="text" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Mandatory override reason (min 5 chars)" className="form-control form-control-sm" />
                    )}
                  </>
                ) : (
                  <div className="alert alert-success mb-0">Registration fee is paid (৳0 due). Confirm approval.</div>
                )}
                {approveErr && <div className="alert alert-danger py-2 mt-2 mb-0">{approveErr}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={approving} onClick={() => setShowApprove(false)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-success" disabled={approving} onClick={submitApprove}>
                  {approving ? "Approving..." : "Confirm Approve"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
