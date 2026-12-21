"use client";

import { useEffect, useMemo, useState } from "react";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { FaIcon } from "@/components/admin/FaIcon";
import { SkeletonBlock, CardSkeleton } from "@/components/ui/Skeleton";
import { apiFetch, assetUrl } from "@/lib/api";

type SeoTab = "global" | "pages" | "audit";

interface PageSeoItem {
  id: number;
  path: string;
  page_label?: string | null;
  focus_keyword?: string | null;
  meta_title?: string | null;
  meta_description?: string | null;
  meta_keywords?: string | null;
  canonical_url?: string | null;
  robots?: string | null;
  og_title?: string | null;
  og_description?: string | null;
  og_image?: string | null;
  og_image_url?: string | null;
  og_type?: string | null;
  twitter_card?: string | null;
  schema_json?: string | null;
  is_active: boolean;
}

interface SeoManifestEntry {
  id: number;
  title?: string;
  updated_at?: string | null;
}

interface SeoManifest {
  courses?: SeoManifestEntry[];
  blogs?: SeoManifestEntry[];
  services?: SeoManifestEntry[];
  products?: SeoManifestEntry[];
  seminars?: SeoManifestEntry[];
  instructors?: SeoManifestEntry[];
  stories?: SeoManifestEntry[];
}

const SITE_PUBLIC_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://innovacomputersbd.com").replace(/\/+$/, "");

const PRESET_PAGES: Array<{ path: string; label: string }> = [
  { path: "/", label: "Homepage" },
  { path: "/courses", label: "All Courses" },
  { path: "/admission", label: "Online Admission" },
  { path: "/about", label: "About Us" },
  { path: "/contact", label: "Contact Us" },
  { path: "/freelancing", label: "Freelancing & Career" },
  { path: "/blogs", label: "Blogs" },
  { path: "/services", label: "Services" },
  { path: "/products", label: "Products" },
  { path: "/seminars", label: "Free Seminars" },
  { path: "/instructors", label: "Instructors" },
  { path: "/successstory", label: "Success Stories" },
  { path: "/concerns", label: "Sister Concerns" },
  { path: "/gallery", label: "Photo Gallery" },
  { path: "/team", label: "Our Team" },
  { path: "/workflow", label: "How We Work" },
  { path: "/faq", label: "FAQ" },
  { path: "/certificate-verify", label: "Certificate Verify" },
  { path: "/privacy-policy", label: "Privacy Policy" },
  { path: "/terms-conditions", label: "Terms & Conditions" },
];

const EMPTY_FORM = {
  path: "/",
  page_label: "",
  focus_keyword: "",
  meta_title: "",
  meta_description: "",
  meta_keywords: "",
  canonical_url: "",
  robots: "index, follow",
  og_title: "",
  og_description: "",
  og_type: "website",
  twitter_card: "summary_large_image",
  schema_json: "",
  is_active: true,
};

const SUBTLE_BOX: React.CSSProperties = {
  background: "rgba(148, 163, 184, 0.08)",
  borderColor: "rgba(148, 163, 184, 0.25)",
};

const BLUE_TINT_BOX: React.CSSProperties = {
  background: "rgba(46, 124, 246, 0.06)",
  borderColor: "rgba(46, 124, 246, 0.22)",
};

function splitTags(raw?: string | null): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

function calcSeoScore(params: {
  title: string;
  description: string;
  focusKeyword: string;
  keywords: string;
  hasOgImage: boolean;
  robots: string;
}) {
  const title = params.title.trim();
  const desc = params.description.trim();
  const kw = params.focusKeyword.trim().toLowerCase();
  const checks: Array<{ ok: boolean; label: string; hint: string }> = [
    {
      ok: title.length >= 25 && title.length <= 65,
      label: `Title length (${title.length}/60)`,
      hint: "Aim for 30–60 characters so Google doesn't truncate it.",
    },
    {
      ok: desc.length >= 90 && desc.length <= 165,
      label: `Meta description (${desc.length}/160)`,
      hint: "Aim for 120–160 plain-text characters.",
    },
    {
      ok: Boolean(kw && title.toLowerCase().includes(kw)),
      label: "Focus keyword in Title",
      hint: kw ? `Include "${params.focusKeyword}" naturally in the title.` : "Add a focus keyword to evaluate.",
    },
    {
      ok: Boolean(kw && desc.toLowerCase().includes(kw)),
      label: "Focus keyword in Description",
      hint: kw ? `Include "${params.focusKeyword}" naturally in description.` : "Add a focus keyword to evaluate.",
    },
    {
      ok: splitTags(params.keywords).length >= 2 || Boolean(kw),
      label: "Target keywords configured",
      hint: "Add comma-separated ranking keywords (Bengali + English).",
    },
    {
      ok: params.hasOgImage,
      label: "Open Graph share image (1200×630)",
      hint: "Upload a crisp social preview image for Facebook/WhatsApp/X.",
    },
    {
      ok: !params.robots.includes("noindex"),
      label: "Search engine indexable",
      hint: "Public pages should use index, follow.",
    },
  ];
  const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  return { score, checks };
}

function SerpPreview({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}) {
  const displayUrl = `${SITE_PUBLIC_URL}${path === "/" ? "" : path}`;
  return (
    <div className="p-3 rounded-3 border" style={SUBTLE_BOX}>
      <div className="small text-uppercase fw-semibold text-muted mb-2" style={{ letterSpacing: "0.06em" }}>
        Google Search Preview
      </div>
      <div className="small text-success mb-1 text-truncate">{displayUrl}</div>
      <div className="fw-semibold mb-1" style={{ color: "#1a73e8", fontSize: 17, lineHeight: 1.3 }}>
        {title || "No meta title set yet"}
      </div>
      <div className="small text-muted" style={{ lineHeight: 1.45 }}>
        {description || "No meta description set yet — add 120–160 plain-text characters."}
      </div>
    </div>
  );
}

function SocialPreview({
  title,
  description,
  imageUrl,
  path,
}: {
  title: string;
  description: string;
  imageUrl: string;
  path: string;
}) {
  const domain = SITE_PUBLIC_URL.replace(/^https?:\/\//i, "").toUpperCase();
  return (
    <div className="rounded-3 border overflow-hidden" style={SUBTLE_BOX}>
      <div className="px-3 py-2 small text-uppercase fw-semibold text-muted border-bottom" style={{ letterSpacing: "0.06em" }}>
        Facebook / WhatsApp / X Card Preview ({path})
      </div>
      <div
        className="w-100 d-flex align-items-center justify-content-center"
        style={{ height: 180, background: "rgba(46, 124, 246, 0.08)", overflow: "hidden" }}
      >
        {imageUrl ? (
          <img src={imageUrl} alt="Open Graph preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <div className="text-center text-muted small p-3">
            <FaIcon name="image" size={24} className="mb-1 d-block mx-auto opacity-50" />
            Recommended size: 1200 × 630 px
          </div>
        )}
      </div>
      <div className="p-3">
        <div className="text-uppercase text-muted" style={{ fontSize: 11, letterSpacing: "0.04em" }}>
          {domain}
        </div>
        <div className="fw-semibold mt-1 text-truncate">
          {title || "No meta title set yet"}
        </div>
        <div className="small text-muted mt-1" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {description || "No meta description set yet."}
        </div>
      </div>
    </div>
  );
}

export default function AdminSeoManagerPage() {
  const [tab, setTab] = useState<SeoTab>("global");
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Global SEO Settings
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [globalOgFile, setGlobalOgFile] = useState<File | null>(null);
  const [globalOgPreview, setGlobalOgPreview] = useState("");

  // Per-Page Overrides
  const [pages, setPages] = useState<PageSeoItem[]>([]);
  const [search, setSearch] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [pageOgFile, setPageOgFile] = useState<File | null>(null);
  const [pageOgPreview, setPageOgPreview] = useState("");
  const [existingPageOgUrl, setExistingPageOgUrl] = useState("");
  const [removePageOg, setRemovePageOg] = useState(false);
  const [savingPage, setSavingPage] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PageSeoItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // SEO Manifest for Audit Tab
  const [manifest, setManifest] = useState<SeoManifest>({});

  async function loadAll() {
    setLoading(true);
    setLoadFailed(false);
    setError("");
    try {
      const [setRes, pagesRes, manRes] = await Promise.all([
        apiFetch<Record<string, unknown>>("/admin/settings", { authRole: "admin" }),
        apiFetch<PageSeoItem[]>("/admin/seo-pages", { authRole: "admin" }),
        apiFetch<SeoManifest>("/seo-manifest"),
      ]);
      const obj: Record<string, string> = {};
      Object.entries(setRes.data || {}).forEach(([k, v]) => {
        if (k === "has_secrets" || k === "sms_defaults") return;
        obj[k] = v !== null && v !== undefined ? String(v) : "";
      });
      setSettings(obj);
      setPages(Array.isArray(pagesRes.data) ? pagesRes.data : []);
      setManifest(manRes.data || {});
    } catch (err) {
      setLoadFailed(true);
      setError(err instanceof Error ? err.message : "Failed to load SEO configuration.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    return () => {
      if (globalOgPreview.startsWith("blob:")) URL.revokeObjectURL(globalOgPreview);
      if (pageOgPreview.startsWith("blob:")) URL.revokeObjectURL(pageOgPreview);
    };
  }, [globalOgPreview, pageOgPreview]);

  function setSettingField(k: string, v: string) {
    setSettings((p) => ({ ...p, [k]: v }));
  }

  async function saveGlobalSeo(e: React.FormEvent) {
    e.preventDefault();
    setSavingGlobal(true);
    setNotice("");
    setError("");
    setFieldErrors({});
    try {
      // Save text settings first
      await apiFetch("/admin/settings", {
        method: "POST",
        authRole: "admin",
        body: {
          seo_meta_title: settings.seo_meta_title || "",
          seo_meta_description: settings.seo_meta_description || "",
          seo_meta_keywords: settings.seo_meta_keywords || "",
          seo_og_title: settings.seo_og_title || "",
          seo_og_description: settings.seo_og_description || "",
          seo_twitter_handle: settings.seo_twitter_handle || "",
          seo_author: settings.seo_author || "",
          seo_robots: settings.seo_robots || "index, follow",
          seo_theme_color: settings.seo_theme_color || "#2E7CF6",
          seo_geo_region: settings.seo_geo_region || "",
          seo_geo_placename: settings.seo_geo_placename || "",
          seo_geo_position: settings.seo_geo_position || "",
          seo_knows_about: settings.seo_knows_about || "",
        },
      });

      // Upload new default OG image separately if selected
      if (globalOgFile) {
        const fd = new FormData();
        fd.append("seo_og_image", globalOgFile);
        const imgRes = await apiFetch<Record<string, unknown>>("/admin/settings", {
          method: "POST",
          authRole: "admin",
          body: fd,
        });
        if (imgRes.data?.seo_og_image !== undefined) {
          setSettingField("seo_og_image", String(imgRes.data.seo_og_image || ""));
        }
        setGlobalOgFile(null);
        setGlobalOgPreview("");
      }

      setNotice("Global SEO & Open Graph settings saved and live on the website.");
    } catch (err) {
      const apiErr = err as Error & { errors?: Record<string, string[]> };
      setError(apiErr?.message || "Failed to save global SEO settings.");
      if (apiErr?.errors) setFieldErrors(apiErr.errors);
    } finally {
      setSavingGlobal(false);
    }
  }

  async function handleRemoveGlobalOg() {
    setSavingGlobal(true);
    setNotice("");
    setError("");
    try {
      await apiFetch("/admin/settings", {
        method: "POST",
        authRole: "admin",
        body: { remove_seo_og_image: 1 },
      });
      setSettingField("seo_og_image", "");
      setGlobalOgFile(null);
      setGlobalOgPreview("");
      setNotice("Default Open Graph image removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove OG image.");
    } finally {
      setSavingGlobal(false);
    }
  }

  function openCreateFor(presetPath = "/", presetLabel = "") {
    const existing = pages.find((p) => p.path === presetPath);
    if (existing) {
      openEdit(existing);
      return;
    }
    setEditingId(null);
    setForm({ ...EMPTY_FORM, path: presetPath, page_label: presetLabel });
    setPageOgFile(null);
    setPageOgPreview("");
    setExistingPageOgUrl("");
    setRemovePageOg(false);
    setFieldErrors({});
    setEditorOpen(true);
    setTab("pages");
  }

  function openEdit(item: PageSeoItem) {
    setEditingId(item.id);
    setForm({
      path: item.path,
      page_label: item.page_label || "",
      focus_keyword: item.focus_keyword || "",
      meta_title: item.meta_title || "",
      meta_description: item.meta_description || "",
      meta_keywords: item.meta_keywords || "",
      canonical_url: item.canonical_url || "",
      robots: item.robots || "index, follow",
      og_title: item.og_title || "",
      og_description: item.og_description || "",
      og_type: item.og_type || "website",
      twitter_card: item.twitter_card || "summary_large_image",
      schema_json: item.schema_json || "",
      is_active: Boolean(item.is_active),
    });
    setPageOgFile(null);
    setPageOgPreview("");
    setExistingPageOgUrl(item.og_image_url || (item.og_image ? assetUrl(item.og_image) : ""));
    setRemovePageOg(false);
    setFieldErrors({});
    setEditorOpen(true);
    setTab("pages");
  }

  async function savePageOverride(e: React.FormEvent) {
    e.preventDefault();
    setSavingPage(true);
    setNotice("");
    setError("");
    setFieldErrors({});

    if (form.schema_json.trim()) {
      try {
        JSON.parse(form.schema_json);
      } catch (je) {
        setError("Custom JSON-LD Schema contains invalid JSON.");
        setFieldErrors({ schema_json: [je instanceof Error ? je.message : "Invalid JSON"] });
        setSavingPage(false);
        return;
      }
    }

    try {
      const fd = new FormData();
      fd.append("path", form.path.trim() || "/");
      fd.append("page_label", form.page_label);
      fd.append("focus_keyword", form.focus_keyword);
      fd.append("meta_title", form.meta_title);
      fd.append("meta_description", form.meta_description);
      fd.append("meta_keywords", form.meta_keywords);
      fd.append("canonical_url", form.canonical_url);
      fd.append("robots", form.robots);
      fd.append("og_title", form.og_title);
      fd.append("og_description", form.og_description);
      fd.append("og_type", form.og_type);
      fd.append("twitter_card", form.twitter_card);
      fd.append("schema_json", form.schema_json);
      fd.append("is_active", form.is_active ? "1" : "0");
      if (removePageOg) fd.append("remove_og_image", "1");
      if (pageOgFile) fd.append("og_image", pageOgFile);

      const endpoint = editingId ? `/admin/seo-pages/${editingId}` : "/admin/seo-pages";
      await apiFetch<PageSeoItem>(endpoint, {
        method: "POST",
        authRole: "admin",
        body: fd,
      });

      const listRes = await apiFetch<PageSeoItem[]>("/admin/seo-pages", { authRole: "admin" });
      setPages(Array.isArray(listRes.data) ? listRes.data : []);
      setEditorOpen(false);
      setNotice(editingId ? "Page SEO override updated." : "Page SEO override created.");
    } catch (err) {
      const apiErr = err as Error & { errors?: Record<string, string[]> };
      setError(apiErr?.message || "Failed to save page SEO override.");
      if (apiErr?.errors) setFieldErrors(apiErr.errors);
    } finally {
      setSavingPage(false);
    }
  }

  async function confirmDeletePage() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      await apiFetch(`/admin/seo-pages/${deleteTarget.id}`, {
        method: "DELETE",
        authRole: "admin",
      });
      setPages((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
      setNotice("Page SEO override deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete SEO override.");
    } finally {
      setDeleting(false);
    }
  }

  const displayedGlobalOg = globalOgPreview || (settings.seo_og_image ? assetUrl(settings.seo_og_image) : "");
  const displayedPageOg = pageOgPreview || (!removePageOg ? existingPageOgUrl : "") || displayedGlobalOg;

  const globalScore = useMemo(
    () =>
      calcSeoScore({
        title: settings.seo_meta_title || "",
        description: settings.seo_meta_description || "",
        focusKeyword: splitTags(settings.seo_meta_keywords)[0] || "",
        keywords: settings.seo_meta_keywords || "",
        hasOgImage: Boolean(displayedGlobalOg),
        robots: settings.seo_robots || "index, follow",
      }),
    [settings, displayedGlobalOg]
  );

  const pageScore = useMemo(
    () =>
      calcSeoScore({
        title: form.meta_title || "",
        description: form.meta_description || "",
        focusKeyword: form.focus_keyword || "",
        keywords: form.meta_keywords || "",
        hasOgImage: Boolean(displayedPageOg),
        robots: form.robots || "index, follow",
      }),
    [form, displayedPageOg]
  );

  const filteredPages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pages;
    return pages.filter(
      (p) =>
        p.path.toLowerCase().includes(q) ||
        (p.page_label || "").toLowerCase().includes(q) ||
        (p.focus_keyword || "").toLowerCase().includes(q) ||
        (p.meta_title || "").toLowerCase().includes(q)
    );
  }, [pages, search]);

  const totalDynamicUrls =
    (manifest.courses?.length || 0) +
    (manifest.blogs?.length || 0) +
    (manifest.services?.length || 0) +
    (manifest.products?.length || 0) +
    (manifest.seminars?.length || 0) +
    (manifest.instructors?.length || 0);

  return (
    <AdminShell activeKey="seo">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <h1 className="h3 mb-1 d-flex align-items-center">
            <FaIcon name="magnifying-glass" size={22} className="text-primary me-2" />
            <span>SEO Manager</span>
          </h1>
          <p className="small text-muted mb-0">
            Manage keywords, Open Graph share images, meta titles, descriptions, canonical URLs, JSON-LD schema &amp; live SERP previews.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <a href="/admin/settings" className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center">
            <FaIcon name="sliders" size={14} className="me-1" />
            Tracking &amp; Catalog
          </a>
          <Can perm="setting-edit">
            <button
              type="button"
              className="btn btn-primary btn-sm d-inline-flex align-items-center"
              onClick={() => openCreateFor("/", "Homepage")}
            >
              <FaIcon name="plus" size={14} className="me-1" />
              Add Page SEO Override
            </button>
          </Can>
        </div>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {/* Tab Navigation */}
      <div className="tile p-2 mb-4">
        <div className="d-flex flex-wrap gap-2" role="tablist">
          {[
            { id: "global" as SeoTab, label: "Global SEO & Open Graph", icon: "globe" },
            { id: "pages" as SeoTab, label: `Page-by-Page Overrides (${pages.length})`, icon: "file-text" },
            { id: "audit" as SeoTab, label: "SEO Readiness & Quick Audit", icon: "shield-check" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setNotice("");
                setError("");
              }}
              className={`btn btn-sm d-inline-flex align-items-center ${
                tab === t.id ? "btn-primary" : "btn-outline-secondary"
              }`}
              style={{ textTransform: "none" }}
            >
              <FaIcon name={t.icon} size={14} className="me-2" />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="row g-4" aria-busy="true" aria-label="Loading SEO configuration">
          <div className="col-lg-7">
            <div className="tile d-flex flex-column gap-3 p-4">
              <SkeletonBlock width="42%" height={20} />
              <SkeletonBlock width="100%" height={40} radius={10} />
              <SkeletonBlock width="100%" height={78} radius={10} />
              <SkeletonBlock width="100%" height={40} radius={10} />
              <SkeletonBlock width="65%" height={40} radius={10} />
            </div>
          </div>
          <div className="col-lg-5 d-flex flex-column gap-3">
            <CardSkeleton lines={4} />
            <CardSkeleton lines={3} />
          </div>
        </div>
      ) : loadFailed ? (
        <div className="tile p-4 text-center">
          <FaIcon name="triangle-exclamation" size={26} className="text-danger mb-2" />
          <h5 className="fw-bold mb-1">Could not load SEO settings</h5>
          <p className="small text-muted mb-3">
            Editing is disabled until saved values load from the server, so fallback text can never overwrite your live SEO settings.
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={loadAll}>
            <FaIcon name="rotate-right" size={14} className="me-1" />
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* TAB 1: GLOBAL SEO & OPEN GRAPH */}
          {tab === "global" && (
            <form onSubmit={saveGlobalSeo} noValidate>
              <div className="row g-4">
                <div className="col-lg-7">
                  <div className="tile d-flex flex-column gap-3">
                    <h5 className="fw-bold mb-0">Site-Wide SEO Defaults</h5>
                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <label htmlFor="g_seo_title" className="form-label fw-semibold mb-0">
                          Default Meta Title
                        </label>
                        <span className={`small ${(settings.seo_meta_title || "").length > 60 ? "text-warning" : "text-muted"}`}>
                          {(settings.seo_meta_title || "").length} / 60
                        </span>
                      </div>
                      <input
                        id="g_seo_title"
                        type="text"
                        className="form-control"
                        placeholder="INNOVA Computers BD | Best IT Training in Noakhali"
                        value={settings.seo_meta_title || ""}
                        onChange={(e) => setSettingField("seo_meta_title", e.target.value)}
                      />
                    </div>

                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <label htmlFor="g_seo_desc" className="form-label fw-semibold mb-0">
                          Default Meta Description
                        </label>
                        <span className={`small ${(settings.seo_meta_description || "").length > 160 ? "text-warning" : "text-muted"}`}>
                          {(settings.seo_meta_description || "").length} / 160
                        </span>
                      </div>
                      <textarea
                        id="g_seo_desc"
                        rows={3}
                        className="form-control"
                        placeholder="Learn computer courses, freelancing, graphic design, web development, HSC ICT & BTEB/NSDA training at INNOVA Computers BD, Subarnachar, Noakhali."
                        value={settings.seo_meta_description || ""}
                        onChange={(e) => setSettingField("seo_meta_description", e.target.value)}
                      />
                    </div>

                    <div>
                      <label htmlFor="g_seo_keywords" className="form-label fw-semibold">
                        Ranking Keywords (Comma-Separated)
                      </label>
                      <textarea
                        id="g_seo_keywords"
                        rows={2}
                        className="form-control"
                        placeholder="computer training noakhali, graphic design course subarnachar, freelancing institute bangladesh, BTEB computer course, NSDA training, HSC ICT"
                        value={settings.seo_meta_keywords || ""}
                        onChange={(e) => setSettingField("seo_meta_keywords", e.target.value)}
                      />
                      {splitTags(settings.seo_meta_keywords).length > 0 && (
                        <div className="d-flex flex-wrap gap-1 mt-2">
                          {splitTags(settings.seo_meta_keywords).map((kw) => (
                            <span
                              key={kw}
                              className="badge border fw-normal"
                              style={{ background: "rgba(46, 124, 246, 0.1)", color: "inherit", borderColor: "rgba(46, 124, 246, 0.25)" }}
                            >
                              {kw}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <hr className="my-1" />
                    <h6 className="fw-bold mb-0">Open Graph &amp; Social Share Settings</h6>

                    <div>
                      <label htmlFor="g_og_image" className="form-label fw-semibold">
                        Default Open Graph Share Image (1200 × 630 px recommended)
                      </label>
                      <div className="d-flex flex-wrap gap-2 align-items-center">
                        <input
                          id="g_og_image"
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className={`form-control ${fieldErrors.seo_og_image ? "is-invalid" : ""}`}
                          onChange={(e) => {
                            const file = e.target.files?.[0] || null;
                            setGlobalOgFile(file);
                            if (globalOgPreview.startsWith("blob:")) URL.revokeObjectURL(globalOgPreview);
                            setGlobalOgPreview(file ? URL.createObjectURL(file) : "");
                          }}
                        />
                        {settings.seo_og_image && (
                          <Can perm="setting-edit">
                            <button
                              type="button"
                              disabled={savingGlobal}
                              onClick={handleRemoveGlobalOg}
                              className="btn btn-outline-danger btn-sm"
                            >
                              Remove Current Image
                            </button>
                          </Can>
                        )}
                      </div>
                      <div className="form-text">
                        JPG, PNG, or WebP (max 5 MB). Used when any page or homepage is shared on Facebook, WhatsApp, LinkedIn, or X.
                      </div>
                    </div>

                    <div className="row g-3">
                      <div className="col-md-6">
                        <label htmlFor="g_og_title" className="form-label fw-semibold">
                          OG Title Override <span className="text-muted fw-normal">(Optional)</span>
                        </label>
                        <input
                          id="g_og_title"
                          type="text"
                          className="form-control"
                          placeholder="Falls back to Default Meta Title"
                          value={settings.seo_og_title || ""}
                          onChange={(e) => setSettingField("seo_og_title", e.target.value)}
                        />
                      </div>
                      <div className="col-md-6">
                        <label htmlFor="g_twitter_handle" className="form-label fw-semibold">
                          Twitter / X Handle <span className="text-muted fw-normal">(Optional)</span>
                        </label>
                        <input
                          id="g_twitter_handle"
                          type="text"
                          className="form-control"
                          placeholder="@innovacomputersbd"
                          value={settings.seo_twitter_handle || ""}
                          onChange={(e) => setSettingField("seo_twitter_handle", e.target.value)}
                        />
                      </div>
                      <div className="col-12">
                        <label htmlFor="g_og_desc" className="form-label fw-semibold">
                          OG Description Override <span className="text-muted fw-normal">(Optional)</span>
                        </label>
                        <textarea
                          id="g_og_desc"
                          rows={2}
                          className="form-control"
                          placeholder="Falls back to Default Meta Description"
                          value={settings.seo_og_description || ""}
                          onChange={(e) => setSettingField("seo_og_description", e.target.value)}
                        />
                      </div>
                    </div>

                    <hr className="my-1" />
                    <h6 className="fw-bold mb-0">Technical, Local SEO &amp; AEO/GEO Entity Signals</h6>

                    <div className="row g-3">
                      <div className="col-md-6">
                        <label htmlFor="g_author" className="form-label fw-semibold">Author / Publisher</label>
                        <input
                          id="g_author"
                          type="text"
                          className="form-control"
                          value={settings.seo_author || ""}
                          onChange={(e) => setSettingField("seo_author", e.target.value)}
                        />
                      </div>
                      <div className="col-md-6">
                        <label htmlFor="g_robots" className="form-label fw-semibold">Default Robots</label>
                        <select
                          id="g_robots"
                          className="form-select"
                          value={settings.seo_robots || "index, follow"}
                          onChange={(e) => setSettingField("seo_robots", e.target.value)}
                        >
                          <option value="index, follow">index, follow (Recommended)</option>
                          <option value="index, nofollow">index, nofollow</option>
                          <option value="noindex, follow">noindex, follow</option>
                          <option value="noindex, nofollow">noindex, nofollow</option>
                        </select>
                      </div>
                      <div className="col-md-6">
                        <label htmlFor="g_theme_color" className="form-label fw-semibold">Mobile Theme Color</label>
                        <div className="input-group">
                          <input
                            type="color"
                            className="form-control form-control-color"
                            value={/^#[0-9a-f]{6}$/i.test(settings.seo_theme_color || "") ? settings.seo_theme_color : "#2E7CF6"}
                            onChange={(e) => setSettingField("seo_theme_color", e.target.value)}
                            aria-label="Theme color picker"
                          />
                          <input
                            id="g_theme_color"
                            type="text"
                            className="form-control font-monospace small"
                            value={settings.seo_theme_color || "#2E7CF6"}
                            onChange={(e) => setSettingField("seo_theme_color", e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="col-md-6">
                        <label htmlFor="g_geo_region" className="form-label fw-semibold">Geo Region</label>
                        <input
                          id="g_geo_region"
                          type="text"
                          className="form-control"
                          placeholder="BD-H"
                          value={settings.seo_geo_region || ""}
                          onChange={(e) => setSettingField("seo_geo_region", e.target.value)}
                        />
                      </div>
                      <div className="col-md-6">
                        <label htmlFor="g_geo_place" className="form-label fw-semibold">Geo Placename</label>
                        <input
                          id="g_geo_place"
                          type="text"
                          className="form-control"
                          placeholder="Subarnachar, Noakhali"
                          value={settings.seo_geo_placename || ""}
                          onChange={(e) => setSettingField("seo_geo_placename", e.target.value)}
                        />
                      </div>
                      <div className="col-md-6">
                        <label htmlFor="g_geo_pos" className="form-label fw-semibold">Coordinates (Optional)</label>
                        <input
                          id="g_geo_pos"
                          type="text"
                          className="form-control font-monospace small"
                          placeholder="lat;lng (optional)"
                          value={settings.seo_geo_position || ""}
                          onChange={(e) => setSettingField("seo_geo_position", e.target.value)}
                        />
                      </div>
                      <div className="col-12">
                        <label htmlFor="g_knows_about" className="form-label fw-semibold">
                          AI / Answer Engine Expertise Topics (<code>knowsAbout</code> JSON-LD)
                        </label>
                        <textarea
                          id="g_knows_about"
                          rows={4}
                          className="form-control"
                          style={{ minHeight: 96 }}
                          placeholder="Computer Training, Graphic Design, Web Development, Digital Marketing, BTEB, NSDA..."
                          value={settings.seo_knows_about || ""}
                          onChange={(e) => setSettingField("seo_knows_about", e.target.value)}
                        />
                      </div>
                    </div>

                    <Can perm="setting-edit">
                      <div className="pt-2">
                        <button type="submit" disabled={savingGlobal} className="btn btn-primary">
                          {savingGlobal ? "Saving..." : "Save Global SEO Settings"}
                        </button>
                      </div>
                    </Can>
                  </div>
                </div>

                {/* Live Previews & Score Column */}
                <div className="col-lg-5">
                  <div className="d-flex flex-column gap-3 position-sticky" style={{ top: 84, zIndex: 1 }}>
                    <div className="tile p-3 border" style={BLUE_TINT_BOX}>
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="fw-bold">Global SEO Score</span>
                        <span
                          className={`badge rounded-pill px-3 py-1 ${
                            globalScore.score >= 80
                              ? "bg-success"
                              : globalScore.score >= 55
                              ? "bg-warning text-dark"
                              : "bg-danger"
                          }`}
                        >
                          {globalScore.score} / 100
                        </span>
                      </div>
                      <ul className="list-unstyled small mb-0 d-flex flex-column gap-1">
                        {globalScore.checks.map((c) => (
                          <li key={c.label} className="d-flex align-items-start gap-2">
                            <span style={{ color: c.ok ? "#16a34a" : "#dc2626", fontWeight: 700 }}>
                              {c.ok ? "✓" : "•"}
                            </span>
                            <div>
                              <span className={c.ok ? "fw-medium" : "text-muted"}>{c.label}</span>
                              {!c.ok && <div className="text-muted" style={{ fontSize: 11 }}>{c.hint}</div>}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <SerpPreview
                      title={settings.seo_meta_title || ""}
                      description={settings.seo_meta_description || ""}
                      path="/"
                    />
                    <SocialPreview
                      title={settings.seo_og_title || settings.seo_meta_title || ""}
                      description={settings.seo_og_description || settings.seo_meta_description || ""}
                      imageUrl={displayedGlobalOg}
                      path="/"
                    />
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* TAB 2: PAGE-BY-PAGE OVERRIDES */}
          {tab === "pages" && (
            <div className="d-flex flex-column gap-4">
              {editorOpen && (
                <form onSubmit={savePageOverride} className="tile border" noValidate>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="fw-bold mb-0">
                      {editingId ? `Edit SEO Override: ${form.path}` : "Create Page SEO Override"}
                    </h5>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => setEditorOpen(false)}
                    >
                      Close
                    </button>
                  </div>

                  <div className="row g-4">
                    <div className="col-lg-7 d-flex flex-column gap-3">
                      <div className="row g-3">
                        <div className="col-md-6">
                          <label htmlFor="p_path" className="form-label fw-semibold">
                            Page Path <span className="text-danger">*</span>
                          </label>
                          <input
                            id="p_path"
                            type="text"
                            required
                            className={`form-control font-monospace small ${fieldErrors.path ? "is-invalid" : ""}`}
                            placeholder="/courses or /course-details/1"
                            value={form.path}
                            onChange={(e) => setForm((p) => ({ ...p, path: e.target.value }))}
                          />
                          {fieldErrors.path?.[0] && <div className="invalid-feedback">{fieldErrors.path[0]}</div>}
                        </div>
                        <div className="col-md-6">
                          <label htmlFor="p_label" className="form-label fw-semibold">Page Label</label>
                          <input
                            id="p_label"
                            type="text"
                            className="form-control"
                            placeholder="e.g. Graphic Design Course"
                            value={form.page_label}
                            onChange={(e) => setForm((p) => ({ ...p, page_label: e.target.value }))}
                          />
                        </div>
                        <div className="col-md-8">
                          <label htmlFor="p_focus" className="form-label fw-semibold">Focus Keyword</label>
                          <input
                            id="p_focus"
                            type="text"
                            className="form-control"
                            placeholder="e.g. graphic design course noakhali"
                            value={form.focus_keyword}
                            onChange={(e) => setForm((p) => ({ ...p, focus_keyword: e.target.value }))}
                          />
                        </div>
                        <div className="col-md-4">
                          <label htmlFor="p_active" className="form-label fw-semibold">Status</label>
                          <select
                            id="p_active"
                            className="form-select"
                            value={form.is_active ? "1" : "0"}
                            onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.value === "1" }))}
                          >
                            <option value="1">Active</option>
                            <option value="0">Disabled</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <div className="d-flex justify-content-between mb-1">
                          <label htmlFor="p_title" className="form-label fw-semibold mb-0">Meta Title</label>
                          <span className={`small ${form.meta_title.length > 60 ? "text-warning" : "text-muted"}`}>
                            {form.meta_title.length} / 60
                          </span>
                        </div>
                        <input
                          id="p_title"
                          type="text"
                          className="form-control"
                          placeholder="Leave blank to use page default title"
                          value={form.meta_title}
                          onChange={(e) => setForm((p) => ({ ...p, meta_title: e.target.value }))}
                        />
                      </div>

                      <div>
                        <div className="d-flex justify-content-between mb-1">
                          <label htmlFor="p_desc" className="form-label fw-semibold mb-0">Meta Description</label>
                          <span className={`small ${form.meta_description.length > 160 ? "text-warning" : "text-muted"}`}>
                            {form.meta_description.length} / 160
                          </span>
                        </div>
                        <textarea
                          id="p_desc"
                          rows={2}
                          className="form-control"
                          placeholder="Plain-text summary (120–160 characters)"
                          value={form.meta_description}
                          onChange={(e) => setForm((p) => ({ ...p, meta_description: e.target.value }))}
                        />
                      </div>

                      <div>
                        <label htmlFor="p_keywords" className="form-label fw-semibold">Meta Keywords</label>
                        <input
                          id="p_keywords"
                          type="text"
                          className="form-control"
                          placeholder="keyword 1, keyword 2, keyword 3"
                          value={form.meta_keywords}
                          onChange={(e) => setForm((p) => ({ ...p, meta_keywords: e.target.value }))}
                        />
                      </div>

                      <div className="row g-3">
                        <div className="col-md-6">
                          <label htmlFor="p_canonical" className="form-label fw-semibold">
                            Canonical URL <span className="text-muted fw-normal">(Optional)</span>
                          </label>
                          <input
                            id="p_canonical"
                            type="url"
                            className={`form-control small ${fieldErrors.canonical_url ? "is-invalid" : ""}`}
                            placeholder={`${SITE_PUBLIC_URL}${form.path}`}
                            value={form.canonical_url}
                            onChange={(e) => setForm((p) => ({ ...p, canonical_url: e.target.value }))}
                          />
                        </div>
                        <div className="col-md-6">
                          <label htmlFor="p_robots" className="form-label fw-semibold">Robots Directive</label>
                          <select
                            id="p_robots"
                            className="form-select"
                            value={form.robots}
                            onChange={(e) => setForm((p) => ({ ...p, robots: e.target.value }))}
                          >
                            <option value="index, follow">index, follow</option>
                            <option value="index, nofollow">index, nofollow</option>
                            <option value="noindex, follow">noindex, follow</option>
                            <option value="noindex, nofollow">noindex, nofollow</option>
                          </select>
                        </div>
                        <div className="col-md-6">
                          <label htmlFor="p_og_title" className="form-label fw-semibold">OG Title</label>
                          <input
                            id="p_og_title"
                            type="text"
                            className="form-control"
                            placeholder="Falls back to Meta Title"
                            value={form.og_title}
                            onChange={(e) => setForm((p) => ({ ...p, og_title: e.target.value }))}
                          />
                        </div>
                        <div className="col-md-3">
                          <label htmlFor="p_og_type" className="form-label fw-semibold">OG Type</label>
                          <select
                            id="p_og_type"
                            className="form-select"
                            value={form.og_type}
                            onChange={(e) => setForm((p) => ({ ...p, og_type: e.target.value }))}
                          >
                            <option value="website">website</option>
                            <option value="article">article</option>
                            <option value="profile">profile</option>
                          </select>
                        </div>
                        <div className="col-md-3">
                          <label htmlFor="p_tw" className="form-label fw-semibold">Twitter Card</label>
                          <select
                            id="p_tw"
                            className="form-select"
                            value={form.twitter_card}
                            onChange={(e) => setForm((p) => ({ ...p, twitter_card: e.target.value }))}
                          >
                            <option value="summary_large_image">Large Image</option>
                            <option value="summary">Summary</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="p_og_desc" className="form-label fw-semibold">OG Description</label>
                        <textarea
                          id="p_og_desc"
                          rows={2}
                          className="form-control"
                          placeholder="Falls back to Meta Description"
                          value={form.og_description}
                          onChange={(e) => setForm((p) => ({ ...p, og_description: e.target.value }))}
                        />
                      </div>

                      <div>
                        <label htmlFor="p_og_file" className="form-label fw-semibold">
                          Page Open Graph Image (1200 × 630 px recommended)
                        </label>
                        <div className="d-flex flex-wrap gap-2 align-items-center">
                          <input
                            id="p_og_file"
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="form-control"
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              setPageOgFile(file);
                              setRemovePageOg(false);
                              if (pageOgPreview.startsWith("blob:")) URL.revokeObjectURL(pageOgPreview);
                              setPageOgPreview(file ? URL.createObjectURL(file) : "");
                            }}
                          />
                          {existingPageOgUrl && !removePageOg && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => {
                                setRemovePageOg(true);
                                setPageOgFile(null);
                                setPageOgPreview("");
                              }}
                            >
                              Remove Image
                            </button>
                          )}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="p_schema" className="form-label fw-semibold">
                          Custom JSON-LD Schema <span className="text-muted fw-normal">(Optional, must be valid JSON)</span>
                        </label>
                        <textarea
                          id="p_schema"
                          rows={3}
                          className={`form-control font-monospace small ${fieldErrors.schema_json ? "is-invalid" : ""}`}
                          placeholder='{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[]}'
                          value={form.schema_json}
                          onChange={(e) => setForm((p) => ({ ...p, schema_json: e.target.value }))}
                        />
                        {fieldErrors.schema_json?.[0] && (
                          <div className="invalid-feedback">{fieldErrors.schema_json[0]}</div>
                        )}
                      </div>

                      <div className="d-flex gap-2 pt-2">
                        <button type="submit" disabled={savingPage} className="btn btn-primary">
                          {savingPage ? "Saving..." : editingId ? "Update Override" : "Save Override"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() => setEditorOpen(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>

                    <div className="col-lg-5 d-flex flex-column gap-3">
                      <div className="p-3 rounded-3 border" style={BLUE_TINT_BOX}>
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <span className="fw-bold small">On-Page SEO Score</span>
                          <span
                            className={`badge rounded-pill px-3 py-1 ${
                              pageScore.score >= 80
                                ? "bg-success"
                                : pageScore.score >= 55
                                ? "bg-warning text-dark"
                                : "bg-danger"
                            }`}
                          >
                            {pageScore.score} / 100
                          </span>
                        </div>
                        <ul className="list-unstyled small mb-0 d-flex flex-column gap-1">
                          {pageScore.checks.map((c) => (
                            <li key={c.label} className="d-flex align-items-start gap-2">
                              <span style={{ color: c.ok ? "#16a34a" : "#dc2626", fontWeight: 700 }}>
                                {c.ok ? "✓" : "•"}
                              </span>
                              <span className={c.ok ? "fw-medium" : "text-muted"}>{c.label}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <SerpPreview
                        title={form.meta_title}
                        description={form.meta_description}
                        path={form.path || "/"}
                      />
                      <SocialPreview
                        title={form.og_title || form.meta_title}
                        description={form.og_description || form.meta_description}
                        imageUrl={displayedPageOg}
                        path={form.path || "/"}
                      />
                    </div>
                  </div>
                </form>
              )}

              {/* Quick-Add Presets */}
              <div className="tile">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                  <div>
                    <h6 className="fw-bold mb-0">Quick-Add Static Page SEO</h6>
                    <span className="small text-muted">Click any page to customize its title, keywords, OG image &amp; robots.</span>
                  </div>
                  <Can perm="setting-edit">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => openCreateFor("/course-details/1", "Custom Course / Page")}
                    >
                      + Custom URL (Course / Blog)
                    </button>
                  </Can>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  {PRESET_PAGES.map((pr) => {
                    const configured = pages.some((p) => p.path === pr.path);
                    return (
                      <button
                        key={pr.path}
                        type="button"
                        onClick={() => openCreateFor(pr.path, pr.label)}
                        className="btn btn-sm border"
                        style={
                          configured
                            ? {
                                background: "rgba(34, 181, 115, 0.14)",
                                color: "#16a34a",
                                borderColor: "rgba(34, 181, 115, 0.35)",
                                textTransform: "none",
                              }
                            : { ...SUBTLE_BOX, textTransform: "none" }
                        }
                      >
                        {configured ? "✓ " : "+ "}
                        {pr.label} <span className="opacity-75 font-monospace" style={{ fontSize: 11 }}>{pr.path}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Overrides Table */}
              <div className="tile">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                  <h6 className="fw-bold mb-0">Configured Page Overrides ({filteredPages.length})</h6>
                  <input
                    type="search"
                    className="form-control form-control-sm"
                    style={{ maxWidth: 280 }}
                    placeholder="Search path, label, keyword..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                {filteredPages.length === 0 ? (
                  <div className="text-center text-muted py-4 small">
                    No custom page SEO overrides yet. Use the Quick-Add buttons above or &ldquo;Add Page SEO Override&rdquo; to configure any page.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Page</th>
                          <th>Focus Keyword</th>
                          <th>Title Length</th>
                          <th>OG Image</th>
                          <th>Robots</th>
                          <th>Status</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPages.map((row) => (
                          <tr key={row.id}>
                            <td>
                              <div className="fw-semibold">{row.page_label || row.path}</div>
                              <div className="small font-monospace text-muted">{row.path}</div>
                            </td>
                            <td>{row.focus_keyword || <span className="text-muted">—</span>}</td>
                            <td>
                              <span
                                className={`badge ${
                                  (row.meta_title || "").length >= 25 && (row.meta_title || "").length <= 65
                                    ? "bg-success-subtle text-success"
                                    : "bg-secondary-subtle text-secondary"
                                }`}
                              >
                                {(row.meta_title || "").length} chars
                              </span>
                            </td>
                            <td>
                              {row.og_image_url ? (
                                <img
                                  src={row.og_image_url}
                                  alt=""
                                  style={{ width: 64, height: 34, objectFit: "cover", borderRadius: 6 }}
                                />
                              ) : (
                                <span className="small text-muted">Global default</span>
                              )}
                            </td>
                            <td>
                              <span className="small font-monospace">{row.robots || "index, follow"}</span>
                            </td>
                            <td>
                              <span className={`badge rounded-pill ${row.is_active ? "bg-success" : "bg-secondary"}`}>
                                {row.is_active ? "Active" : "Disabled"}
                              </span>
                            </td>
                            <td className="text-end">
                              <Can perm="setting-edit">
                                <div className="d-inline-flex gap-1">
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-primary"
                                    title="Edit SEO"
                                    onClick={() => openEdit(row)}
                                  >
                                    <FaIcon name="pencil-simple" size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-danger"
                                    title="Delete Override"
                                    onClick={() => setDeleteTarget(row)}
                                  >
                                    <FaIcon name="trash" size={13} />
                                  </button>
                                </div>
                              </Can>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: SEO READINESS & QUICK AUDIT */}
          {tab === "audit" && (
            <div className="row g-4">
              <div className="col-md-6">
                <div className="tile h-100">
                  <h5 className="fw-bold mb-3">Site-Wide Ranking Readiness</h5>
                  <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
                    {[
                      { ok: Boolean((settings.seo_meta_title || "").trim()), label: "Default Meta Title configured" },
                      { ok: Boolean((settings.seo_meta_description || "").trim()), label: "Default Meta Description configured" },
                      { ok: splitTags(settings.seo_meta_keywords).length > 0, label: "Global target keywords added" },
                      { ok: Boolean(displayedGlobalOg), label: "Default Open Graph share image uploaded" },
                      { ok: Boolean((settings.google_site_verification || "").trim()), label: "Google Search Console verified" },
                      { ok: Boolean((settings.bing_site_verification || "").trim()), label: "Bing Webmaster Tools verified" },
                      { ok: Boolean((settings.google_analytics || "").trim()), label: "Google Analytics (GA4) connected" },
                      { ok: Boolean((settings.google_tag_manager || "").trim()), label: "Google Tag Manager connected" },
                      { ok: Boolean((settings.facebook_pixels || "").trim()), label: "Meta Pixel connected" },
                      { ok: Boolean((settings.meta_catalog_id || "").trim()), label: "Meta Product Catalog ID added" },
                    ].map((item) => (
                      <li key={item.label} className="d-flex align-items-center justify-content-between p-2 rounded border" style={SUBTLE_BOX}>
                        <span className="small fw-medium">{item.label}</span>
                        <span
                          className="badge rounded-pill"
                          style={
                            item.ok
                              ? { background: "rgba(34, 181, 115, 0.16)", color: "#16a34a" }
                              : { background: "rgba(245, 166, 35, 0.18)", color: "#d97706" }
                          }
                        >
                          {item.ok ? "Ready" : "Missing"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="col-md-6 d-flex flex-column gap-4">
                <div className="tile">
                  <h5 className="fw-bold mb-3">Live Search &amp; AI Crawler Endpoints</h5>
                  <div className="d-flex flex-column gap-2">
                    {[
                      { label: "Dynamic XML Sitemap", href: "/sitemap.xml", desc: `${PRESET_PAGES.length + totalDynamicUrls} total URLs` },
                      { label: "Robots Directives", href: "/robots.txt", desc: "Google/Bing + 8 AI search bots allowed" },
                      { label: "LLM Summary (GEO)", href: "/llms.txt", desc: "Concise AI engine overview" },
                      { label: "LLM Full Catalog (GEO)", href: "/llms-full.txt", desc: "Complete courses & FAQs" },
                      { label: "Meta / Google Catalog XML", href: "/meta-catalog.xml", desc: `${manifest.courses?.length || 0} active courses` },
                    ].map((link) => (
                      <a
                        key={link.href}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="d-flex justify-content-between align-items-center p-2 rounded border text-decoration-none"
                        style={SUBTLE_BOX}
                      >
                        <div>
                          <div className="fw-semibold small">{link.label}</div>
                          <div className="text-muted" style={{ fontSize: 11 }}>{link.href} — {link.desc}</div>
                        </div>
                        <FaIcon name="arrow-right" size={14} className="text-primary" />
                      </a>
                    ))}
                  </div>
                </div>

                <div className="tile">
                  <h5 className="fw-bold mb-2">Optimize Top Courses Quickly</h5>
                  <p className="small text-muted mb-3">
                    Add custom keywords &amp; 1200×630 OG images to your highest-priority courses.
                  </p>
                  <div className="d-flex flex-column gap-2" style={{ maxHeight: 260, overflowY: "auto" }}>
                    {(manifest.courses || []).slice(0, 10).map((c) => {
                      const path = `/course-details/${c.id}`;
                      const done = pages.some((p) => p.path === path);
                      return (
                        <div key={c.id} className="d-flex justify-content-between align-items-center p-2 rounded border" style={SUBTLE_BOX}>
                          <div className="text-truncate me-2">
                            <div className="small fw-semibold text-truncate">{c.title || `Course #${c.id}`}</div>
                            <div className="text-muted font-monospace" style={{ fontSize: 11 }}>{path}</div>
                          </div>
                          <Can perm="setting-edit">
                            <button
                              type="button"
                              className={`btn btn-sm ${done ? "btn-outline-success" : "btn-outline-primary"}`}
                              onClick={() => openCreateFor(path, c.title || `Course #${c.id}`)}
                            >
                              {done ? "Edit SEO" : "Set SEO"}
                            </button>
                          </Can>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Styled Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="modal fade show d-block" tabIndex={-1} style={{ background: "rgba(0,0,0,0.45)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">Delete SEO Override?</h5>
                <button type="button" className="btn-close" onClick={() => setDeleteTarget(null)} />
              </div>
              <div className="modal-body">
                Are you sure you want to remove the custom SEO override for{" "}
                <code>{deleteTarget.path}</code>? The page will revert to Global SEO defaults.
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setDeleteTarget(null)}>
                  Cancel
                </button>
                <button type="button" disabled={deleting} className="btn btn-danger" onClick={confirmDeletePage}>
                  {deleting ? "Deleting..." : "Delete Override"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
