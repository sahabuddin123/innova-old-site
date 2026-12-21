"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FaIcon } from "@/components/admin/FaIcon";
import AdminShell from "@/components/admin/AdminShell";
import RichTextEditor from "@/components/admin/RichTextEditor";
import { ADMIN_MODULES, AdminModule } from "@/components/admin/adminModules";
import { apiFetch, assetUrl } from "@/lib/api";
import { hasRichTextContent } from "@/lib/sanitizeHtml";

interface AdminCrudFormPageProps {
  moduleKey: string;
  mode: "create" | "edit";
  recordId?: string;
  title?: string;
  backPath: string;
  presetValues?: Record<string, string>;
}

export default function AdminCrudFormPage({
  moduleKey,
  mode,
  recordId,
  title,
  backPath,
  presetValues,
}: AdminCrudFormPageProps) {
  const router = useRouter();
  const mod: AdminModule | undefined = useMemo(() => ADMIN_MODULES.find((m) => m.key === moduleKey), [moduleKey]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [existingImages, setExistingImages] = useState<Record<string, string>>({});
  const [dynamicOptions, setDynamicOptions] = useState<Record<string, Array<{ value: string; label: string }>>>({});
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!mod) return;
    (mod.fields || []).forEach((f) => {
      if (!f.optionsEndpoint) return;
      apiFetch<Array<Record<string, unknown>>>(`${f.optionsEndpoint}?per_page=500`, { authRole: "admin" })
        .then((res) => {
          const list = Array.isArray(res.data) ? res.data : [];
          setDynamicOptions((prev) => ({
            ...prev,
            [f.optionsEndpoint!]: list.map((item) => ({
              value: String(item.id ?? ""),
              label: String(
                item.name ||
                  item.title ||
                  item.bname ||
                  item.sname ||
                  item.batchnum ||
                  item.categoris ||
                  item.categoryName ||
                  item.bank_name ||
                  item.CourseCategoris ||
                  `#${item.id}`
              ),
            })),
          }));
        })
        .catch(() => {});
    });
  }, [mod]);

  useEffect(() => {
    if (!mod) return;
    if (mode === "create") {
      const init: Record<string, string> = {};
      (mod.fields || []).forEach((f) => {
        init[f.name] = f.type === "select" && f.options?.[0] ? f.options[0].value : "";
      });
      if (presetValues) Object.assign(init, presetValues);
      setValues(init);
      return;
    }

    if (mode === "edit" && recordId) {
      setLoading(true);
      apiFetch<Record<string, unknown>>(`${mod.endpoint}/${recordId}`, { authRole: "admin" })
        .then((res) => {
          const row = res.data || {};
          const init: Record<string, string> = {};
          const imgs: Record<string, string> = {};
          (mod.fields || []).forEach((f) => {
            const v = row[f.name];
            if (f.type === "file") {
              if (v) imgs[f.name] = String(v);
            } else {
              init[f.name] = v !== null && v !== undefined && f.type !== "password" ? String(v) : "";
            }
          });
          setValues(init);
          setExistingImages(imgs);
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Failed to load record."))
        .finally(() => setLoading(false));
    }
  }, [mod, mode, recordId, presetValues]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!mod) return;

    const missingRich = (mod.fields || []).find(
      (f) => f.type === "richtext" && f.required && !hasRichTextContent(values[f.name])
    );
    if (missingRich) {
      setError(`${missingRich.label} is required.`);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const hasFile = Object.values(files).some((f) => f instanceof File);
      const url = mode === "edit" && recordId ? `${mod.endpoint}/${recordId}` : mod.endpoint;

      if (hasFile) {
        const fd = new FormData();
        if (mode === "edit") fd.append("_method", "PUT");
        Object.entries(values).forEach(([k, v]) => {
          if (v !== "") fd.append(k, v);
        });
        Object.entries(files).forEach(([k, f]) => {
          if (f) fd.append(k, f);
        });
        await apiFetch(url, { method: "POST", body: fd, authRole: "admin" });
      } else {
        const payload: Record<string, unknown> = {};
        Object.entries(values).forEach(([k, v]) => {
          if (v !== "") payload[k] = v;
        });
        await apiFetch(url, { method: mode === "edit" ? "PUT" : "POST", body: payload, authRole: "admin" });
      }

      router.push(backPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  if (!mod) {
    return (
      <AdminShell activeKey={moduleKey}>
        <div className="alert alert-danger">Module &quot;{moduleKey}&quot; not found.</div>
      </AdminShell>
    );
  }

  return (
    <AdminShell activeKey={moduleKey}>
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name={mod.icon.replace(/^ph-/, "")} className="me-2" />
          {title || `${mode === "edit" ? "Edit" : "Create"} ${mod.label}`}
        </h1>
        <Link href={backPath} className="btn btn-primary">
          Back
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-10 mx-auto">
          <div className="tile">
            <h3 className="tile-title">{mode === "edit" ? `Update ${mod.label}` : `New ${mod.label}`}</h3>
            {loading ? (
              <div className="p-4 text-center text-muted">Loading...</div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="row g-3">
                  {(mod.fields || []).map((f) => (
                    <div key={f.name} className={f.type === "textarea" || f.type === "richtext" ? "col-12" : "col-md-6"}>
                      <label className="form-label fw-semibold">
                        {f.label} {f.required && <span className="text-danger">*</span>}
                      </label>
                      {f.type === "richtext" ? (
                        <RichTextEditor
                          id={`field-${f.name}`}
                          value={values[f.name] || ""}
                          onChange={(html) => setValues((p) => ({ ...p, [f.name]: html }))}
                        />
                      ) : f.type === "textarea" ? (
                        <textarea
                          rows={4}
                          className="form-control"
                          required={f.required}
                          value={values[f.name] || ""}
                          onChange={(e) => setValues((p) => ({ ...p, [f.name]: e.target.value }))}
                        />
                      ) : f.type === "select" ? (
                        <select
                          className="form-select"
                          required={f.required}
                          value={values[f.name] || ""}
                          onChange={(e) => setValues((p) => ({ ...p, [f.name]: e.target.value }))}
                        >
                          <option value="">--Select--</option>
                          {(f.optionsEndpoint ? dynamicOptions[f.optionsEndpoint] || [] : f.options || []).map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      ) : f.type === "file" ? (
                        <>
                          <input
                            type="file"
                            accept="image/*"
                            className="form-control"
                            onChange={(e) => setFiles((p) => ({ ...p, [f.name]: e.target.files?.[0] || null }))}
                          />
                          {existingImages[f.name] && (
                            <img src={assetUrl(existingImages[f.name])} alt={f.label} height={90} className="mt-2 rounded" />
                          )}
                        </>
                      ) : (
                        <input
                          type={f.type}
                          className="form-control"
                          required={f.required && !(mode === "edit" && f.type === "password")}
                          placeholder={f.placeholder}
                          value={values[f.name] || ""}
                          onChange={(e) => setValues((p) => ({ ...p, [f.name]: e.target.value }))}
                        />
                      )}
                    </div>
                  ))}
                </div>
                <div className="tile-footer">
                  <button type="submit" disabled={saving} className="btn btn-primary me-3">
                    {saving ? "Saving..." : mode === "edit" ? "Update" : "Save"}
                  </button>
                  <Link href={backPath} className="btn btn-secondary">
                    Cancel
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
