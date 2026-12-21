"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import StudentIdCardPair, { type IdCardPayload } from "@/components/admin/StudentIdCardPair";
import { API_BASE_URL, apiFetch, getToken } from "@/lib/api";
import { formatTemplateOptionLabel } from "@/lib/templateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface Props {
  studentId: string;
  mode: "view" | "download";
}

export default function StudentIdCardRenderer({ studentId, mode }: Props) {
  const [data, setData] = useState<IdCardPayload | null>(null);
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
    apiFetch<IdCardPayload>(`/admin/students/${studentId}/id-card${qs}`, { authRole: "admin" })
      .then((res) => {
        if (!active) return;
        setData(res.data || null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load ID card.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId, selectedTemplateId]);

  const activeTemplateId = selectedTemplateId || (data?.template?.id ? String(data.template.id) : "");
  const availableTemplates = data?.available_templates || [];

  async function handleDownloadPdf() {
    setDownloading(true);
    setError("");
    try {
      const token = getToken("admin");
      const qs = activeTemplateId ? `?template_id=${encodeURIComponent(activeTemplateId)}` : "";
      const res = await fetch(`${API_BASE_URL}/admin/students/${studentId}/id-card/download${qs}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `idCard-${studentId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download PDF.");
    } finally {
      setDownloading(false);
    }
  }

  const stu = data?.student;

  return (
    <AdminShell activeKey="students">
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
          <FaIcon name="identification-card" className="me-2" />
          {mode === "download"
            ? `Download ID Card • ${stu?.sname || `#${studentId}`}`
            : `Student ID Card • ${stu?.sname || `#${studentId}`}`}
        </h1>
        <div className="d-flex flex-wrap align-items-center gap-2">
          {availableTemplates.length > 0 && (
            <div className="d-flex align-items-center gap-2 bg-white border rounded px-2 py-1">
              <label htmlFor="student-id-template-select" className="small fw-semibold text-muted mb-0 text-nowrap">
                Template:
              </label>
              <select
                id="student-id-template-select"
                aria-label="Select Student ID Card template"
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
            {downloading ? "Generating PDF..." : "Download PDF"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!data}
            className="btn btn-info text-white btn-sm"
          >
            <FaIcon name="printer" className="me-1" />Print ID Card
          </button>
          {stu?.students_batchs?.id && (
            <Link
              href={`/admin/batchs/${stu.students_batchs.id}/id-cards${activeTemplateId ? `?template_id=${activeTemplateId}` : ""}`}
              className="btn btn-warning text-dark btn-sm"
            >
              <FaIcon name="stack" className="me-1" />Batch Print ({stu.students_batchs.batchnum})
            </Link>
          )}
          <Link href={`/admin/students/${studentId}/view`} className="btn btn-secondary btn-sm">
            Back to Student
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger d-print-none">{error}</div>}

      <div className="tile">
        {loading && !data ? (
          <div className="p-4 text-center text-muted">Loading...</div>
        ) : !data || !stu ? (
          <div className="p-4 text-center text-muted">Student ID card unavailable.</div>
        ) : (
          <div className="py-2">
            {data.template?.name && (
              <div className="text-center small text-muted mb-3 d-print-none">
                Active template: <strong>{data.template.name}</strong>
                {data.template.accent_color && (
                  <span
                    className="d-inline-block rounded-circle ms-2 align-middle border"
                    style={{ width: 12, height: 12, background: data.template.accent_color }}
                    title={`Accent ${data.template.accent_color}`}
                  />
                )}
              </div>
            )}
            <StudentIdCardPair data={data} />

            <div className="text-center mt-4 d-print-none d-flex flex-wrap justify-content-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloading}
                className="btn btn-primary"
              >
                <FaIcon name="download-simple" className="me-1" />
                {downloading ? "Generating PDF..." : "Download PDF File"}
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
