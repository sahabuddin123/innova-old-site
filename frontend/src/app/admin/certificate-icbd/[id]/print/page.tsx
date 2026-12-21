"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { IcbdCertificateRow, toDateInputValue } from "@/lib/icbdCertificateHelpers";
import { formatTemplateOptionLabel, type TemplateOption } from "@/lib/templateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface PrintSetting {
  site_name?: string;
  site_logo?: string | null;
  site_phone?: string;
  site_address?: string;
  email?: string;
  website?: string;
}

interface PrintTemplate {
  id?: number | null;
  name?: string;
  is_default?: boolean;
  title?: string;
  title_line_1?: string;
  title_line_2?: string;
  subtitle?: string;
  body?: string;
  hours_line?: string;
  footer_note?: string;
  accent_color?: string;
  secondary_color?: string;
  background_style?: string;
  director_name?: string;
  director_title?: string;
  signature_url?: string | null;
}

interface PrintAssets {
  background_img?: string | null;
  logo_img?: string | null;
}

interface PrintPayload {
  certificate: IcbdCertificateRow;
  issue_date_iso?: string | null;
  setting?: PrintSetting;
  template?: PrintTemplate;
  available_templates?: TemplateOption[];
  assets?: PrintAssets;
  verify_url?: string;
  qr_svg_data_uri?: string;
}

export default function CertificateIcbdPrintPage() {
  const params = useParams<{ id: string }>();
  const [payload, setPayload] = useState<PrintPayload | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("template_id") || "";
    }
    return "";
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [logoBroken, setLogoBroken] = useState(false);
  const [sigBroken, setSigBroken] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const qs = selectedTemplateId ? `?template_id=${encodeURIComponent(selectedTemplateId)}` : "";
    apiFetch<PrintPayload>(`/admin/certificates-icbd/${params.id}/print-data${qs}`, { authRole: "admin" })
      .then((res) => {
        if (!active) return;
        setPayload(res.data || null);
        setLogoBroken(false);
        setSigBroken(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load certificate print data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id, selectedTemplateId]);

  const cert = payload?.certificate;
  const setting = payload?.setting;
  const tpl = payload?.template;
  const assets = payload?.assets;
  const availableTemplates = payload?.available_templates || [];
  const activeTemplateId = selectedTemplateId || (tpl?.id ? String(tpl.id) : "");

  const siteName = setting?.site_name || "INNOVA Computers BD";
  const resolvedLogo =
    !logoBroken && (assets?.logo_img || (setting?.site_logo ? assetUrl(setting.site_logo) : ""))
      ? assets?.logo_img || assetUrl(setting?.site_logo || "")
      : "";
  const useLiveBg = (tpl?.background_style || "innova_live") !== "minimal";
  const bgUrl = useLiveBg ? assets?.background_img || "" : "";
  const accentColor = tpl?.accent_color || "#1e3a8a";
  const secondaryColor = tpl?.secondary_color || "#e11d48";

  const studentName = cert?.student?.sname || (cert ? `Student #${cert.student_id}` : "-");
  const courseName = cert?.course?.name || (cert ? `Course #${cert.course_id}` : "-");
  const theoryHours = Number(cert?.theory_hours ?? 0);
  const practicalHours = Number(cert?.practical_hours ?? 0);
  const internHours = Number(cert?.intern_hours ?? 0);
  const certNo = cert?.certificate_no || `ICBD-${params.id}`;
  const issueDateStr = payload?.issue_date_iso || toDateInputValue(cert?.issue_date) || "-";

  const titleLine1 = tpl?.title_line_1 || "COMPUTER COURSE COMPLETE";
  const titleLine2 = tpl?.title_line_2 ?? "CERTIFICATION";
  const subtitleText = tpl?.subtitle || "This is to acknowledge that";
  const bodyText =
    tpl?.body ||
    `This certification is issued in recognition of the successful completion of the course, training, and examination necessary to perform the duties of a ${courseName}.`;
  const footerNote = tpl?.footer_note || "We wish you all the best for your future.";
  const hoursLine =
    tpl?.hours_line ||
    `CLASSROOM: ${theoryHours} HOURS, PRACTICAL: ${practicalHours} HOURS, INTERNSHIP: ${internHours} HOURS.`;
  const directorName = tpl?.director_name || "Sahab Uddin";
  const directorTitle = tpl?.director_title || "Executive Director";
  const signatureUrl = !sigBroken ? tpl?.signature_url || "" : "";

  return (
    <AdminShell activeKey="certificates-icbd">
      <style jsx global>{`
        @import url("https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@400;500;600;700&family=Poppins:wght@400;500;600;700&display=swap");

        .icbd-cert-stage {
          overflow-x: auto;
          padding: 12px 0 24px 0;
          display: flex;
          justify-content: center;
        }

        .icbd-cert-canvas {
          width: 1122px;
          height: 794px;
          min-width: 1122px;
          min-height: 794px;
          position: relative;
          box-sizing: border-box;
          box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
          background-color: #f3f5f8;
          background-repeat: no-repeat;
          background-position: center center;
          background-size: cover;
          font-family: "Josefin Sans", sans-serif;
          color: #111111;
          overflow: hidden;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        .icbd-cert-inner {
          padding: 36px 46px 36px 86px;
          height: 100%;
          box-sizing: border-box;
          position: relative;
          z-index: 2;
        }

        .icbd-cert-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }

        .icbd-cert-header-left {
          margin-left: 162px;
          padding-top: 2px;
        }

        .icbd-cert-logo {
          height: 74px;
          width: auto;
          object-fit: contain;
          display: block;
        }

        .icbd-cert-title {
          font-family: "Josefin Sans", sans-serif;
          font-size: 31px;
          font-weight: 700;
          line-height: 1.18;
          letter-spacing: 1.6px;
          text-transform: uppercase;
          color: #111111;
          margin: 22px 0 0 0;
        }

        .icbd-cert-qr {
          width: 84px;
          height: 84px;
          display: block;
          margin-top: 2px;
          margin-right: 4px;
        }

        .icbd-cert-ack {
          margin-top: 46px;
        }

        .icbd-cert-ack-label {
          font-family: "Poppins", sans-serif;
          font-size: 15px;
          font-weight: 600;
          color: #111111;
          margin: 0 0 14px 0;
        }

        .icbd-cert-student-name {
          font-family: "Josefin Sans", sans-serif;
          font-size: 46px;
          font-weight: 700;
          line-height: 1.12;
          letter-spacing: 0.8px;
          color: #111111;
          margin: 0;
        }

        .icbd-cert-rule-full {
          width: 97%;
          border: 0;
          border-top: 2px solid #111111;
          margin: 10px 0 0 0;
          opacity: 1;
        }

        .icbd-cert-advanced {
          font-family: "Poppins", sans-serif;
          font-size: 16px;
          font-weight: 500;
          color: #111111;
          margin: 24px 0 0 0;
        }

        .icbd-cert-course-name {
          font-family: "Josefin Sans", sans-serif;
          font-size: 30px;
          font-weight: 700;
          letter-spacing: 2.1px;
          color: #111111;
          margin: 18px 0 0 0;
        }

        .icbd-cert-body {
          font-family: "Poppins", sans-serif;
          font-size: 15px;
          font-weight: 400;
          line-height: 1.55;
          color: #1f2937;
          width: 88%;
          margin: 18px 0 0 0;
        }

        .icbd-cert-wish {
          font-family: "Poppins", sans-serif;
          font-size: 15px;
          font-weight: 700;
          color: #111111;
          margin: 14px 0 0 0;
        }

        .icbd-cert-hours-block {
          margin-top: 34px;
        }

        .icbd-cert-hours-line {
          font-family: "Poppins", sans-serif;
          font-size: 15px;
          font-weight: 500;
          color: #111111;
          margin: 0 0 8px 0;
          text-transform: uppercase;
        }

        .icbd-cert-rule-hours {
          width: 81%;
          border: 0;
          border-top: 2px solid #111111;
          margin: 0;
          opacity: 1;
        }

        .icbd-cert-hours-caption {
          font-family: "Poppins", sans-serif;
          font-size: 12px;
          font-weight: 600;
          color: #111111;
          margin: 5px 0 0 0;
        }

        .icbd-cert-footer {
          position: absolute;
          left: 86px;
          bottom: 42px;
          width: 780px;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
        }

        .icbd-cert-sig-col {
          width: 215px;
        }

        .icbd-cert-sig-img {
          max-height: 36px;
          max-width: 150px;
          object-fit: contain;
          display: block;
          margin-bottom: 4px;
        }

        .icbd-cert-sig-name {
          font-family: "Josefin Sans", sans-serif;
          font-size: 20px;
          font-weight: 700;
          text-transform: uppercase;
          color: #111111;
          margin: 0 0 6px 0;
          line-height: 1.1;
        }

        .icbd-cert-meta-col {
          width: 170px;
          text-align: left;
        }

        .icbd-cert-meta-val {
          font-family: "Josefin Sans", sans-serif;
          font-size: 16px;
          font-weight: 700;
          text-transform: uppercase;
          color: #111111;
          margin: 0 0 6px 0;
          text-align: center;
          line-height: 1.1;
        }

        .icbd-cert-footer-rule {
          width: 100%;
          border: 0;
          border-top: 2px solid #111111;
          margin: 0 0 5px 0;
          opacity: 1;
        }

        .icbd-cert-footer-label {
          font-family: "Poppins", sans-serif;
          font-size: 12px;
          font-weight: 600;
          color: #111111;
          margin: 0;
        }

        @media print {
          @page {
            size: A4 landscape;
            margin: 0;
          }
          html,
          body {
            margin: 0 !important;
            padding: 0 !important;
            background: transparent !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .icbd-cert-stage {
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
          }
          .icbd-cert-canvas {
            width: 29.7cm !important;
            height: 21cm !important;
            min-width: 29.7cm !important;
            min-height: 21cm !important;
            box-shadow: none !important;
            margin: 0 !important;
            page-break-inside: avoid;
          }
        }
      `}</style>

      <div className="d-sm-flex align-items-center justify-content-between mb-3 d-print-none flex-wrap gap-2">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="printer" className="me-2" />
          Print ICBD Certificate {cert?.certificate_no ? `— ${cert.certificate_no}` : `#${params.id}`}
        </h1>
        <div className="d-flex flex-wrap align-items-center gap-2">
          {availableTemplates.length > 0 && (
            <div className="d-flex align-items-center gap-2 bg-white border rounded px-2 py-1">
              <label htmlFor="icbd-cert-template-select" className="small fw-semibold text-muted mb-0 text-nowrap">
                Template:
              </label>
              <select
                id="icbd-cert-template-select"
                aria-label="Select Student Certificate template"
                className="form-select form-select-sm border-0 py-0"
                style={{ minWidth: 200 }}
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
          <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm" disabled={!cert}>
            <FaIcon name="printer" className="me-1" />Print Certificate
          </button>
          <Link href={`/admin/certificate-icbd/${params.id}/view`} className="btn btn-outline-primary btn-sm">
            View Details
          </Link>
          <Link href="/admin/certificate-icbd" className="btn btn-secondary btn-sm">
            Back to List
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger d-print-none">{error}</div>}

      {loading && !cert ? (
        <div className="tile p-5 text-center text-muted">Loading certificate...</div>
      ) : !cert ? (
        <div className="tile p-5 text-center text-muted">Certificate data unavailable.</div>
      ) : (
        <div className="icbd-cert-stage">
          <div
            className="icbd-cert-canvas"
            data-template-id={tpl?.id ?? ""}
            style={
              bgUrl
                ? { backgroundImage: `url("${bgUrl}")` }
                : {
                    background: "#ffffff",
                    border: `10px solid ${accentColor}`,
                    outline: `3px solid ${secondaryColor}`,
                    outlineOffset: "-16px",
                  }
            }
          >
            <div className="icbd-cert-inner">
              {/* Top header: INNOVA logo + Certification title + top-right QR */}
              <div className="icbd-cert-header">
                <div className="icbd-cert-header-left" style={!useLiveBg ? { marginLeft: 0 } : undefined}>
                  {resolvedLogo ? (
                    <img
                      src={resolvedLogo}
                      alt={siteName}
                      className="icbd-cert-logo"
                      onError={() => setLogoBroken(true)}
                    />
                  ) : (
                    <div className="fw-bold fs-3" style={{ color: accentColor }}>
                      {siteName}
                    </div>
                  )}
                  <h1 className="icbd-cert-title" style={!useLiveBg ? { color: accentColor } : undefined}>
                    {titleLine1}
                    {titleLine2 ? (
                      <>
                        <br />
                        <span>{titleLine2}</span>
                      </>
                    ) : null}
                  </h1>
                </div>

                <div>
                  {payload?.qr_svg_data_uri && (
                    <img
                      src={payload.qr_svg_data_uri}
                      alt={`Verify ${certNo}`}
                      className="icbd-cert-qr"
                    />
                  )}
                </div>
              </div>

              {/* Acknowledgment + Student Name */}
              <div className="icbd-cert-ack">
                <p className="icbd-cert-ack-label">{subtitleText}</p>
                <h2 className="icbd-cert-student-name">{studentName}</h2>
                <hr className="icbd-cert-rule-full" />
                <p className="icbd-cert-advanced">
                  has successfully met the requirements and has advanced to the
                </p>
              </div>

              {/* Course Name + Recognition Body */}
              <h3 className="icbd-cert-course-name">{courseName}</h3>
              <p className="icbd-cert-body">{bodyText}</p>
              <p className="icbd-cert-wish">{footerNote}</p>

              {/* Course Hours */}
              <div className="icbd-cert-hours-block">
                <p className="icbd-cert-hours-line">{hoursLine}</p>
                <hr className="icbd-cert-rule-hours" />
                <p className="icbd-cert-hours-caption">Course Hours</p>
              </div>

              {/* Footer: Director / Date of Issue / Certificate ID */}
              <div className="icbd-cert-footer">
                <div className="icbd-cert-sig-col">
                  {signatureUrl && (
                    <img
                      src={signatureUrl}
                      alt={directorName}
                      className="icbd-cert-sig-img"
                      onError={() => setSigBroken(true)}
                    />
                  )}
                  <div className="icbd-cert-sig-name">{directorName}</div>
                  <hr className="icbd-cert-footer-rule" />
                  <p className="icbd-cert-footer-label">{directorTitle}</p>
                </div>

                <div className="icbd-cert-meta-col">
                  <div className="icbd-cert-meta-val">{issueDateStr}</div>
                  <hr className="icbd-cert-footer-rule" />
                  <p className="icbd-cert-footer-label">DATE OF ISSUE</p>
                </div>

                <div className="icbd-cert-meta-col">
                  <div className="icbd-cert-meta-val">{certNo}</div>
                  <hr className="icbd-cert-footer-rule" />
                  <p className="icbd-cert-footer-label">CERTIFICATE ID</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
