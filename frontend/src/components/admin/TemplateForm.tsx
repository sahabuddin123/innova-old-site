"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { ApiError, apiFetch, assetUrl } from "@/lib/api";
import {
  DocumentTemplateRow,
  PLACEHOLDERS_BY_TYPE,
  TEMPLATE_TYPE_META,
  TemplateType,
  ValidityMode,
  interpolatePreview,
} from "@/lib/templateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface TemplateFormProps {
  mode: "create" | "edit";
  templateId?: string;
}

const DEFAULT_PRESETS: Record<TemplateType, Partial<DocumentTemplateRow>> = {
  student_certificate: {
    title: "COMPUTER COURSE COMPLETE\nCERTIFICATION",
    subtitle: "This is to acknowledge that",
    body: "This certification is issued in recognition of the successful completion of the course, training, and examination necessary to perform the duties of a {course}.",
    hours_line: "CLASSROOM: {theory_hours} HOURS, PRACTICAL: {practical_hours} HOURS, INTERNSHIP: {intern_hours} HOURS.",
    footer_note: "We wish you all the best for your future.",
    terms_text: "",
    accent_color: "#1e3a8a",
    secondary_color: "#e11d48",
    signature_name: "Sahab Uddin",
    signature_title: "Executive Director",
    validity_mode: "course_duration",
    validity_months: null,
    background_style: "innova_live",
  },
  staff_certificate: {
    title: "CERTIFICATE OF APPRECIATION\n& SERVICE",
    subtitle: "This is to proudly certify that",
    body: "has served diligently as {designation} (Employee ID: {id_no}) at {institute_name} since {joining_date}, demonstrating outstanding professionalism, dedication, and commitment to excellence.",
    hours_line: "EMPLOYEE ID: {id_no} | DESIGNATION: {designation} | JOINED: {joining_date}",
    footer_note: "We wish you continued success in all future endeavors.",
    terms_text: "",
    accent_color: "#1e3a8a",
    secondary_color: "#0ea5e9",
    signature_name: "Sahab Uddin",
    signature_title: "Executive Director",
    validity_mode: "months",
    validity_months: 12,
    background_style: "innova_live",
  },
  student_id_card: {
    title: "Student Identity Card",
    subtitle: "Terms & Conditions",
    body: "",
    hours_line: "",
    footer_note: "Helpline: {phone}",
    terms_text: [
      "1. This card is the property of {institute_name} and must be returned upon request or course completion.",
      "2. This ID card is non-transferable and valid only for the named student.",
      "3. Keep this card safe. If found, please return it to the institute office below.",
    ].join("\n"),
    accent_color: "#1e3a8a",
    secondary_color: "#0ea5e9",
    signature_name: "Sahab Uddin",
    signature_title: "Authorized Signature",
    validity_mode: "course_duration",
    validity_months: null,
    background_style: "cr80_student",
  },
  staff_id_card: {
    title: "Staff Identity Card",
    subtitle: "TERMS & CONDITIONS",
    body: "",
    hours_line: "",
    footer_note: "Emergency Call",
    terms_text: [
      "Ownership: This ID Card is the property of {institute_name} and must be returned upon leaving the company.",
      "Personal Use Only: The ID Card is non-transferable and should only be used by you.",
      "Card Care: Keep your ID Card secure; avoid bending, defacing, or exposing it to heat.",
      "Reporting Issues: Report lost, stolen, or damaged cards to administration immediately.",
      "Policy Updates: {institute_name} may update these terms as needed.",
    ].join("\n"),
    accent_color: "#4262AC",
    secondary_color: "#F15F59",
    signature_name: "Sahab Uddin",
    signature_title: "Authorised Signature",
    validity_mode: "months",
    validity_months: 12,
    background_style: "cr80_staff_live",
  },
};

export default function TemplateForm({ mode, templateId }: TemplateFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [activeField, setActiveField] = useState<"title" | "subtitle" | "body" | "hours_line" | "footer_note" | "terms_text">("body");

  const [name, setName] = useState("");
  const [type, setType] = useState<TemplateType>("student_certificate");
  const [isDefault, setIsDefault] = useState(false);
  const [status, setStatus] = useState(true);
  const [title, setTitle] = useState(DEFAULT_PRESETS.student_certificate.title || "");
  const [subtitle, setSubtitle] = useState(DEFAULT_PRESETS.student_certificate.subtitle || "");
  const [body, setBody] = useState(DEFAULT_PRESETS.student_certificate.body || "");
  const [hoursLine, setHoursLine] = useState(DEFAULT_PRESETS.student_certificate.hours_line || "");
  const [footerNote, setFooterNote] = useState(DEFAULT_PRESETS.student_certificate.footer_note || "");
  const [termsText, setTermsText] = useState("");
  const [accentColor, setAccentColor] = useState("#1e3a8a");
  const [secondaryColor, setSecondaryColor] = useState("#e11d48");
  const [signatureName, setSignatureName] = useState("Sahab Uddin");
  const [signatureTitle, setSignatureTitle] = useState("Executive Director");
  const [validityMode, setValidityMode] = useState<ValidityMode>("course_duration");
  const [validityMonths, setValidityMonths] = useState("12");
  const [validityFixedDate, setValidityFixedDate] = useState("");
  const [backgroundStyle, setBackgroundStyle] = useState("innova_live");

  const [existingLogoPath, setExistingLogoPath] = useState<string | null>(null);
  const [existingSigPath, setExistingSigPath] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [sigFile, setSigFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>("");
  const [sigPreview, setSigPreview] = useState<string>("");
  const [clearLogo, setClearLogo] = useState(false);
  const [clearSig, setClearSig] = useState(false);

  useEffect(() => {
    if (mode !== "edit" || !templateId) return;
    let active = true;
    setLoading(true);
    apiFetch<DocumentTemplateRow>(`/admin/templates/${templateId}`, { authRole: "admin" })
      .then((res) => {
        if (!active || !res.data) return;
        const t = res.data;
        setName(t.name || "");
        setType(t.type);
        setIsDefault(Boolean(t.is_default));
        setStatus(Boolean(t.status));
        setTitle(t.title || "");
        setSubtitle(t.subtitle || "");
        setBody(t.body || "");
        setHoursLine(t.hours_line || "");
        setFooterNote(t.footer_note || "");
        setTermsText(t.terms_text || "");
        setAccentColor(t.accent_color || "#1e3a8a");
        setSecondaryColor(t.secondary_color || "#0ea5e9");
        setSignatureName(t.signature_name || "");
        setSignatureTitle(t.signature_title || "");
        setValidityMode((t.validity_mode as ValidityMode) || "months");
        setValidityMonths(String(t.validity_months || 12));
        setValidityFixedDate(t.validity_fixed_date ? String(t.validity_fixed_date).slice(0, 10) : "");
        setBackgroundStyle(t.background_style || "default");
        setExistingLogoPath(t.logo_path || null);
        setExistingSigPath(t.signature_image || null);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load template.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, templateId]);

  function handleTypeSwitch(nextType: TemplateType) {
    setType(nextType);
    if (mode === "create") {
      const preset = DEFAULT_PRESETS[nextType];
      setTitle(preset.title || "");
      setSubtitle(preset.subtitle || "");
      setBody(preset.body || "");
      setHoursLine(preset.hours_line || "");
      setFooterNote(preset.footer_note || "");
      setTermsText(preset.terms_text || "");
      setAccentColor(preset.accent_color || "#1e3a8a");
      setSecondaryColor(preset.secondary_color || "#0ea5e9");
      setSignatureName(preset.signature_name || "Sahab Uddin");
      setSignatureTitle(preset.signature_title || "Executive Director");
      setValidityMode((preset.validity_mode as ValidityMode) || "months");
      setValidityMonths(String(preset.validity_months || 12));
      setBackgroundStyle(preset.background_style || "default");
      setActiveField(TEMPLATE_TYPE_META[nextType].isIdCard ? "terms_text" : "body");
    }
  }

  function insertPlaceholder(token: string) {
    const append = (prev: string) => (prev ? `${prev} ${token}` : token);
    if (activeField === "title") setTitle(append);
    else if (activeField === "subtitle") setSubtitle(append);
    else if (activeField === "hours_line") setHoursLine(append);
    else if (activeField === "footer_note") setFooterNote(append);
    else if (activeField === "terms_text") setTermsText(append);
    else setBody(append);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>, kind: "logo" | "sig") {
    const f = e.target.files?.[0] || null;
    if (!f) return;
    const url = URL.createObjectURL(f);
    if (kind === "logo") {
      setLogoFile(f);
      setLogoPreview(url);
      setClearLogo(false);
    } else {
      setSigFile(f);
      setSigPreview(url);
      setClearSig(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFieldErrors({});

    if (!name.trim()) {
      setFieldErrors({ name: ["Template name is required."] });
      setError("Please enter a template name.");
      return;
    }
    if (validityMode === "fixed_date" && !validityFixedDate) {
      setFieldErrors({ validity_fixed_date: ["Fixed date is required when Validity Rule is Fixed Date."] });
      setError("Please select a fixed validity date.");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("name", name.trim());
      fd.append("type", type);
      fd.append("is_default", isDefault ? "1" : "0");
      fd.append("status", status ? "1" : "0");
      fd.append("title", title);
      fd.append("subtitle", subtitle);
      fd.append("body", body);
      fd.append("hours_line", hoursLine);
      fd.append("footer_note", footerNote);
      fd.append("terms_text", termsText);
      fd.append("accent_color", accentColor);
      fd.append("secondary_color", secondaryColor);
      fd.append("signature_name", signatureName);
      fd.append("signature_title", signatureTitle);
      fd.append("validity_mode", validityMode);
      if (validityMode === "months") {
        fd.append("validity_months", validityMonths || "12");
      }
      if (validityMode === "fixed_date" && validityFixedDate) {
        fd.append("validity_fixed_date", validityFixedDate);
      }
      fd.append("background_style", backgroundStyle);
      if (logoFile) fd.append("logo_file", logoFile);
      if (sigFile) fd.append("signature_file", sigFile);
      if (clearLogo) fd.append("clear_logo", "1");
      if (clearSig) fd.append("clear_signature", "1");

      if (mode === "edit" && templateId) {
        await apiFetch(`/admin/templates/${templateId}`, {
          method: "POST",
          authRole: "admin",
          body: fd,
        });
        router.push("/admin/templates");
      } else {
        await apiFetch("/admin/templates", {
          method: "POST",
          authRole: "admin",
          body: fd,
        });
        router.push("/admin/templates");
      }
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setFieldErrors(err.errors);
      }
      setError(err instanceof Error ? err.message : "Failed to save template.");
    } finally {
      setSaving(false);
    }
  }

  const meta = TEMPLATE_TYPE_META[type];
  const placeholders = PLACEHOLDERS_BY_TYPE[type];
  const shownLogo = logoPreview || (!clearLogo && existingLogoPath ? assetUrl(existingLogoPath) : "");
  const shownSig = sigPreview || (!clearSig && existingSigPath ? assetUrl(existingSigPath) : "");

  const previewTitleLines = interpolatePreview(title).split(/\r?\n/);
  const previewTerms = interpolatePreview(termsText)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <AdminShell activeKey="templates">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="layout" className="me-2" />
          {mode === "edit" ? "Edit Document Template" : "Create Document Template"}
        </h1>
        <Link href="/admin/templates" className="btn btn-outline-secondary btn-sm">
          ← Back to Templates
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="tile p-5 text-center text-muted">Loading template...</div>
      ) : (
        <div className="row g-4">
          {/* Left Form Column */}
          <div className="col-lg-7">
            <div className="tile">
              <form onSubmit={handleSubmit} noValidate>
                <div className="row g-3 mb-3">
                  <div className="col-md-7">
                    <label className="form-label fw-semibold" htmlFor="tpl-name">
                      Template Name <span className="text-danger">*</span>
                    </label>
                    <input
                      id="tpl-name"
                      type="text"
                      className={`form-control ${fieldErrors.name ? "is-invalid" : ""}`}
                      placeholder="e.g. Emerald Student ID Card"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                    {fieldErrors.name && <div className="invalid-feedback">{fieldErrors.name[0]}</div>}
                  </div>
                  <div className="col-md-5">
                    <label className="form-label fw-semibold" htmlFor="tpl-type">
                      Document Type <span className="text-danger">*</span>
                    </label>
                    <select
                      id="tpl-type"
                      className="form-select"
                      value={type}
                      disabled={mode === "edit" && isDefault}
                      onChange={(e) => handleTypeSwitch(e.target.value as TemplateType)}
                    >
                      <option value="student_certificate">Student Certificate</option>
                      <option value="staff_certificate">Staff Certificate</option>
                      <option value="student_id_card">Student ID Card</option>
                      <option value="staff_id_card">Staff ID Card</option>
                    </select>
                  </div>
                </div>

                <div className="d-flex flex-wrap gap-4 mb-3 p-2 px-3 bg-light border rounded">
                  <div className="form-check form-switch">
                    <input
                      id="tpl-default"
                      type="checkbox"
                      className="form-check-input"
                      checked={isDefault}
                      onChange={(e) => {
                        setIsDefault(e.target.checked);
                        if (e.target.checked) setStatus(true);
                      }}
                    />
                    <label className="form-check-label fw-semibold" htmlFor="tpl-default">
                      Default template for {meta.label}
                    </label>
                  </div>
                  <div className="form-check form-switch">
                    <input
                      id="tpl-status"
                      type="checkbox"
                      className="form-check-input"
                      checked={status}
                      disabled={isDefault}
                      onChange={(e) => setStatus(e.target.checked)}
                    />
                    <label className="form-check-label fw-semibold" htmlFor="tpl-status">
                      Active
                    </label>
                  </div>
                </div>

                {/* Clickable Placeholder Chips */}
                <div className="mb-3 p-2 px-3 bg-primary bg-opacity-10 border border-primary-subtle rounded">
                  <div className="small fw-semibold text-primary mb-1">
                    Click a placeholder to append into active text field ({activeField.replace("_", " ")}):
                  </div>
                  <div className="d-flex flex-wrap gap-1">
                    {placeholders.map((ph) => (
                      <button
                        key={ph}
                        type="button"
                        className="btn btn-sm btn-outline-primary py-0 px-2"
                        style={{ fontSize: 12, textTransform: "none" }}
                        onClick={() => insertPlaceholder(ph)}
                      >
                        {ph}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Title & Subtitle */}
                <div className="row g-3 mb-3">
                  <div className="col-md-7">
                    <label className="form-label fw-semibold" htmlFor="tpl-title">
                      {meta.isCertificate ? "Certificate Title (use newline for 2 lines)" : "Card Header Title / Tag"}
                    </label>
                    <textarea
                      id="tpl-title"
                      rows={2}
                      className="form-control"
                      value={title}
                      onFocus={() => setActiveField("title")}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <div className="col-md-5">
                    <label className="form-label fw-semibold" htmlFor="tpl-subtitle">
                      {meta.isCertificate ? "Acknowledgment Line" : "Back Terms Heading"}
                    </label>
                    <input
                      id="tpl-subtitle"
                      type="text"
                      className="form-control"
                      value={subtitle}
                      onFocus={() => setActiveField("subtitle")}
                      onChange={(e) => setSubtitle(e.target.value)}
                    />
                  </div>
                </div>

                {/* Certificate-specific Body & Hours OR ID Card Terms */}
                {meta.isCertificate ? (
                  <>
                    <div className="mb-3">
                      <label className="form-label fw-semibold" htmlFor="tpl-body">
                        Certificate Body Text (placeholders supported)
                      </label>
                      <textarea
                        id="tpl-body"
                        rows={3}
                        className="form-control"
                        value={body}
                        onFocus={() => setActiveField("body")}
                        onChange={(e) => setBody(e.target.value)}
                      />
                    </div>
                    <div className="row g-3 mb-3">
                      <div className="col-md-7">
                        <label className="form-label fw-semibold" htmlFor="tpl-hours">
                          Hours / Summary Line
                        </label>
                        <input
                          id="tpl-hours"
                          type="text"
                          className="form-control"
                          value={hoursLine}
                          onFocus={() => setActiveField("hours_line")}
                          onChange={(e) => setHoursLine(e.target.value)}
                        />
                      </div>
                      <div className="col-md-5">
                        <label className="form-label fw-semibold" htmlFor="tpl-footer-note">
                          Closing Wish Line
                        </label>
                        <input
                          id="tpl-footer-note"
                          type="text"
                          className="form-control"
                          value={footerNote}
                          onFocus={() => setActiveField("footer_note")}
                          onChange={(e) => setFooterNote(e.target.value)}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mb-3">
                      <label className="form-label fw-semibold" htmlFor="tpl-terms">
                        ID Card Terms &amp; Conditions (one bullet/line per paragraph; use {"{institute_name}"})
                      </label>
                      <textarea
                        id="tpl-terms"
                        rows={5}
                        className="form-control"
                        value={termsText}
                        onFocus={() => setActiveField("terms_text")}
                        onChange={(e) => setTermsText(e.target.value)}
                      />
                    </div>
                    <div className="mb-3">
                      <label className="form-label fw-semibold" htmlFor="tpl-footer-note">
                        Footer Label (e.g. Helpline / Emergency Call)
                      </label>
                      <input
                        id="tpl-footer-note"
                        type="text"
                        className="form-control"
                        value={footerNote}
                        onFocus={() => setActiveField("footer_note")}
                        onChange={(e) => setFooterNote(e.target.value)}
                      />
                    </div>
                  </>
                )}

                {/* Colors & Signature Text */}
                <div className="row g-3 mb-3">
                  <div className="col-md-3">
                    <label className="form-label fw-semibold" htmlFor="tpl-accent">
                      Accent Color
                    </label>
                    <div className="input-group input-group-sm">
                      <input
                        id="tpl-accent-picker"
                        type="color"
                        className="form-control form-control-color"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                      />
                      <input
                        id="tpl-accent"
                        type="text"
                        className="form-control"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label fw-semibold" htmlFor="tpl-secondary">
                      Secondary Color
                    </label>
                    <div className="input-group input-group-sm">
                      <input
                        id="tpl-secondary-picker"
                        type="color"
                        className="form-control form-control-color"
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                      />
                      <input
                        id="tpl-secondary"
                        type="text"
                        className="form-control"
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label fw-semibold" htmlFor="tpl-sig-name">
                      Signature Name
                    </label>
                    <input
                      id="tpl-sig-name"
                      type="text"
                      className="form-control form-control-sm"
                      value={signatureName}
                      onChange={(e) => setSignatureName(e.target.value)}
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label fw-semibold" htmlFor="tpl-sig-title">
                      Signature Title
                    </label>
                    <input
                      id="tpl-sig-title"
                      type="text"
                      className="form-control form-control-sm"
                      value={signatureTitle}
                      onChange={(e) => setSignatureTitle(e.target.value)}
                    />
                  </div>
                </div>

                {/* Validity Rule */}
                <div className="row g-3 mb-3 p-2 px-3 bg-light border rounded">
                  <div className="col-md-5">
                    <label className="form-label fw-semibold small" htmlFor="tpl-val-mode">
                      Validity Rule
                    </label>
                    <select
                      id="tpl-val-mode"
                      className="form-select form-select-sm"
                      value={validityMode}
                      onChange={(e) => setValidityMode(e.target.value as ValidityMode)}
                    >
                      <option value="course_duration">Course Duration (or batch end)</option>
                      <option value="months">+N Months from issue date</option>
                      <option value="fixed_date">Fixed Expiry Date</option>
                    </select>
                  </div>
                  {validityMode === "months" && (
                    <div className="col-md-4">
                      <label className="form-label fw-semibold small" htmlFor="tpl-val-months">
                        Valid For (Months)
                      </label>
                      <input
                        id="tpl-val-months"
                        type="number"
                        min={1}
                        max={240}
                        className="form-control form-control-sm"
                        value={validityMonths}
                        onChange={(e) => setValidityMonths(e.target.value)}
                      />
                    </div>
                  )}
                  {validityMode === "fixed_date" && (
                    <div className="col-md-4">
                      <label className="form-label fw-semibold small" htmlFor="tpl-val-fixed">
                        Fixed Date <span className="text-danger">*</span>
                      </label>
                      <input
                        id="tpl-val-fixed"
                        type="date"
                        className={`form-control form-control-sm ${fieldErrors.validity_fixed_date ? "is-invalid" : ""}`}
                        value={validityFixedDate}
                        onChange={(e) => setValidityFixedDate(e.target.value)}
                      />
                      {fieldErrors.validity_fixed_date && (
                        <div className="invalid-feedback">{fieldErrors.validity_fixed_date[0]}</div>
                      )}
                    </div>
                  )}
                </div>

                {/* Logo Override & Signature Image Upload */}
                <div className="row g-3 mb-4">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold small" htmlFor="tpl-logo-file">
                      Logo Override (JPG/PNG/WebP, max 5 MB — blank uses Settings logo)
                    </label>
                    <input
                      id="tpl-logo-file"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.gif"
                      className={`form-control form-control-sm ${fieldErrors.logo_file ? "is-invalid" : ""}`}
                      onChange={(e) => handleFileChange(e, "logo")}
                    />
                    {fieldErrors.logo_file && <div className="invalid-feedback d-block">{fieldErrors.logo_file[0]}</div>}
                    {shownLogo && (
                      <div className="mt-2 d-flex align-items-center gap-2">
                        <img src={shownLogo} alt="Logo preview" style={{ height: 36, maxWidth: 120, objectFit: "contain" }} className="border rounded p-1 bg-white" />
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger py-0"
                          onClick={() => {
                            setLogoFile(null);
                            setLogoPreview("");
                            setClearLogo(true);
                          }}
                        >
                          Revert to default
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold small" htmlFor="tpl-sig-file">
                      Signature Image Upload (JPG/PNG/WebP, max 5 MB)
                    </label>
                    <input
                      id="tpl-sig-file"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.gif"
                      className={`form-control form-control-sm ${fieldErrors.signature_file ? "is-invalid" : ""}`}
                      onChange={(e) => handleFileChange(e, "sig")}
                    />
                    {fieldErrors.signature_file && (
                      <div className="invalid-feedback d-block">{fieldErrors.signature_file[0]}</div>
                    )}
                    {shownSig && (
                      <div className="mt-2 d-flex align-items-center gap-2">
                        <img src={shownSig} alt="Signature preview" style={{ height: 34, maxWidth: 120, objectFit: "contain" }} className="border rounded p-1 bg-white" />
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger py-0"
                          onClick={() => {
                            setSigFile(null);
                            setSigPreview("");
                            setClearSig(true);
                          }}
                        >
                          Revert to default
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="d-flex gap-2">
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? "Saving..." : mode === "edit" ? "Update Template" : "Create Template"}
                  </button>
                  <Link href="/admin/templates" className="btn btn-secondary">
                    Cancel
                  </Link>
                </div>
              </form>
            </div>
          </div>

          {/* Right Live Preview Column */}
          <div className="col-lg-5">
            <div className="tile sticky-top" style={{ top: 20 }}>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="h6 fw-bold mb-0">
                  <FaIcon name="eye" className="me-1 text-primary" /> Live Preview (Sample Data)
                </h2>
                <span className={`badge ${meta.badgeClass}`}>{meta.label}</span>
              </div>

              {meta.isCertificate ? (
                <div
                  className="border rounded p-4 position-relative overflow-hidden bg-light"
                  style={{ borderTop: `6px solid ${accentColor}`, borderBottom: `6px solid ${secondaryColor}` }}
                >
                  <div className="d-flex justify-content-between align-items-start mb-3">
                    <div>
                      {shownLogo ? (
                        <img src={shownLogo} alt="Logo" style={{ height: 32, objectFit: "contain" }} />
                      ) : (
                        <span className="fw-bold small" style={{ color: accentColor }}>
                          INNOVA COMPUTERS BD
                        </span>
                      )}
                      <div className="fw-bold text-uppercase mt-2" style={{ fontSize: 15, color: accentColor, lineHeight: 1.2 }}>
                        {previewTitleLines.map((ln, idx) => (
                          <div key={idx}>{ln}</div>
                        ))}
                      </div>
                    </div>
                    <div className="border bg-white p-1 small text-muted" style={{ fontSize: 9 }}>
                      QR CODE
                    </div>
                  </div>

                  <div className="small text-muted">{interpolatePreview(subtitle)}</div>
                  <div className="fs-4 fw-bold border-bottom border-dark pb-1 mb-2">
                    {type === "staff_certificate" ? "Sahab Uddin" : "Md Akbar Hossain"}
                  </div>
                  <p className="small mb-2" style={{ fontSize: 12 }}>
                    {interpolatePreview(body)}
                  </p>
                  {footerNote && (
                    <div className="fw-semibold small mb-2" style={{ fontSize: 11 }}>
                      {interpolatePreview(footerNote)}
                    </div>
                  )}
                  {hoursLine && (
                    <div className="border-bottom border-dark pb-1 mb-3" style={{ fontSize: 10 }}>
                      {interpolatePreview(hoursLine)}
                    </div>
                  )}
                  <div className="d-flex justify-content-between align-items-end pt-2" style={{ fontSize: 10 }}>
                    <div>
                      {shownSig && <img src={shownSig} alt="Sig" style={{ height: 18, display: "block" }} />}
                      <div className="fw-bold text-uppercase">{signatureName || "Sahab Uddin"}</div>
                      <div className="border-top border-dark pt-1">{signatureTitle || "Executive Director"}</div>
                    </div>
                    <div className="text-center">
                      <div className="fw-bold">2026-12-19</div>
                      <div className="border-top border-dark pt-1">DATE OF ISSUE</div>
                    </div>
                    <div className="text-center">
                      <div className="fw-bold">{type === "staff_certificate" ? "ICBD-STF-0001" : "ICBD0013"}</div>
                      <div className="border-top border-dark pt-1">CERTIFICATE ID</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="d-flex flex-wrap justify-content-center gap-3">
                  {/* Mini CR80 Front Preview */}
                  <div className="border rounded-3 overflow-hidden bg-white shadow-sm" style={{ width: 210 }}>
                    <div
                      className="text-white text-center py-2 px-2"
                      style={{ background: accentColor, borderBottom: `4px solid ${secondaryColor}` }}
                    >
                      {shownLogo ? (
                        <img src={shownLogo} alt="Logo" style={{ height: 18, background: "#fff", padding: 2, borderRadius: 3 }} />
                      ) : (
                        <div className="fw-bold" style={{ fontSize: 11 }}>INNOVA Computers BD</div>
                      )}
                      <div style={{ fontSize: 8, opacity: 0.9, textTransform: "uppercase" }}>
                        {interpolatePreview(title) || meta.label}
                      </div>
                    </div>
                    <div className="text-center p-2">
                      <div
                        className="rounded-circle mx-auto d-flex align-items-center justify-content-center fw-bold mb-1"
                        style={{
                          width: 52,
                          height: 52,
                          background: "#e2e8f0",
                          color: accentColor,
                          border: `2px solid ${secondaryColor}`,
                        }}
                      >
                        SU
                      </div>
                      <div className="fw-bold" style={{ fontSize: 12, color: accentColor }}>
                        {type === "staff_id_card" ? "Sahab Uddin" : "Md Akbar Hossain"}
                      </div>
                      <div className="small text-muted" style={{ fontSize: 9 }}>
                        {type === "staff_id_card" ? "EXECUTIVE DIRECTOR" : "Microsoft Office Management"}
                      </div>
                      <div className="mx-auto my-1" style={{ width: 44, height: 2, background: secondaryColor }} />
                      <div className="text-start mt-2" style={{ fontSize: 9 }}>
                        <div><strong>ID:</strong> {type === "staff_id_card" ? "ICBDEP-2001" : "#1011"}</div>
                        <div><strong>Blood:</strong> B(+ve)</div>
                        <div><strong>Valid:</strong> {validityMode === "fixed_date" && validityFixedDate ? validityFixedDate : "19/12/2027"}</div>
                      </div>
                    </div>
                    <div className="text-white text-center py-1" style={{ background: accentColor, fontSize: 8 }}>
                      www.innovacomputersbd.com
                    </div>
                  </div>

                  {/* Mini CR80 Back Preview */}
                  <div className="border rounded-3 overflow-hidden bg-white shadow-sm d-flex flex-column" style={{ width: 210 }}>
                    <div
                      className="text-white text-center py-2 px-2 fw-bold"
                      style={{ background: accentColor, borderBottom: `4px solid ${secondaryColor}`, fontSize: 9 }}
                    >
                      {interpolatePreview(subtitle) || "TERMS & CONDITIONS"}
                    </div>
                    <div className="p-2 flex-grow-1" style={{ fontSize: 8.5 }}>
                      {previewTerms.slice(0, 5).map((ln, idx) => (
                        <div key={idx} className="d-flex gap-1 mb-1 align-items-start">
                          <span
                            className="rounded-circle text-white d-inline-flex align-items-center justify-content-center flex-shrink-0"
                            style={{
                              width: 13,
                              height: 13,
                              fontSize: 8,
                              background: idx % 2 === 0 ? accentColor : secondaryColor,
                            }}
                          >
                            {idx + 1}
                          </span>
                          <span className="text-muted" style={{ lineHeight: 1.25 }}>{ln}</span>
                        </div>
                      ))}
                      <div className="text-center mt-2 pt-1 border-top" style={{ fontSize: 8.5 }}>
                        {shownSig && <img src={shownSig} alt="Sig" style={{ height: 16, display: "block", margin: "0 auto 2px" }} />}
                        <div className="fw-semibold">{signatureTitle || "Authorised Signature"}</div>
                      </div>
                    </div>
                    <div className="text-white text-center py-1" style={{ background: accentColor, fontSize: 8 }}>
                      {interpolatePreview(footerNote) || "Helpline"}: +880 1844 463 963
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
