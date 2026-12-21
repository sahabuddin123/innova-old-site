"use client";

import { useState } from "react";
import { assetUrl } from "@/lib/api";

export interface IcbdPrintPayload {
  certificate: {
    id: number;
    student_id: number;
    course_id?: number;
    batch_id?: number;
    certificate_no?: string | null;
    theory_hours?: number | string | null;
    practical_hours?: number | string | null;
    intern_hours?: number | string | null;
    result?: string | null;
    issue_date?: string | null;
    student?: { id: number; sname: string } | null;
    course?: { id: number; name: string } | null;
    batch?: { id: number; batchnum: string } | null;
  };
  issue_date_iso?: string | null;
  setting?: {
    site_name?: string;
    site_logo?: string | null;
  };
  template?: {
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
  assets?: {
    background_img?: string | null;
    logo_img?: string | null;
  };
  verify_url?: string;
  qr_svg_data_uri?: string;
}

export default function IcbdCertificateView({ payload }: { payload: IcbdPrintPayload }) {
  const [logoBroken, setLogoBroken] = useState(false);
  const [sigBroken, setSigBroken] = useState(false);

  const cert = payload.certificate;
  const setting = payload.setting;
  const tpl = payload.template;
  const assets = payload.assets;

  const siteName = setting?.site_name || "INNOVA Computers BD";
  const resolvedLogo =
    !logoBroken && (assets?.logo_img || (setting?.site_logo ? assetUrl(setting.site_logo) : ""))
      ? assets?.logo_img || assetUrl(setting?.site_logo || "")
      : "";
  const useLiveBg = (tpl?.background_style || "innova_live") !== "minimal";
  const bgUrl = useLiveBg ? assets?.background_img || "" : "";

  const studentName = cert?.student?.sname || `Student #${cert?.student_id ?? "-"}`;
  const courseName = cert?.course?.name || `Course #${cert?.course_id ?? "-"}`;
  const theoryHours = Number(cert?.theory_hours ?? 0);
  const practicalHours = Number(cert?.practical_hours ?? 0);
  const internHours = Number(cert?.intern_hours ?? 0);
  const certNo = cert?.certificate_no || `ICBD-${cert?.id ?? ""}`;
  const issueDateStr = payload.issue_date_iso || (cert?.issue_date ? String(cert.issue_date).slice(0, 10) : "-");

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
  const directorName = tpl?.director_name || "SAHAB UDDIN";
  const directorTitle = tpl?.director_title || "Executive Director";
  const signatureUrl = !sigBroken ? tpl?.signature_url || "" : "";

  return (
    <div className="w-100 overflow-auto py-8" data-testid="icbd-certificate-sheet">
      <div
        className="portal-printable-doc portal-printable-white mx-auto position-relative"
        style={{
          width: 1020,
          minWidth: 1020,
          height: 720,
          backgroundColor: "#f3f5f8",
          backgroundImage: bgUrl ? `url("${bgUrl}")` : undefined,
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center center",
          backgroundSize: "cover",
          color: "#111111",
          border: "1px solid #cbd5e1",
          boxShadow: "0 12px 30px rgba(15, 23, 42, 0.14)",
          overflow: "hidden",
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
      >
        <div style={{ padding: "32px 44px 32px 78px", height: "100%", position: "relative", zIndex: 2 }}>
          <div className="d-flex justify-content-between align-items-start">
            <div style={{ marginLeft: 146 }}>
              {resolvedLogo ? (
                <img
                  src={resolvedLogo}
                  alt={siteName}
                  style={{ height: 66, width: "auto", objectFit: "contain", display: "block" }}
                  onError={() => setLogoBroken(true)}
                />
              ) : (
                <div style={{ fontSize: 24, fontWeight: 800, color: "#1e3a8a" }}>{siteName}</div>
              )}
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  lineHeight: 1.18,
                  letterSpacing: "1.4px",
                  textTransform: "uppercase",
                  color: "#111111",
                  marginTop: 18,
                }}
              >
                {titleLine1}
                {titleLine2 ? (
                  <>
                    <br />
                    {titleLine2}
                  </>
                ) : null}
              </div>
            </div>
            {payload.qr_svg_data_uri ? (
              <img
                src={payload.qr_svg_data_uri}
                alt="Certificate Verification QR"
                style={{ width: 82, height: 82, display: "block" }}
              />
            ) : null}
          </div>

          <div style={{ marginTop: 38 }}>
            <p style={{ fontSize: 14, fontWeight: 600, color: "#111111", marginBottom: 12 }}>{subtitleText}</p>
            <div style={{ fontSize: 42, fontWeight: 700, lineHeight: 1.12, color: "#111111" }}>{studentName}</div>
            <hr style={{ width: "96%", border: 0, borderTop: "2px solid #111111", margin: "10px 0 0 0", opacity: 1 }} />
            <p style={{ fontSize: 15, fontWeight: 500, color: "#111111", marginTop: 20, marginBottom: 0 }}>
              has successfully met the requirements and has advanced to the
            </p>
            <div style={{ fontSize: 27, fontWeight: 700, letterSpacing: "1.6px", color: "#111111", marginTop: 14 }}>
              {courseName}
            </div>
            <p style={{ fontSize: 14, lineHeight: 1.55, color: "#1f2937", width: "88%", marginTop: 16, marginBottom: 0 }}>
              {bodyText}
            </p>
            <p style={{ fontSize: 14, fontWeight: 700, color: "#111111", marginTop: 12, marginBottom: 0 }}>
              {footerNote}
            </p>
          </div>

          <div style={{ marginTop: 28 }}>
            <p style={{ fontSize: 14, fontWeight: 600, color: "#111111", marginBottom: 6, textTransform: "uppercase" }}>
              {hoursLine}
            </p>
            <hr style={{ width: "80%", border: 0, borderTop: "2px solid #111111", margin: 0, opacity: 1 }} />
            <div style={{ fontSize: 12, fontWeight: 600, color: "#111111", marginTop: 4 }}>Course Hours</div>
          </div>

          <div
            className="d-flex justify-content-between align-items-end"
            style={{ position: "absolute", left: 78, bottom: 38, width: 730 }}
          >
            <div style={{ width: 210 }}>
              {signatureUrl && (
                <img
                  src={signatureUrl}
                  alt={directorName}
                  style={{ maxHeight: 34, maxWidth: 140, objectFit: "contain", display: "block", marginBottom: 4 }}
                  onError={() => setSigBroken(true)}
                />
              )}
              <div style={{ fontSize: 18, fontWeight: 700, textTransform: "uppercase", color: "#111111", marginBottom: 4 }}>
                {directorName}
              </div>
              <hr style={{ border: 0, borderTop: "2px solid #111111", margin: 0, opacity: 1 }} />
              <div style={{ fontSize: 12, fontWeight: 600, color: "#111111", marginTop: 4 }}>{directorTitle}</div>
            </div>

            <div style={{ width: 165, textAlign: "center" }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#111111", marginBottom: 4 }}>{issueDateStr}</div>
              <hr style={{ border: 0, borderTop: "2px solid #111111", margin: 0, opacity: 1 }} />
              <div style={{ fontSize: 12, fontWeight: 600, color: "#111111", marginTop: 4 }}>DATE OF ISSUE</div>
            </div>

            <div style={{ width: 165, textAlign: "center" }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#111111", marginBottom: 4 }}>{certNo}</div>
              <hr style={{ border: 0, borderTop: "2px solid #111111", margin: 0, opacity: 1 }} />
              <div style={{ fontSize: 12, fontWeight: 600, color: "#111111", marginTop: 4 }}>CERTIFICATE ID</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
