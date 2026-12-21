"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import {
  DocumentTemplateRow,
  TEMPLATE_TABS,
  TemplateTypeCounts,
  formatValidityRule,
  getTemplateTypeMeta,
} from "@/lib/templateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

const DEFAULT_COUNTS: TemplateTypeCounts = {
  all: 0,
  student_certificate: 0,
  staff_certificate: 0,
  student_id_card: 0,
  staff_id_card: 0,
};

export default function TemplatesListPage() {
  const [rows, setRows] = useState<DocumentTemplateRow[]>([]);
  const [counts, setCounts] = useState<TemplateTypeCounts>(DEFAULT_COUNTS);
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DocumentTemplateRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const reqSeqRef = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  const loadTemplates = useCallback(
    async (signal?: AbortSignal) => {
      const seq = ++reqSeqRef.current;
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams();
        qs.set("per_page", "100");
        if (typeFilter) qs.set("type", typeFilter);
        if (debouncedSearch) qs.set("search", debouncedSearch);

        const res = await apiFetch<DocumentTemplateRow[]>(`/admin/templates?${qs.toString()}`, {
          authRole: "admin",
          signal,
        });
        if (signal?.aborted || seq !== reqSeqRef.current) return;
        setRows(Array.isArray(res.data) ? res.data : []);
        const meta = res.meta as { type_counts?: TemplateTypeCounts } | undefined;
        if (meta?.type_counts) {
          setCounts(meta.type_counts);
        }
      } catch (err) {
        if (signal?.aborted || (err as { name?: string })?.name === "AbortError") return;
        if (seq !== reqSeqRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load templates.");
      } finally {
        if (!signal?.aborted && seq === reqSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [typeFilter, debouncedSearch]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      void loadTemplates(ctrl.signal);
    }, 0);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [loadTemplates]);

  async function handleSetDefault(tpl: DocumentTemplateRow) {
    setBusyId(tpl.id);
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<DocumentTemplateRow>(`/admin/templates/${tpl.id}/default`, {
        method: "PATCH",
        authRole: "admin",
      });
      setMessage(res.message || `"${tpl.name}" set as default.`);
      void loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set default template.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      const res = await apiFetch(`/admin/templates/${deleteTarget.id}`, {
        method: "DELETE",
        authRole: "admin",
      });
      setMessage(res.message || `Template "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      void loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete template.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AdminShell activeKey="templates">
      <div className="d-sm-flex align-items-center justify-content-between mb-4 flex-wrap gap-2">
        <div>
          <h1 className="p14-page-title">
            <FaIcon name="layout" />
            <span>Document Templates</span>
          </h1>
          <p className="p14-template-subtitle mb-0">
            Editable certificate and ID card designs used across print and PDF flows.
          </p>
        </div>
        <Can perm="template-create">
          <Link href="/admin/templates/create" className="btn btn-primary">
            <FaIcon name="plus" />Create Template
          </Link>
        </Can>
      </div>

      {message && (
        <div className="alert alert-success alert-dismissible fade show py-2" role="alert">
          {message}
          <button type="button" className="btn-close py-2" aria-label="Close" onClick={() => setMessage("")}></button>
        </div>
      )}
      {error && (
        <div className="alert alert-danger alert-dismissible fade show py-2" role="alert">
          {error}
          <button type="button" className="btn-close py-2" aria-label="Close" onClick={() => setError("")}></button>
        </div>
      )}

      <div className="tile">
        {/* Type Filter Tabs */}
        <div className="d-flex flex-wrap gap-2 pb-3 mb-3 border-bottom" role="tablist" aria-label="Template type filters">
          {TEMPLATE_TABS.map((tab) => {
            const active = typeFilter === tab.value;
            const cnt = counts[tab.countKey] ?? 0;
            return (
              <button
                key={tab.countKey}
                type="button"
                role="tab"
                aria-selected={active}
                className={`btn btn-sm d-inline-flex align-items-center gap-2 ${
                  active ? "btn-primary" : "btn-outline-secondary"
                }`}
                onClick={() => setTypeFilter(tab.value)}
              >
                <span>{tab.label}</span>
                <span className={`badge rounded-pill ${active ? "bg-white text-primary" : tab.pillClass}`}>
                  {cnt}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Toolbar */}
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <form
            className="d-flex align-items-center gap-2 flex-wrap"
            onSubmit={(e) => {
              e.preventDefault();
              setDebouncedSearch(search.trim());
            }}
          >
            <input
              type="text"
              className="form-control form-control-sm"
              style={{ width: 280, maxWidth: "100%" }}
              placeholder="Search template name or title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit" className="btn btn-sm btn-primary text-nowrap">
              Search
            </button>
            {(search || typeFilter) && (
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary text-nowrap"
                onClick={() => {
                  setSearch("");
                  setDebouncedSearch("");
                  setTypeFilter("");
                }}
              >
                Reset
              </button>
            )}
          </form>
          <div className="small text-muted">
            {rows.length} template{rows.length === 1 ? "" : "s"} shown
          </div>
        </div>

        <div className="table-responsive">
          {loading ? (
            <div className="p-4 text-center text-muted">Loading templates...</div>
          ) : (
            <table className="table table-bordered table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th style={{ width: 42 }}>#</th>
                  <th>Template Name</th>
                  <th className="text-nowrap">Type</th>
                  <th className="text-nowrap">Colors</th>
                  <th>Validity Rule</th>
                  <th className="text-nowrap">Status</th>
                  <Can perm="template-edit">
                    <th className="text-nowrap">Default</th>
                  </Can>
                  <th className="text-center text-nowrap">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((tpl, idx) => {
                  const meta = getTemplateTypeMeta(tpl.type);
                  return (
                    <tr key={tpl.id}>
                      <td>{idx + 1}</td>
                      <td>
                        <div className="fw-semibold">{tpl.name}</div>
                        {tpl.title && (
                          <div className="small text-muted text-truncate" style={{ maxWidth: 240 }}>
                            {tpl.title.replace(/\s+/g, " ")}
                          </div>
                        )}
                      </td>
                      <td className="text-nowrap">
                        <span className={`badge ${meta.badgeClass}`}>
                          <FaIcon name={meta.icon.replace(/^ph-/, "")} className="me-1" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="text-nowrap">
                        <div className="d-flex align-items-center gap-1">
                          <span
                            title={`Accent: ${tpl.accent_color || "#1e3a8a"}`}
                            className="d-inline-block rounded border flex-shrink-0"
                            style={{ width: 18, height: 18, background: tpl.accent_color || "#1e3a8a" }}
                          />
                          <span
                            title={`Secondary: ${tpl.secondary_color || "#0ea5e9"}`}
                            className="d-inline-block rounded border flex-shrink-0"
                            style={{ width: 18, height: 18, background: tpl.secondary_color || "#0ea5e9" }}
                          />
                          <span className="small text-muted ms-1 text-nowrap font-monospace">
                            {tpl.accent_color || "#1e3a8a"}
                          </span>
                        </div>
                      </td>
                      <td className="small">{formatValidityRule(tpl)}</td>
                      <td className="text-nowrap">
                        {tpl.status ? (
                          <span className="badge bg-success-subtle text-success border border-success-subtle">Active</span>
                        ) : (
                          <span className="badge bg-secondary-subtle text-secondary border">Inactive</span>
                        )}
                      </td>
                      <Can perm="template-edit">
                        <td className="text-nowrap">
                          {tpl.is_default ? (
                            <span className="badge bg-warning text-dark border border-warning-subtle">
                              <FaIcon name="star" className="me-1" />Default
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary py-0 px-2"
                              disabled={busyId === tpl.id}
                              onClick={() => void handleSetDefault(tpl)}
                            >
                              {busyId === tpl.id ? "..." : "Set Default"}
                            </button>
                          )}
                        </td>
                      </Can>
                      <td className="text-center text-nowrap">
                        <div className="btn-group btn-group-sm" role="group">
                          <Can anyOf={["template-view", "template-list"]}>
                            <Link href={`/admin/templates/${tpl.id}/view`} className="btn btn-info text-white">
                              View
                            </Link>
                          </Can>
                          <Can perm="template-edit">
                            <Link href={`/admin/templates/${tpl.id}/edit`} className="btn btn-primary">
                              Edit
                            </Link>
                          </Can>
                          <Can perm="template-delete">
                            <button
                              type="button"
                              className="btn btn-danger"
                              title={tpl.is_default ? "Cannot delete default template" : "Delete template"}
                              onClick={() => setDeleteTarget(tpl)}
                            >
                              Delete
                            </button>
                          </Can>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center text-muted py-4">
                      No templates match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Styled Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="innova-admin-modal-backdrop" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="innova-admin-modal" style={{ maxWidth: "440px" }} onClick={(e) => e.stopPropagation()}>
            <div className="innova-admin-modal-header">
              <h2 className="h6 fw-bold mb-0 text-danger">Confirm Delete Template</h2>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Close
              </button>
            </div>
            <div className="innova-admin-modal-body">
              {deleteTarget.is_default ? (
                <div className="alert alert-warning small mb-3">
                  <strong>{deleteTarget.name}</strong> is currently the active <strong>Default</strong> template for{" "}
                  <strong>{getTemplateTypeMeta(deleteTarget.type).label}</strong>. Set another template as default
                  before deleting it.
                </div>
              ) : (
                <p className="mb-3">
                  Are you sure you want to delete template <strong>{deleteTarget.name}</strong>?
                </p>
              )}
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                >
                  {deleting ? "Deleting..." : "Delete Template"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
