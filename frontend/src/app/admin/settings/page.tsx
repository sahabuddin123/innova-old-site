"use client";

import { useEffect, useState } from "react";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

type TabId = "general" | "logo" | "footer" | "social" | "analytics" | "security" | "sms" | "payments";

const TABS: Array<{ id: TabId; label: string; icon: string }> = [
  { id: "general", label: "General", icon: "ph-sliders" },
  { id: "logo", label: "Site Logo", icon: "ph-image" },
  { id: "footer", label: "Footer & SEO", icon: "ph-globe" },
  { id: "social", label: "Social Links", icon: "ph-share-network" },
  { id: "analytics", label: "Tracking & Catalog", icon: "ph-chart-line-up" },
  { id: "security", label: "Captcha (Turnstile)", icon: "ph-shield-check" },
  { id: "sms", label: "SMS Gateway", icon: "ph-chat-dots" },
  { id: "payments", label: "Payments", icon: "ph-credit-card" },
];

type SecretKey =
  | "meta_capi_token"
  | "turnstile_secret_key"
  | "bkash_app_secret"
  | "bkash_password"
  | "nagad_private_key"
  | "sms_api_key";

const SMS_PROVIDER_URLS: Record<string, string> = {
  mram: "https://msg.mram.com.bd/smsapi",
  generic_http: "https://your-sms-provider.com/api/sendsms",
  bulksmsbd: "https://bulksmsbd.net/api/smsapi",
  greenweb: "https://api.greenweb.com.bd/api.php",
  mimsms: "https://api.mimsms.com/api/SmsSending/SMS",
  alphasms: "https://api.sms.net.bd/sendsms",
};

type SmsTemplateDef = {
  key: string;
  autoKey?: string;
  label: string;
  hint: string;
  tokens: string[];
};

const AUTO_SMS_TEMPLATES: SmsTemplateDef[] = [
  {
    key: "admission_received",
    autoKey: "sms_auto_admission_received",
    label: "Online Admission Received",
    hint: "Fires when a student submits the public /admission form.",
    tokens: ["{name}", "{course}", "{phone}", "{brand}"],
  },
  {
    key: "student_enrolled",
    autoKey: "sms_auto_student_enrolled",
    label: "Student Admission & Course Enrollment",
    hint: "Fires when admin creates a student or enrolls a student into a course/batch.",
    tokens: ["{name}", "{course}", "{modules}", "{student_id}", "{batch}", "{schedule}", "{due}", "{brand}"],
  },
  {
    key: "fee_collected",
    autoKey: "sms_auto_fee_collected",
    label: "Course Fee Payment Received",
    hint: "Fires when admin records an approved Course Fee payment.",
    tokens: ["{name}", "{paid}", "{due}", "{invoice}", "{brand}"],
  },
  {
    key: "reg_fee_collected",
    autoKey: "sms_auto_reg_fee_collected",
    label: "Registration Fee Received (BTEB / NSDA)",
    hint: "Fires when admin records an approved BTEB or NSDA registration fee.",
    tokens: ["{name}", "{payment_type}", "{paid}", "{invoice}", "{brand}"],
  },
  {
    key: "fee_approved",
    autoKey: "sms_auto_fee_approved",
    label: "Pending Fee Approved / Verified",
    hint: "Fires when a pending payment is approved by admin.",
    tokens: ["{name}", "{payment_type}", "{paid}", "{due}", "{invoice}", "{brand}"],
  },
  {
    key: "user_welcome",
    autoKey: "sms_auto_user_welcome",
    label: "Student Portal Account Created",
    hint: "Fires when admin creates a portal login linked to a student.",
    tokens: ["{name}", "{login_url}", "{email}", "{password}", "{brand}"],
  },
  {
    key: "password_reset",
    autoKey: "sms_auto_password_reset",
    label: "Portal Temporary Password Reset",
    hint: "Fires when admin resets a student portal password.",
    tokens: ["{name}", "{login_url}", "{email}", "{password}", "{brand}"],
  },
  {
    key: "certificate_delivered",
    autoKey: "sms_auto_certificate_delivered",
    label: "Certificate Delivered (ICBD / NSDA)",
    hint: "Fires when an ICBD or NSDA certificate status changes to Delivered.",
    tokens: ["{name}", "{course}", "{certificate_no}", "{receiver}", "{brand}"],
  },
  {
    key: "seminar_registered",
    autoKey: "sms_auto_seminar_registered",
    label: "Free Seminar Registration",
    hint: "Fires when someone registers for a seminar on the public site.",
    tokens: ["{name}", "{seminar}", "{date}", "{phone}", "{brand}"],
  },
];

const MANUAL_SMS_TEMPLATES: SmsTemplateDef[] = [
  {
    key: "due",
    autoKey: "sms_tpl_enabled_due",
    label: "Course Fee Due SMS",
    hint: "Sent manually from Student View or Batch Group SMS.",
    tokens: ["{name}", "{due}", "{phone}", "{brand}"],
  },
  {
    key: "reminder",
    autoKey: "sms_tpl_enabled_reminder",
    label: "Today Class Reminder SMS",
    hint: "Sent manually for today's scheduled class (includes date, slot & course).",
    tokens: ["{name}", "{date}", "{schedule}", "{course}", "{batch}", "{brand}"],
  },
  {
    key: "today_postponed",
    autoKey: "sms_tpl_enabled_today_postponed",
    label: "Today Class Postponed SMS",
    hint: "Sent manually when today's class is cancelled/postponed.",
    tokens: ["{name}", "{phone}", "{brand}"],
  },
  {
    key: "tomorrow_postponed",
    autoKey: "sms_tpl_enabled_tomorrow_postponed",
    label: "Tomorrow Class Postponed SMS",
    hint: "Sent manually when tomorrow's class is cancelled/postponed.",
    tokens: ["{name}", "{phone}", "{brand}"],
  },
  {
    key: "schedule",
    autoKey: "sms_tpl_enabled_schedule",
    label: "New Class Schedule SMS",
    hint: "Sent manually from Student View or Batch Group SMS when schedule updates.",
    tokens: ["{name}", "{batch}", "{schedule}", "{brand}"],
  },
];

const SITE_PUBLIC_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://innovacomputersbd.com").replace(/\/+$/, "");
const CATALOG_FEED_URL = `${SITE_PUBLIC_URL}/meta-catalog.xml`;

export default function AdminSettingsPage() {
  const [tab, setTab] = useState<TabId>("general");
  const [data, setData] = useState<Record<string, string>>({});
  const [hasSecrets, setHasSecrets] = useState<Record<SecretKey, boolean>>({
    meta_capi_token: false,
    turnstile_secret_key: false,
    bkash_app_secret: false,
    bkash_password: false,
    nagad_private_key: false,
    sms_api_key: false,
  });
  const [clearSecrets, setClearSecrets] = useState<Record<SecretKey, boolean>>({
    meta_capi_token: false,
    turnstile_secret_key: false,
    bkash_app_secret: false,
    bkash_password: false,
    nagad_private_key: false,
    sms_api_key: false,
  });
  const [copiedFeed, setCopiedFeed] = useState(false);
  const [testSmsPhone, setTestSmsPhone] = useState("");
  const [testSmsMsg, setTestSmsMsg] = useState("Test SMS from INNOVA Computers BD Admin Panel.");
  const [testSmsBusy, setTestSmsBusy] = useState(false);
  const [testSmsResult, setTestSmsResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [smsBalanceBusy, setSmsBalanceBusy] = useState(false);
  const [smsBalanceText, setSmsBalanceText] = useState<{ ok: boolean; text: string } | null>(null);
  const [smsDefaults, setSmsDefaults] = useState<Record<string, string>>({});

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>("");
  const [faviconPreview, setFaviconPreview] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function hydratePayload(rawData: Record<string, unknown> | undefined) {
    if (!rawData || typeof rawData !== "object") return;
    const obj: Record<string, string> = {};
    Object.entries(rawData).forEach(([k, v]) => {
      if (k === "has_secrets" || k === "sms_defaults") return;
      obj[k] = v !== null && v !== undefined ? String(v) : "";
    });
    if (rawData.sms_defaults && typeof rawData.sms_defaults === "object") {
      const defs: Record<string, string> = {};
      Object.entries(rawData.sms_defaults as Record<string, unknown>).forEach(([dk, dv]) => {
        defs[dk] = dv !== null && dv !== undefined ? String(dv) : "";
      });
      setSmsDefaults(defs);
    }
    // Secrets must stay blank in client state.
    obj.meta_capi_token = "";
    obj.turnstile_secret_key = "";
    obj.bkash_app_secret = "";
    obj.bkash_password = "";
    obj.nagad_private_key = "";
    obj.sms_api_key = "";
    setData(obj);

    const hs = (rawData.has_secrets || {}) as Record<string, unknown>;
    setHasSecrets({
      meta_capi_token: Boolean(hs.meta_capi_token),
      turnstile_secret_key: Boolean(hs.turnstile_secret_key),
      bkash_app_secret: Boolean(hs.bkash_app_secret),
      bkash_password: Boolean(hs.bkash_password),
      nagad_private_key: Boolean(hs.nagad_private_key),
      sms_api_key: Boolean(hs.sms_api_key),
    });
    setClearSecrets({
      meta_capi_token: false,
      turnstile_secret_key: false,
      bkash_app_secret: false,
      bkash_password: false,
      nagad_private_key: false,
      sms_api_key: false,
    });
  }

  useEffect(() => {
    let active = true;
    apiFetch<Record<string, unknown>>("/admin/settings", { authRole: "admin" })
      .then((res) => {
        if (active) hydratePayload(res.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
      if (faviconPreview.startsWith("blob:")) URL.revokeObjectURL(faviconPreview);
    };
  }, [logoPreview, faviconPreview]);

  function setField(key: string, val: string) {
    setData((p) => ({ ...p, [key]: val }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice("");
    setError("");
    setFieldErrors({});

    try {
      if (tab === "logo") {
        if (!logoFile && !faviconFile) {
          setError("Please choose a Site Logo or Site Favicon image file to upload.");
          setSaving(false);
          return;
        }
        const fd = new FormData();
        if (logoFile) fd.append("site_logo", logoFile);
        if (faviconFile) fd.append("site_favicon", faviconFile);

        const res = await apiFetch<Record<string, unknown>>("/admin/settings", {
          method: "POST",
          body: fd,
          authRole: "admin",
        });
        hydratePayload(res.data);
        setLogoFile(null);
        setFaviconFile(null);
        setLogoPreview("");
        setFaviconPreview("");
        try {
          window.sessionStorage.removeItem("innova_admin_me_cache");
        } catch {
          // ignore
        }
        setNotice("Logo settings updated successfully.");
        return;
      }

      let payload: Record<string, unknown> = {};
      if (tab === "general") {
        const emailVal = (data.default_email_address || "").trim();
        if (!emailVal || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
          setError("Please enter a valid Default Email Address.");
          setFieldErrors({ default_email_address: ["Please enter a valid email address."] });
          setSaving(false);
          return;
        }
        payload = {
          site_name: data.site_name || "",
          site_title: data.site_title || "",
          default_email_address: emailVal,
          currency_code: data.currency_code || "",
          currency_symbol: data.currency_symbol || "",
          site_phone: data.site_phone || "",
          payslip_phone: data.payslip_phone || "",
          site_address: data.site_address || "",
          bteb_reg_fee_default: data.bteb_reg_fee_default ?? "1500",
          nsda_reg_fee_default: data.nsda_reg_fee_default ?? "3500",
        };
      } else if (tab === "footer") {
        payload = {
          footer_copyright_text: data.footer_copyright_text || "",
          seo_meta_title: data.seo_meta_title || "",
          seo_meta_description: data.seo_meta_description || "",
          seo_meta_keywords: data.seo_meta_keywords || "",
          short_about: data.short_about || "",
        };
      } else if (tab === "social") {
        payload = {
          social_facebook: data.social_facebook || "",
          social_twitter: data.social_twitter || "",
          social_instagram: data.social_instagram || "",
          social_linkedin: data.social_linkedin || "",
        };
      } else if (tab === "analytics") {
        const clearList: SecretKey[] = [];
        if (clearSecrets.meta_capi_token) clearList.push("meta_capi_token");
        payload = {
          google_analytics: data.google_analytics || "",
          google_tag_manager: data.google_tag_manager || "",
          google_site_verification: data.google_site_verification || "",
          bing_site_verification: data.bing_site_verification || "",
          yandex_site_verification: data.yandex_site_verification || "",
          facebook_pixels: data.facebook_pixels || "",
          meta_domain_verification: data.meta_domain_verification || "",
          meta_events_enabled: data.meta_events_enabled === "0" ? "0" : "1",
          meta_capi_token: clearSecrets.meta_capi_token ? "" : data.meta_capi_token || "",
          meta_catalog_id: data.meta_catalog_id || "",
          google_merchant_id: data.google_merchant_id || "",
          clear_secrets: clearList,
        };
      } else if (tab === "security") {
        const clearList: SecretKey[] = [];
        if (clearSecrets.turnstile_secret_key) clearList.push("turnstile_secret_key");
        payload = {
          turnstile_enabled: data.turnstile_enabled === "1" ? "1" : "0",
          turnstile_site_key: data.turnstile_site_key || "",
          turnstile_secret_key: clearSecrets.turnstile_secret_key ? "" : data.turnstile_secret_key || "",
          turnstile_on_admission: data.turnstile_on_admission === "0" ? "0" : "1",
          turnstile_on_contact: data.turnstile_on_contact === "0" ? "0" : "1",
          turnstile_on_seminar: data.turnstile_on_seminar === "0" ? "0" : "1",
          turnstile_on_portal_login: data.turnstile_on_portal_login === "0" ? "0" : "1",
          turnstile_on_portal_register: data.turnstile_on_portal_register === "0" ? "0" : "1",
          turnstile_on_admin_login: data.turnstile_on_admin_login === "1" ? "1" : "0",
          clear_secrets: clearList,
        };
      } else if (tab === "sms") {
        const clearList: SecretKey[] = [];
        if (clearSecrets.sms_api_key) clearList.push("sms_api_key");
        payload = {
          sms_enabled: data.sms_enabled === "1" ? "1" : "0",
          sms_provider: data.sms_provider || "generic_http",
          sms_api_url: data.sms_api_url || "",
          sms_api_key: clearSecrets.sms_api_key ? "" : data.sms_api_key || "",
          sms_sender_id: data.sms_sender_id || "",
          sms_http_method: data.sms_http_method === "GET" ? "GET" : "POST",
          sms_label: data.sms_label === "promotional" ? "promotional" : "transactional",
          sms_param_key: data.sms_param_key || "api_key",
          sms_param_sender: data.sms_param_sender || "senderid",
          sms_param_to: data.sms_param_to || "contacts",
          sms_param_message: data.sms_param_message || "msg",
          sms_country_prefix: data.sms_country_prefix || "88",
          sms_contact_phone: data.sms_contact_phone || "01844463954",
          sms_brand_name: data.sms_brand_name || "ইনোভা কম্পিউটার্স বিডি",
          ...Object.fromEntries(
            [...MANUAL_SMS_TEMPLATES, ...AUTO_SMS_TEMPLATES].map((t) => [
              `sms_tpl_${t.key}`,
              data[`sms_tpl_${t.key}`] || "",
            ])
          ),
          ...Object.fromEntries(
            AUTO_SMS_TEMPLATES.map((t) => [
              t.autoKey!,
              data[t.autoKey!] === "1" ? "1" : "0",
            ])
          ),
          ...Object.fromEntries(
            MANUAL_SMS_TEMPLATES.map((t) => [
              t.autoKey!,
              data[t.autoKey!] === "0" ? "0" : "1",
            ])
          ),
          clear_secrets: clearList,
        };
      } else if (tab === "payments") {
        const clearList: SecretKey[] = [];
        if (clearSecrets.bkash_app_secret) clearList.push("bkash_app_secret");
        if (clearSecrets.bkash_password) clearList.push("bkash_password");
        if (clearSecrets.nagad_private_key) clearList.push("nagad_private_key");
        payload = {
          bkash_enabled: data.bkash_enabled === "1" ? "1" : "0",
          bkash_mode: data.bkash_mode === "sandbox" ? "sandbox" : "live",
          bkash_app_key: data.bkash_app_key || "",
          bkash_app_secret: clearSecrets.bkash_app_secret ? "" : data.bkash_app_secret || "",
          bkash_username: data.bkash_username || "",
          bkash_password: clearSecrets.bkash_password ? "" : data.bkash_password || "",
          bkash_merchant_number: data.bkash_merchant_number || "",
          bkash_instructions: data.bkash_instructions || "",
          nagad_enabled: data.nagad_enabled === "1" ? "1" : "0",
          nagad_mode: data.nagad_mode === "live" ? "live" : "sandbox",
          nagad_integration_type: data.nagad_integration_type === "api" ? "api" : "manual",
          nagad_merchant_id: data.nagad_merchant_id || "",
          nagad_merchant_number: data.nagad_merchant_number || "",
          nagad_public_key: data.nagad_public_key || "",
          nagad_private_key: clearSecrets.nagad_private_key ? "" : data.nagad_private_key || "",
          nagad_instructions: data.nagad_instructions || "",
          clear_secrets: clearList,
          fee_auto_income_enabled: data.fee_auto_income_enabled === "0" ? "0" : "1",
          fee_auto_income_effective_date: data.fee_auto_income_effective_date || "2026-12-20",
        };
      }

      const res = await apiFetch<Record<string, unknown>>("/admin/settings", {
        method: "POST",
        body: payload,
        authRole: "admin",
      });
      hydratePayload(res.data);
      setNotice("Settings updated successfully.");
    } catch (err) {
      const apiErr = err as Error & { errors?: Record<string, string[]> };
      setError(apiErr?.message || "Failed to save settings.");
      if (apiErr?.errors) setFieldErrors(apiErr.errors);
    } finally {
      setSaving(false);
    }
  }

  const displayedLogo = logoPreview || (data.site_logo ? assetUrl(data.site_logo) : "");
  const displayedFavicon = faviconPreview || (data.site_favicon ? assetUrl(data.site_favicon) : "");

  return (
    <AdminShell activeKey="settings">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="gear" className="me-2" />Settings
        </h1>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-4">
        <div className="col-md-3">
          <div className="tile p-2">
            <ul className="nav nav-pills flex-column gap-1" role="tablist">
              {TABS.map((t) => (
                <li key={t.id} className="nav-item">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => {
                      setTab(t.id);
                      setNotice("");
                      setError("");
                      setFieldErrors({});
                    }}
                    className={`nav-link w-100 text-start d-flex align-items-center gap-2 ${
                      tab === t.id ? "active fw-semibold" : "text-dark"
                    }`}
                  >
                    <FaIcon name={t.icon.replace(/^ph-/, "")} />
                    <span>{t.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="col-md-9">
          <div className="tile">
            <h3 className="tile-title mb-3">
              {TABS.find((t) => t.id === tab)?.label} Settings
            </h3>

            {loading ? (
              <div className="p-4 text-center text-muted">Loading...</div>
            ) : (
              <form onSubmit={handleSave} noValidate>
                {tab === "general" && (
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label htmlFor="site_name" className="form-label fw-semibold">
                        Site Name
                      </label>
                      <input
                        id="site_name"
                        type="text"
                        className="form-control"
                        placeholder="Enter site name"
                        value={data.site_name || ""}
                        onChange={(e) => setField("site_name", e.target.value)}
                      />
                    </div>
                    <div className="col-md-6">
                      <label htmlFor="site_title" className="form-label fw-semibold">
                        Site Title
                      </label>
                      <input
                        id="site_title"
                        type="text"
                        className="form-control"
                        placeholder="Enter site title"
                        value={data.site_title || ""}
                        onChange={(e) => setField("site_title", e.target.value)}
                      />
                    </div>
                    <div className="col-md-12">
                      <label htmlFor="default_email_address" className="form-label fw-semibold">
                        Default Email Address <span className="text-danger">*</span>
                      </label>
                      <input
                        id="default_email_address"
                        type="email"
                        required
                        className={`form-control ${fieldErrors.default_email_address ? "is-invalid" : ""}`}
                        placeholder="innovacomputersbd@gmail.com"
                        value={data.default_email_address || ""}
                        onChange={(e) => setField("default_email_address", e.target.value)}
                      />
                      {fieldErrors.default_email_address?.[0] && (
                        <div className="invalid-feedback">{fieldErrors.default_email_address[0]}</div>
                      )}
                    </div>
                    <div className="col-md-6">
                      <label htmlFor="currency_code" className="form-label fw-semibold">
                        Currency Code
                      </label>
                      <input
                        id="currency_code"
                        type="text"
                        className="form-control"
                        placeholder="BDT"
                        value={data.currency_code || ""}
                        onChange={(e) => setField("currency_code", e.target.value)}
                      />
                    </div>
                    <div className="col-md-6">
                      <label htmlFor="currency_symbol" className="form-label fw-semibold">
                        Currency Symbol
                      </label>
                      <input
                        id="currency_symbol"
                        type="text"
                        className="form-control"
                        placeholder="৳"
                        value={data.currency_symbol || ""}
                        onChange={(e) => setField("currency_symbol", e.target.value)}
                      />
                    </div>
                    <div className="col-md-12">
                      <label htmlFor="site_phone" className="form-label fw-semibold">
                        Institute Phone
                      </label>
                      <input
                        id="site_phone"
                        type="text"
                        className="form-control"
                        placeholder="(+880) 1867-033550, (+880) 1844-463954"
                        value={data.site_phone || ""}
                        onChange={(e) => setField("site_phone", e.target.value)}
                      />
                      <div className="form-text">
                        Separate multiple phone numbers with commas. Used in public footer, contact page, and report letterheads.
                      </div>
                    </div>
                    <div className="col-md-12">
                      <label htmlFor="payslip_phone" className="form-label fw-semibold">
                        Payslip Header Phone
                      </label>
                      <input
                        id="payslip_phone"
                        type="text"
                        className="form-control"
                        placeholder="+880 1844 463 963, +880 1817 682 323"
                        value={data.payslip_phone || ""}
                        onChange={(e) => setField("payslip_phone", e.target.value)}
                      />
                      <div className="form-text">
                        Displayed on fee payslips. Falls back to Institute Phone if left blank.
                      </div>
                    </div>
                    <div className="col-md-12">
                      <label htmlFor="site_address" className="form-label fw-semibold">
                        Institute Address
                      </label>
                      <textarea
                        id="site_address"
                        rows={2}
                        className="form-control"
                        placeholder="Masterpara, Charbata, Subarnachar, Noakhali"
                        value={data.site_address || ""}
                        onChange={(e) => setField("site_address", e.target.value)}
                      />
                    </div>
                    <div className="col-md-6">
                      <label htmlFor="bteb_reg_fee_default" className="form-label fw-semibold">
                        BTEB Default Registration Fee (BDT)
                      </label>
                      <input
                        id="bteb_reg_fee_default"
                        type="number"
                        min={0}
                        className="form-control"
                        value={data.bteb_reg_fee_default ?? "1500"}
                        onChange={(e) => setField("bteb_reg_fee_default", e.target.value)}
                      />
                      <div className="form-text">
                        Default fee assigned on new BTEB registrations (overridable per student incl. Free).
                      </div>
                    </div>
                    <div className="col-md-6">
                      <label htmlFor="nsda_reg_fee_default" className="form-label fw-semibold">
                        NSDA Default Registration Fee (BDT)
                      </label>
                      <input
                        id="nsda_reg_fee_default"
                        type="number"
                        min={0}
                        className="form-control"
                        value={data.nsda_reg_fee_default ?? "3500"}
                        onChange={(e) => setField("nsda_reg_fee_default", e.target.value)}
                      />
                      <div className="form-text">
                        Default fee shown when approving NSDA registrations (overridable per student incl. Free).
                      </div>
                    </div>
                  </div>
                )}

                {tab === "logo" && (
                  <div className="row g-4">
                    <div className="col-md-12">
                      <label htmlFor="site_logo" className="form-label fw-semibold">
                        Site Logo
                      </label>
                      <div className="d-flex flex-wrap align-items-center gap-4">
                        <div
                          className="border rounded p-2 bg-light d-flex align-items-center justify-content-center"
                          style={{ width: 160, height: 80 }}
                        >
                          {displayedLogo ? (
                            <img
                              src={displayedLogo}
                              alt="Site Logo Preview"
                              style={{ maxHeight: 68, maxWidth: 148, objectFit: "contain" }}
                            />
                          ) : (
                            <span className="small text-muted">No logo</span>
                          )}
                        </div>
                        <div className="flex-grow-1">
                          <input
                            id="site_logo"
                            type="file"
                            accept="image/png,image/jpeg,image/gif,image/webp"
                            className={`form-control ${fieldErrors.site_logo ? "is-invalid" : ""}`}
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              setLogoFile(file);
                              if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
                              setLogoPreview(file ? URL.createObjectURL(file) : "");
                            }}
                          />
                          <div className="form-text">Accepted: JPG, PNG, GIF, WebP (max 2 MB).</div>
                          {fieldErrors.site_logo?.[0] && (
                            <div className="invalid-feedback d-block">{fieldErrors.site_logo[0]}</div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="col-md-12">
                      <label htmlFor="site_favicon" className="form-label fw-semibold">
                        Site Favicon
                      </label>
                      <div className="d-flex flex-wrap align-items-center gap-4">
                        <div
                          className="border rounded p-2 bg-light d-flex align-items-center justify-content-center"
                          style={{ width: 160, height: 80 }}
                        >
                          {displayedFavicon ? (
                            <img
                              src={displayedFavicon}
                              alt="Site Favicon Preview"
                              style={{ maxHeight: 56, maxWidth: 56, objectFit: "contain" }}
                            />
                          ) : (
                            <span className="small text-muted">No favicon</span>
                          )}
                        </div>
                        <div className="flex-grow-1">
                          <input
                            id="site_favicon"
                            type="file"
                            accept="image/png,image/jpeg,image/gif,image/webp,image/x-icon,.ico"
                            className={`form-control ${fieldErrors.site_favicon ? "is-invalid" : ""}`}
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              setFaviconFile(file);
                              if (faviconPreview.startsWith("blob:")) URL.revokeObjectURL(faviconPreview);
                              setFaviconPreview(file ? URL.createObjectURL(file) : "");
                            }}
                          />
                          <div className="form-text">Accepted: ICO, PNG, JPG, GIF, WebP (max 1 MB).</div>
                          {fieldErrors.site_favicon?.[0] && (
                            <div className="invalid-feedback d-block">{fieldErrors.site_favicon[0]}</div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {tab === "footer" && (
                  <div className="row g-3">
                    <div className="col-12">
                      <label htmlFor="footer_copyright_text" className="form-label fw-semibold">
                        Footer Copyright Text
                      </label>
                      <textarea
                        id="footer_copyright_text"
                        rows={3}
                        className="form-control"
                        placeholder="Enter footer copyright text"
                        value={data.footer_copyright_text || ""}
                        onChange={(e) => setField("footer_copyright_text", e.target.value)}
                      />
                    </div>
                    <div className="col-12">
                      <label htmlFor="seo_meta_title" className="form-label fw-semibold">
                        SEO Meta Title
                      </label>
                      <input
                        id="seo_meta_title"
                        type="text"
                        className="form-control"
                        placeholder="Enter SEO meta title"
                        value={data.seo_meta_title || ""}
                        onChange={(e) => setField("seo_meta_title", e.target.value)}
                      />
                    </div>
                    <div className="col-12">
                      <label htmlFor="seo_meta_description" className="form-label fw-semibold">
                        SEO Meta Description
                      </label>
                      <textarea
                        id="seo_meta_description"
                        rows={3}
                        className="form-control"
                        placeholder="Enter SEO meta description"
                        value={data.seo_meta_description || ""}
                        onChange={(e) => setField("seo_meta_description", e.target.value)}
                      />
                    </div>
                    <div className="col-12">
                      <label htmlFor="seo_meta_keywords" className="form-label fw-semibold">
                        SEO Meta Keywords
                      </label>
                      <input
                        id="seo_meta_keywords"
                        type="text"
                        className="form-control"
                        placeholder="computer course noakhali, graphic design, web development, freelancing, HSC ICT"
                        value={data.seo_meta_keywords || ""}
                        onChange={(e) => setField("seo_meta_keywords", e.target.value)}
                      />
                      <div className="form-text d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2">
                        <span>Comma-separated global target keywords.</span>
                        <a href="/admin/seo" className="btn btn-sm btn-outline-primary">
                          <FaIcon name="magnifying-glass" size={13} className="me-1" />
                          Open Full SEO Manager (OG Image, Page Overrides &amp; SERP Preview)
                        </a>
                      </div>
                    </div>
                    <div className="col-12">
                      <label htmlFor="short_about" className="form-label fw-semibold">
                        Short About
                      </label>
                      <textarea
                        id="short_about"
                        rows={3}
                        className="form-control"
                        placeholder="Enter short institute description for footer"
                        value={data.short_about || ""}
                        onChange={(e) => setField("short_about", e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {tab === "social" && (
                  <div className="row g-3">
                    <div className="col-md-12">
                      <label htmlFor="social_facebook" className="form-label fw-semibold">
                        Facebook Profile
                      </label>
                      <input
                        id="social_facebook"
                        type="text"
                        className={`form-control ${fieldErrors.social_facebook ? "is-invalid" : ""}`}
                        placeholder="https://facebook.com/..."
                        value={data.social_facebook || ""}
                        onChange={(e) => setField("social_facebook", e.target.value)}
                      />
                      {fieldErrors.social_facebook?.[0] && (
                        <div className="invalid-feedback">{fieldErrors.social_facebook[0]}</div>
                      )}
                    </div>
                    <div className="col-md-12">
                      <label htmlFor="social_twitter" className="form-label fw-semibold">
                        Twitter Profile
                      </label>
                      <input
                        id="social_twitter"
                        type="text"
                        className={`form-control ${fieldErrors.social_twitter ? "is-invalid" : ""}`}
                        placeholder="https://twitter.com/..."
                        value={data.social_twitter || ""}
                        onChange={(e) => setField("social_twitter", e.target.value)}
                      />
                      {fieldErrors.social_twitter?.[0] && (
                        <div className="invalid-feedback">{fieldErrors.social_twitter[0]}</div>
                      )}
                    </div>
                    <div className="col-md-12">
                      <label htmlFor="social_instagram" className="form-label fw-semibold">
                        Instagram Profile
                      </label>
                      <input
                        id="social_instagram"
                        type="text"
                        className={`form-control ${fieldErrors.social_instagram ? "is-invalid" : ""}`}
                        placeholder="https://instagram.com/..."
                        value={data.social_instagram || ""}
                        onChange={(e) => setField("social_instagram", e.target.value)}
                      />
                      {fieldErrors.social_instagram?.[0] && (
                        <div className="invalid-feedback">{fieldErrors.social_instagram[0]}</div>
                      )}
                    </div>
                    <div className="col-md-12">
                      <label htmlFor="social_linkedin" className="form-label fw-semibold">
                        LinkedIn Profile
                      </label>
                      <input
                        id="social_linkedin"
                        type="text"
                        className={`form-control ${fieldErrors.social_linkedin ? "is-invalid" : ""}`}
                        placeholder="https://linkedin.com/..."
                        value={data.social_linkedin || ""}
                        onChange={(e) => setField("social_linkedin", e.target.value)}
                      />
                      {fieldErrors.social_linkedin?.[0] && (
                        <div className="invalid-feedback">{fieldErrors.social_linkedin[0]}</div>
                      )}
                    </div>
                  </div>
                )}

                {tab === "analytics" && (
                  <div className="d-flex flex-column gap-4">
                    {/* Live status overview */}
                    <div
                      className="p-3 rounded-3 border"
                      style={{ background: "rgba(46, 124, 246, 0.06)" }}
                    >
                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                        <div className="small fw-semibold d-flex align-items-center">
                          <FaIcon name="shield-check" size={15} className="text-primary me-2" />
                          <span>Live Integration Status (Public Site Only)</span>
                        </div>
                        <span className="small text-muted">
                          Excluded automatically from <code>/admin</code> and <code>/portal</code>
                        </span>
                      </div>
                      <div className="d-flex flex-wrap gap-2">
                        {[
                          { label: "GA4", active: Boolean((data.google_analytics || "").trim()) },
                          { label: "GTM", active: Boolean((data.google_tag_manager || "").trim()) },
                          { label: "Search Console", active: Boolean((data.google_site_verification || "").trim()) },
                          { label: "Bing Webmaster", active: Boolean((data.bing_site_verification || "").trim()) },
                          { label: "Yandex", active: Boolean((data.yandex_site_verification || "").trim()) },
                          { label: "Meta Pixel", active: Boolean((data.facebook_pixels || "").trim()) },
                          { label: "Meta Domain", active: Boolean((data.meta_domain_verification || "").trim()) },
                          { label: "Event Manager", active: data.meta_events_enabled !== "0" },
                          { label: "Meta Catalog", active: Boolean((data.meta_catalog_id || "").trim()) },
                          { label: "Google Merchant", active: Boolean((data.google_merchant_id || "").trim()) },
                        ].map((item) => (
                          <span
                            key={item.label}
                            className="badge rounded-pill px-2 py-1 fw-medium border"
                            style={
                              item.active
                                ? {
                                    background: "rgba(34, 181, 115, 0.16)",
                                    color: "#16a34a",
                                    borderColor: "rgba(34, 181, 115, 0.35)",
                                  }
                                : {
                                    background: "rgba(148, 163, 184, 0.14)",
                                    color: "var(--p13-muted, #64748b)",
                                    borderColor: "rgba(148, 163, 184, 0.3)",
                                  }
                            }
                          >
                            {item.active ? "● " : "○ "}
                            {item.label}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* 1. Google Analytics & Tag Manager */}
                    <div className="p-3 rounded-3 border">
                      <h6 className="fw-bold mb-1 d-flex align-items-center">
                        <FaIcon name="sliders" size={15} className="text-primary me-2" />
                        <span>Google Analytics (GA4) &amp; Tag Manager (GTM)</span>
                      </h6>
                      <p className="small text-muted mb-3">
                        Enter just the ID (recommended) or paste the official Google script snippet.
                      </p>
                      <div className="row g-3">
                        <div className="col-12">
                          <label htmlFor="google_analytics" className="form-label fw-semibold">
                            Google Analytics 4 (Measurement ID or Script)
                          </label>
                          <textarea
                            id="google_analytics"
                            rows={2}
                            className={`form-control font-monospace small ${fieldErrors.google_analytics ? "is-invalid" : ""}`}
                            placeholder="G-XXXXXXXXXX"
                            value={data.google_analytics || ""}
                            onChange={(e) => setField("google_analytics", e.target.value)}
                          />
                          <div className="form-text">Example: <code>G-AB12CD34EF</code> or full <code>gtag.js</code> snippet.</div>
                          {fieldErrors.google_analytics?.[0] && (
                            <div className="invalid-feedback d-block">{fieldErrors.google_analytics[0]}</div>
                          )}
                        </div>
                        <div className="col-12">
                          <label htmlFor="google_tag_manager" className="form-label fw-semibold">
                            Google Tag Manager (Container ID or Script)
                          </label>
                          <textarea
                            id="google_tag_manager"
                            rows={2}
                            className={`form-control font-monospace small ${fieldErrors.google_tag_manager ? "is-invalid" : ""}`}
                            placeholder="GTM-XXXXXXX"
                            value={data.google_tag_manager || ""}
                            onChange={(e) => setField("google_tag_manager", e.target.value)}
                          />
                          <div className="form-text">
                            Example: <code>GTM-ABC1234</code>. Automatically injects both <code>&lt;head&gt;</code> script and <code>&lt;noscript&gt;</code> iframe.
                          </div>
                          {fieldErrors.google_tag_manager?.[0] && (
                            <div className="invalid-feedback d-block">{fieldErrors.google_tag_manager[0]}</div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 2. Webmaster Verification */}
                    <div className="p-3 rounded-3 border">
                      <h6 className="fw-bold mb-1 d-flex align-items-center">
                        <FaIcon name="globe" size={15} className="text-primary me-2" />
                        <span>Search Engine Webmaster Verification</span>
                      </h6>
                      <p className="small text-muted mb-3">
                        Paste either the verification code or the full <code>&lt;meta name=&quot;...&quot; content=&quot;...&quot;&gt;</code> tag — the token is extracted automatically on save.
                      </p>
                      <div className="row g-3">
                        <div className="col-md-12">
                          <label htmlFor="google_site_verification" className="form-label fw-semibold">
                            Google Search Console (<code>google-site-verification</code>)
                          </label>
                          <input
                            id="google_site_verification"
                            type="text"
                            className={`form-control font-monospace small ${fieldErrors.google_site_verification ? "is-invalid" : ""}`}
                            placeholder="Paste code or full meta tag from Google Search Console"
                            value={data.google_site_verification || ""}
                            onChange={(e) => setField("google_site_verification", e.target.value)}
                          />
                          {fieldErrors.google_site_verification?.[0] && (
                            <div className="invalid-feedback">{fieldErrors.google_site_verification[0]}</div>
                          )}
                        </div>
                        <div className="col-md-6">
                          <label htmlFor="bing_site_verification" className="form-label fw-semibold">
                            Bing Webmaster Tools (<code>msvalidate.01</code>)
                          </label>
                          <input
                            id="bing_site_verification"
                            type="text"
                            className={`form-control font-monospace small ${fieldErrors.bing_site_verification ? "is-invalid" : ""}`}
                            placeholder="Paste Bing verification code"
                            value={data.bing_site_verification || ""}
                            onChange={(e) => setField("bing_site_verification", e.target.value)}
                          />
                          {fieldErrors.bing_site_verification?.[0] && (
                            <div className="invalid-feedback">{fieldErrors.bing_site_verification[0]}</div>
                          )}
                        </div>
                        <div className="col-md-6">
                          <label htmlFor="yandex_site_verification" className="form-label fw-semibold">
                            Yandex Webmaster (Optional)
                          </label>
                          <input
                            id="yandex_site_verification"
                            type="text"
                            className={`form-control font-monospace small ${fieldErrors.yandex_site_verification ? "is-invalid" : ""}`}
                            placeholder="Paste Yandex verification code"
                            value={data.yandex_site_verification || ""}
                            onChange={(e) => setField("yandex_site_verification", e.target.value)}
                          />
                          {fieldErrors.yandex_site_verification?.[0] && (
                            <div className="invalid-feedback">{fieldErrors.yandex_site_verification[0]}</div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 3. Meta Pixel & Event Manager */}
                    <div className="p-3 rounded-3 border">
                      <h6 className="fw-bold mb-1 d-flex align-items-center">
                        <FaIcon name="target" size={15} className="text-primary me-2" />
                        <span>Meta Pixel, Domain Verification &amp; Event Manager</span>
                      </h6>
                      <p className="small text-muted mb-3">
                        Connect Meta Events Manager to track visitor actions across public pages.
                      </p>
                      <div className="row g-3">
                        <div className="col-12">
                          <label htmlFor="facebook_pixels" className="form-label fw-semibold">
                            Meta / Facebook Pixel ID (or Script)
                          </label>
                          <textarea
                            id="facebook_pixels"
                            rows={2}
                            className={`form-control font-monospace small ${fieldErrors.facebook_pixels ? "is-invalid" : ""}`}
                            placeholder="e.g. 123456789012345"
                            value={data.facebook_pixels || ""}
                            onChange={(e) => setField("facebook_pixels", e.target.value)}
                          />
                          {fieldErrors.facebook_pixels?.[0] && (
                            <div className="invalid-feedback d-block">{fieldErrors.facebook_pixels[0]}</div>
                          )}
                        </div>
                        <div className="col-md-7">
                          <label htmlFor="meta_domain_verification" className="form-label fw-semibold">
                            Meta Domain Verification (<code>facebook-domain-verification</code>)
                          </label>
                          <input
                            id="meta_domain_verification"
                            type="text"
                            className={`form-control font-monospace small ${fieldErrors.meta_domain_verification ? "is-invalid" : ""}`}
                            placeholder="Paste code or full meta tag from Meta Business Suite"
                            value={data.meta_domain_verification || ""}
                            onChange={(e) => setField("meta_domain_verification", e.target.value)}
                          />
                          {fieldErrors.meta_domain_verification?.[0] && (
                            <div className="invalid-feedback">{fieldErrors.meta_domain_verification[0]}</div>
                          )}
                        </div>
                        <div className="col-md-5">
                          <label htmlFor="meta_events_enabled" className="form-label fw-semibold">
                            Standard Events Tracking
                          </label>
                          <select
                            id="meta_events_enabled"
                            className="form-select"
                            value={data.meta_events_enabled === "0" ? "0" : "1"}
                            onChange={(e) => setField("meta_events_enabled", e.target.value)}
                          >
                            <option value="1">Enabled (Recommended)</option>
                            <option value="0">Disabled (PageView only via snippet)</option>
                          </select>
                        </div>
                        <div className="col-12">
                          <div className="small text-muted d-flex flex-wrap align-items-center gap-2">
                            <span className="fw-semibold">Auto-wired events:</span>
                            {["PageView (all public routes)", "ViewContent (course details)", "Lead (admission submit)", "Contact (contact form)"].map((evt) => (
                              <span
                                key={evt}
                                className="badge border fw-medium"
                                style={{
                                  background: "rgba(148, 163, 184, 0.14)",
                                  color: "inherit",
                                  borderColor: "rgba(148, 163, 184, 0.3)",
                                }}
                              >
                                {evt}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="col-12">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <label htmlFor="meta_capi_token" className="form-label fw-semibold mb-0">
                              Meta Conversions API (CAPI) Access Token <span className="text-muted fw-normal">(Optional)</span>
                            </label>
                            {hasSecrets.meta_capi_token && (
                              <span className="badge bg-success-subtle text-success border">Saved (masked)</span>
                            )}
                          </div>
                          <input
                            id="meta_capi_token"
                            type="password"
                            autoComplete="new-password"
                            className="form-control font-monospace small"
                            disabled={clearSecrets.meta_capi_token}
                            placeholder={
                              hasSecrets.meta_capi_token
                                ? "•••• saved — leave blank to keep"
                                : "Stored encrypted/masked on server (never exposed publicly)"
                            }
                            value={data.meta_capi_token || ""}
                            onChange={(e) => setField("meta_capi_token", e.target.value)}
                          />
                          {hasSecrets.meta_capi_token && (
                            <div className="form-check mt-1">
                              <input
                                id="clear_meta_capi_token"
                                type="checkbox"
                                className="form-check-input"
                                checked={clearSecrets.meta_capi_token}
                                onChange={(e) =>
                                  setClearSecrets((p) => ({ ...p, meta_capi_token: e.target.checked }))
                                }
                              />
                              <label htmlFor="clear_meta_capi_token" className="form-check-label small text-muted">
                                Clear saved CAPI access token on update
                              </label>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 4. Product Catalog Feed (Meta & Google) */}
                    <div className="p-3 rounded-3 border">
                      <h6 className="fw-bold mb-1 d-flex align-items-center">
                        <FaIcon name="shopping-bag" size={15} className="text-primary me-2" />
                        <span>Product Catalog Feeds (Meta Commerce &amp; Google Merchant)</span>
                      </h6>
                      <p className="small text-muted mb-3">
                        Use the live XML feed URL below inside <strong>Meta Commerce Manager → Data Sources</strong> or{" "}
                        <strong>Google Merchant Center</strong>. It syncs active courses, fees, images, and campaign sale prices automatically.
                      </p>
                      <div className="row g-3">
                        <div className="col-md-6">
                          <label htmlFor="meta_catalog_id" className="form-label fw-semibold">
                            Meta Catalog ID
                          </label>
                          <input
                            id="meta_catalog_id"
                            type="text"
                            className="form-control font-monospace small"
                            placeholder="e.g. 987654321098765"
                            value={data.meta_catalog_id || ""}
                            onChange={(e) => setField("meta_catalog_id", e.target.value)}
                          />
                        </div>
                        <div className="col-md-6">
                          <label htmlFor="google_merchant_id" className="form-label fw-semibold">
                            Google Merchant Center ID <span className="text-muted fw-normal">(Optional)</span>
                          </label>
                          <input
                            id="google_merchant_id"
                            type="text"
                            className="form-control font-monospace small"
                            placeholder="e.g. 123456789"
                            value={data.google_merchant_id || ""}
                            onChange={(e) => setField("google_merchant_id", e.target.value)}
                          />
                        </div>
                        <div className="col-12">
                          <label htmlFor="catalog_feed_url" className="form-label fw-semibold">
                            Live Course Catalog XML Feed URL
                          </label>
                          <div className="input-group">
                            <input
                              id="catalog_feed_url"
                              type="text"
                              readOnly
                              className="form-control font-monospace small"
                              style={{ background: "rgba(148, 163, 184, 0.08)" }}
                              value={CATALOG_FEED_URL}
                            />
                            <button
                              type="button"
                              className="btn btn-outline-secondary d-inline-flex align-items-center"
                              onClick={() => {
                                if (typeof navigator !== "undefined" && navigator.clipboard) {
                                  navigator.clipboard.writeText(CATALOG_FEED_URL).catch(() => {});
                                }
                                setCopiedFeed(true);
                                window.setTimeout(() => setCopiedFeed(false), 2000);
                              }}
                            >
                              <FaIcon name={copiedFeed ? "check" : "file-text"} size={14} className="me-1" />
                              <span>{copiedFeed ? "Copied" : "Copy URL"}</span>
                            </button>
                            <a
                              href="/meta-catalog.xml"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-outline-primary d-inline-flex align-items-center"
                            >
                              <FaIcon name="globe" size={14} className="me-1" />
                              <span>Preview XML</span>
                            </a>
                          </div>
                          <div className="form-text">
                            Format: RSS 2.0 + Google Merchant/Meta namespace (<code>g:id</code>, <code>g:price</code>, <code>g:sale_price</code>, <code>g:image_link</code>).
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {tab === "security" && (
                  <div className="d-flex flex-column gap-4">
                    <div
                      className="p-3 rounded-3 border d-flex flex-wrap align-items-center justify-content-between gap-3"
                      style={{
                        background:
                          data.turnstile_enabled === "1"
                            ? "rgba(34, 181, 115, 0.08)"
                            : "rgba(148, 163, 184, 0.08)",
                        borderColor:
                          data.turnstile_enabled === "1"
                            ? "rgba(34, 181, 115, 0.35)"
                            : "rgba(148, 163, 184, 0.25)",
                      }}
                    >
                      <div>
                        <div className="fw-bold d-flex align-items-center">
                          <FaIcon name="shield-check" size={16} className="text-primary me-2" />
                          <span>Cloudflare Turnstile CAPTCHA</span>
                          <span
                            className="badge rounded-pill ms-2"
                            style={
                              data.turnstile_enabled === "1" &&
                              (data.turnstile_site_key || "").trim() &&
                              hasSecrets.turnstile_secret_key
                                ? { background: "rgba(34, 181, 115, 0.2)", color: "#16a34a" }
                                : { background: "rgba(148, 163, 184, 0.2)", color: "var(--p13-muted, #64748b)" }
                            }
                          >
                            {data.turnstile_enabled === "1"
                              ? (data.turnstile_site_key || "").trim() && hasSecrets.turnstile_secret_key
                                ? "Active"
                                : "Enabled (Add Keys)"
                              : "Inactive"}
                          </span>
                        </div>
                        <div className="small text-muted mt-1">
                          Protects forms against spam &amp; bots without annoying image puzzles. Get free keys from{" "}
                          <a
                            href="https://dash.cloudflare.com/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary"
                          >
                            Cloudflare Dashboard → Turnstile
                          </a>
                          .
                        </div>
                      </div>
                      <div className="form-check form-switch m-0">
                        <input
                          id="turnstile_enabled_switch"
                          type="checkbox"
                          className="form-check-input"
                          role="switch"
                          style={{ width: 46, height: 24, cursor: "pointer" }}
                          checked={data.turnstile_enabled === "1"}
                          onChange={(e) => setField("turnstile_enabled", e.target.checked ? "1" : "0")}
                        />
                        <label htmlFor="turnstile_enabled_switch" className="form-check-label fw-semibold ms-2">
                          {data.turnstile_enabled === "1" ? "ON" : "OFF"}
                        </label>
                      </div>
                    </div>

                    <div className="p-3 rounded-3 border">
                      <h6 className="fw-bold mb-3">API Keys</h6>
                      <div className="row g-3">
                        <div className="col-12">
                          <label htmlFor="turnstile_site_key" className="form-label fw-semibold">
                            Turnstile Site Key (Public)
                          </label>
                          <input
                            id="turnstile_site_key"
                            type="text"
                            autoComplete="off"
                            className="form-control font-monospace small"
                            placeholder="0x4AAAAAAA..."
                            value={data.turnstile_site_key || ""}
                            onChange={(e) => setField("turnstile_site_key", e.target.value)}
                          />
                        </div>
                        <div className="col-12">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <label htmlFor="turnstile_secret_key" className="form-label fw-semibold mb-0">
                              Turnstile Secret Key (Private — Server Only)
                            </label>
                            {hasSecrets.turnstile_secret_key && (
                              <span className="badge bg-success-subtle text-success border">Saved (masked)</span>
                            )}
                          </div>
                          <input
                            id="turnstile_secret_key"
                            type="password"
                            autoComplete="new-password"
                            className="form-control font-monospace small"
                            disabled={clearSecrets.turnstile_secret_key}
                            placeholder={
                              hasSecrets.turnstile_secret_key
                                ? "•••• saved — leave blank to keep"
                                : "0x4AAAAAAA... (never exposed publicly)"
                            }
                            value={data.turnstile_secret_key || ""}
                            onChange={(e) => setField("turnstile_secret_key", e.target.value)}
                          />
                          {hasSecrets.turnstile_secret_key && (
                            <div className="form-check mt-1">
                              <input
                                id="clear_turnstile_secret"
                                type="checkbox"
                                className="form-check-input"
                                checked={clearSecrets.turnstile_secret_key}
                                onChange={(e) =>
                                  setClearSecrets((p) => ({ ...p, turnstile_secret_key: e.target.checked }))
                                }
                              />
                              <label htmlFor="clear_turnstile_secret" className="form-check-label small text-muted">
                                Clear saved Turnstile secret key on update
                              </label>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="p-3 rounded-3 border">
                      <h6 className="fw-bold mb-1">Protected Forms</h6>
                      <p className="small text-muted mb-3">
                        Choose where Cloudflare Turnstile should appear and be enforced server-side.
                      </p>
                      <div className="row g-3">
                        {[
                          { key: "turnstile_on_admission", label: "Online Admission Form", path: "/admission", def: "1" },
                          { key: "turnstile_on_contact", label: "Contact Form", path: "/contact", def: "1" },
                          { key: "turnstile_on_seminar", label: "Seminar Registration", path: "/seminars/[id]/register", def: "1" },
                          { key: "turnstile_on_portal_login", label: "Student Portal Login", path: "/portal/login", def: "1" },
                          { key: "turnstile_on_portal_register", label: "Student Portal Register", path: "/portal/register", def: "1" },
                          { key: "turnstile_on_admin_login", label: "Admin Panel Login (enable after verifying keys)", path: "/admin/login", def: "0" },
                        ].map((item) => {
                          const checked = item.def === "0" ? data[item.key] === "1" : data[item.key] !== "0";
                          return (
                            <div key={item.key} className="col-md-6">
                              <label
                                htmlFor={item.key}
                                className="d-flex align-items-center justify-content-between p-2 rounded border h-100"
                                style={{ background: "rgba(148, 163, 184, 0.06)", cursor: "pointer" }}
                              >
                                <div className="me-2">
                                  <div className="small fw-semibold">{item.label}</div>
                                  <div className="text-muted font-monospace" style={{ fontSize: 11 }}>{item.path}</div>
                                </div>
                                <input
                                  id={item.key}
                                  type="checkbox"
                                  className="form-check-input m-0"
                                  checked={checked}
                                  onChange={(e) => setField(item.key, e.target.checked ? "1" : "0")}
                                />
                              </label>
                            </div>
                          );
                        })}
                      </div>
                      <div className="small text-muted mt-3">
                        <strong>Safety note:</strong> If either key is missing or Turnstile is switched OFF, all forms continue working normally so you can never lock yourself out.
                      </div>
                    </div>
                  </div>
                )}

                {tab === "sms" && (
                  <div className="d-flex flex-column gap-4">
                    {/* Status Header */}
                    <div
                      className="p-3 rounded-3 border d-flex flex-wrap align-items-center justify-content-between gap-3"
                      style={{
                        background: data.sms_enabled === "1" ? "rgba(34, 181, 115, 0.08)" : "rgba(148, 163, 184, 0.08)",
                        borderColor: data.sms_enabled === "1" ? "rgba(34, 181, 115, 0.35)" : "rgba(148, 163, 184, 0.25)",
                      }}
                    >
                      <div>
                        <div className="fw-bold d-flex align-items-center">
                          <FaIcon name="megaphone" size={16} className="text-primary me-2" />
                          <span>Dynamic SMS Gateway</span>
                          <span
                            className="badge rounded-pill ms-2"
                            style={
                              data.sms_enabled === "1" && hasSecrets.sms_api_key
                                ? { background: "rgba(34, 181, 115, 0.2)", color: "#16a34a" }
                                : { background: "rgba(148, 163, 184, 0.2)", color: "var(--p13-muted, #64748b)" }
                            }
                          >
                            {data.sms_enabled === "1"
                              ? hasSecrets.sms_api_key
                                ? "Active"
                                : "Enabled (Add API Key)"
                              : "Inactive"}
                          </span>
                        </div>
                        <div className="small text-muted mt-1">
                          Powers all 14 Manual &amp; Auto-Triggered SMS templates (Admission, Enrollment, Fees, Schedule, Portal, Certificate, Seminar). Overrides <code>.env</code> when filled.
                        </div>
                      </div>
                      <div className="form-check form-switch m-0">
                        <input
                          id="sms_enabled_switch"
                          type="checkbox"
                          className="form-check-input"
                          role="switch"
                          style={{ width: 46, height: 24, cursor: "pointer" }}
                          checked={data.sms_enabled === "1"}
                          onChange={(e) => setField("sms_enabled", e.target.checked ? "1" : "0")}
                        />
                        <label htmlFor="sms_enabled_switch" className="form-check-label fw-semibold ms-2">
                          {data.sms_enabled === "1" ? "ON" : "OFF"}
                        </label>
                      </div>
                    </div>

                    {/* Provider & Credentials */}
                    <div className="p-3 rounded-3 border">
                      <h6 className="fw-bold mb-3">Provider &amp; API Credentials</h6>
                      <div className="row g-3">
                        <div className="col-md-5">
                          <label htmlFor="sms_provider" className="form-label fw-semibold">SMS Provider</label>
                          <select
                            id="sms_provider"
                            className="form-select"
                            value={data.sms_provider || "mram"}
                            onChange={(e) => setField("sms_provider", e.target.value)}
                          >
                            <option value="mram">MRAM Technologies (msg.mram.com.bd)</option>
                            <option value="generic_http">Custom / Existing HTTP API</option>
                            <option value="bulksmsbd">BulkSMSBD</option>
                            <option value="greenweb">Greenweb BD</option>
                            <option value="mimsms">MiMSMS</option>
                            <option value="alphasms">Alpha SMS (sms.net.bd)</option>
                          </select>
                        </div>
                        <div className="col-md-3">
                          <label htmlFor="sms_http_method" className="form-label fw-semibold">HTTP Method</label>
                          <select
                            id="sms_http_method"
                            className="form-select"
                            value={data.sms_http_method === "GET" ? "GET" : "POST"}
                            onChange={(e) => setField("sms_http_method", e.target.value)}
                          >
                            <option value="POST">POST</option>
                            <option value="GET">GET</option>
                          </select>
                        </div>
                        <div className="col-md-4">
                          <label htmlFor="sms_sender_id" className="form-label fw-semibold">Sender ID / Masking</label>
                          <input
                            id="sms_sender_id"
                            type="text"
                            className="form-control font-monospace small"
                            placeholder="INNOVA CBD or 8809601017199"
                            value={data.sms_sender_id || ""}
                            onChange={(e) => setField("sms_sender_id", e.target.value)}
                          />
                          {(data.sms_provider || "mram") === "mram" && (
                            <div className="d-flex flex-wrap gap-1 mt-1">
                              {["INNOVA CBD", "8809601017199"].map((sid) => (
                                <button
                                  key={sid}
                                  type="button"
                                  onClick={() => setField("sms_sender_id", sid)}
                                  className="btn btn-sm py-0 px-2 border"
                                  style={{
                                    fontSize: 11,
                                    background:
                                      data.sms_sender_id === sid
                                        ? "rgba(46, 124, 246, 0.16)"
                                        : "rgba(148, 163, 184, 0.08)",
                                    color: "inherit",
                                  }}
                                >
                                  {sid}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        {(data.sms_provider || "mram") === "mram" && (
                          <div className="col-12 d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 rounded border" style={{ background: "rgba(46, 124, 246, 0.06)" }}>
                            <div className="d-flex flex-wrap align-items-center gap-3">
                              <div className="d-flex align-items-center gap-2">
                                <label htmlFor="sms_label" className="small fw-semibold mb-0">MRAM Label:</label>
                                <select
                                  id="sms_label"
                                  className="form-select form-select-sm"
                                  style={{ width: 150 }}
                                  value={data.sms_label === "promotional" ? "promotional" : "transactional"}
                                  onChange={(e) => setField("sms_label", e.target.value)}
                                >
                                  <option value="transactional">Transactional</option>
                                  <option value="promotional">Promotional</option>
                                </select>
                              </div>
                              <span className="small text-muted">
                                Bangla <code>unicode</code> / English <code>text</code> auto-detected
                              </span>
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              {smsBalanceText && (
                                <span
                                  className="badge rounded-pill px-2 py-1"
                                  style={
                                    smsBalanceText.ok
                                      ? { background: "rgba(34, 181, 115, 0.18)", color: "#16a34a" }
                                      : { background: "rgba(245, 166, 35, 0.2)", color: "#d97706" }
                                  }
                                >
                                  {smsBalanceText.text}
                                </span>
                              )}
                              <button
                                type="button"
                                disabled={smsBalanceBusy}
                                className="btn btn-sm btn-outline-primary"
                                onClick={async () => {
                                  setSmsBalanceBusy(true);
                                  setSmsBalanceText(null);
                                  try {
                                    const res = await apiFetch<{ balance?: string }>("/admin/sms/balance", {
                                      authRole: "admin",
                                    });
                                    setSmsBalanceText({
                                      ok: true,
                                      text: `Balance: ${res.data?.balance || "OK"}`,
                                    });
                                  } catch (err) {
                                    setSmsBalanceText({
                                      ok: false,
                                      text: err instanceof Error ? err.message : "Balance check failed",
                                    });
                                  } finally {
                                    setSmsBalanceBusy(false);
                                  }
                                }}
                              >
                                {smsBalanceBusy ? "Checking..." : "Check Balance"}
                              </button>
                            </div>
                          </div>
                        )}
                        <div className="col-12">
                          <label htmlFor="sms_api_url" className="form-label fw-semibold">
                            API Endpoint URL
                          </label>
                          <input
                            id="sms_api_url"
                            type="url"
                            className={`form-control font-monospace small ${fieldErrors.sms_api_url ? "is-invalid" : ""}`}
                            placeholder={SMS_PROVIDER_URLS[data.sms_provider || "generic_http"] || "https://..."}
                            value={data.sms_api_url || ""}
                            onChange={(e) => setField("sms_api_url", e.target.value)}
                          />
                          <div className="form-text">
                            Leave blank to auto-use the selected provider&apos;s default URL.
                          </div>
                          {fieldErrors.sms_api_url?.[0] && (
                            <div className="invalid-feedback">{fieldErrors.sms_api_url[0]}</div>
                          )}
                        </div>
                        <div className="col-12">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <label htmlFor="sms_api_key" className="form-label fw-semibold mb-0">
                              API Key / Token (Masked — Server Only)
                            </label>
                            {hasSecrets.sms_api_key && (
                              <span className="badge bg-success-subtle text-success border">Saved (masked)</span>
                            )}
                          </div>
                          <input
                            id="sms_api_key"
                            type="password"
                            autoComplete="new-password"
                            className="form-control font-monospace small"
                            disabled={clearSecrets.sms_api_key}
                            placeholder={hasSecrets.sms_api_key ? "•••• saved — leave blank to keep" : "Paste your SMS API Key or Token"}
                            value={data.sms_api_key || ""}
                            onChange={(e) => setField("sms_api_key", e.target.value)}
                          />
                          {hasSecrets.sms_api_key && (
                            <div className="form-check mt-1">
                              <input
                                id="clear_sms_api_key"
                                type="checkbox"
                                className="form-check-input"
                                checked={clearSecrets.sms_api_key}
                                onChange={(e) => setClearSecrets((p) => ({ ...p, sms_api_key: e.target.checked }))}
                              />
                              <label htmlFor="clear_sms_api_key" className="form-check-label small text-muted">
                                Clear saved SMS API key on update
                              </label>
                            </div>
                          )}
                        </div>

                        {(data.sms_provider || "generic_http") === "generic_http" && (
                          <>
                            <div className="col-6 col-md-3">
                              <label htmlFor="sms_param_key" className="form-label small fw-semibold">Key Param Name</label>
                              <input id="sms_param_key" type="text" className="form-control form-control-sm font-monospace" value={data.sms_param_key || "api_key"} onChange={(e) => setField("sms_param_key", e.target.value)} />
                            </div>
                            <div className="col-6 col-md-3">
                              <label htmlFor="sms_param_sender" className="form-label small fw-semibold">Sender Param</label>
                              <input id="sms_param_sender" type="text" className="form-control form-control-sm font-monospace" value={data.sms_param_sender || "senderid"} onChange={(e) => setField("sms_param_sender", e.target.value)} />
                            </div>
                            <div className="col-6 col-md-3">
                              <label htmlFor="sms_param_to" className="form-label small fw-semibold">Phone Param</label>
                              <input id="sms_param_to" type="text" className="form-control form-control-sm font-monospace" value={data.sms_param_to || "contacts"} onChange={(e) => setField("sms_param_to", e.target.value)} />
                            </div>
                            <div className="col-6 col-md-3">
                              <label htmlFor="sms_param_message" className="form-label small fw-semibold">Message Param</label>
                              <input id="sms_param_message" type="text" className="form-control form-control-sm font-monospace" value={data.sms_param_message || "msg"} onChange={(e) => setField("sms_param_message", e.target.value)} />
                            </div>
                          </>
                        )}

                        {data.sms_provider === "mimsms" && (
                          <div className="col-md-6">
                            <label htmlFor="sms_param_sender" className="form-label small fw-semibold">MiMSMS UserName (Email)</label>
                            <input id="sms_param_sender" type="text" className="form-control form-control-sm" placeholder="user@example.com" value={data.sms_param_sender || ""} onChange={(e) => setField("sms_param_sender", e.target.value)} />
                          </div>
                        )}

                        <div className="col-md-3">
                          <label htmlFor="sms_country_prefix" className="form-label fw-semibold">Country Prefix</label>
                          <input id="sms_country_prefix" type="text" className="form-control font-monospace small" placeholder="88" value={data.sms_country_prefix || "88"} onChange={(e) => setField("sms_country_prefix", e.target.value)} />
                        </div>
                        <div className="col-md-4">
                          <label htmlFor="sms_contact_phone" className="form-label fw-semibold">Helpline in SMS</label>
                          <input id="sms_contact_phone" type="text" className="form-control small" placeholder="01844463954" value={data.sms_contact_phone || ""} onChange={(e) => setField("sms_contact_phone", e.target.value)} />
                        </div>
                        <div className="col-md-5">
                          <label htmlFor="sms_brand_name" className="form-label fw-semibold">Brand Name in SMS</label>
                          <input id="sms_brand_name" type="text" className="form-control small" placeholder="ইনোভা কম্পিউটার্স বিডি" value={data.sms_brand_name || ""} onChange={(e) => setField("sms_brand_name", e.target.value)} />
                        </div>
                      </div>
                    </div>

                    {/* Automatic Event-Triggered SMS Templates */}
                    <div className="p-3 rounded-3 border">
                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                        <h6 className="fw-bold mb-0">
                          <i className="ph ph-lightning text-primary me-2" />
                          Automatic Event-Triggered SMS ({AUTO_SMS_TEMPLATES.length})
                        </h6>
                        <span className="small text-muted">
                          {AUTO_SMS_TEMPLATES.filter((t) => data[t.autoKey!] === "1").length} / {AUTO_SMS_TEMPLATES.length} auto-send ON
                        </span>
                      </div>
                      <p className="small text-muted mb-3">
                        Toggle each trigger ON/OFF independently. Click any placeholder badge to append it to that template. Remember to click <strong>Save Settings</strong> below after changes.
                      </p>
                      <div className="row g-3">
                        {AUTO_SMS_TEMPLATES.map((tpl) => {
                          const fieldKey = `sms_tpl_${tpl.key}`;
                          const autoKey = tpl.autoKey!;
                          const isAutoOn = data[autoKey] === "1";
                          return (
                            <div key={tpl.key} className="col-12">
                              <div
                                className="p-3 rounded-3 border"
                                style={{
                                  background: isAutoOn ? "rgba(34, 181, 115, 0.05)" : "rgba(148, 163, 184, 0.04)",
                                  borderColor: isAutoOn ? "rgba(34, 181, 115, 0.3)" : undefined,
                                }}
                              >
                                <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-2">
                                  <div>
                                    <label htmlFor={fieldKey} className="form-label small fw-bold mb-0 d-block">
                                      {tpl.label}
                                    </label>
                                    <div className="text-muted" style={{ fontSize: "0.75rem" }}>
                                      {tpl.hint}
                                    </div>
                                  </div>
                                  <div className="d-flex align-items-center gap-3">
                                    {smsDefaults[tpl.key] && (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-link text-decoration-none p-0 small"
                                        onClick={() => setField(fieldKey, smsDefaults[tpl.key])}
                                      >
                                        Reset Default
                                      </button>
                                    )}
                                    <div className="form-check form-switch mb-0">
                                      <input
                                        id={autoKey}
                                        type="checkbox"
                                        role="switch"
                                        className="form-check-input"
                                        checked={isAutoOn}
                                        onChange={(e) => setField(autoKey, e.target.checked ? "1" : "0")}
                                      />
                                      <label htmlFor={autoKey} className="form-check-label small fw-semibold">
                                        {isAutoOn ? "Auto ON" : "Auto OFF"}
                                      </label>
                                    </div>
                                  </div>
                                </div>
                                <textarea
                                  id={fieldKey}
                                  rows={2}
                                  className="form-control form-control-sm"
                                  style={!isAutoOn ? { opacity: 0.65 } : undefined}
                                  value={data[fieldKey] ?? ""}
                                  onChange={(e) => setField(fieldKey, e.target.value)}
                                />
                                {!isAutoOn && (
                                  <div className="small text-muted mt-1" style={{ fontSize: "0.72rem" }}>
                                    OFF — এই template-এর জন্য কোনো SMS যাবে না।
                                  </div>
                                )}
                                <div className="d-flex flex-wrap align-items-center gap-1 mt-2">
                                  <span className="text-muted me-1" style={{ fontSize: "0.72rem" }}>Insert:</span>
                                  {tpl.tokens.map((tok) => (
                                    <button
                                      key={tok}
                                      type="button"
                                      className="btn btn-sm py-0 px-2 border font-monospace"
                                      style={{
                                        fontSize: "0.72rem",
                                        textTransform: "none",
                                        background: "rgba(46, 124, 246, 0.08)",
                                        color: "inherit",
                                        borderColor: "rgba(46, 124, 246, 0.25)",
                                      }}
                                      onClick={() => {
                                        const cur = data[fieldKey] || "";
                                        const sep = cur && !cur.endsWith(" ") ? " " : "";
                                        setField(fieldKey, `${cur}${sep}${tok}`);
                                      }}
                                    >
                                      {tok}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Manual Student & Batch SMS Templates */}
                    <div className="p-3 rounded-3 border">
                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                        <h6 className="fw-bold mb-0">
                          <i className="ph ph-chats-circle text-primary me-2" />
                          Manual Student &amp; Batch SMS ({MANUAL_SMS_TEMPLATES.length})
                        </h6>
                        <span className="small text-muted">
                          {MANUAL_SMS_TEMPLATES.filter((t) => data[t.autoKey!] !== "0").length} / {MANUAL_SMS_TEMPLATES.length} enabled
                        </span>
                      </div>
                      <p className="small text-muted mb-3">
                        Used when staff click SMS buttons inside Student View or Batch Group SMS. Turn OFF any template to block sending SMS for it.
                      </p>
                      <div className="row g-3">
                        {MANUAL_SMS_TEMPLATES.map((tpl) => {
                          const fieldKey = `sms_tpl_${tpl.key}`;
                          const enableKey = tpl.autoKey!;
                          const isEnabled = data[enableKey] !== "0";
                          return (
                            <div key={tpl.key} className="col-12">
                              <div
                                className="p-3 rounded-3 border"
                                style={{
                                  background: isEnabled ? "rgba(34, 181, 115, 0.05)" : "rgba(148, 163, 184, 0.04)",
                                  borderColor: isEnabled ? "rgba(34, 181, 115, 0.3)" : undefined,
                                }}
                              >
                                <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-2">
                                  <div>
                                    <label htmlFor={fieldKey} className="form-label small fw-bold mb-0 d-block">
                                      {tpl.label}
                                    </label>
                                    <div className="text-muted" style={{ fontSize: "0.75rem" }}>
                                      {tpl.hint}
                                    </div>
                                  </div>
                                  <div className="d-flex align-items-center gap-3">
                                    {smsDefaults[tpl.key] && (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-link text-decoration-none p-0 small"
                                        onClick={() => setField(fieldKey, smsDefaults[tpl.key])}
                                      >
                                        Reset Default
                                      </button>
                                    )}
                                    <div className="form-check form-switch mb-0">
                                      <input
                                        id={enableKey}
                                        type="checkbox"
                                        role="switch"
                                        className="form-check-input"
                                        checked={isEnabled}
                                        onChange={(e) => setField(enableKey, e.target.checked ? "1" : "0")}
                                      />
                                      <label htmlFor={enableKey} className="form-check-label small fw-semibold">
                                        {isEnabled ? "ON" : "OFF"}
                                      </label>
                                    </div>
                                  </div>
                                </div>
                                <textarea
                                  id={fieldKey}
                                  rows={2}
                                  className="form-control form-control-sm"
                                  style={!isEnabled ? { opacity: 0.65 } : undefined}
                                  value={data[fieldKey] ?? ""}
                                  onChange={(e) => setField(fieldKey, e.target.value)}
                                />
                                {!isEnabled && (
                                  <div className="small text-muted mt-1" style={{ fontSize: "0.72rem" }}>
                                    OFF — এই template-এর জন্য কোনো SMS যাবে না।
                                  </div>
                                )}
                                <div className="d-flex flex-wrap align-items-center gap-1 mt-2">
                                  <span className="text-muted me-1" style={{ fontSize: "0.72rem" }}>Insert:</span>
                                  {tpl.tokens.map((tok) => (
                                    <button
                                      key={tok}
                                      type="button"
                                      className="btn btn-sm py-0 px-2 border font-monospace"
                                      style={{
                                        fontSize: "0.72rem",
                                        textTransform: "none",
                                        background: "rgba(46, 124, 246, 0.08)",
                                        color: "inherit",
                                        borderColor: "rgba(46, 124, 246, 0.25)",
                                      }}
                                      onClick={() => {
                                        const cur = data[fieldKey] || "";
                                        const sep = cur && !cur.endsWith(" ") ? " " : "";
                                        setField(fieldKey, `${cur}${sep}${tok}`);
                                      }}
                                    >
                                      {tok}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Test SMS Box */}
                    <div className="p-3 rounded-3 border" style={{ background: "rgba(46, 124, 246, 0.05)" }}>
                      <h6 className="fw-bold mb-1">Send Test SMS</h6>
                      <p className="small text-muted mb-3">
                        Save your settings first, then send a test SMS to verify your gateway works live.
                      </p>
                      <div className="row g-2 align-items-end">
                        <div className="col-md-4">
                          <label htmlFor="test_sms_phone" className="form-label small fw-semibold">Recipient Phone</label>
                          <input
                            id="test_sms_phone"
                            type="tel"
                            className="form-control form-control-sm"
                            placeholder="01XXXXXXXXX"
                            value={testSmsPhone}
                            onChange={(e) => setTestSmsPhone(e.target.value)}
                          />
                        </div>
                        <div className="col-md-5">
                          <label htmlFor="test_sms_msg" className="form-label small fw-semibold">Message</label>
                          <input
                            id="test_sms_msg"
                            type="text"
                            className="form-control form-control-sm"
                            value={testSmsMsg}
                            onChange={(e) => setTestSmsMsg(e.target.value)}
                          />
                        </div>
                        <div className="col-md-3">
                          <button
                            type="button"
                            disabled={testSmsBusy || !testSmsPhone.trim()}
                            className="btn btn-sm btn-outline-primary w-100"
                            onClick={async () => {
                              setTestSmsBusy(true);
                              setTestSmsResult(null);
                              try {
                                const res = await apiFetch("/admin/sms/test", {
                                  method: "POST",
                                  authRole: "admin",
                                  body: { phone: testSmsPhone.trim(), message: testSmsMsg.trim() },
                                });
                                setTestSmsResult({ ok: true, text: res.message || "Test SMS sent!" });
                              } catch (err) {
                                setTestSmsResult({ ok: false, text: err instanceof Error ? err.message : "Test SMS failed." });
                              } finally {
                                setTestSmsBusy(false);
                              }
                            }}
                          >
                            {testSmsBusy ? "Sending..." : "Send Test SMS"}
                          </button>
                        </div>
                      </div>
                      {testSmsResult && (
                        <div className={`alert py-2 px-3 small mt-3 mb-0 ${testSmsResult.ok ? "alert-success" : "alert-warning"}`}>
                          {testSmsResult.text}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {tab === "payments" && (
                  <div className="d-flex flex-column gap-4">
                    {/* bKash Payment Gateway */}
                    <div className="p-3 rounded-3 border" style={{ borderColor: "rgba(226, 19, 110, 0.3)" }}>
                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                        <div className="d-flex align-items-center gap-2">
                          <span className="badge rounded-pill px-3 py-1 text-white" style={{ background: "#E2136E" }}>
                            bKash
                          </span>
                          <h6 className="fw-bold mb-0">bKash Checkout Gateway</h6>
                          <span
                            className="badge rounded-pill"
                            style={
                              data.bkash_enabled === "1"
                                ? { background: "rgba(34, 181, 115, 0.16)", color: "#16a34a" }
                                : { background: "rgba(148, 163, 184, 0.2)", color: "var(--p13-muted, #64748b)" }
                            }
                          >
                            {data.bkash_enabled === "1" ? "Active" : "Inactive"}
                          </span>
                        </div>
                        <div className="form-check form-switch m-0">
                          <input
                            id="bkash_enabled"
                            type="checkbox"
                            className="form-check-input"
                            role="switch"
                            style={{ width: 44, height: 22, cursor: "pointer" }}
                            checked={data.bkash_enabled === "1"}
                            onChange={(e) => setField("bkash_enabled", e.target.checked ? "1" : "0")}
                          />
                          <label htmlFor="bkash_enabled" className="form-check-label small fw-semibold ms-2">
                            {data.bkash_enabled === "1" ? "ON" : "OFF"}
                          </label>
                        </div>
                      </div>
                      <p className="small text-muted mb-3">
                        Values entered here override server <code>.env</code> credentials. Leave key fields blank to keep existing saved/<code>.env</code> credentials.
                      </p>
                      <div className="row g-3">
                        <div className="col-md-4">
                          <label htmlFor="bkash_mode" className="form-label fw-semibold">Mode</label>
                          <select
                            id="bkash_mode"
                            className="form-select"
                            value={data.bkash_mode === "sandbox" ? "sandbox" : "live"}
                            onChange={(e) => setField("bkash_mode", e.target.value)}
                          >
                            <option value="live">Live (Production)</option>
                            <option value="sandbox">Sandbox (Testing)</option>
                          </select>
                        </div>
                        <div className="col-md-8">
                          <label htmlFor="bkash_merchant_number" className="form-label fw-semibold">
                            bKash Merchant / Wallet Number <span className="text-muted fw-normal">(Optional display)</span>
                          </label>
                          <input
                            id="bkash_merchant_number"
                            type="text"
                            className="form-control font-monospace small"
                            placeholder="01XXXXXXXXX"
                            value={data.bkash_merchant_number || ""}
                            onChange={(e) => setField("bkash_merchant_number", e.target.value)}
                          />
                        </div>
                        <div className="col-md-6">
                          <label htmlFor="bkash_app_key" className="form-label fw-semibold">App Key</label>
                          <input
                            id="bkash_app_key"
                            type="text"
                            autoComplete="off"
                            className="form-control font-monospace small"
                            placeholder="bKash Checkout App Key"
                            value={data.bkash_app_key || ""}
                            onChange={(e) => setField("bkash_app_key", e.target.value)}
                          />
                        </div>
                        <div className="col-md-6">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <label htmlFor="bkash_app_secret" className="form-label fw-semibold mb-0">App Secret</label>
                            {hasSecrets.bkash_app_secret && (
                              <span className="badge bg-success-subtle text-success border">Saved (masked)</span>
                            )}
                          </div>
                          <input
                            id="bkash_app_secret"
                            type="password"
                            autoComplete="new-password"
                            className="form-control font-monospace small"
                            disabled={clearSecrets.bkash_app_secret}
                            placeholder={hasSecrets.bkash_app_secret ? "•••• saved — leave blank to keep" : "Enter bKash App Secret"}
                            value={data.bkash_app_secret || ""}
                            onChange={(e) => setField("bkash_app_secret", e.target.value)}
                          />
                          {hasSecrets.bkash_app_secret && (
                            <div className="form-check mt-1">
                              <input
                                id="clear_bkash_app_secret"
                                type="checkbox"
                                className="form-check-input"
                                checked={clearSecrets.bkash_app_secret}
                                onChange={(e) => setClearSecrets((p) => ({ ...p, bkash_app_secret: e.target.checked }))}
                              />
                              <label htmlFor="clear_bkash_app_secret" className="form-check-label small text-muted">
                                Clear saved App Secret
                              </label>
                            </div>
                          )}
                        </div>
                        <div className="col-md-6">
                          <label htmlFor="bkash_username" className="form-label fw-semibold">Username</label>
                          <input
                            id="bkash_username"
                            type="text"
                            autoComplete="off"
                            className="form-control font-monospace small"
                            placeholder="bKash API Username"
                            value={data.bkash_username || ""}
                            onChange={(e) => setField("bkash_username", e.target.value)}
                          />
                        </div>
                        <div className="col-md-6">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <label htmlFor="bkash_password" className="form-label fw-semibold mb-0">Password</label>
                            {hasSecrets.bkash_password && (
                              <span className="badge bg-success-subtle text-success border">Saved (masked)</span>
                            )}
                          </div>
                          <input
                            id="bkash_password"
                            type="password"
                            autoComplete="new-password"
                            className="form-control font-monospace small"
                            disabled={clearSecrets.bkash_password}
                            placeholder={hasSecrets.bkash_password ? "•••• saved — leave blank to keep" : "Enter bKash API Password"}
                            value={data.bkash_password || ""}
                            onChange={(e) => setField("bkash_password", e.target.value)}
                          />
                          {hasSecrets.bkash_password && (
                            <div className="form-check mt-1">
                              <input
                                id="clear_bkash_password"
                                type="checkbox"
                                className="form-check-input"
                                checked={clearSecrets.bkash_password}
                                onChange={(e) => setClearSecrets((p) => ({ ...p, bkash_password: e.target.checked }))}
                              />
                              <label htmlFor="clear_bkash_password" className="form-check-label small text-muted">
                                Clear saved Password
                              </label>
                            </div>
                          )}
                        </div>
                        <div className="col-12">
                          <label htmlFor="bkash_instructions" className="form-label fw-semibold">
                            Student Payment Note <span className="text-muted fw-normal">(Optional)</span>
                          </label>
                          <textarea
                            id="bkash_instructions"
                            rows={2}
                            className="form-control small"
                            placeholder="Optional instructions shown on student portal payments page..."
                            value={data.bkash_instructions || ""}
                            onChange={(e) => setField("bkash_instructions", e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Nagad Payment Gateway */}
                    <div className="p-3 rounded-3 border" style={{ borderColor: "rgba(246, 146, 30, 0.4)" }}>
                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                        <div className="d-flex align-items-center gap-2">
                          <span className="badge rounded-pill px-3 py-1 text-white" style={{ background: "#F6921E" }}>
                            Nagad
                          </span>
                          <h6 className="fw-bold mb-0">Nagad Payment Gateway</h6>
                          <span
                            className="badge rounded-pill"
                            style={
                              data.nagad_enabled === "1"
                                ? { background: "rgba(34, 181, 115, 0.16)", color: "#16a34a" }
                                : { background: "rgba(148, 163, 184, 0.2)", color: "var(--p13-muted, #64748b)" }
                            }
                          >
                            {data.nagad_enabled === "1" ? "Active" : "Inactive"}
                          </span>
                        </div>
                        <div className="form-check form-switch m-0">
                          <input
                            id="nagad_enabled"
                            type="checkbox"
                            className="form-check-input"
                            role="switch"
                            style={{ width: 44, height: 22, cursor: "pointer" }}
                            checked={data.nagad_enabled === "1"}
                            onChange={(e) => setField("nagad_enabled", e.target.checked ? "1" : "0")}
                          />
                          <label htmlFor="nagad_enabled" className="form-check-label small fw-semibold ms-2">
                            {data.nagad_enabled === "1" ? "ON" : "OFF"}
                          </label>
                        </div>
                      </div>

                      <div className="row g-3">
                        <div className="col-md-4">
                          <label htmlFor="nagad_integration_type" className="form-label fw-semibold">Integration Type</label>
                          <select
                            id="nagad_integration_type"
                            className="form-select"
                            value={data.nagad_integration_type === "api" ? "api" : "manual"}
                            onChange={(e) => setField("nagad_integration_type", e.target.value)}
                          >
                            <option value="manual">Manual TrxID Verification</option>
                            <option value="api">Official Merchant API Checkout</option>
                          </select>
                        </div>
                        <div className="col-md-4">
                          <label htmlFor="nagad_mode" className="form-label fw-semibold">Mode</label>
                          <select
                            id="nagad_mode"
                            className="form-select"
                            value={data.nagad_mode === "live" ? "live" : "sandbox"}
                            onChange={(e) => setField("nagad_mode", e.target.value)}
                          >
                            <option value="sandbox">Sandbox (Testing)</option>
                            <option value="live">Live (Production)</option>
                          </select>
                        </div>
                        <div className="col-md-4">
                          <label htmlFor="nagad_merchant_number" className="form-label fw-semibold">
                            Nagad Number (Wallet / Merchant)
                          </label>
                          <input
                            id="nagad_merchant_number"
                            type="text"
                            className="form-control font-monospace small"
                            placeholder="01XXXXXXXXX"
                            value={data.nagad_merchant_number || ""}
                            onChange={(e) => setField("nagad_merchant_number", e.target.value)}
                          />
                        </div>

                        {data.nagad_integration_type === "api" && (
                          <>
                            <div className="col-md-6">
                              <label htmlFor="nagad_merchant_id" className="form-label fw-semibold">
                                Nagad Merchant ID
                              </label>
                              <input
                                id="nagad_merchant_id"
                                type="text"
                                autoComplete="off"
                                className="form-control font-monospace small"
                                placeholder="e.g. 683002007104225"
                                value={data.nagad_merchant_id || ""}
                                onChange={(e) => setField("nagad_merchant_id", e.target.value)}
                              />
                            </div>
                            <div className="col-md-6">
                              <label htmlFor="nagad_callback_url" className="form-label fw-semibold">
                                Merchant Callback URL
                              </label>
                              <input
                                id="nagad_callback_url"
                                type="text"
                                readOnly
                                className="form-control font-monospace small"
                                style={{ background: "rgba(148, 163, 184, 0.08)" }}
                                value={`${SITE_PUBLIC_URL}/api/v1/nagad/callback`}
                              />
                            </div>
                            <div className="col-12">
                              <label htmlFor="nagad_public_key" className="form-label fw-semibold">
                                Nagad PG Public Key (PEM / Base64)
                              </label>
                              <textarea
                                id="nagad_public_key"
                                rows={3}
                                className="form-control font-monospace small"
                                placeholder="-----BEGIN PUBLIC KEY----- ..."
                                value={data.nagad_public_key || ""}
                                onChange={(e) => setField("nagad_public_key", e.target.value)}
                              />
                            </div>
                            <div className="col-12">
                              <div className="d-flex justify-content-between align-items-center mb-1">
                                <label htmlFor="nagad_private_key" className="form-label fw-semibold mb-0">
                                  Merchant Private Key (Masked — Server Only)
                                </label>
                                {hasSecrets.nagad_private_key && (
                                  <span className="badge bg-success-subtle text-success border">Saved (masked)</span>
                                )}
                              </div>
                              <textarea
                                id="nagad_private_key"
                                rows={3}
                                autoComplete="new-password"
                                className="form-control font-monospace small"
                                disabled={clearSecrets.nagad_private_key}
                                placeholder={
                                  hasSecrets.nagad_private_key
                                    ? "•••• saved — leave blank to keep"
                                    : "-----BEGIN PRIVATE KEY----- ..."
                                }
                                value={data.nagad_private_key || ""}
                                onChange={(e) => setField("nagad_private_key", e.target.value)}
                              />
                              {hasSecrets.nagad_private_key && (
                                <div className="form-check mt-1">
                                  <input
                                    id="clear_nagad_private_key"
                                    type="checkbox"
                                    className="form-check-input"
                                    checked={clearSecrets.nagad_private_key}
                                    onChange={(e) =>
                                      setClearSecrets((p) => ({ ...p, nagad_private_key: e.target.checked }))
                                    }
                                  />
                                  <label htmlFor="clear_nagad_private_key" className="form-check-label small text-muted">
                                    Clear saved Nagad Private Key
                                  </label>
                                </div>
                              )}
                            </div>
                          </>
                        )}

                        <div className="col-12">
                          <label htmlFor="nagad_instructions" className="form-label fw-semibold">
                            Student Instructions (Manual / Checkout Note)
                          </label>
                          <textarea
                            id="nagad_instructions"
                            rows={2}
                            className="form-control small"
                            placeholder="e.g. Send Money / Merchant Payment to 01XXXXXXXXX and enter your Sender Number + TrxID below."
                            value={data.nagad_instructions || ""}
                            onChange={(e) => setField("nagad_instructions", e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Fee Collection Auto-Post to Income */}
                    <div className="p-3 rounded-3 border">
                      <h6 className="fw-bold mb-1">Fee Collection Auto-Post to Income</h6>
                      <p className="small text-muted mb-3">
                        Approved fees dated on or after the effective date auto-post to Income in the selected
                        collecting branch (Head Office #1 or Khaserhat #3). Past entries remain untouched.
                      </p>
                      <div className="row g-3">
                        <div className="col-md-6">
                          <label htmlFor="fee_auto_income_enabled" className="form-label fw-semibold">
                            Auto-Post Status
                          </label>
                          <select
                            id="fee_auto_income_enabled"
                            className="form-select"
                            value={data.fee_auto_income_enabled === "0" ? "0" : "1"}
                            onChange={(e) => setField("fee_auto_income_enabled", e.target.value)}
                          >
                            <option value="1">Enabled</option>
                            <option value="0">Disabled</option>
                          </select>
                        </div>
                        <div className="col-md-6">
                          <label htmlFor="fee_auto_income_effective_date" className="form-label fw-semibold">
                            Effective Go-Live Date (by Paid Date)
                          </label>
                          <input
                            id="fee_auto_income_effective_date"
                            type="date"
                            className="form-control"
                            value={data.fee_auto_income_effective_date || "2026-12-20"}
                            onChange={(e) => setField("fee_auto_income_effective_date", e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <Can perm="setting-edit">
                  <div className="tile-footer mt-4">
                    <button type="submit" disabled={saving} className="btn btn-primary">
                      {saving ? "Saving..." : "Update Settings"}
                    </button>
                  </div>
                </Can>
              </form>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
