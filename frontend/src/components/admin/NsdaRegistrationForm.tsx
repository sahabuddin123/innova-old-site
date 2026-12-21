"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";

interface CourseOpt {
  id: number;
  name: string;
  level?: string | null;
}
interface BatchOpt {
  id: number;
  batchnum: string;
}
interface StudentOpt {
  id: number;
  sname: string;
  phone?: string | null;
}
interface NsdaMeta {
  courses: CourseOpt[];
  batches: BatchOpt[];
  nsda_reg_fee_default: number;
}

const emptyForm = {
  student_id: "",
  course_id: "",
  batch_id: "",
  enrollment_date: new Date().toISOString().slice(0, 10),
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
  referral_source: "Office",
  reg_fee: "",
  fee_override_reason: "",
};

export default function NsdaRegistrationForm({
  mode,
  recordId,
}: {
  mode: "create" | "edit";
  recordId?: string;
}) {
  const router = useRouter();
  const [meta, setMeta] = useState<NsdaMeta>({ courses: [], batches: [], nsda_reg_fee_default: 3500 });
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [studentQuery, setStudentQuery] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [nidFile, setNidFile] = useState<File | null>(null);
  const [sigFile, setSigFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<NsdaMeta>("/admin/nsda-registrations/meta", { authRole: "admin" }),
      mode === "edit" && recordId
        ? apiFetch<Record<string, unknown>>(`/admin/nsda-registrations/${recordId}`, { authRole: "admin" })
        : Promise.resolve(null),
    ])
      .then(([mRes, rRes]) => {
        if (mRes?.data) setMeta(mRes.data);
        if (rRes?.data) {
          const d = rRes.data;
          setForm({
            student_id: d.student_id ? String(d.student_id) : "",
            course_id: d.course_id ? String(d.course_id) : "",
            batch_id: d.batch_id ? String(d.batch_id) : "",
            enrollment_date: String(d.enrollment_date || "").slice(0, 10),
            trainee_name_en: String(d.trainee_name_en || ""),
            trainee_name_bn: String(d.trainee_name_bn || ""),
            dob: String(d.dob || "").slice(0, 10),
            identification_type: String(d.identification_type || "NID"),
            identification_no: String(d.identification_no || ""),
            sex: String(d.sex || "Male"),
            pwd: String(d.pwd || "No"),
            contact_number: String(d.contact_number || ""),
            email: String(d.email || ""),
            perm_division: String(d.perm_division || ""),
            perm_district: String(d.perm_district || ""),
            perm_upazila: String(d.perm_upazila || ""),
            perm_address: String(d.perm_address || ""),
            area_type: String(d.area_type || "Rural"),
            pres_division: String(d.pres_division || ""),
            pres_district: String(d.pres_district || ""),
            pres_upazila: String(d.pres_upazila || ""),
            pres_address: String(d.pres_address || ""),
            religion: String(d.religion || "Islam"),
            ethnicity: String(d.ethnicity || "Bengali"),
            education: String(d.education || "HSC"),
            marital_status: String(d.marital_status || "Unmarried"),
            father_name_en: String(d.father_name_en || ""),
            father_name_bn: String(d.father_name_bn || ""),
            mother_name_en: String(d.mother_name_en || ""),
            mother_name_bn: String(d.mother_name_bn || ""),
            emergency_contact: String(d.emergency_contact || ""),
            household_members: d.household_members != null ? String(d.household_members) : "",
            income_source: String(d.income_source || ""),
            monthly_household_income: d.monthly_household_income != null ? String(d.monthly_household_income) : "",
            has_bank_account: String(d.has_bank_account || "No"),
            past_skills_training: String(d.past_skills_training || "No"),
            employment_status_before: String(d.employment_status_before || "Student"),
            monthly_cash_income: d.monthly_cash_income != null ? String(d.monthly_cash_income) : "0",
            referral_source: String(d.referral_source || "Office"),
            reg_fee: d.reg_fee != null ? String(d.reg_fee) : "",
            fee_override_reason: String(d.fee_override_reason || ""),
          });
          const s = d.student as StudentOpt | undefined;
          if (s) setStudentQuery(`#${s.id} ${s.sname}`);
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load form metadata."))
      .finally(() => setLoading(false));
  }, [mode, recordId]);

  useEffect(() => {
    if (mode === "edit") return;
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ per_page: "20" });
      if (studentQuery.trim()) qs.set("search", studentQuery.trim());
      apiFetch<StudentOpt[]>(`/admin/students?${qs.toString()}`, { authRole: "admin" })
        .then((res) => setStudents(Array.isArray(res.data) ? res.data : []))
        .catch(() => setStudents([]));
    }, 250);
    return () => clearTimeout(t);
  }, [studentQuery, mode]);

  const set = (k: keyof typeof emptyForm, v: string) => setForm((p) => ({ ...p, [k]: v }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr("");
    try {
      const fd = new FormData();
      if (mode === "edit") fd.append("_method", "PUT");
      Object.entries(form).forEach(([k, v]) => {
        if (k === "reg_fee" && v === "") return;
        if (v !== "") fd.append(k, v);
      });
      if (photoFile) fd.append("photo_file", photoFile);
      if (nidFile) fd.append("nid_file", nidFile);
      if (sigFile) fd.append("signature_file", sigFile);

      const url = mode === "edit" && recordId ? `/admin/nsda-registrations/${recordId}` : "/admin/nsda-registrations";
      const res = await apiFetch<{ id: number }>(url, { method: "POST", authRole: "admin", body: fd });
      router.push(`/admin/nsda-registration/${res.data?.id || recordId}/view`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save NSDA registration.");
    } finally {
      setSaving(false);
    }
  }

  function copyPerm() {
    setForm((p) => ({
      ...p,
      pres_division: p.perm_division,
      pres_district: p.perm_district,
      pres_upazila: p.perm_upazila,
      pres_address: p.perm_address,
    }));
  }

  return (
    <AdminShell activeKey="nsda-registrations">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="mb-0 fw-bold">{mode === "edit" ? `Edit NSDA Registration #${recordId}` : "New NSDA Registration"}</h4>
          <small className="text-muted">NSDA Authority — Level Courses (#23, #24, #26–#33)</small>
        </div>
        <Link href="/admin/nsda-registration" className="btn btn-sm btn-outline-secondary">Back to List</Link>
      </div>

      {err && <div className="alert alert-danger py-2">{err}</div>}
      {loading ? (
        <div className="card border-0 shadow-sm p-4 text-muted">Loading...</div>
      ) : (
        <form onSubmit={handleSubmit} className="card border-0 shadow-sm p-4 d-flex flex-column gap-4">
          <div className="row g-3">
            {mode === "create" ? (
              <div className="col-md-4">
                <label className="form-label fw-semibold small">Student *</label>
                <input
                  type="text"
                  className="form-control form-control-sm mb-1"
                  placeholder="Search student name/phone/ID..."
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                />
                <select required className="form-select form-select-sm" value={form.student_id} onChange={(e) => {
                  const sid = e.target.value;
                  set("student_id", sid);
                  const found = students.find((s) => String(s.id) === sid);
                  if (found) {
                    setForm((p) => ({
                      ...p,
                      student_id: sid,
                      trainee_name_en: p.trainee_name_en || found.sname || "",
                      contact_number: p.contact_number || found.phone || "",
                    }));
                  }
                }}>
                  <option value="">-- Select Student --</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>#{s.id} {s.sname} {s.phone ? `(${s.phone})` : ""}</option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="col-md-4">
                <label className="form-label fw-semibold small">Student</label>
                <input type="text" readOnly className="form-control form-control-sm bg-light" value={studentQuery || `#${form.student_id}`} />
              </div>
            )}

            <div className="col-md-4">
              <label className="form-label fw-semibold small">Course / Occupation (NSDA Level) *</label>
              <select required className="form-select form-select-sm" value={form.course_id} onChange={(e) => set("course_id", e.target.value)}>
                <option value="">-- Select Occupation --</option>
                {meta.courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="col-md-2">
              <label className="form-label fw-semibold small">Batch</label>
              <select className="form-select form-select-sm" value={form.batch_id} onChange={(e) => set("batch_id", e.target.value)}>
                <option value="">-- Optional --</option>
                {meta.batches.map((b) => (
                  <option key={b.id} value={b.id}>{b.batchnum}</option>
                ))}
              </select>
            </div>

            <div className="col-md-2">
              <label className="form-label fw-semibold small">Enrollment Date *</label>
              <input type="date" required className="form-control form-control-sm" value={form.enrollment_date} onChange={(e) => set("enrollment_date", e.target.value)} />
            </div>
          </div>

          <div>
            <h6 className="fw-bold border-bottom pb-2 mb-3">Personal Data</h6>
            <div className="row g-3">
              <div className="col-md-3"><label className="form-label small fw-semibold">Name (EN) *</label><input required className="form-control form-control-sm" value={form.trainee_name_en} onChange={(e) => set("trainee_name_en", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Name (BN) *</label><input required className="form-control form-control-sm" value={form.trainee_name_bn} onChange={(e) => set("trainee_name_bn", e.target.value)} /></div>
              <div className="col-md-2"><label className="form-label small fw-semibold">Date of Birth *</label><input type="date" required className="form-control form-control-sm" value={form.dob} onChange={(e) => set("dob", e.target.value)} /></div>
              <div className="col-md-2"><label className="form-label small fw-semibold">ID Type *</label>
                <select required className="form-select form-select-sm" value={form.identification_type} onChange={(e) => set("identification_type", e.target.value)}>
                  <option value="NID">NID</option><option value="Birth Certificate">Birth Certificate</option><option value="Passport">Passport</option>
                </select>
              </div>
              <div className="col-md-2"><label className="form-label small fw-semibold">ID Number</label><input className="form-control form-control-sm" value={form.identification_no} onChange={(e) => set("identification_no", e.target.value)} /></div>

              <div className="col-md-2"><label className="form-label small fw-semibold">Sex *</label>
                <select required className="form-select form-select-sm" value={form.sex} onChange={(e) => set("sex", e.target.value)}>
                  <option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option>
                </select>
              </div>
              <div className="col-md-2"><label className="form-label small fw-semibold">PWD? *</label>
                <select required className="form-select form-select-sm" value={form.pwd} onChange={(e) => set("pwd", e.target.value)}>
                  <option value="No">No</option><option value="Yes">Yes</option>
                </select>
              </div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Contact Number *</label><input required className="form-control form-control-sm" value={form.contact_number} onChange={(e) => set("contact_number", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Email</label><input type="email" className="form-control form-control-sm" value={form.email} onChange={(e) => set("email", e.target.value)} /></div>
              <div className="col-md-2"><label className="form-label small fw-semibold">Area Type *</label>
                <select required className="form-select form-select-sm" value={form.area_type} onChange={(e) => set("area_type", e.target.value)}>
                  <option value="Rural">Rural</option><option value="Urban">Urban</option>
                </select>
              </div>

              <div className="col-md-4"><label className="form-label small fw-semibold">Photo (JPG/PNG/WebP)</label><input type="file" accept=".jpg,.jpeg,.png,.webp" className="form-control form-control-sm" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} /></div>
              <div className="col-md-4"><label className="form-label small fw-semibold">NID/BC File (JPG/PNG/WebP/PDF)</label><input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" className="form-control form-control-sm" onChange={(e) => setNidFile(e.target.files?.[0] || null)} /></div>
              <div className="col-md-4"><label className="form-label small fw-semibold">Signature (JPG/PNG/WebP)</label><input type="file" accept=".jpg,.jpeg,.png,.webp" className="form-control form-control-sm" onChange={(e) => setSigFile(e.target.files?.[0] || null)} /></div>
            </div>
          </div>

          <div>
            <h6 className="fw-bold border-bottom pb-2 mb-3">Permanent Address</h6>
            <div className="row g-3">
              <div className="col-md-3"><label className="form-label small fw-semibold">Division *</label><input required className="form-control form-control-sm" value={form.perm_division} onChange={(e) => set("perm_division", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">District *</label><input required className="form-control form-control-sm" value={form.perm_district} onChange={(e) => set("perm_district", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Upazila *</label><input required className="form-control form-control-sm" value={form.perm_upazila} onChange={(e) => set("perm_upazila", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Address *</label><input required className="form-control form-control-sm" value={form.perm_address} onChange={(e) => set("perm_address", e.target.value)} /></div>
            </div>
          </div>

          <div>
            <div className="d-flex align-items-center gap-3 border-bottom pb-2 mb-3">
              <h6 className="fw-bold mb-0">Present Address &amp; Education</h6>
              <button type="button" onClick={copyPerm} className="btn btn-sm btn-outline-success py-0">↓ Same as Permanent</button>
            </div>
            <div className="row g-3">
              <div className="col-md-3"><label className="form-label small fw-semibold">Division *</label><input required className="form-control form-control-sm" value={form.pres_division} onChange={(e) => set("pres_division", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">District *</label><input required className="form-control form-control-sm" value={form.pres_district} onChange={(e) => set("pres_district", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Upazila *</label><input required className="form-control form-control-sm" value={form.pres_upazila} onChange={(e) => set("pres_upazila", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Address *</label><input required className="form-control form-control-sm" value={form.pres_address} onChange={(e) => set("pres_address", e.target.value)} /></div>

              <div className="col-md-3"><label className="form-label small fw-semibold">Religion *</label>
                <select required className="form-select form-select-sm" value={form.religion} onChange={(e) => set("religion", e.target.value)}>
                  <option value="Islam">Islam</option><option value="Hindu">Hindu</option><option value="Buddhist">Buddhist</option><option value="Christian">Christian</option><option value="Other">Other</option>
                </select>
              </div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Ethnicity *</label>
                <select required className="form-select form-select-sm" value={form.ethnicity} onChange={(e) => set("ethnicity", e.target.value)}>
                  <option value="Bengali">Bengali</option><option value="Indigenous">Indigenous</option><option value="Other">Other</option>
                </select>
              </div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Education *</label>
                <select required className="form-select form-select-sm" value={form.education} onChange={(e) => set("education", e.target.value)}>
                  <option value="Below SSC">Below SSC</option><option value="SSC">SSC</option><option value="HSC">HSC</option><option value="Diploma">Diploma</option><option value="Bachelor">Bachelor</option><option value="Masters">Masters</option>
                </select>
              </div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Marital Status *</label>
                <select required className="form-select form-select-sm" value={form.marital_status} onChange={(e) => set("marital_status", e.target.value)}>
                  <option value="Unmarried">Unmarried</option><option value="Married">Married</option><option value="Divorced">Divorced</option><option value="Widowed">Widowed</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <h6 className="fw-bold border-bottom pb-2 mb-3">Guardians &amp; Employment</h6>
            <div className="row g-3">
              <div className="col-md-3"><label className="form-label small fw-semibold">Father&apos;s Name (EN) *</label><input required className="form-control form-control-sm" value={form.father_name_en} onChange={(e) => set("father_name_en", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Father&apos;s Name (BN) *</label><input required className="form-control form-control-sm" value={form.father_name_bn} onChange={(e) => set("father_name_bn", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Mother&apos;s Name (EN) *</label><input required className="form-control form-control-sm" value={form.mother_name_en} onChange={(e) => set("mother_name_en", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Mother&apos;s Name (BN) *</label><input required className="form-control form-control-sm" value={form.mother_name_bn} onChange={(e) => set("mother_name_bn", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Emergency Contact</label><input className="form-control form-control-sm" value={form.emergency_contact} onChange={(e) => set("emergency_contact", e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Past Skills Training? *</label>
                <select required className="form-select form-select-sm" value={form.past_skills_training} onChange={(e) => set("past_skills_training", e.target.value)}>
                  <option value="No">No</option><option value="Yes">Yes</option>
                </select>
              </div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Employment Status *</label>
                <select required className="form-select form-select-sm" value={form.employment_status_before} onChange={(e) => set("employment_status_before", e.target.value)}>
                  <option value="Student">Student</option><option value="Unemployed">Unemployed</option><option value="Self-Employed">Self-Employed</option><option value="Employed">Employed</option>
                </select>
              </div>
              <div className="col-md-3"><label className="form-label small fw-semibold">Monthly Cash Income *</label><input type="number" min={0} required className="form-control form-control-sm" value={form.monthly_cash_income} onChange={(e) => set("monthly_cash_income", e.target.value)} /></div>
            </div>
          </div>

          {mode === "edit" && (
            <div>
              <h6 className="fw-bold border-bottom pb-2 mb-3">Assigned Registration Fee</h6>
              <div className="row g-3">
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">NSDA Fee (BDT, default ৳{meta.nsda_reg_fee_default})</label>
                  <div className="input-group input-group-sm">
                    <input type="number" min={0} className="form-control" value={form.reg_fee} onChange={(e) => set("reg_fee", e.target.value)} placeholder={String(meta.nsda_reg_fee_default)} />
                    <button type="button" className="btn btn-outline-secondary" onClick={() => set("reg_fee", "0")}>Free (৳0)</button>
                  </div>
                </div>
                <div className="col-md-8">
                  <label className="form-label small fw-semibold">Fee Override Reason (required if ≠ ৳{meta.nsda_reg_fee_default} or Free)</label>
                  <input className="form-control form-control-sm" value={form.fee_override_reason} onChange={(e) => set("fee_override_reason", e.target.value)} placeholder="e.g. Scholarship waiver / partial fee approval" />
                </div>
              </div>
            </div>
          )}

          <div className="d-flex gap-2">
            <button type="submit" disabled={saving} className="btn btn-primary">{saving ? "Saving..." : mode === "edit" ? "Update Registration" : "Create NSDA Registration"}</button>
            <Link href="/admin/nsda-registration" className="btn btn-outline-secondary">Cancel</Link>
          </div>
        </form>
      )}
    </AdminShell>
  );
}
