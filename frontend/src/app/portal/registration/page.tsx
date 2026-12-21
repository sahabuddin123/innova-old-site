"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePortalAuth } from "@/components/PortalShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface UnifiedRegStatus {
  code: string;
  label: string;
  label_bn: string;
  badge: string;
  blocks_certificate: boolean;
  override_reason?: string | null;
}

interface RegRecord {
  id: number;
  ExamName?: string;
  ExamBoard?: string;
  exam_name_label?: string;
  exam_board_label?: string;
  session_name?: string | null;
  ExamSession?: string;
  ExamRoll?: string;
  ExamReg?: string;
  balance?: string | number;
  reg_due?: number;
  IsActive?: string | number;
  unified_status?: UnifiedRegStatus;
}

interface RegMeta {
  student?: Record<string, unknown>;
  prefill?: {
    trainee_name_en?: string;
    contact_number?: string;
    email?: string;
    dob?: string;
    sex?: string;
    religion?: string;
    identification_no?: string;
    father_name_en?: string;
    mother_name_en?: string;
    emergency_contact?: string;
    perm_address?: string;
    batch_id?: string;
  };
  sessions?: Array<{ id: number; sessionName?: string }>;
  batches?: Array<{ id: number; batchnum?: string }>;
  nsda_courses?: Array<{ id: number; name: string; level?: string | null; courseduration?: string | null }>;
  nsda_reg_fee_default?: number;
  bteb_reg_fee_default?: number;
  registrations?: RegRecord[];
  nsda_registrations?: Array<{
    id: number;
    authority?: string;
    course_name?: string | null;
    level?: string | null;
    batch_name?: string | null;
    enrollment_date?: string | null;
    status?: number;
    status_label?: string;
    reg_fee?: number | null;
    reg_paid?: number;
    reg_due?: number;
    default_fee?: number;
    assessment_result?: string | null;
    certificate_no?: string | null;
  }>;
  reg_summary?: {
    reg_total: number;
    reg_paid: number;
    reg_due: number;
    reg_status: UnifiedRegStatus;
  };
}

const BTEB_EXAM_OPTIONS = [
  { value: "1", label: "JSC" },
  { value: "2", label: "JDC" },
  { value: "3", label: "SSC" },
  { value: "4", label: "Dakhil" },
];

const BTEB_BOARD_OPTIONS = [
  { value: "1", label: "Barisal" },
  { value: "2", label: "Chittagong" },
  { value: "3", label: "Comilla" },
  { value: "4", label: "Dhaka" },
  { value: "5", label: "Dinajpur" },
  { value: "6", label: "Jessore" },
  { value: "7", label: "Mymensingh" },
  { value: "8", label: "Rajshahi" },
  { value: "9", label: "Sylhet" },
  { value: "10", label: "Madrasah" },
  { value: "11", label: "Technical" },
  { value: "12", label: "DIBS(Dhaka)" },
];

const initialNsdaState = {
  course_id: "",
  enrollment_date: new Date().toISOString().slice(0, 10),
  batch_id: "",
  trainee_name_en: "",
  trainee_name_bn: "",
  dob: "",
  identification_type: "NID",
  identification_no: "",
  sex: "Male",
  pwd: "No",
  contact_number: "",
  email: "",
  perm_division: "",
  perm_district: "",
  perm_upazila: "",
  perm_address: "",
  area_type: "Rural",
  pres_division: "",
  pres_district: "",
  pres_upazila: "",
  pres_address: "",
  religion: "Islam",
  ethnicity: "Bengali",
  education: "HSC",
  marital_status: "Unmarried",
  father_name_en: "",
  father_name_bn: "",
  mother_name_en: "",
  mother_name_bn: "",
  emergency_contact: "",
  household_members: "",
  income_source: "",
  monthly_household_income: "",
  has_bank_account: "No",
  past_skills_training: "No",
  employment_status_before: "Student",
  monthly_cash_income: "0",
  referral_source: "Website",
};

export default function StudentRegistrationPage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [meta, setMeta] = useState<RegMeta>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [regType, setRegType] = useState<"NSDA" | "BTEB">("NSDA");

  const [btebForm, setBtebForm] = useState({
    session_id: "",
    ExamName: "3",
    ExamBoard: "2",
    ExamSession: "",
    ExamRoll: "",
    ExamReg: "",
    PassYear: "",
    Result: "",
    regDate: new Date().toISOString().slice(0, 10),
  });

  const [nsdaForm, setNsdaForm] = useState(initialNsdaState);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [nidFile, setNidFile] = useState<File | null>(null);
  const [sigFile, setSigFile] = useState<File | null>(null);

  const applyPrefill = useCallback((p?: RegMeta["prefill"]) => {
    if (!p) return;
    setNsdaForm((prev) => ({
      ...prev,
      trainee_name_en: prev.trainee_name_en || p.trainee_name_en || "",
      contact_number: prev.contact_number || p.contact_number || "",
      email: prev.email || p.email || "",
      dob: prev.dob || p.dob || "",
      sex: p.sex || prev.sex,
      religion: p.religion || prev.religion,
      identification_no: prev.identification_no || p.identification_no || "",
      father_name_en: prev.father_name_en || p.father_name_en || "",
      mother_name_en: prev.mother_name_en || p.mother_name_en || "",
      emergency_contact: prev.emergency_contact || p.emergency_contact || "",
      perm_address: prev.perm_address || p.perm_address || "",
      batch_id: prev.batch_id || p.batch_id || "",
    }));
  }, []);

  const loadData = useCallback(() => {
    if (!authData.student) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch<RegMeta>("/registration/create", { authRole: "user" })
      .then((res) => {
        if (res?.data) {
          setMeta(res.data);
          applyPrefill(res.data.prefill);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [authData.student, applyPrefill]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const incomePerPersonDay = (() => {
    const monthly = Number(nsdaForm.monthly_household_income || 0);
    const members = Number(nsdaForm.household_members || 0);
    if (monthly > 0 && members > 0) return (monthly / members / 30).toFixed(2);
    return "";
  })();

  function copyPermanentToPresent() {
    setNsdaForm((prev) => ({
      ...prev,
      pres_division: prev.perm_division,
      pres_district: prev.perm_district,
      pres_upazila: prev.perm_upazila,
      pres_address: prev.perm_address,
    }));
  }

  async function handleBtebSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const res = await apiFetch("/registration/store", {
        method: "POST",
        authRole: "user",
        body: { reg_type: "BTEB", ...btebForm, session_id: Number(btebForm.session_id) },
      });
      setSuccessMsg(res.message || "BTEB registration submitted successfully.");
      loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit BTEB registration.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNsdaSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const fd = new FormData();
      fd.append("reg_type", "NSDA");
      Object.entries(nsdaForm).forEach(([k, v]) => {
        if (v !== "") fd.append(k, String(v));
      });
      if (incomePerPersonDay) fd.append("income_per_person_day", incomePerPersonDay);
      if (photoFile) fd.append("photo_file", photoFile);
      if (nidFile) fd.append("nid_file", nidFile);
      if (sigFile) fd.append("signature_file", sigFile);

      const res = await apiFetch("/registration/store", {
        method: "POST",
        authRole: "user",
        body: fd,
      });
      setSuccessMsg(res.message || "NSDA Trainee registration submitted successfully.");
      setPhotoFile(null);
      setNidFile(null);
      setSigFile(null);
      loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit NSDA registration.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="portal-card p-24">
        <div className="portal-skeleton mb-14" style={{ height: 24, width: "45%" }} />
        <div className="portal-skeleton" style={{ height: 180, width: "100%" }} />
      </div>
    );
  }

  if (!authData.student) {
    return (
      <div className="alert alert-info rounded-16">
        {locale === "en"
          ? "Student profile is required for NSDA / BTEB registration."
          : "NSDA / BTEB রেজিস্ট্রেশনের জন্য শিক্ষার্থীর প্রোফাইল যুক্ত থাকা প্রয়োজন।"}
      </div>
    );
  }

  const registrations = Array.isArray(meta.registrations) ? meta.registrations : [];
  const nsdaList = Array.isArray(meta.nsda_registrations) ? meta.nsda_registrations : [];
  const regDue = Number(meta.reg_summary?.reg_due ?? 0);

  return (
    <div className="d-flex flex-column gap-20">
      {/* Submitted Registrations Overview */}
      {(registrations.length > 0 || nsdaList.length > 0) && (
        <div className="portal-card p-24">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-12 mb-16">
            <div>
              <h5 className="fw-bold mb-2 portal-heading">
                {locale === "en" ? "Your Submitted Registrations" : "আপনার জমাকৃত রেজিস্ট্রেশনসমূহ"}
              </h5>
              {regDue > 0 && (
                <small className="text-danger fw-semibold">
                  {locale === "en"
                    ? `Outstanding Registration Fee Due: ৳${regDue.toLocaleString("en-US")} (certificate release requires clearing reg fee)`
                    : `বকেয়া রেজিস্ট্রেশন ফি: ৳${regDue.toLocaleString("en-US")} (সার্টিফিকেট পেতে রেজিঃ ফি পরিশোধ প্রয়োজন)`}
                </small>
              )}
            </div>
            {regDue > 0 && (
              <Link href="/portal/payments" className="btn btn-sm rounded-pill px-16 fw-semibold portal-btn-bkash">
                {locale === "en"
                  ? `Pay Reg Fee (৳${regDue.toLocaleString("en-US")})`
                  : `রেজিঃ ফি দিন (৳${regDue.toLocaleString("en-US")})`}
              </Link>
            )}
          </div>
          <div className="table-responsive">
            <table className="table align-middle mb-0" data-testid="portal-registrations-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{locale === "en" ? "Type / Board" : "ধরন / বোর্ড"}</th>
                  <th>{locale === "en" ? "Exam / Trainee" : "পরীক্ষা / প্রশিক্ষণার্থী"}</th>
                  <th>{locale === "en" ? "Roll / Reg" : "রোল / রেজিঃ"}</th>
                  <th className="text-end">{locale === "en" ? "Reg Fee" : "ফি"}</th>
                  <th>{locale === "en" ? "Status" : "স্ট্যাটাস"}</th>
                </tr>
              </thead>
              <tbody>
                {registrations.map((r, idx) => {
                  const boardLabel = r.exam_board_label || String(r.ExamBoard || "-");
                  const examLabel = r.exam_name_label || String(r.ExamName || "-");
                  const st = r.unified_status;
                  return (
                    <tr key={`bteb-${String(r.id || idx)}`}>
                      <td>{idx + 1}</td>
                      <td>
                        <span className="badge rounded-pill me-2 bg-primary">BTEB</span>
                        <span>{boardLabel}</span>
                      </td>
                      <td>{examLabel}</td>
                      <td className="font-monospace small">
                        {String(r.ExamRoll || "-")} / {String(r.ExamReg || "-")}
                      </td>
                      <td className="fw-semibold text-end text-nowrap">
                        ৳{Number(r.balance || 0).toLocaleString("en-US")}
                      </td>
                      <td>
                        {st ? (
                          <span
                            data-testid="reg-unified-status-badge"
                            className={`badge rounded-pill bg-${st.badge} ${st.badge === "warning" ? "text-dark" : ""}`}
                          >
                            {locale === "en" ? st.label : st.label_bn}
                          </span>
                        ) : (
                          <span className="badge rounded-pill bg-warning text-dark">Pending</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {nsdaList.map((nr, idx) => {
                  const feeText = nr.reg_fee == null
                    ? `Pending (৳${Number(nr.default_fee ?? meta.nsda_reg_fee_default ?? 3500).toLocaleString("en-US")})`
                    : nr.reg_fee <= 0
                      ? "Free (৳0)"
                      : `৳${Number(nr.reg_fee).toLocaleString("en-US")}`;
                  return (
                    <tr key={`nsda-${nr.id}`}>
                      <td>{registrations.length + idx + 1}</td>
                      <td>
                        <span className="badge rounded-pill me-2 bg-info text-dark">NSDA</span>
                        <span>{nr.level || "Level"}</span>
                      </td>
                      <td>{nr.course_name || "-"}</td>
                      <td className="font-monospace small">{nr.batch_name || "-"}</td>
                      <td className="fw-semibold text-end text-nowrap">{feeText}</td>
                      <td>
                        <span className={`badge rounded-pill ${nr.status === 1 ? "bg-success" : nr.status === 3 ? "bg-danger" : "bg-warning text-dark"}`}>
                          {nr.status_label || "Pending"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mode Switcher: NSDA vs BTEB (High-contrast buttons in both light & dark modes) */}
      <div className="portal-card overflow-hidden">
        <div
          className="px-20 px-md-24 py-14 text-white d-flex flex-wrap justify-content-between align-items-center gap-12"
          style={{ background: "linear-gradient(90deg, #1d4ed8 0%, #3730a3 100%)" }}
        >
          <div className="d-flex align-items-center gap-10">
            <FaIcon name="note-pencil" className="fs-5" />
            <span className="fw-bold fs-6 text-white">
              {regType === "NSDA"
                ? locale === "en"
                  ? "Add Trainee (NSDA Registration — STP-NOA-002119)"
                  : "প্রশিক্ষণার্থী নিবন্ধন (NSDA — STP-NOA-002119)"
                : locale === "en"
                  ? "BTEB Exam Registration"
                  : "BTEB পরীক্ষা রেজিস্ট্রেশন"}
            </span>
          </div>

          <div className="portal-reg-switcher" data-testid="reg-type-tabs">
            <button
              type="button"
              onClick={() => setRegType("NSDA")}
              className={`portal-reg-switch-btn ${regType === "NSDA" ? "active" : ""}`}
            >
              NSDA (Add Trainee)
            </button>
            <button
              type="button"
              onClick={() => setRegType("BTEB")}
              className={`portal-reg-switch-btn ${regType === "BTEB" ? "active" : ""}`}
            >
              BTEB Registration
            </button>
          </div>
        </div>

        <div className="p-24">
          {successMsg && <div className="alert alert-success">{successMsg}</div>}
          {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}

          {regType === "NSDA" ? (
            <form onSubmit={handleNsdaSubmit} className="d-flex flex-column gap-24" data-testid="nsda-form">
              <div className="row gy-3">
                <div className="col-md-5">
                  <label className="form-label small fw-semibold">* Course / Occupation (NSDA Level):</label>
                  <select
                    required
                    value={nsdaForm.course_id}
                    onChange={(e) => setNsdaForm({ ...nsdaForm, course_id: e.target.value })}
                    className="form-select rounded-12"
                    data-testid="nsda-course-select"
                  >
                    <option value="">Select occupation (Level 2/3/4)</option>
                    {(meta.nsda_courses || []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">* Date of Enrollment:</label>
                  <input
                    type="date"
                    required
                    value={nsdaForm.enrollment_date}
                    onChange={(e) => setNsdaForm({ ...nsdaForm, enrollment_date: e.target.value })}
                    className="form-control rounded-12"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Batch:</label>
                  <select
                    value={nsdaForm.batch_id}
                    onChange={(e) => setNsdaForm({ ...nsdaForm, batch_id: e.target.value })}
                    className="form-select rounded-12"
                  >
                    <option value="">Select one</option>
                    {(meta.batches || []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.batchnum}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <h6 className="fw-bold border-bottom pb-8 mb-16 portal-heading">Personal Data</h6>
                <div className="row gy-3">
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Trainee Name in English:</label>
                    <input
                      type="text"
                      required
                      placeholder="Insert trainee name in english"
                      value={nsdaForm.trainee_name_en}
                      onChange={(e) => setNsdaForm({ ...nsdaForm, trainee_name_en: e.target.value })}
                      className="form-control rounded-12"
                      data-testid="nsda-name-en"
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Trainee Name in Bangla:</label>
                    <input
                      type="text"
                      required
                      placeholder="Insert trainee name in bangla"
                      value={nsdaForm.trainee_name_bn}
                      onChange={(e) => setNsdaForm({ ...nsdaForm, trainee_name_bn: e.target.value })}
                      className="form-control rounded-12"
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Date of Birth:</label>
                    <input
                      type="date"
                      required
                      value={nsdaForm.dob}
                      onChange={(e) => setNsdaForm({ ...nsdaForm, dob: e.target.value })}
                      className="form-control rounded-12"
                      data-testid="nsda-dob"
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Identification type:</label>
                    <select
                      required
                      value={nsdaForm.identification_type}
                      onChange={(e) => setNsdaForm({ ...nsdaForm, identification_type: e.target.value })}
                      className="form-select rounded-12"
                    >
                      <option value="NID">NID</option>
                      <option value="Birth Certificate">Birth Certificate</option>
                      <option value="Passport">Passport</option>
                    </select>
                  </div>

                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Sex:</label>
                    <select
                      required
                      value={nsdaForm.sex}
                      onChange={(e) => setNsdaForm({ ...nsdaForm, sex: e.target.value })}
                      className="form-select rounded-12"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Person With Disability (PWD)?:</label>
                    <select
                      required
                      value={nsdaForm.pwd}
                      onChange={(e) => setNsdaForm({ ...nsdaForm, pwd: e.target.value })}
                      className="form-select rounded-12"
                    >
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Contact Number:</label>
                    <input
                      type="tel"
                      required
                      placeholder="Insert your number"
                      value={nsdaForm.contact_number}
                      onChange={(e) => setNsdaForm({ ...nsdaForm, contact_number: e.target.value })}
                      className="form-control rounded-12"
                      data-testid="nsda-phone"
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">Email ID:</label>
                    <input
                      type="email"
                      placeholder="Insert your E-mail"
                      value={nsdaForm.email}
                      onChange={(e) => setNsdaForm({ ...nsdaForm, email: e.target.value })}
                      className="form-control rounded-12"
                    />
                  </div>

                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Photo (.png/.jpg, max 3 MB):</label>
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg"
                      onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                      className="form-control rounded-12"
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">NID/Birth Cert/Passport No &amp; File:</label>
                    <input
                      type="text"
                      placeholder="NID / Birth Cert / Passport No"
                      value={nsdaForm.identification_no}
                      onChange={(e) => setNsdaForm({ ...nsdaForm, identification_no: e.target.value })}
                      className="form-control rounded-12 mb-6"
                    />
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.pdf"
                      onChange={(e) => setNidFile(e.target.files?.[0] || null)}
                      className="form-control rounded-12"
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Signature Photo (.png/.jpg, max 3 MB):</label>
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg"
                      onChange={(e) => setSigFile(e.target.files?.[0] || null)}
                      className="form-control rounded-12"
                    />
                  </div>
                </div>
              </div>

              <div>
                <h6 className="fw-bold border-bottom pb-8 mb-16 portal-heading">Permanent Address</h6>
                <div className="row gy-3">
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">* Division:</label>
                    <input type="text" required placeholder="e.g. Chattogram" value={nsdaForm.perm_division} onChange={(e) => setNsdaForm({ ...nsdaForm, perm_division: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">* District:</label>
                    <input type="text" required placeholder="e.g. Noakhali" value={nsdaForm.perm_district} onChange={(e) => setNsdaForm({ ...nsdaForm, perm_district: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">* Upazila:</label>
                    <input type="text" required placeholder="e.g. Subarnachar" value={nsdaForm.perm_upazila} onChange={(e) => setNsdaForm({ ...nsdaForm, perm_upazila: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-8">
                    <label className="form-label small fw-semibold">* Address:</label>
                    <input type="text" required placeholder="Write your address please" value={nsdaForm.perm_address} onChange={(e) => setNsdaForm({ ...nsdaForm, perm_address: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">* Rural or Urban area?:</label>
                    <select required value={nsdaForm.area_type} onChange={(e) => setNsdaForm({ ...nsdaForm, area_type: e.target.value })} className="form-select rounded-12">
                      <option value="Rural">Rural</option>
                      <option value="Urban">Urban</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <div className="d-flex align-items-center gap-16 border-bottom pb-8 mb-16">
                  <h6 className="fw-bold mb-0 portal-heading">Present Address</h6>
                  <button type="button" onClick={copyPermanentToPresent} className="btn btn-sm rounded-pill px-14 text-white fw-semibold" style={{ background: "#0f766e" }}>
                    ↓ Same as Permanent
                  </button>
                </div>
                <div className="row gy-3">
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Division:</label>
                    <input type="text" required value={nsdaForm.pres_division} onChange={(e) => setNsdaForm({ ...nsdaForm, pres_division: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* District:</label>
                    <input type="text" required value={nsdaForm.pres_district} onChange={(e) => setNsdaForm({ ...nsdaForm, pres_district: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Upazila:</label>
                    <input type="text" required value={nsdaForm.pres_upazila} onChange={(e) => setNsdaForm({ ...nsdaForm, pres_upazila: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Address:</label>
                    <input type="text" required value={nsdaForm.pres_address} onChange={(e) => setNsdaForm({ ...nsdaForm, pres_address: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Religion:</label>
                    <select required value={nsdaForm.religion} onChange={(e) => setNsdaForm({ ...nsdaForm, religion: e.target.value })} className="form-select rounded-12">
                      <option value="Islam">Islam</option><option value="Hindu">Hindu</option><option value="Buddhist">Buddhist</option><option value="Christian">Christian</option><option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Ethnicity:</label>
                    <select required value={nsdaForm.ethnicity} onChange={(e) => setNsdaForm({ ...nsdaForm, ethnicity: e.target.value })} className="form-select rounded-12">
                      <option value="Bengali">Bengali</option><option value="Indigenous">Indigenous</option><option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Educational Qualification:</label>
                    <select required value={nsdaForm.education} onChange={(e) => setNsdaForm({ ...nsdaForm, education: e.target.value })} className="form-select rounded-12">
                      <option value="Below SSC">Below SSC</option><option value="SSC">SSC</option><option value="HSC">HSC</option><option value="Diploma">Diploma</option><option value="Bachelor">Bachelor</option><option value="Masters">Masters</option>
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Marital status:</label>
                    <select required value={nsdaForm.marital_status} onChange={(e) => setNsdaForm({ ...nsdaForm, marital_status: e.target.value })} className="form-select rounded-12">
                      <option value="Unmarried">Unmarried</option><option value="Married">Married</option><option value="Divorced">Divorced</option><option value="Widowed">Widowed</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <h6 className="fw-bold border-bottom pb-8 mb-16 portal-heading">Household Profile</h6>
                <div className="row gy-3">
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Father&apos;s Name (English):</label>
                    <input type="text" required value={nsdaForm.father_name_en} onChange={(e) => setNsdaForm({ ...nsdaForm, father_name_en: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Father&apos;s Name (Bangla):</label>
                    <input type="text" required value={nsdaForm.father_name_bn} onChange={(e) => setNsdaForm({ ...nsdaForm, father_name_bn: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Mother&apos;s Name (English):</label>
                    <input type="text" required value={nsdaForm.mother_name_en} onChange={(e) => setNsdaForm({ ...nsdaForm, mother_name_en: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">* Mother&apos;s Name (Bangla):</label>
                    <input type="text" required value={nsdaForm.mother_name_bn} onChange={(e) => setNsdaForm({ ...nsdaForm, mother_name_bn: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">Emergency Contact:</label>
                    <input type="tel" value={nsdaForm.emergency_contact} onChange={(e) => setNsdaForm({ ...nsdaForm, emergency_contact: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">Household Members:</label>
                    <input type="number" min={1} value={nsdaForm.household_members} onChange={(e) => setNsdaForm({ ...nsdaForm, household_members: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">Monthly Income (BDT):</label>
                    <input type="number" min={0} value={nsdaForm.monthly_household_income} onChange={(e) => setNsdaForm({ ...nsdaForm, monthly_household_income: e.target.value })} className="form-control rounded-12" />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">Income / Person / Day:</label>
                    <input type="text" readOnly value={incomePerPersonDay} className="form-control rounded-12" />
                  </div>
                </div>
              </div>

              <div>
                <h6 className="fw-bold border-bottom pb-8 mb-16 portal-heading">Skills &amp; Past Employment</h6>
                <div className="row gy-3">
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">* Past Skills Training?:</label>
                    <select required value={nsdaForm.past_skills_training} onChange={(e) => setNsdaForm({ ...nsdaForm, past_skills_training: e.target.value })} className="form-select rounded-12">
                      <option value="No">No</option><option value="Yes">Yes</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">* Employment Status Before:</label>
                    <select required value={nsdaForm.employment_status_before} onChange={(e) => setNsdaForm({ ...nsdaForm, employment_status_before: e.target.value })} className="form-select rounded-12">
                      <option value="Student">Student</option><option value="Unemployed">Unemployed</option><option value="Self-Employed">Self-Employed</option><option value="Employed">Employed</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">* Monthly Cash Income (BDT):</label>
                    <input type="number" min={0} required value={nsdaForm.monthly_cash_income} onChange={(e) => setNsdaForm({ ...nsdaForm, monthly_cash_income: e.target.value })} className="form-control rounded-12" />
                  </div>
                </div>
              </div>

              <div className="d-flex justify-content-center gap-12 pt-8">
                <button type="submit" disabled={submitting} className="btn btn-success rounded-pill px-32 fw-semibold">
                  {submitting ? "Saving..." : "Submit NSDA Registration"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNsdaForm(initialNsdaState);
                    applyPrefill(meta.prefill);
                  }}
                  className="btn btn-outline-danger rounded-pill px-24 fw-semibold"
                >
                  Reset
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleBtebSubmit} className="row gy-3" data-testid="bteb-form">
              <div className="col-md-6">
                <label className="form-label small fw-semibold">{locale === "en" ? "Session *" : "সেশন *"}</label>
                <select required value={btebForm.session_id} onChange={(e) => setBtebForm({ ...btebForm, session_id: e.target.value })} className="form-select rounded-12">
                  <option value="">{locale === "en" ? "-- Select Session --" : "-- সেশন নির্বাচন করুন --"}</option>
                  {(meta.sessions || []).map((s) => (
                    <option key={s.id} value={s.id}>{s.sessionName}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">{locale === "en" ? "Board Exam Name *" : "পূর্ববর্তী পরীক্ষার নাম *"}</label>
                <select required value={btebForm.ExamName} onChange={(e) => setBtebForm({ ...btebForm, ExamName: e.target.value })} className="form-select rounded-12">
                  {BTEB_EXAM_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">{locale === "en" ? "Exam Board *" : "শিক্ষা বোর্ড *"}</label>
                <select required value={btebForm.ExamBoard} onChange={(e) => setBtebForm({ ...btebForm, ExamBoard: e.target.value })} className="form-select rounded-12">
                  {BTEB_BOARD_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">{locale === "en" ? "Exam Session *" : "পরীক্ষার সেশন *"}</label>
                <input type="text" required placeholder="e.g. 2023-2024" value={btebForm.ExamSession} onChange={(e) => setBtebForm({ ...btebForm, ExamSession: e.target.value })} className="form-control rounded-12" />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">{locale === "en" ? "Roll No *" : "রোল নম্বর *"}</label>
                <input type="text" required value={btebForm.ExamRoll} onChange={(e) => setBtebForm({ ...btebForm, ExamRoll: e.target.value })} className="form-control rounded-12" />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">{locale === "en" ? "Reg No *" : "রেজিঃ নম্বর *"}</label>
                <input type="text" required value={btebForm.ExamReg} onChange={(e) => setBtebForm({ ...btebForm, ExamReg: e.target.value })} className="form-control rounded-12" />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">{locale === "en" ? "Passing Year *" : "পাশের সন *"}</label>
                <input type="text" required value={btebForm.PassYear} onChange={(e) => setBtebForm({ ...btebForm, PassYear: e.target.value })} className="form-control rounded-12" />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">{locale === "en" ? "GPA / Result" : "জিপিএ / ফলাফল"}</label>
                <input type="text" placeholder="e.g. 4.50" value={btebForm.Result} onChange={(e) => setBtebForm({ ...btebForm, Result: e.target.value })} className="form-control rounded-12" />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">{locale === "en" ? "Registration Date *" : "তারিখ *"}</label>
                <input type="date" required value={btebForm.regDate} onChange={(e) => setBtebForm({ ...btebForm, regDate: e.target.value })} className="form-control rounded-12" />
              </div>
              <div className="col-12 mt-12">
                <button type="submit" disabled={submitting} className="btn rounded-pill px-32 fw-semibold portal-btn-primary">
                  {submitting
                    ? locale === "en" ? "Submitting..." : "জমা হচ্ছে..."
                    : locale === "en" ? "Submit BTEB Registration" : "BTEB রেজিস্ট্রেশন জমা দিন"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
