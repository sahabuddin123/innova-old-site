"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface RegRecord {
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
  unified_status?: { code: string; label: string; badge: string };
  students_info?: { id: number; sname: string; phone?: string | null } | null;
}

export default function RegistrationEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [sessions, setSessions] = useState<Array<{ id: number; sessionName: string }>>([]);
  const [rec, setRec] = useState<RegRecord | null>(null);
  const [form, setForm] = useState({
    session_id: "",
    ExamName: "3",
    ExamBoard: "2",
    ExamSession: "",
    ExamRoll: "",
    ExamReg: "",
    PassYear: "",
    Result: "",
    balance: "0",
    IsActive: "2",
    fee_override_reason: "",
    regDate: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<RegRecord>(`/admin/registrations/${params.id}`, { authRole: "admin" }),
      apiFetch<Array<{ id: number; sessionName: string }>>("/admin/sessions?per_page=100", { authRole: "admin" }),
    ])
      .then(([rRes, sRes]) => {
        const d = rRes.data;
        setRec(d || null);
        if (d) {
          setForm({
            session_id: String(d.session_id ?? ""),
            ExamName: String(d.ExamName ?? "3"),
            ExamBoard: String(d.ExamBoard ?? "2"),
            ExamSession: String(d.ExamSession ?? ""),
            ExamRoll: String(d.ExamRoll ?? ""),
            ExamReg: String(d.ExamReg ?? ""),
            PassYear: String(d.PassYear ?? ""),
            Result: String(d.Result ?? ""),
            balance: String(d.balance ?? "0"),
            IsActive: String(d.IsActive ?? "2"),
            fee_override_reason: String(d.fee_override_reason ?? ""),
            regDate: d.regDate ? String(d.regDate).slice(0, 10) : "",
          });
        }
        setSessions(Array.isArray(sRes.data) ? sRes.data : []);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load registration."))
      .finally(() => setLoading(false));
  }, [params.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr("");
    try {
      await apiFetch(`/admin/registrations/${params.id}`, {
        method: "PUT",
        authRole: "admin",
        body: {
          session_id: Number(form.session_id),
          ExamName: form.ExamName,
          ExamBoard: form.ExamBoard,
          ExamSession: form.ExamSession,
          ExamRoll: form.ExamRoll,
          ExamReg: form.ExamReg,
          PassYear: form.PassYear,
          Result: form.Result || null,
          balance: Number(form.balance || 0),
          IsActive: Number(form.IsActive),
          fee_override_reason: form.fee_override_reason.trim() || null,
          regDate: form.regDate || null,
        },
      });
      router.push(`/admin/registration/${params.id}/view`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to update registration.");
    } finally {
      setSaving(false);
    }
  }

  const regPaid = Number(rec?.reg_paid ?? 0);
  const liveDue = Math.max(0, Number(form.balance || 0) - regPaid);
  const needsOverride = form.IsActive === "1" && liveDue > 0;

  return (
    <AdminShell activeKey="registrations">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="pencil-simple" className="me-2" />Edit Registration #{params.id}
        </h1>
        <Link href="/admin/registration" className="btn btn-secondary btn-sm">Back to List</Link>
      </div>

      {err && <div className="alert alert-danger">{err}</div>}

      <div className="card shadow-sm">
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4 text-muted">Loading...</div>
          ) : (
            <form onSubmit={handleSubmit} className="row g-3 small">
              {rec && (
                <div className="col-12">
                  <div className="alert alert-light border d-flex flex-wrap justify-content-between align-items-center gap-2 mb-0">
                    <div>
                      <strong>Student:</strong> #{rec.student_id} {rec.students_info?.sname || "-"} ({rec.students_info?.phone || "-"})
                    </div>
                    <div className="d-flex gap-3">
                      <span>Paid Reg Fee: <strong className="text-success">৳{regPaid.toLocaleString("en-US")}</strong></span>
                      <span>Remaining Due: <strong className={liveDue > 0 ? "text-danger" : "text-success"}>৳{liveDue.toLocaleString("en-US")}</strong></span>
                    </div>
                  </div>
                </div>
              )}

              <div className="col-md-4">
                <label className="form-label fw-semibold">BTEB Session *</label>
                <select required value={form.session_id} onChange={(e) => setForm({ ...form, session_id: e.target.value })} className="form-select form-select-sm">
                  <option value="">-- Select Session --</option>
                  {sessions.map((s) => <option key={s.id} value={s.id}>{s.sessionName}</option>)}
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label fw-semibold">Exam Name</label>
                <select value={form.ExamName} onChange={(e) => setForm({ ...form, ExamName: e.target.value })} className="form-select form-select-sm">
                  <option value="1">JSC</option>
                  <option value="2">JDC</option>
                  <option value="3">SSC</option>
                  <option value="4">Dakhil</option>
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label fw-semibold">Board</label>
                <select value={form.ExamBoard} onChange={(e) => setForm({ ...form, ExamBoard: e.target.value })} className="form-select form-select-sm">
                  <option value="1">Barisal</option>
                  <option value="2">Chittagong</option>
                  <option value="3">Comilla</option>
                  <option value="4">Dhaka</option>
                  <option value="5">Dinajpur</option>
                  <option value="6">Jessore</option>
                  <option value="7">Mymensingh</option>
                  <option value="8">Rajshahi</option>
                  <option value="9">Sylhet</option>
                  <option value="10">Madrasah</option>
                  <option value="11">Technical</option>
                  <option value="12">DIBS(Dhaka)</option>
                </select>
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Exam Session</label>
                <input type="text" value={form.ExamSession} onChange={(e) => setForm({ ...form, ExamSession: e.target.value })} className="form-control form-control-sm" />
              </div>
              <div className="col-md-3">
                <label className="form-label fw-semibold">Roll No</label>
                <input type="text" value={form.ExamRoll} onChange={(e) => setForm({ ...form, ExamRoll: e.target.value })} className="form-control form-control-sm" />
              </div>
              <div className="col-md-3">
                <label className="form-label fw-semibold">Registration No</label>
                <input type="text" value={form.ExamReg} onChange={(e) => setForm({ ...form, ExamReg: e.target.value })} className="form-control form-control-sm" />
              </div>
              <div className="col-md-3">
                <label className="form-label fw-semibold">Passing Year</label>
                <input type="text" value={form.PassYear} onChange={(e) => setForm({ ...form, PassYear: e.target.value })} className="form-control form-control-sm" />
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">GPA / Result</label>
                <input type="text" value={form.Result} onChange={(e) => setForm({ ...form, Result: e.target.value })} className="form-control form-control-sm" />
              </div>
              <div className="col-md-3">
                <label className="form-label fw-semibold">Registration Fee (৳)</label>
                <input type="number" min={0} value={form.balance} onChange={(e) => setForm({ ...form, balance: e.target.value })} className="form-control form-control-sm" />
              </div>
              <div className="col-md-3">
                <label className="form-label fw-semibold">Registration Date</label>
                <input type="date" value={form.regDate} onChange={(e) => setForm({ ...form, regDate: e.target.value })} className="form-control form-control-sm" />
              </div>
              <div className="col-md-3">
                <label className="form-label fw-semibold">Approval Status</label>
                <select value={form.IsActive} onChange={(e) => setForm({ ...form, IsActive: e.target.value })} className="form-select form-select-sm">
                  <option value="1">Approved</option>
                  <option value="2">Pending</option>
                  <option value="3">Postponed</option>
                  <option value="4">Restricted</option>
                </select>
              </div>

              {needsOverride && (
                <div className="col-12">
                  <div className="alert alert-warning mb-0">
                    <div className="fw-semibold mb-1">
                      Unpaid Reg Fee Warning (Due: ৳{liveDue.toLocaleString("en-US")}) — Explicit Override Required to Approve
                    </div>
                    <input
                      type="text"
                      value={form.fee_override_reason}
                      onChange={(e) => setForm({ ...form, fee_override_reason: e.target.value })}
                      placeholder="Mandatory override reason (at least 5 characters)..."
                      className="form-control form-control-sm"
                    />
                  </div>
                </div>
              )}

              <div className="col-12 d-flex justify-content-end gap-2 mt-2">
                <Link href="/admin/registration" className="btn btn-sm btn-secondary">Cancel</Link>
                <button type="submit" disabled={saving} className="btn btn-sm btn-primary">
                  {saving ? "Saving..." : "Update Registration"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
