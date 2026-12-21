"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";

interface CertDetail {
  id: number;
  nsda_registration_id: number;
  student_id: number;
  certificate_no?: string | null;
  issue_date?: string | null;
  result?: string | null;
  assessor_name?: string | null;
  certificate_receiver?: string | null;
  delivery_date?: string | null;
  certificate_image_url?: string | null;
  is_active: number;
  status_label: string;
  level?: string | null;
  student?: { id: number; sname: string; phone?: string | null } | null;
  course?: { id: number; name: string } | null;
  batch?: { id: number; batchnum: string } | null;
  registration?: { id: number; trainee_name_en: string; assessment_date?: string | null } | null;
}

export default function NsdaCertificateViewPage() {
  const params = useParams<{ id: string }>();
  const [cert, setCert] = useState<CertDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    apiFetch<CertDetail>(`/admin/nsda-certificates/${params.id}`, { authRole: "admin" })
      .then((res) => setCert(res.data))
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load certificate."))
      .finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(status: number) {
    setErr("");
    setMsg("");
    try {
      await apiFetch(`/admin/nsda-certificates/${params.id}/status`, {
        method: "PATCH",
        authRole: "admin",
        body: { is_active: status },
      });
      setMsg("Status updated.");
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to update status.");
    }
  }

  return (
    <AdminShell activeKey="nsda-certificates">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 d-print-none">
        <div>
          <h4 className="mb-0 fw-bold">NSDA Certificate {cert?.certificate_no || `#${params.id}`}</h4>
          <small className="text-muted">Official Certificate Record &amp; Delivery Status</small>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link href="/admin/nsda-certificate" className="btn btn-sm btn-outline-secondary">Back</Link>
          <button type="button" className="btn btn-sm btn-outline-dark" onClick={() => window.print()}>Print</button>
          {cert && (
            <>
              <Can perm="nsda-certificate-edit">
                <Link href={`/admin/nsda-certificate/${cert.id}/edit`} className="btn btn-sm btn-primary">Edit</Link>
              </Can>
              <Can perm="nsda-certificate-deliver">
                {cert.is_active !== 2 && cert.is_active !== 1 && (
                  <button type="button" className="btn btn-sm btn-outline-info" onClick={() => setStatus(2)}>Move to Waiting</button>
                )}
                {cert.is_active !== 4 && cert.is_active !== 1 && (
                  <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setStatus(4)}>Cancel</button>
                )}
              </Can>
            </>
          )}
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small d-print-none">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small d-print-none">{err}</div>}

      {loading || !cert ? (
        <div className="card border-0 shadow-sm p-4 text-muted">Loading...</div>
      ) : (
        <div className="card border-0 shadow-sm p-4">
          <div className="d-flex justify-content-between align-items-start border-bottom pb-3 mb-3">
            <div>
              <span className="badge bg-info text-dark mb-1">NSDA — National Skills Development Authority</span>
              <h5 className="fw-bold mb-0">{cert.student?.sname || cert.registration?.trainee_name_en}</h5>
              <div className="text-muted small">{cert.course?.name || "-"} {cert.level ? `(${cert.level})` : ""}</div>
            </div>
            <span className={`badge fs-6 ${cert.is_active === 1 ? "bg-success" : cert.is_active === 2 ? "bg-info text-dark" : cert.is_active === 4 ? "bg-danger" : "bg-warning text-dark"}`}>
              {cert.status_label}
            </span>
          </div>

          <div className="row g-3 small mb-4">
            <div className="col-md-4"><strong>Certificate No:</strong> <span className="font-monospace">{cert.certificate_no || "-"}</span></div>
            <div className="col-md-4"><strong>Issue Date:</strong> {cert.issue_date || "-"}</div>
            <div className="col-md-4"><strong>Result:</strong> {cert.result || "Competent"}</div>
            <div className="col-md-4"><strong>Assessor:</strong> {cert.assessor_name || "-"}</div>
            <div className="col-md-4"><strong>Batch:</strong> {cert.batch?.batchnum || "-"}</div>
            <div className="col-md-4"><strong>Assessment Date:</strong> {cert.registration?.assessment_date || "-"}</div>
            <div className="col-md-4"><strong>Receiver:</strong> {cert.certificate_receiver || "-"}</div>
            <div className="col-md-4"><strong>Delivery Date:</strong> {cert.delivery_date || "-"}</div>
            <div className="col-md-4">
              <strong>Registration:</strong>{" "}
              <Link href={`/admin/nsda-registration/${cert.nsda_registration_id}/view`}>#{cert.nsda_registration_id}</Link>
            </div>
          </div>

          <div className="border-top pt-3">
            <h6 className="fw-bold mb-2">Official Certificate Scan</h6>
            {cert.certificate_image_url ? (
              <div className="d-flex flex-column gap-2">
                <a href={cert.certificate_image_url} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-primary align-self-start d-print-none">
                  Open / Download Official Scan
                </a>
                {!cert.certificate_image_url.toLowerCase().includes(".pdf") && (
                  <img src={cert.certificate_image_url} alt="NSDA Certificate Scan" className="img-fluid border rounded" style={{ maxHeight: 520 }} />
                )}
              </div>
            ) : (
              <div className="text-muted small">No official scan uploaded yet.</div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
