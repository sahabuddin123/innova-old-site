"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";

interface EligibleReg {
  id: number;
  student_id: number;
  trainee_name_en: string;
  course?: { id: number; name: string } | null;
  batch?: { id: number; batchnum: string } | null;
  assessor_name?: string | null;
  assessment_result?: string | null;
  can_make_certificate?: boolean;
}

export default function NsdaCertificateForm({
  mode,
  certId,
  prefillRegId,
}: {
  mode: "create" | "edit";
  certId?: string;
  prefillRegId?: string;
}) {
  const router = useRouter();
  const [eligibleRegs, setEligibleRegs] = useState<EligibleReg[]>([]);
  const [assessors, setAssessors] = useState<string[]>([]);
  const [regId, setRegId] = useState(prefillRegId || "");
  const [certNo, setCertNo] = useState("");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [result, setResult] = useState("Competent");
  const [assessor, setAssessor] = useState("");
  const [status, setStatus] = useState("3");
  const [receiver, setReceiver] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [existingScanUrl, setExistingScanUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<string[]>("/admin/nsda-registrations/assessors", { authRole: "admin" }).catch(() => ({ data: [] as string[] })),
      mode === "create"
        ? apiFetch<EligibleReg[]>("/admin/nsda-registrations?status=approved&assessment_result=competent&per_page=100", { authRole: "admin" })
        : Promise.resolve({ data: [] as EligibleReg[] }),
      mode === "edit" && certId
        ? apiFetch<Record<string, unknown>>(`/admin/nsda-certificates/${certId}`, { authRole: "admin" })
        : prefillRegId
          ? apiFetch<EligibleReg>(`/admin/nsda-registrations/${prefillRegId}`, { authRole: "admin" }).catch(() => null)
          : Promise.resolve(null),
    ])
      .then(([aRes, rRes, detailRes]) => {
        setAssessors(Array.isArray(aRes.data) ? aRes.data : []);
        const regs = Array.isArray(rRes.data) ? rRes.data : [];
        setEligibleRegs(regs.filter((r) => r.can_make_certificate || String(r.id) === prefillRegId));

        if (mode === "edit" && detailRes?.data) {
          const d = detailRes.data as Record<string, unknown>;
          setRegId(String(d.nsda_registration_id || ""));
          setCertNo(String(d.certificate_no || ""));
          setIssueDate(String(d.issue_date || "").slice(0, 10));
          setResult(String(d.result || "Competent"));
          setAssessor(String(d.assessor_name || ""));
          setStatus(String(d.is_active ?? 3));
          setReceiver(String(d.certificate_receiver || ""));
          setDeliveryDate(String(d.delivery_date || "").slice(0, 10));
          setExistingScanUrl((d.certificate_image_url as string) || null);
        } else if (prefillRegId && detailRes?.data) {
          const r = detailRes.data as EligibleReg;
          setRegId(String(r.id));
          if (r.assessor_name) setAssessor(r.assessor_name);
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load certificate form."))
      .finally(() => setLoading(false));
  }, [mode, certId, prefillRegId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr("");
    try {
      const fd = new FormData();
      if (mode === "edit") fd.append("_method", "PUT");
      else fd.append("nsda_registration_id", regId);
      fd.append("certificate_no", certNo.trim());
      if (issueDate) fd.append("issue_date", issueDate);
      fd.append("result", result);
      fd.append("assessor_name", assessor.trim());
      fd.append("is_active", status);
      fd.append("certificate_receiver", receiver.trim());
      fd.append("delivery_date", deliveryDate);
      if (scanFile) fd.append("certificate_image", scanFile);

      const url = mode === "edit" && certId ? `/admin/nsda-certificates/${certId}` : "/admin/nsda-certificates";
      const res = await apiFetch<{ id: number }>(url, { method: "POST", authRole: "admin", body: fd });
      router.push(`/admin/nsda-certificate/${res.data?.id || certId}/view`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save NSDA certificate.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="nsda-certificates">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h4 className="mb-0 fw-bold">{mode === "edit" ? `Edit NSDA Certificate #${certId}` : "Issue NSDA Certificate"}</h4>
          <small className="text-muted">Official NSDA certificate number required before Delivered.</small>
        </div>
        <Link href="/admin/nsda-certificate" className="btn btn-sm btn-outline-secondary">Back to List</Link>
      </div>

      {err && <div className="alert alert-danger py-2 small">{err}</div>}
      {loading ? (
        <div className="card border-0 shadow-sm p-4 text-muted">Loading...</div>
      ) : (
        <form onSubmit={handleSubmit} className="card border-0 shadow-sm p-4">
          <div className="row g-3 small">
            {mode === "create" && (
              <div className="col-md-12">
                <label className="form-label fw-semibold">Approved &amp; Competent NSDA Registration *</label>
                <select
                  required
                  className="form-select form-select-sm"
                  value={regId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setRegId(id);
                    const found = eligibleRegs.find((r) => String(r.id) === id);
                    if (found?.assessor_name) setAssessor(found.assessor_name);
                  }}
                >
                  <option value="">-- Select Eligible Trainee --</option>
                  {eligibleRegs.map((r) => (
                    <option key={r.id} value={r.id}>
                      #{r.id} — {r.trainee_name_en} ({r.course?.name || "No course"} · {r.batch?.batchnum || "No batch"})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="col-md-4">
              <label className="form-label fw-semibold">NSDA Official Certificate No {status === "1" ? "*" : "(required before Delivered)"}</label>
              <input
                type="text"
                required={status === "1"}
                className="form-control form-control-sm"
                placeholder="e.g. NSDA-2026-001234"
                value={certNo}
                onChange={(e) => setCertNo(e.target.value)}
              />
            </div>

            <div className="col-md-3">
              <label className="form-label fw-semibold">Issue Date</label>
              <input type="date" className="form-control form-control-sm" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
            </div>

            <div className="col-md-2">
              <label className="form-label fw-semibold">Result</label>
              <select className="form-select form-select-sm" value={result} onChange={(e) => setResult(e.target.value)}>
                <option value="Competent">Competent</option>
                <option value="Not Yet Competent">Not Yet Competent</option>
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label fw-semibold">Assessor Name</label>
              <input type="text" list="nsda-cert-assessors" className="form-control form-control-sm" value={assessor} onChange={(e) => setAssessor(e.target.value)} />
              <datalist id="nsda-cert-assessors">
                {assessors.map((a) => <option key={a} value={a} />)}
              </datalist>
            </div>

            <div className="col-md-3">
              <label className="form-label fw-semibold">Delivery Status</label>
              <select className="form-select form-select-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="3">Printing Queue</option>
                <option value="2">Waiting</option>
                <option value="1">Delivered</option>
                <option value="4">Cancelled</option>
              </select>
            </div>

            <div className="col-md-4">
              <label className="form-label fw-semibold">Receiver Name {status === "1" ? "*" : ""}</label>
              <input type="text" required={status === "1"} className="form-control form-control-sm" value={receiver} onChange={(e) => setReceiver(e.target.value)} />
            </div>

            <div className="col-md-3">
              <label className="form-label fw-semibold">Delivery Date {status === "1" ? "*" : ""}</label>
              <input type="date" required={status === "1"} className="form-control form-control-sm" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold">Official Certificate Scan (JPG/PNG/WebP/PDF, max 5 MB)</label>
              <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" className="form-control form-control-sm" onChange={(e) => setScanFile(e.target.files?.[0] || null)} />
              {existingScanUrl && (
                <div className="mt-1">
                  <a href={existingScanUrl} target="_blank" rel="noreferrer" className="small">View current uploaded scan</a>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 d-flex gap-2">
            <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
              {saving ? "Saving..." : mode === "edit" ? "Update Certificate" : "Create Certificate"}
            </button>
            <Link href="/admin/nsda-certificate" className="btn btn-outline-secondary btn-sm">Cancel</Link>
          </div>
        </form>
      )}
    </AdminShell>
  );
}
