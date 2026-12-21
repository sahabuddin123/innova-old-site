"use client";

import { useEffect, useState } from "react";
import { assetUrl } from "@/lib/api";
import type { TemplateOption } from "@/lib/templateHelpers";

export interface IdCardSetting {
  site_name: string;
  site_logo?: string | null;
  site_phone?: string | null;
  site_address?: string | null;
  email?: string | null;
  website?: string | null;
}

export interface StudentIdCardTemplate {
  id?: number | null;
  name?: string;
  is_default?: boolean;
  title?: string;
  subtitle?: string;
  footer_note?: string;
  terms_lines?: string[];
  accent_color?: string;
  secondary_color?: string;
  logo_path?: string | null;
  logo_url?: string | null;
  signature_url?: string | null;
  signature_name?: string;
  signature_title?: string;
  validity_mode?: string;
}

export interface IdCardPayload {
  student: {
    id: number;
    sname: string;
    nid?: string | null;
    bloodgroup?: number | string | null;
    admission_date?: string | null;
    image?: string | null;
    students_courses?: {
      id: number;
      name: string;
      courseduration?: string | number | null;
      totalmoduls?: string | number | null;
    } | null;
    students_batchs?: {
      id: number;
      batchnum: string;
      startdate?: string | null;
      enddate?: string | null;
    } | null;
  };
  setting?: IdCardSetting | null;
  template?: StudentIdCardTemplate | null;
  available_templates?: TemplateOption[];
  blood_label: string;
  admission_date_formatted: string;
  validity_date: string;
  initials?: string;
  photo_exists?: boolean;
  verify_url?: string;
  qr_svg_data_uri?: string;
  assets?: {
    sign_img?: string | null;
  };
}

function getInitials(name?: string, fallback?: string): string {
  if (fallback && fallback.trim()) return fallback.trim();
  const parts = (name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function StudentIdCardPair({ data }: { data: IdCardPayload }) {
  const stu = data.student;
  const tpl = data.template;
  const setting: IdCardSetting = {
    site_name: data.setting?.site_name || "INNOVA Computers BD",
    site_logo: data.setting?.site_logo || null,
    site_phone: data.setting?.site_phone || "",
    site_address: data.setting?.site_address || "",
    email: data.setting?.email || "",
    website: data.setting?.website || "https://innovacomputersbd.com",
  };

  const accent = tpl?.accent_color || "#1e3a8a";
  const secondary = tpl?.secondary_color || "#0ea5e9";
  const cardTag = tpl?.title || "Student Identity Card";
  const termsHeading = tpl?.subtitle || "Terms & Conditions";
  const sigLabel = tpl?.signature_title || "Authorised Signature";
  const logoSrc = tpl?.logo_url || (setting.site_logo ? assetUrl(setting.site_logo) : "");
  const signSrc = tpl?.signature_url || data.assets?.sign_img || "";
  const footerHelpline =
    tpl?.footer_note || (setting.site_phone ? `Helpline: ${setting.site_phone}` : setting.site_name);

  const termsLines =
    tpl?.terms_lines && tpl.terms_lines.length > 0
      ? tpl.terms_lines
      : [
          `1. This ID card remains the property of ${setting.site_name} and is non-transferable. Carry it at all times inside the institute premises.`,
          `2. If found, please return this card to the institute office or contact our helpline immediately.`,
        ];

  const [photoBroken, setPhotoBroken] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);
  const [signBroken, setSignBroken] = useState(false);

  useEffect(() => {
    setPhotoBroken(false);
  }, [stu.image, data.photo_exists]);

  useEffect(() => {
    setLogoBroken(false);
  }, [logoSrc]);

  useEffect(() => {
    setSignBroken(false);
  }, [signSrc]);

  const showPhoto = Boolean(stu.image) && data.photo_exists !== false && !photoBroken;
  const initials = getInitials(stu.sname, data.initials);
  const courseDuration = stu.students_courses?.courseduration
    ? `${stu.students_courses.courseduration} Months`
    : "-";
  const websiteLabel = (setting.website || "innovacomputersbd.com").replace(/^https?:\/\//i, "");

  return (
    <div
      className="id-card-pair d-flex flex-wrap justify-content-center align-items-start gap-4"
      style={{ breakInside: "avoid", pageBreakInside: "avoid" }}
      data-template-id={tpl?.id ?? ""}
      data-accent-color={accent}
    >
      {/* FRONT CARD (CR80 vertical 252x402px) */}
      <div
        className="id-card-face shadow-sm position-relative bg-white"
        style={{
          width: 252,
          height: 402,
          border: "1.5px solid #cbd5e1",
          borderRadius: 12,
          overflow: "hidden",
          flexShrink: 0,
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
      >
        {/* Brand Header */}
        <div
          style={{
            background: accent,
            color: "#ffffff",
            textAlign: "center",
            padding: "10px 10px 12px 10px",
            borderBottom: `4px solid ${secondary}`,
          }}
        >
          {logoSrc && !logoBroken && (
            <div className="mb-1">
              <img
                src={logoSrc}
                alt={setting.site_name}
                style={{
                  height: 24,
                  maxWidth: 110,
                  objectFit: "contain",
                  background: "#ffffff",
                  padding: "2px 6px",
                  borderRadius: 4,
                }}
                onError={() => setLogoBroken(true)}
              />
            </div>
          )}
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.3px", lineHeight: 1.2 }}>
            {setting.site_name}
          </div>
          <div
            style={{
              fontSize: 8.5,
              textTransform: "uppercase",
              letterSpacing: "1px",
              color: "#e0f2fe",
              marginTop: 2,
            }}
          >
            {cardTag}
          </div>
        </div>

        {/* Circular Photo or Initials Fallback */}
        <div className="text-center" style={{ marginTop: 10 }}>
          {showPhoto ? (
            <img
              src={assetUrl(stu.image)}
              alt={stu.sname}
              className="rounded-circle"
              style={{
                width: 78,
                height: 78,
                objectFit: "cover",
                border: `3px solid ${secondary}`,
                background: "#f8fafc",
              }}
              onError={() => setPhotoBroken(true)}
            />
          ) : (
            <div
              className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold"
              style={{
                width: 78,
                height: 78,
                border: `3px solid ${secondary}`,
                background: "#f1f5f9",
                color: accent,
                fontSize: 24,
                letterSpacing: "0.5px",
              }}
              aria-label={`Initials ${initials}`}
            >
              {initials}
            </div>
          )}
        </div>

        {/* Name & Course */}
        <div className="text-center px-2" style={{ marginTop: 6 }}>
          <div
            style={{
              fontSize: 13.5,
              fontWeight: 800,
              color: "#0f172a",
              lineHeight: 1.2,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
            title={stu.sname}
          >
            {stu.sname}
          </div>
          <div
            style={{
              fontSize: 9.5,
              fontWeight: 700,
              color: accent,
              marginTop: 2,
              lineHeight: 1.2,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {stu.students_courses?.name || "-"}
          </div>
        </div>

        {/* Info Grid */}
        <div style={{ padding: "8px 16px 0 16px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {[
                ["ID No.", String(stu.id)],
                ["Batch", stu.students_batchs?.batchnum || "-"],
                ["Duration", courseDuration],
                ["Blood Group", data.blood_label || "-"],
                ["Enroll Date", data.admission_date_formatted || "-"],
                ["Valid Thru", data.validity_date || "-"],
              ].map(([label, val]) => (
                <tr key={label} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td
                    style={{
                      fontSize: 8.5,
                      fontWeight: 700,
                      color: "#475569",
                      textTransform: "uppercase",
                      padding: "2px 0",
                      width: 76,
                    }}
                  >
                    {label}
                  </td>
                  <td
                    style={{
                      fontSize: 8.5,
                      fontWeight: 700,
                      color: "#0f172a",
                      padding: "2px 0",
                    }}
                  >
                    : {val}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Signature */}
        <div style={{ position: "absolute", bottom: 26, left: 0, right: 0, textAlign: "center" }}>
          {signSrc && !signBroken ? (
            <img
              src={signSrc}
              alt={sigLabel}
              style={{ height: 20, margin: "0 auto 1px auto", display: "block", objectFit: "contain" }}
              onError={() => setSignBroken(true)}
            />
          ) : (
            <div style={{ height: 18 }} />
          )}
          <div
            style={{
              fontSize: 8,
              fontWeight: 700,
              color: "#334155",
              borderTop: "1px solid #334155",
              width: 118,
              margin: "0 auto",
              paddingTop: 2,
            }}
          >
            {sigLabel}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            background: accent,
            color: "#ffffff",
            fontSize: 8.5,
            fontWeight: 700,
            textAlign: "center",
            padding: "4px 8px",
          }}
        >
          {websiteLabel}
        </div>
      </div>

      {/* BACK CARD (CR80 vertical 252x402px) */}
      <div
        className="id-card-face shadow-sm position-relative bg-white"
        style={{
          width: 252,
          height: 402,
          border: "1.5px solid #cbd5e1",
          borderRadius: 12,
          overflow: "hidden",
          flexShrink: 0,
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
      >
        {/* Validity Header */}
        <div
          style={{
            background: "#0f172a",
            color: "#ffffff",
            textAlign: "center",
            padding: "10px 10px",
            borderBottom: `4px solid ${secondary}`,
          }}
        >
          <span
            style={{
              display: "inline-block",
              background: secondary,
              color: "#ffffff",
              fontSize: 9.2,
              fontWeight: 800,
              padding: "3px 12px",
              borderRadius: 999,
              textTransform: "uppercase",
              letterSpacing: "0.4px",
            }}
          >
            Valid Until: {data.validity_date || "-"}
          </span>
        </div>

        {/* Terms & Conditions */}
        <div style={{ padding: "8px 13px 4px 13px" }}>
          <div
            style={{
              color: accent,
              fontSize: 9,
              fontWeight: 800,
              textAlign: "center",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              marginBottom: 4,
            }}
          >
            {termsHeading}
          </div>
          {termsLines.slice(0, 4).map((line, idx) => (
            <p
              key={idx}
              style={{
                fontSize: 6.9,
                lineHeight: 1.32,
                color: "#334155",
                textAlign: "justify",
                marginBottom: idx === Math.min(termsLines.length, 4) - 1 ? 0 : 3,
              }}
            >
              {line}
            </p>
          ))}
        </div>

        {/* Institute Contact Block from Settings */}
        <div
          style={{
            margin: "5px 12px",
            padding: "7px 9px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            fontSize: 7.6,
            lineHeight: 1.4,
            color: "#1e293b",
          }}
        >
          <div style={{ fontWeight: 800, color: accent, fontSize: 8.6, marginBottom: 2 }}>
            {setting.site_name}
          </div>
          {setting.site_address && (
            <div>
              <strong>Address:</strong> {setting.site_address}
            </div>
          )}
          {setting.site_phone && (
            <div>
              <strong>Phone:</strong> {setting.site_phone}
            </div>
          )}
          {setting.email && (
            <div>
              <strong>Email:</strong> {setting.email}
            </div>
          )}
        </div>

        {/* Verification QR Code (/std/{id} verified live) */}
        <div className="text-center" style={{ marginTop: 6 }}>
          {data.qr_svg_data_uri ? (
            <>
              <img
                src={data.qr_svg_data_uri}
                alt={`Verify Student ${stu.id}`}
                style={{
                  width: 54,
                  height: 54,
                  border: "1px solid #cbd5e1",
                  padding: 3,
                  borderRadius: 4,
                  background: "#ffffff",
                }}
              />
              <div style={{ fontSize: 7, color: "#64748b", marginTop: 2 }}>
                Scan to verify • ID #{stu.id}
              </div>
            </>
          ) : (
            <div style={{ fontSize: 8, color: "#475569", paddingTop: 10 }}>
              <div className="fw-bold">ID #{stu.id}</div>
              <div>{websiteLabel}</div>
            </div>
          )}
        </div>

        {/* Helpline Footer from Settings */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            background: accent,
            color: "#ffffff",
            fontSize: 7.6,
            fontWeight: 700,
            textAlign: "center",
            padding: "4px 6px",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {footerHelpline}
        </div>
      </div>
    </div>
  );
}
