"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";

interface NsdaDetail {
  id: number;
  student_id: number;
  course_id?: number | null;
  batch_id?: number | null;
  enrollment_date: string;
  trainee_name_en: string;
  trainee_name_bn: string;
  dob: string;
  identification_type: string;
  identification_no?: string | null;
  sex: string;
  pwd: string;
  contact_number: string;
  email?: string | null;
  perm_division: string;
  perm_district: string;
  perm_upazila: string;
  perm_address: string;
  area_type: string;
  pres_division: string;
  pres_district: string;
  pres_upazila: string;
  pres_address: string;
  religion: string;
  ethnicity: string;
  education: string;
  marital_status: string;
  father_name_en: string;
  father_name_bn: string;
  mother_name_en: string;
  mother_name_bn: string;
  emergency_contact?: string | null;
  household_members?: number | null;
  monthly_household_income?: number | null;
  income_per_person_day?: number | null;
  past_skills_training: string;
  employment_status_before: string;
  monthly_cash_income: number;
  status: number;
  status_label: string;
  reg_fee?: number | null;
  reg_paid?: number;
  reg_due?: number;
  default_fee?: number;
  fee_override_reason?: string | null;
  rejection_reason?: string | null;
  assessment_result?: string | null;
  assessor_name?: string | null;
  assessment_date?: string | null;
  can_make_certificate?: boolean;
  photo_url?: string | null;
  nid_file_url?: string | null;
  signature_url?: string | null;
  assessors?: string[];
  course?: { id: number; name: string } | null;
  batch?: { id: number; batchnum: string } | null;
  certificate?: { id: number; certificate_no?: string | null; is_active: number } | null;
}

export default function NsdaRegistrationViewPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<NsdaDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Result form
  const [resValue, setResValue] = useState("competent");
  const [assessor, setAssessor] = useState("");
  const [resDate, setResDate] = useState(new Date().toISOString().slice(0, 10));
  const [savingResult, setSavingResult] = useState(false);

  // Approve modal
  const [showApprove, setShowApprove] = useState(false);
  const [approveFee, setApproveFee] = useState("3500");
  const [feeReason, setFeeReason] = useState("");

  // Reject modal
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    apiFetch<NsdaDetail>(`/admin/nsda-registrations/${params.id}`, { authRole: "admin" })
      .then((res) => {
        const d = res.data;
        setData(d);
        setApproveFee(d.reg_fee != null ? String(d.reg_fee) : String(d.default_fee ?? 3500));
        setFeeReason(d.fee_override_reason || "");
        if (d.assessment_result) setResValue(d.assessment_result);
        if (d.assessor_name) setAssessor(d.assessor_name);
        if (d.assessment_date) setResDate(d.assessment_date);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load registration."))
      .finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveResult(e: React.FormEvent) {
    e.preventDefault();
    setSavingResult(true);
    setMsg("");
    setErr("");
    try {
      await apiFetch(`/admin/nsda-registrations/${params.id}/result`, {
        method: "POST",
        authRole: "admin",
        body: { assessment_result: resValue, assessor_name: assessor.trim(), assessment_date: resDate },
      });
      setMsg("Assessment result saved.");
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save result.");
    } finally {
      setSavingResult(false);
    }
  }

  async function submitApprove() {
    setErr("");
    try {
      await apiFetch(`/admin/nsda-registrations/${params.id}/approve`, {
        method: "POST",
        authRole: "admin",
        body: { reg_fee: Number(approveFee), fee_override_reason: feeReason.trim() },
      });
      setShowApprove(false);
      setMsg("Registration approved.");
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Approval failed.");
    }
  }

  async function submitReject() {
    setErr("");
    try {
      await apiFetch(`/admin/nsda-registrations/${params.id}/reject`, {
        method: "POST",
        authRole: "admin",
        body: { rejection_reason: rejectReason.trim() },
      });
      setShowReject(false);
      setMsg("Registration rejected.");
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Reject failed.");
    }
  }

  return (
    <AdminShell activeKey="nsda-registrations">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="mb-0 fw-bold">NSDA Registration #{params.id}</h4>
          {data && <small className="text-muted">{data.trainee_name_en} ({data.trainee_name_bn})</small>}
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link href="/admin/nsda-registration" className="btn btn-sm btn-outline-secondary">Back</Link>
          {data && (
            <>
              <Can perm="nsda-registration-approve">
                {data.status !== 1 && <button type="button" className="btn btn-sm btn-success" onClick={() => setShowApprove(true)}>Approve</button>}
                {data.status !== 3 && <button type="button" className="btn btn-sm btn-warning" onClick={() => setShowReject(true)}>Reject</button>}
              </Can>
              <Can perm="nsda-certificate-create">
                {data.can_make_certificate && (
                  <Link href={`/admin/nsda-certificate/${data.id}/create`} className="btn btn-sm btn-primary">Make Certificate</Link>
                )}
              </Can>
              {data.certificate && (
                <Link href={`/admin/nsda-certificate/${data.certificate.id}/view`} className="btn btn-sm btn-outline-primary">
                  View Certificate {data.certificate.certificate_no ? `(${data.certificate.certificate_no})` : ""}
                </Link>
              )}
              <Can perm="nsda-registration-edit">
                <Link href={`/admin/nsda-registration/${data.id}/edit`} className="btn btn-sm btn-outline-secondary">Edit</Link>
              </Can>
            </>
          )}
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      {loading || !data ? (
        <div className="card border-0 shadow-sm p-4 text-muted">Loading...</div>
      ) : (
        <div className="row g-3">
          <div className="col-lg-8 d-flex flex-column gap-3">
            <div className="card border-0 shadow-sm p-3 small">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="fw-bold mb-0">Summary &amp; Fee Status</h6>
                <span className={`badge ${data.status === 1 ? "bg-success" : data.status === 3 ? "bg-danger" : "bg-warning text-dark"}`}>{data.status_label}</span>
              </div>
              <div className="row g-2">
                <div className="col-md-6"><strong>Course / Occupation:</strong> {data.course?.name || "-"}</div>
                <div className="col-md-3"><strong>Batch:</strong> {data.batch?.batchnum || "-"}</div>
                <div className="col-md-3"><strong>Enrollment:</strong> {data.enrollment_date}</div>
                <div className="col-md-4"><strong>Assigned Fee:</strong> {data.reg_fee == null ? `Pending (Default ৳${data.default_fee ?? 3500})` : data.reg_fee <= 0 ? "Free (৳0)" : `৳${Number(data.reg_fee).toLocaleString("en-US")}`}</div>
                <div className="col-md-4"><strong>Paid:</strong> ৳{Number(data.reg_paid ?? 0).toLocaleString("en-US")}</div>
                <div className="col-md-4"><strong>Due:</strong> <span className={Number(data.reg_due ?? 0) > 0 ? "text-danger fw-bold" : "text-success fw-bold"}>৳{Number(data.reg_due ?? 0).toLocaleString("en-US")}</span></div>
                {data.fee_override_reason && <div className="col-12"><strong>Fee Override Reason:</strong> {data.fee_override_reason}</div>}
                {data.rejection_reason && <div className="col-12 text-danger"><strong>Rejection Reason:</strong> {data.rejection_reason}</div>}
              </div>
            </div>

            <div className="card border-0 shadow-sm p-3 small">
              <h6 className="fw-bold mb-2">Personal &amp; Guardian Record</h6>
              <div className="row g-2">
                <div className="col-md-4"><strong>Name (EN):</strong> {data.trainee_name_en}</div>
                <div className="col-md-4"><strong>Name (BN):</strong> {data.trainee_name_bn}</div>
                <div className="col-md-4"><strong>DOB:</strong> {data.dob}</div>
                <div className="col-md-4"><strong>ID Type / No:</strong> {data.identification_type} / {data.identification_no || "-"}</div>
                <div className="col-md-4"><strong>Sex / PWD:</strong> {data.sex} / {data.pwd}</div>
                <div className="col-md-4"><strong>Phone:</strong> {data.contact_number}</div>
                <div className="col-md-4"><strong>Email:</strong> {data.email || "-"}</div>
                <div className="col-md-4"><strong>Religion / Ethnicity:</strong> {data.religion} / {data.ethnicity}</div>
                <div className="col-md-4"><strong>Education / Marital:</strong> {data.education} / {data.marital_status}</div>
                <div className="col-md-6"><strong>Father:</strong> {data.father_name_en} ({data.father_name_bn})</div>
                <div className="col-md-6"><strong>Mother:</strong> {data.mother_name_en} ({data.mother_name_bn})</div>
                <div className="col-md-6"><strong>Permanent Address:</strong> {data.perm_address}, {data.perm_upazila}, {data.perm_district}, {data.perm_division} ({data.area_type})</div>
                <div className="col-md-6"><strong>Present Address:</strong> {data.pres_address}, {data.pres_upazila}, {data.pres_district}, {data.pres_division}</div>
                <div className="col-md-4"><strong>Emergency Contact:</strong> {data.emergency_contact || "-"}</div>
                <div className="col-md-4"><strong>Past Skills Training:</strong> {data.past_skills_training}</div>
                <div className="col-md-4"><strong>Employment Before:</strong> {data.employment_status_before}</div>
              </div>
            </div>

            <div className="card border-0 shadow-sm p-3 small">
              <h6 className="fw-bold mb-2">Uploaded Documents (Private Signed Links)</h6>
              <div className="row g-3">
                <div className="col-md-4">
                  <div className="fw-semibold mb-1">Photo</div>
                  {data.photo_url ? (
                    <a href={data.photo_url} target="_blank" rel="noreferrer">
                      <img src={data.photo_url} alt="Trainee" className="img-thumbnail" style={{ maxHeight: 140 }} />
                    </a>
                  ) : <span className="text-muted">Not uploaded</span>}
                </div>
                <div className="col-md-4">
                  <div className="fw-semibold mb-1">NID / Birth Cert</div>
                  {data.nid_file_url ? (
                    <a href={data.nid_file_url} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-primary">Open / Download File</a>
                  ) : <span className="text-muted">Not uploaded</span>}
                </div>
                <div className="col-md-4">
                  <div className="fw-semibold mb-1">Signature</div>
                  {data.signature_url ? (
                    <a href={data.signature_url} target="_blank" rel="noreferrer">
                      <img src={data.signature_url} alt="Signature" className="img-thumbnail" style={{ maxHeight: 90 }} />
                    </a>
                  ) : <span className="text-muted">Not uploaded</span>}
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-4">
            <div className="card border-0 shadow-sm p-3 small">
              <h6 className="fw-bold mb-2">Assessment Result Entry</h6>
              {data.status !== 1 ? (
                <div className="alert alert-warning py-2 mb-0">Approve registration first before entering assessment result.</div>
              ) : (
                <form onSubmit={saveResult} className="d-flex flex-column gap-2">
                  <div>
                    <label className="form-label fw-semibold mb-1">Result *</label>
                    <select className="form-select form-select-sm" value={resValue} onChange={(e) => setResValue(e.target.value)}>
                      <option value="competent">Competent</option>
                      <option value="not_yet_competent">Not Yet Competent</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label fw-semibold mb-1">Assessor Name *</label>
                    <input
                      type="text"
                      required
                      list="nsda-assessors-datalist"
                      className="form-control form-control-sm"
                      placeholder="Enter or pick assessor"
                      value={assessor}
                      onChange={(e) => setAssessor(e.target.value)}
                    />
                    <datalist id="nsda-assessors-datalist">
                      {(data.assessors || []).map((a) => <option key={a} value={a} />)}
                    </datalist>
                  </div>
                  <div>
                    <label className="form-label fw-semibold mb-1">Assessment Date *</label>
                    <input type="date" required className="form-control form-control-sm" value={resDate} onChange={(e) => setResDate(e.target.value)} />
                  </div>
                  <Can perm="nsda-registration-edit">
                    <button type="submit" disabled={savingResult} className="btn btn-sm btn-primary mt-1">
                      {savingResult ? "Saving..." : "Save Result"}
                    </button>
                  </Can>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {showApprove && data && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header"><h5 className="modal-title fs-6 fw-semibold">Approve Registration</h5><button type="button" className="btn-close" onClick={() => setShowApprove(false)} /></div>
              <div className="modal-body small">
                <label className="form-label fw-semibold">Fee (BDT)</label>
                <div className="input-group input-group-sm mb-2">
                  <input type="number" min={0} className="form-control" value={approveFee} onChange={(e) => setApproveFee(e.target.value)} />
                  <button type="button" className="btn btn-outline-success" onClick={() => setApproveFee("0")}>Free (৳0)</button>
                </div>
                <label className="form-label fw-semibold">Override Reason (required if ≠ default or Free)</label>
                <input className="form-control form-control-sm" value={feeReason} onChange={(e) => setFeeReason(e.target.value)} />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowApprove(false)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-success" onClick={submitApprove}>Approve</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showReject && data && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header"><h5 className="modal-title fs-6 fw-semibold">Reject Registration</h5><button type="button" className="btn-close" onClick={() => setShowReject(false)} /></div>
              <div className="modal-body small">
                <label className="form-label fw-semibold">Rejection Reason *</label>
                <textarea rows={3} className="form-control form-control-sm" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowReject(false)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={submitReject}>Reject</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
