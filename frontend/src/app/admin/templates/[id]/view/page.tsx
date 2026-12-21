"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import {
  DocumentTemplateRow,
  formatValidityRule,
  getTemplateTypeMeta,
  interpolatePreview,
} from "@/lib/templateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

export default function ViewTemplatePage() {
  const params = useParams<{ id: string }>();
  const [tpl, setTpl] = useState<DocumentTemplateRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    apiFetch<DocumentTemplateRow>(`/admin/templates/${params.id}`, { authRole: "admin" })
      .then((res) => setTpl(res.data || null))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load template."))
      .finally(() => setLoading(false));
  }, [params.id]);

  const meta = getTemplateTypeMeta(tpl?.type);

  return (
    <AdminShell activeKey="templates">
      <div className="d-sm-flex align-items-center justify-content-between mb-4 flex-wrap gap-2">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="layout" className="me-2" />
          {tpl ? tpl.name : `Template #${params.id}`}
        </h1>
        <div className="d-flex gap-2">
          <Link href="/admin/templates" className="btn btn-outline-secondary btn-sm">
            ← All Templates
          </Link>
          {tpl && (
            <Can perm="template-edit">
              <Link href={`/admin/templates/${tpl.id}/edit`} className="btn btn-primary btn-sm">
                Edit Template
              </Link>
            </Can>
          )}
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="tile p-4 text-center text-muted">Loading...</div>
      ) : !tpl ? (
        <div className="tile p-4 text-center text-muted">Template not found.</div>
      ) : (
        <div className="row g-4">
          <div className="col-lg-6">
            <div className="tile">
              <h2 className="h6 fw-bold mb-3">Configuration</h2>
              <table className="table table-sm table-bordered mb-0">
                <tbody>
                  <tr>
                    <th style={{ width: 170 }}>Type</th>
                    <td>
                      <span className={`badge ${meta.badgeClass}`}>{meta.label}</span>
                    </td>
                  </tr>
                  <tr>
                    <th>Default</th>
                    <td>
                      {tpl.is_default ? (
                        <span className="badge bg-warning text-dark">Yes — Default</span>
                      ) : (
                        <span className="text-muted">No</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>Status</th>
                    <td>{tpl.status ? <span className="badge bg-success">Active</span> : <span className="badge bg-secondary">Inactive</span>}</td>
                  </tr>
                  <tr>
                    <th>Accent / Secondary</th>
                    <td>
                      <span className="d-inline-block rounded border me-1 align-middle" style={{ width: 16, height: 16, background: tpl.accent_color || "#1e3a8a" }} />
                      <code>{tpl.accent_color || "#1e3a8a"}</code>
                      <span className="d-inline-block rounded border ms-3 me-1 align-middle" style={{ width: 16, height: 16, background: tpl.secondary_color || "#0ea5e9" }} />
                      <code>{tpl.secondary_color || "#0ea5e9"}</code>
                    </td>
                  </tr>
                  <tr>
                    <th>Validity Rule</th>
                    <td>{formatValidityRule(tpl)}</td>
                  </tr>
                  <tr>
                    <th>Signature Name / Title</th>
                    <td>
                      {tpl.signature_name || "-"} / {tpl.signature_title || "-"}
                    </td>
                  </tr>
                  <tr>
                    <th>Logo Override</th>
                    <td>
                      {tpl.logo_path ? (
                        <img src={assetUrl(tpl.logo_path)} alt="Logo" style={{ height: 32 }} />
                      ) : (
                        <span className="text-muted">Uses Settings / Default Logo</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th>Signature Image</th>
                    <td>
                      {tpl.signature_image ? (
                        <img src={assetUrl(tpl.signature_image)} alt="Signature" style={{ height: 32 }} />
                      ) : (
                        <span className="text-muted">Uses Default Signature</span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="tile">
              <h2 className="h6 fw-bold mb-3">Resolved Text Preview</h2>
              {tpl.title && (
                <div className="mb-3">
                  <div className="small text-muted">Title</div>
                  <div className="fw-bold" style={{ whiteSpace: "pre-line", color: tpl.accent_color || "#1e3a8a" }}>
                    {interpolatePreview(tpl.title)}
                  </div>
                </div>
              )}
              {tpl.subtitle && (
                <div className="mb-3">
                  <div className="small text-muted">Subtitle / Heading</div>
                  <div>{interpolatePreview(tpl.subtitle)}</div>
                </div>
              )}
              {tpl.body && (
                <div className="mb-3">
                  <div className="small text-muted">Body</div>
                  <p className="mb-0">{interpolatePreview(tpl.body)}</p>
                </div>
              )}
              {tpl.hours_line && (
                <div className="mb-3">
                  <div className="small text-muted">Hours / Summary Line</div>
                  <div className="small fw-semibold">{interpolatePreview(tpl.hours_line)}</div>
                </div>
              )}
              {tpl.terms_text && (
                <div className="mb-3">
                  <div className="small text-muted">Terms &amp; Conditions</div>
                  <ul className="small mb-0 ps-3">
                    {interpolatePreview(tpl.terms_text)
                      .split(/\r?\n/)
                      .filter(Boolean)
                      .map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
