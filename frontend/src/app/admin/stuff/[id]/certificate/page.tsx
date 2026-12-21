"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { formatTemplateOptionLabel, type TemplateOption } from "@/lib/templateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface StaffCertPayload {
  staff: {
    id: number;
    stuffid?: string | null;
    name: string;
    designation?: string | null;
    department?: string | null;
    joiningdate?: string | null;
    phone?: string | null;
  };
  certificate_no: string;
  issue_date_iso: string;
  joining_date_formatted: string;
  setting?: {
    site_name?: string;
    site_logo?: string | null;
    site_phone?: string;
    site_address?: string;
    email?: string;
  };
  template?: {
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
  };
  available_templates?: TemplateOption[];
  assets?: {
    background_img?: string | null;
    logo_img?: string | null;
  };
  verify_url?: string;
  qr_svg_data_uri?: string;
}

export default function StaffCertificatePrintPage() {
  const params = useParams<{ id: string }>();
  const [payload, setPayload] = useState<StaffCertPayload | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("template_id") || "";
    }
    return "";
  });
  const [issueDate, setIssueDate] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [logoBroken, setLogoBroken] = useState(false);
  const [sigBroken, setSigBroken] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const sp = new URLSearchParams();
    if (selectedTemplateId) sp.set("template_id", selectedTemplateId);
    if (issueDate) sp.set("issue_date", issueDate);
    const qs = sp.toString() ? `?${sp.toString()}` : "";

    apiFetch<StaffCertPayload>(`/admin/staff/${params.id}/certificate${qs}`, { authRole: "admin" })
      .then((res) => {
        if (!active) return;
        const d = res.data || null;
        setPayload(d);
        if (d?.issue_date_iso && !issueDate) {
          setIssueDate(d.issue_date_iso);
        }
        setLogoBroken(false);
        setSigBroken(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load staff certificate.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id, selectedTemplateId, issueDate]);

  const staff = payload?.staff;
  const tpl = payload?.template;
  const setting = payload?.setting;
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
  const secondaryColor = tpl?.secondary_color || "#0ea5e9";

  const titleLine1 = tpl?.title_line_1 || "CERTIFICATE OF APPRECIATION";
  const titleLine2 = tpl?.title_line_2 ?? "& SERVICE";
  const subtitleText = tpl?.subtitle || "This is to proudly certify that";
  const staffName = staff?.name || `Staff #${params.id}`;
  const designation = staff?.designation || "Staff Member";
  const bodyText =
    tpl?.body ||
    `has served diligently as ${designation} at ${siteName} since ${payload?.joining_date_formatted || "-"}.`;
  const footerNote = tpl?.footer_note || "We wish you continued success in all future endeavors.";
  const hoursLine =
    tpl?.hours_line ||
    `EMPLOYEE ID: ${staff?.stuffid || `ICBDEP-${params.id}`} | DESIGNATION: ${designation} | JOINED: ${payload?.joining_date_formatted || "-"}`;
  const directorName = tpl?.director_name || "Sahab Uddin";
  const directorTitle = tpl?.director_title || "Executive Director";
  const signatureUrl = !sigBroken ? tpl?.signature_url || "" : "";
  const certNo = payload?.certificate_no || `ICBD-STF-${params.id}`;
  const issueDateStr = payload?.issue_date_iso || issueDate || "-";

  return (
    <AdminShell activeKey="staff">
      <style jsx global>{`
        @import url("https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@400;500;600;700&family=Poppins:wght@400;500;600;700&display=swap");

        .staff-cert-stage {
          overflow-x: auto;
          padding: 12px 0 24px 0;
          display: flex;
          justify-content: center;
        }

        .staff-cert-canvas {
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

        .staff-cert-inner {
          padding: 36px 46px 36px 86px;
          height: 100%;
          box-sizing: border-box;
          position: relative;
          z-index: 2;
        }

        .staff-cert-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }

        .staff-cert-header-left {
          margin-left: 162px;
          padding-top: 2px;
        }

        .staff-cert-logo {
          height: 74px;
          width: auto;
          object-fit: contain;
          display: block;
        }

        .staff-cert-title {
          font-family: "Josefin Sans", sans-serif;
          font-size: 31px;
          font-weight: 700;
          line-height: 1.18;
          letter-spacing: 1.6px;
          text-transform: uppercase;
          color: #111111;
          margin: 22px 0 0 0;
        }

        .staff-cert-qr {
          width: 84px;
          height: 84px;
          display: block;
          margin-top: 2px;
          margin-right: 4px;
        }

        .staff-cert-ack {
          margin-top: 46px;
        }

        .staff-cert-ack-label {
          font-family: "Poppins", sans-serif;
          font-size: 15px;
          font-weight: 600;
          color: #111111;
          margin: 0 0 14px 0;
        }

        .staff-cert-name {
          font-family: "Josefin Sans", sans-serif;
          font-size: 46px;
          font-weight: 700;
          line-height: 1.12;
          letter-spacing: 0.8px;
          color: #111111;
          margin: 0;
        }

        .staff-cert-rule-full {
          width: 97%;
          border: 0;
          border-top: 2px solid #111111;
          margin: 10px 0 0 0;
          opacity: 1;
        }

        .staff-cert-desig {
          font-family: "Josefin Sans", sans-serif;
          font-size: 26px;
          font-weight: 700;
          letter-spacing: 1.6px;
          text-transform: uppercase;
          margin: 22px 0 0 0;
        }

        .staff-cert-body {
          font-family: "Poppins", sans-serif;
          font-size: 15px;
          font-weight: 400;
          line-height: 1.55;
          color: #1f2937;
          width: 88%;
          margin: 18px 0 0 0;
        }

        .staff-cert-wish {
          font-family: "Poppins", sans-serif;
          font-size: 15px;
          font-weight: 700;
          color: #111111;
          margin: 14px 0 0 0;
        }

        .staff-cert-meta-block {
          margin-top: 38px;
        }

        .staff-cert-meta-line {
          font-family: "Poppins", sans-serif;
          font-size: 14px;
          font-weight: 500;
          color: #111111;
          margin: 0 0 8px 0;
          text-transform: uppercase;
        }

        .staff-cert-rule-meta {
          width: 81%;
          border: 0;
          border-top: 2px solid #111111;
          margin: 0;
          opacity: 1;
        }

        .staff-cert-meta-caption {
          font-family: "Poppins", sans-serif;
          font-size: 12px;
          font-weight: 600;
          color: #111111;
          margin: 5px 0 0 0;
        }

        .staff-cert-footer {
          position: absolute;
          left: 86px;
          bottom: 42px;
          width: 780px;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
        }

        .staff-cert-sig-col {
          width: 215px;
        }

        .staff-cert-sig-img {
          max-height: 36px;
          max-width: 150px;
          object-fit: contain;
          display: block;
          margin-bottom: 4px;
        }

        .staff-cert-sig-name {
          font-family: "Josefin Sans", sans-serif;
          font-size: 20px;
          font-weight: 700;
          text-transform: uppercase;
          color: #111111;
          margin: 0 0 6px 0;
          line-height: 1.1;
        }

        .staff-cert-meta-col {
          width: 185px;
          text-align: left;
        }

        .staff-cert-meta-val {
          font-family: "Josefin Sans", sans-serif;
          font-size: 16px;
          font-weight: 700;
          text-transform: uppercase;
          color: #111111;
          margin: 0 0 6px 0;
          text-align: center;
          line-height: 1.1;
        }

        .staff-cert-footer-rule {
          width: 100%;
          border: 0;
          border-top: 2px solid #111111;
          margin: 0 0 5px 0;
          opacity: 1;
        }

        .staff-cert-footer-label {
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
          .staff-cert-stage {
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
          }
          .staff-cert-canvas {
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
          <FaIcon name="medal" className="me-2" />
          Staff Certificate • {staffName}
        </h1>
        <div className="d-flex flex-wrap align-items-center gap-2">
          {availableTemplates.length > 0 && (
            <div className="d-flex align-items-center gap-2 bg-white border rounded px-2 py-1">
              <label htmlFor="staff-cert-template-select" className="small fw-semibold text-muted mb-0 text-nowrap">
                Template:
              </label>
              <select
                id="staff-cert-template-select"
                aria-label="Select Staff Certificate template"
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
          <div className="d-flex align-items-center gap-2 bg-white border rounded px-2 py-1">
            <label htmlFor="staff-cert-issue-date" className="small fw-semibold text-muted mb-0 text-nowrap">
              Issue Date:
            </label>
            <input
              id="staff-cert-issue-date"
              type="date"
              className="form-control form-control-sm border-0 py-0"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
            />
          </div>
          <Can perm="template-list">
            <Link href="/admin/templates" className="btn btn-outline-secondary btn-sm">
              <FaIcon name="sliders-horizontal" className="me-1" />Templates
            </Link>
          </Can>
          <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm" disabled={!staff}>
            <FaIcon name="printer" className="me-1" />Print Certificate
          </button>
          <Link href={`/admin/stuffidcard/${params.id}`} className="btn btn-outline-primary btn-sm">
            <FaIcon name="identification-badge" className="me-1" />ID Card
          </Link>
          <Link href={`/admin/stuff/${params.id}/view`} className="btn btn-secondary btn-sm">
            Back to Staff
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger d-print-none">{error}</div>}

      {loading && !staff ? (
        <div className="tile p-5 text-center text-muted">Loading staff certificate...</div>
      ) : !staff ? (
        <div className="tile p-5 text-center text-muted">Staff certificate unavailable.</div>
      ) : (
        <div className="staff-cert-stage">
          <div
            className="staff-cert-canvas"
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
            <div className="staff-cert-inner">
              {/* Top Header */}
              <div className="staff-cert-header">
                <div className="staff-cert-header-left" style={!useLiveBg ? { marginLeft: 0 } : undefined}>
                  {resolvedLogo ? (
                    <img
                      src={resolvedLogo}
                      alt={siteName}
                      className="staff-cert-logo"
                      onError={() => setLogoBroken(true)}
                    />
                  ) : (
                    <div className="fw-bold fs-3" style={{ color: accentColor }}>
                      {siteName}
                    </div>
                  )}
                  <h1 className="staff-cert-title" style={!useLiveBg ? { color: accentColor } : undefined}>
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
                    <img src={payload.qr_svg_data_uri} alt={`Verify ${certNo}`} className="staff-cert-qr" />
                  )}
                </div>
              </div>

              {/* Acknowledgment + Staff Name */}
              <div className="staff-cert-ack">
                <p className="staff-cert-ack-label">{subtitleText}</p>
                <h2 className="staff-cert-name">{staffName}</h2>
                <hr className="staff-cert-rule-full" />
              </div>

              {/* Designation + Service Body */}
              <h3 className="staff-cert-desig" style={{ color: accentColor }}>
                {designation}
              </h3>
              <p className="staff-cert-body">{bodyText}</p>
              <p className="staff-cert-wish">{footerNote}</p>

              {/* Service Summary Line */}
              <div className="staff-cert-meta-block">
                <p className="staff-cert-meta-line">{hoursLine}</p>
                <hr className="staff-cert-rule-meta" />
                <p className="staff-cert-meta-caption">Service Details</p>
              </div>

              {/* Footer */}
              <div className="staff-cert-footer">
                <div className="staff-cert-sig-col">
                  {signatureUrl && (
                    <img
                      src={signatureUrl}
                      alt={directorName}
                      className="staff-cert-sig-img"
                      onError={() => setSigBroken(true)}
                    />
                  )}
                  <div className="staff-cert-sig-name">{directorName}</div>
                  <hr className="staff-cert-footer-rule" />
                  <p className="staff-cert-footer-label">{directorTitle}</p>
                </div>

                <div className="staff-cert-meta-col">
                  <div className="staff-cert-meta-val">{issueDateStr}</div>
                  <hr className="staff-cert-footer-rule" />
                  <p className="staff-cert-footer-label">DATE OF ISSUE</p>
                </div>

                <div className="staff-cert-meta-col">
                  <div className="staff-cert-meta-val">{certNo}</div>
                  <hr className="staff-cert-footer-rule" />
                  <p className="staff-cert-footer-label">CERTIFICATE ID</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
