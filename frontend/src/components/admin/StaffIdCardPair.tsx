"use client";

import { useEffect, useState } from "react";
import { assetUrl } from "@/lib/api";
import type { TemplateOption } from "@/lib/templateHelpers";

export interface StaffIdCardSetting {
  site_name: string;
  site_logo?: string | null;
  site_phone?: string | null;
  site_address?: string | null;
  email?: string | null;
  website?: string | null;
}

export interface StaffIdCardTemplate {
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

export interface StaffIdCardPayload {
  staff: {
    id: number;
    stuffid?: string | null;
    name: string;
    designation?: string | null;
    department?: string | null;
    joiningdate?: string | null;
    phone?: string | null;
    email?: string | null;
    bloodgroup?: number | string | null;
    image?: string | null;
  };
  setting?: StaffIdCardSetting | null;
  template?: StaffIdCardTemplate | null;
  available_templates?: TemplateOption[];
  emp_code: string;
  blood_label: string;
  joining_date_formatted: string;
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

export default function StaffIdCardPair({ data }: { data: StaffIdCardPayload }) {
  const staff = data.staff;
  const tpl = data.template;
  const setting: StaffIdCardSetting = {
    site_name: data.setting?.site_name || "INNOVA Computers BD",
    site_logo: data.setting?.site_logo || null,
    site_phone: data.setting?.site_phone || "",
    site_address: data.setting?.site_address || "",
    email: data.setting?.email || "",
    website: data.setting?.website || "https://innovacomputersbd.com",
  };

  const accent = tpl?.accent_color || "#4262AC";
  const secondary = tpl?.secondary_color || "#F15F59";
  const termsHeading = tpl?.subtitle || "TERMS & CONDITIONS";
  const sigLabel = tpl?.signature_title || "Authorised Signature";
  const footerNote = tpl?.footer_note || "Emergency Call";
  const logoSrc = tpl?.logo_url || (setting.site_logo ? assetUrl(setting.site_logo) : "");
  const signSrc = tpl?.signature_url || data.assets?.sign_img || "";

  const termsLines =
    tpl?.terms_lines && tpl.terms_lines.length > 0
      ? tpl.terms_lines
      : [
          `Ownership: This ID Card is the property of ${setting.site_name} and must be returned upon leaving the company.`,
          `Personal Use Only: The ID Card is non-transferable and should only be used by you.`,
          `Card Care: Keep your ID Card secure; avoid bending, defacing, or exposing it to heat.`,
          `Reporting Issues: Report lost, stolen, or damaged cards to administration immediately.`,
          `Policy Updates: ${setting.site_name} may update these terms as needed.`,
        ];

  const [photoBroken, setPhotoBroken] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);
  const [signBroken, setSignBroken] = useState(false);

  useEffect(() => {
    setPhotoBroken(false);
  }, [staff.image, data.photo_exists]);

  useEffect(() => {
    setLogoBroken(false);
  }, [logoSrc]);

  useEffect(() => {
    setSignBroken(false);
  }, [signSrc]);

  const showPhoto = Boolean(staff.image) && data.photo_exists !== false && !photoBroken;
  const initials = getInitials(staff.name, data.initials);
  const websiteLabel = (setting.website || "innovacomputersbd.com").replace(/^https?:\/\//i, "");
  const emergencyPhone = setting.site_phone || "+880 1844 463 963";

  return (
    <div
      className="staff-id-card-pair d-flex flex-wrap justify-content-center align-items-start gap-4"
      style={{ breakInside: "avoid", pageBreakInside: "avoid" }}
      data-template-id={tpl?.id ?? ""}
      data-accent-color={accent}
    >
      {/* FRONT CARD (Live stuffcard CR80 vertical layout: 252x406px) */}
      <div
        className="id-card-face shadow-sm position-relative bg-white"
        style={{
          width: 252,
          height: 406,
          border: "1.5px solid #cbd5e1",
          borderRadius: 12,
          overflow: "hidden",
          flexShrink: 0,
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
      >
        {/* Geometric Header Banner (CSS/SVG replacing missing live a.png) */}
        <div
          style={{
            background: accent,
            padding: "9px 10px 10px 10px",
            textAlign: "center",
            position: "relative",
            borderBottom: `4px solid ${secondary}`,
          }}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 252 48"
            preserveAspectRatio="none"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.18, pointerEvents: "none" }}
          >
            <polygon points="0,0 110,0 70,48 0,48" fill="#ffffff" />
            <polygon points="210,0 252,0 252,48 180,48" fill={secondary} />
          </svg>
          <div style={{ position: "relative", zIndex: 1 }}>
            {logoSrc && !logoBroken ? (
              <img
                src={logoSrc}
                alt={setting.site_name}
                style={{
                  height: 22,
                  maxWidth: 112,
                  objectFit: "contain",
                  background: "#ffffff",
                  padding: "2px 6px",
                  borderRadius: 4,
                  display: "inline-block",
                }}
                onError={() => setLogoBroken(true)}
              />
            ) : (
              <div style={{ fontSize: 11.5, fontWeight: 800, color: "#ffffff", letterSpacing: "0.4px" }}>
                {setting.site_name}
              </div>
            )}
          </div>
        </div>

        {/* Circular Staff Photo or Initials Fallback */}
        <div className="text-center" style={{ marginTop: 12 }}>
          {showPhoto ? (
            <img
              src={assetUrl(staff.image)}
              alt={staff.name}
              className="rounded-circle"
              style={{
                width: 82,
                height: 82,
                objectFit: "cover",
                border: `3px solid ${accent}`,
                background: "#f8fafc",
              }}
              onError={() => setPhotoBroken(true)}
            />
          ) : (
            <div
              className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold"
              style={{
                width: 82,
                height: 82,
                border: `3px solid ${accent}`,
                background: "#eef2ff",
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

        {/* Name, Designation & Coral Divider */}
        <div className="text-center px-3" style={{ marginTop: 8 }}>
          <div
            style={{
              fontSize: 15,
              fontWeight: 800,
              color: accent,
              lineHeight: 1.2,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
            title={staff.name}
          >
            {staff.name}
          </div>
          <div
            style={{
              fontSize: 9.5,
              fontWeight: 800,
              color: "#111827",
              textTransform: "uppercase",
              letterSpacing: "0.4px",
              marginTop: 3,
            }}
          >
            {staff.designation || "STAFF"}
          </div>
          <div
            style={{
              width: 66,
              height: 2.5,
              background: secondary,
              borderRadius: 2,
              margin: "6px auto 0 auto",
            }}
          />
        </div>

        {/* Live-parity Staff Info Table */}
        <div style={{ padding: "10px 18px 0 18px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {[
                ["ID NO.", data.emp_code || `ICBDEP-${staff.id}`],
                ["JOINING DATE", data.joining_date_formatted || "-"],
                ["PHONE", staff.phone || "-"],
                ["BLOOD GROUP", (data.blood_label || "-").toUpperCase()],
              ].map(([label, val]) => (
                <tr key={label}>
                  <td
                    style={{
                      fontSize: 8.5,
                      fontWeight: 800,
                      color: accent,
                      textTransform: "uppercase",
                      padding: "2.5px 0",
                      width: 88,
                    }}
                  >
                    {label}
                  </td>
                  <td
                    style={{
                      fontSize: 8.5,
                      fontWeight: 700,
                      color: "#0f172a",
                      padding: "2.5px 0",
                    }}
                  >
                    : {val}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Verification QR Code (/emp/{stuffid}) */}
        <div className="text-center" style={{ marginTop: 10 }}>
          {data.qr_svg_data_uri ? (
            <img
              src={data.qr_svg_data_uri}
              alt={`Verify ${data.emp_code}`}
              style={{
                width: 54,
                height: 54,
                border: "1px solid #cbd5e1",
                padding: 2,
                borderRadius: 4,
                background: "#ffffff",
              }}
            />
          ) : (
            <div style={{ fontSize: 8, color: "#475569", paddingTop: 12 }}>{data.emp_code}</div>
          )}
        </div>

        {/* Front Footer */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            background: accent,
            borderTop: `3px solid ${secondary}`,
            color: "#ffffff",
            fontSize: 8.2,
            fontWeight: 700,
            textAlign: "center",
            padding: "5px 8px",
          }}
        >
          www.{websiteLabel.replace(/^www\./i, "")}
        </div>
      </div>

      {/* BACK CARD (Live stuffcard CR80 vertical layout: 252x406px) */}
      <div
        className="id-card-face shadow-sm position-relative bg-white"
        style={{
          width: 252,
          height: 406,
          border: "1.5px solid #cbd5e1",
          borderRadius: 12,
          overflow: "hidden",
          flexShrink: 0,
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
      >
        {/* Top Terms Header (CSS/SVG replacing missing live b.png) */}
        <div
          style={{
            background: accent,
            color: "#ffffff",
            textAlign: "center",
            padding: "10px 8px",
            fontSize: 10,
            fontWeight: 800,
            letterSpacing: "0.9px",
            textTransform: "uppercase",
            borderBottom: `4px solid ${secondary}`,
          }}
        >
          {termsHeading}
        </div>

        {/* 5 Numbered Terms with Alternating Accent/Secondary Circle Badges */}
        <div style={{ padding: "10px 12px 4px 12px" }}>
          {termsLines.slice(0, 5).map((line, idx) => {
            const badgeColor = idx % 2 === 0 ? accent : secondary;
            return (
              <div key={idx} className="d-flex align-items-start gap-2" style={{ marginBottom: 6 }}>
                <span
                  className="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0 text-white fw-bold"
                  style={{
                    width: 15,
                    height: 15,
                    fontSize: 8.2,
                    background: badgeColor,
                    marginTop: 1,
                  }}
                >
                  {idx + 1}
                </span>
                <p
                  style={{
                    fontSize: 7.1,
                    lineHeight: 1.32,
                    color: "#1e293b",
                    margin: 0,
                    textAlign: "left",
                  }}
                >
                  {line}
                </p>
              </div>
            );
          })}
        </div>

        {/* Dynamic Validity Line (computed from template rule, never hardcoded 31/12/2025) */}
        <div
          className="text-center fw-bold"
          style={{
            marginTop: 8,
            fontSize: 10,
            letterSpacing: "0.4px",
            textTransform: "uppercase",
            color: "#0f172a",
          }}
        >
          <span style={{ color: secondary }}>VALIDITY</span> : {data.validity_date || "-"}
        </div>

        {/* Authorised Signature */}
        <div style={{ position: "absolute", bottom: 38, left: 0, right: 0, textAlign: "center" }}>
          {signSrc && !signBroken ? (
            <img
              src={signSrc}
              alt={sigLabel}
              style={{ height: 24, maxWidth: 110, objectFit: "contain", margin: "0 auto 2px auto", display: "block" }}
              onError={() => setSignBroken(true)}
            />
          ) : (
            <div style={{ height: 22 }} />
          )}
          <div
            style={{
              fontSize: 8.2,
              fontWeight: 700,
              color: "#334155",
              borderTop: "1px solid #334155",
              width: 124,
              margin: "0 auto",
              paddingTop: 2,
            }}
          >
            {sigLabel}
          </div>
        </div>

        {/* Emergency Call Footer from Settings */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            background: accent,
            borderTop: `3px solid ${secondary}`,
            color: "#ffffff",
            fontSize: 7.2,
            fontWeight: 700,
            textAlign: "center",
            padding: "5px 6px",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {footerNote}: {emergencyPhone}
        </div>
      </div>
    </div>
  );
}
