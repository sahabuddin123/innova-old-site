"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import StaffIdCardPair, { type StaffIdCardPayload } from "@/components/admin/StaffIdCardPair";
import { API_BASE_URL, apiFetch, getToken } from "@/lib/api";
import { formatTemplateOptionLabel } from "@/lib/templateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

export default function StaffIdCardPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<StaffIdCardPayload | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("template_id") || "";
    }
    return "";
  });
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const qs = selectedTemplateId ? `?template_id=${encodeURIComponent(selectedTemplateId)}` : "";
    apiFetch<StaffIdCardPayload>(`/admin/staff/${params.id}/id-card${qs}`, { authRole: "admin" })
      .then((res) => {
        if (!active) return;
        setData(res.data || null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load Staff ID card.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id, selectedTemplateId]);

  const availableTemplates = data?.available_templates || [];
  const activeTemplateId = selectedTemplateId || (data?.template?.id ? String(data.template.id) : "");

  async function handleDownloadPdf() {
    setDownloading(true);
    setError("");
    try {
      const token = getToken("admin");
      const qs = activeTemplateId ? `?template_id=${encodeURIComponent(activeTemplateId)}` : "";
      const res = await fetch(`${API_BASE_URL}/admin/staff/${params.id}/id-card/download${qs}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `staff-idCard-${params.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download Staff ID Card PDF.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <AdminShell activeKey="staff">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          body {
            background: #ffffff !important;
          }
          .tile,
          .card {
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
          }
        }
      `}</style>

      <div className="d-sm-flex align-items-center justify-content-between mb-3 d-print-none flex-wrap gap-2">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="identification-badge" className="me-2" />
          Staff ID Card {data?.staff?.name ? `• ${data.staff.name}` : `#${params.id}`}
          {data?.emp_code ? <span className="small text-muted ms-2">({data.emp_code})</span> : null}
        </h1>
        <div className="d-flex flex-wrap align-items-center gap-2">
          {availableTemplates.length > 0 && (
            <div className="d-flex align-items-center gap-2 bg-white border rounded px-2 py-1">
              <label htmlFor="staff-id-template-select" className="small fw-semibold text-muted mb-0 text-nowrap">
                Template:
              </label>
              <select
                id="staff-id-template-select"
                aria-label="Select Staff ID Card template"
                className="form-select form-select-sm border-0 py-0"
                style={{ minWidth: 190 }}
                value={activeTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
              >
                {availableTemplates.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {formatTemplateOptionLabel(t)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Can perm="template-list">
            <Link href="/admin/templates" className="btn btn-outline-secondary btn-sm">
              <FaIcon name="sliders-horizontal" className="me-1" />Templates
            </Link>
          </Can>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading || !data}
            className="btn btn-primary btn-sm"
          >
            <FaIcon name="download-simple" className="me-1" />
            {downloading ? "Generating PDF..." : "Download Card"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!data}
            className="btn btn-info text-white btn-sm"
          >
            <FaIcon name="printer" className="me-1" />Print ID Card
          </button>
          <Link href={`/admin/stuff/${params.id}/certificate`} className="btn btn-outline-primary btn-sm">
            <FaIcon name="medal" className="me-1" />Staff Certificate
          </Link>
          <Link href={`/admin/stuff/${params.id}/view`} className="btn btn-secondary btn-sm">
            Back to Staff
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger d-print-none">{error}</div>}

      <div className="tile">
        {loading && !data ? (
          <div className="p-4 text-center text-muted">Loading Staff ID Card...</div>
        ) : !data ? (
          <div className="p-4 text-center text-muted">Staff ID card unavailable.</div>
        ) : (
          <div className="py-3">
            {data.template?.name && (
              <div className="text-center small text-muted mb-3 d-print-none">
                Active template: <strong>{data.template.name}</strong>
              </div>
            )}
            <StaffIdCardPair data={data} />

            <div className="text-center mt-4 d-print-none d-flex flex-wrap justify-content-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloading}
                className="btn btn-primary px-4"
              >
                <FaIcon name="download-simple" className="me-1" />
                {downloading ? "Generating PDF..." : "Download Card"}
              </button>
              <button type="button" onClick={() => window.print()} className="btn btn-outline-secondary">
                <FaIcon name="printer" className="me-1" />Print A4 Sheet
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
