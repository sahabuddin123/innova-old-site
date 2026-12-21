"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/feeHelpers";
import CampaignCountdown from "@/components/CampaignCountdown";
import {
  TableSkeleton,
  UpdatingIndicator,
  ErrorStateCard,
  useDelayedLoading,
} from "@/components/ui/Skeleton";
import { FaIcon } from "@/components/admin/FaIcon";

interface CourseOpt {
  id: number;
  name: string;
  coursefee?: number | string | null;
  IsActive?: number | string | null;
}

interface CampaignTargetRow {
  course_id: number;
  course_name: string;
  base_fee: number;
  discount_amount: number;
  final_fee: number;
}

interface CampaignRow {
  id: number;
  name: string;
  slug: string;
  headline?: string | null;
  subtext?: string | null;
  discount_type: "percent" | "fixed";
  discount_value: number;
  discount_badge: string;
  max_discount_amount?: number | null;
  starts_at: string;
  ends_at: string;
  starts_at_iso: string;
  ends_at_iso: string;
  status: "draft" | "active" | "paused" | "ended";
  effective_status: string;
  is_live: boolean;
  usage_limit?: number | null;
  used_count: number;
  priority: number;
  is_public: boolean;
  leads_count: number;
  admissions_count: number;
  discount_given: number;
  targets: CampaignTargetRow[];
  course_ids: number[];
  server_now: string;
}

function statusPillClass(st: string) {
  switch (st) {
    case "active":
      return "bg-success-subtle text-success border border-success-subtle";
    case "paused":
      return "bg-warning-subtle text-warning border border-warning-subtle";
    case "scheduled":
      return "bg-info-subtle text-info border border-info-subtle";
    case "full":
      return "bg-danger-subtle text-danger border border-danger-subtle";
    case "ended":
      return "bg-secondary-subtle text-secondary border border-secondary-subtle";
    default:
      return "bg-light text-dark border";
  }
}

function toDhakaInputValue(offsetHours = 0) {
  const now = new Date(Date.now() + offsetHours * 3600 * 1000);
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  return parts.replace(" ", "T");
}

function formatDhakaWindow(iso: string) {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function calcPreviewDiscount(base: number, type: "percent" | "fixed", val: number, cap?: number | null) {
  if (!base || !val || val <= 0) return 0;
  let d = type === "percent" ? Math.round(base * (val / 100)) : Math.round(val * 100) / 100;
  if (cap && cap > 0 && d > cap) d = cap;
  return Math.min(base, Math.max(0, d));
}

export default function CampaignsPage() {
  const [rows, setRows] = useState<CampaignRow[]>([]);
  const [courses, setCourses] = useState<CourseOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  // Create / Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [form, setForm] = useState({
    name: "",
    slug: "",
    headline: "",
    subtext: "",
    discount_type: "percent" as "percent" | "fixed",
    discount_value: "30",
    max_discount_amount: "",
    starts_at: toDhakaInputValue(-1),
    ends_at: toDhakaInputValue(72),
    status: "active" as "draft" | "active" | "paused" | "ended",
    usage_limit: "",
    priority: "10",
    is_public: true,
    course_ids: [] as number[],
  });

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<CampaignRow | null>(null);
  const showSkeleton = useDelayedLoading(loading && rows.length === 0, 120);

  const loadData = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setRefreshing(true);
    setError("");
    try {
      const params = new URLSearchParams({ per_page: "50" });
      if (statusFilter) params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());
      const res = await apiFetch<CampaignRow[]>(`/admin/campaigns?${params.toString()}`, { authRole: "admin" });
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load campaigns.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadData(rows.length === 0);
  }, [loadData]);

  useEffect(() => {
    apiFetch<CourseOpt[]>("/admin/courses?per_page=200", { authRole: "admin" })
      .then((res) => setCourses(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  function openCreate() {
    setEditingId(null);
    setFormErr("");
    setForm({
      name: "",
      slug: "",
      headline: "",
      subtext: "",
      discount_type: "percent",
      discount_value: "30",
      max_discount_amount: "",
      starts_at: toDhakaInputValue(0),
      ends_at: toDhakaInputValue(72),
      status: "active",
      usage_limit: "",
      priority: "10",
      is_public: true,
      course_ids: [],
    });
    setShowModal(true);
  }

  function openEdit(c: CampaignRow) {
    setEditingId(c.id);
    setFormErr("");
    setForm({
      name: c.name,
      slug: c.slug,
      headline: c.headline || "",
      subtext: c.subtext || "",
      discount_type: c.discount_type,
      discount_value: String(c.discount_value),
      max_discount_amount: c.max_discount_amount ? String(c.max_discount_amount) : "",
      starts_at: c.starts_at,
      ends_at: c.ends_at,
      status: c.status,
      usage_limit: c.usage_limit ? String(c.usage_limit) : "",
      priority: String(c.priority ?? 0),
      is_public: Boolean(c.is_public),
      course_ids: [...c.course_ids],
    });
    setShowModal(true);
  }

  function toggleCourse(cid: number) {
    setForm((prev) => ({
      ...prev,
      course_ids: prev.course_ids.includes(cid)
        ? prev.course_ids.filter((id) => id !== cid)
        : [...prev.course_ids, cid],
    }));
  }

  const previewCourses = useMemo(() => {
    const val = Number(form.discount_value || 0);
    const cap = form.max_discount_amount ? Number(form.max_discount_amount) : null;
    return courses
      .filter((c) => form.course_ids.includes(c.id))
      .map((c) => {
        const base = Number(c.coursefee || 0);
        const disc = calcPreviewDiscount(base, form.discount_type, val, cap);
        return { ...c, base, disc, final: Math.max(0, base - disc) };
      });
  }, [courses, form.course_ids, form.discount_type, form.discount_value, form.max_discount_amount]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (form.course_ids.length === 0) {
      setFormErr("Please select at least one target course.");
      return;
    }
    setSaving(true);
    setFormErr("");
    try {
      const payload = {
        ...form,
        discount_value: Number(form.discount_value),
        max_discount_amount: form.max_discount_amount.trim() ? Number(form.max_discount_amount) : null,
        usage_limit: form.usage_limit.trim() ? Number(form.usage_limit) : null,
        priority: Number(form.priority || 0),
      };
      if (editingId) {
        await apiFetch(`/admin/campaigns/${editingId}`, {
          method: "PUT",
          authRole: "admin",
          body: payload,
        });
        setMsg("Campaign updated. Existing enrollments are untouched.");
      } else {
        await apiFetch("/admin/campaigns", {
          method: "POST",
          authRole: "admin",
          body: payload,
        });
        setMsg("Campaign created successfully.");
      }
      setShowModal(false);
      loadData();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : "Failed to save campaign.");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatus(c: CampaignRow, nextStatus: "active" | "paused" | "ended") {
    try {
      await apiFetch(`/admin/campaigns/${c.id}/status`, {
        method: "PATCH",
        authRole: "admin",
        body: { status: nextStatus },
      });
      setMsg(`Campaign "${c.name}" set to ${nextStatus}.`);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed.");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/admin/campaigns/${deleteTarget.id}`, {
        method: "DELETE",
        authRole: "admin",
      });
      setMsg(`Campaign "${deleteTarget.name}" archived (soft-deleted).`);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <AdminShell activeKey="campaigns">
      <div className="p14-page">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
          <div className="d-flex align-items-center gap-2">
            <FaIcon name="wallet" size={22} className="text-primary flex-shrink-0" />
            <div>
              <h1 className="h4 mb-0 fw-bold">Campaigns &amp; Discounts</h1>
              <div className="small text-muted">
                Time-bound course-fee campaigns (Asia/Dhaka). BTEB/NSDA registration fees excluded.
              </div>
            </div>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <Link href="/admin/coupons" className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1">
              <FaIcon name="receipt" size={14} /> Coupons
            </Link>
            <Link href="/admin/campaigns/report" className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1">
              <FaIcon name="sliders" size={14} /> Campaign Report
            </Link>
            <Can perm="campaigns.create">
              <button
                type="button"
                className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
                onClick={openCreate}
                data-testid="create-campaign-btn"
              >
                <FaIcon name="plus" size={14} /> New Campaign
              </button>
            </Can>
          </div>
        </div>

        {msg && (
          <div className="alert alert-success py-2 small d-flex justify-content-between align-items-center">
            <span>{msg}</span>
            <button type="button" className="btn-close btn-sm" onClick={() => setMsg("")} />
          </div>
        )}
        {error && <ErrorStateCard message={error} onRetry={() => loadData(true)} />}

        <div className="p13-card p-3 mb-3">
          <div className="row g-2 align-items-center">
            <div className="col-md-5">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Search campaign name or slug…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <select
                className="form-select form-select-sm"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="paused">Paused</option>
                <option value="ended">Ended</option>
              </select>
            </div>
            <div className="col-md-4 text-md-end">
              {refreshing && <UpdatingIndicator label="Updating…" />}
            </div>
          </div>
        </div>

        <div className="p13-card overflow-hidden">
          {showSkeleton ? (
            <TableSkeleton rows={6} columns={8} />
          ) : (
            <div className={`table-responsive ${refreshing ? "p17-table-updating" : ""}`}>
              <table className="table table-hover align-middle mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th>Campaign</th>
                    <th>Discount</th>
                    <th>Window (Dhaka)</th>
                    <th>Ends In</th>
                    <th>Courses</th>
                    <th>Used / Limit</th>
                    <th className="text-end">Adm / Disc</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center text-muted py-5">
                        No campaigns created yet. Click <strong>+ New Campaign</strong> to launch one.
                      </td>
                    </tr>
                  ) : (
                    rows.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <div className="fw-semibold">{c.name}</div>
                          <div className="text-muted d-flex align-items-center gap-2" style={{ fontSize: 11.5 }}>
                            <span>/{c.slug}</span>
                            {c.is_public ? (
                              <span className="d-inline-flex align-items-center gap-1 text-success">
                                <FaIcon name="globe" /> Public
                              </span>
                            ) : (
                              <span className="d-inline-flex align-items-center gap-1">
                                <FaIcon name="eye-slash" /> Hidden
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="badge bg-danger rounded-pill px-2">{c.discount_badge}</span>
                          {c.max_discount_amount ? (
                            <div className="text-muted" style={{ fontSize: 11 }}>
                              cap ৳{formatMoney(c.max_discount_amount)}
                            </div>
                          ) : null}
                        </td>
                        <td className="text-nowrap" style={{ fontSize: 12 }}>
                          <div>{formatDhakaWindow(c.starts_at_iso)}</div>
                          <div className="text-muted">→ {formatDhakaWindow(c.ends_at_iso)}</div>
                        </td>
                        <td className="text-nowrap">
                          {c.is_live ? (
                            <CampaignCountdown endsAt={c.ends_at_iso} serverNow={c.server_now} compact />
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td>
                          <div className="text-truncate" style={{ maxWidth: 180 }} title={c.targets.map((t) => t.course_name).join(", ")}>
                            {c.targets.length} course{c.targets.length === 1 ? "" : "s"}
                          </div>
                        </td>
                        <td className="text-nowrap">
                          <strong>{c.used_count}</strong> / {c.usage_limit ?? "∞"}
                        </td>
                        <td className="text-end text-nowrap">
                          <div className="fw-semibold">{c.admissions_count} adm</div>
                          <div className="text-success" style={{ fontSize: 11 }}>
                            ৳{formatMoney(c.discount_given)}
                          </div>
                        </td>
                        <td>
                          <span className={`badge rounded-pill text-capitalize ${statusPillClass(c.effective_status)}`}>
                            {c.effective_status}
                          </span>
                        </td>
                        <td className="text-end text-nowrap">
                          <div className="d-inline-flex align-items-center gap-1">
                            <Can perm="campaigns.edit">
                              {c.status === "active" ? (
                                <button
                                  type="button"
                                  className="p15-act-btn"
                                  title="Pause Campaign"
                                  aria-label="Pause Campaign"
                                  onClick={() => handleQuickStatus(c, "paused")}
                                >
                                  <FaIcon name="warning-circle" size={13} />
                                </button>
                              ) : c.status !== "ended" ? (
                                <button
                                  type="button"
                                  className="p15-act-btn text-success"
                                  title="Activate Campaign"
                                  aria-label="Activate Campaign"
                                  onClick={() => handleQuickStatus(c, "active")}
                                >
                                  <FaIcon name="check" size={13} />
                                </button>
                              ) : null}
                              {c.status !== "ended" && (
                                <button
                                  type="button"
                                  className="p15-act-btn text-warning"
                                  title="End Campaign Now"
                                  aria-label="End Campaign Now"
                                  onClick={() => handleQuickStatus(c, "ended")}
                                >
                                  <FaIcon name="x-circle" size={13} />
                                </button>
                              )}
                              <button
                                type="button"
                                className="p15-act-btn"
                                title="Edit Campaign"
                                aria-label="Edit Campaign"
                                onClick={() => openEdit(c)}
                              >
                                <FaIcon name="sliders" size={13} />
                              </button>
                            </Can>
                            <Can perm="campaigns.delete">
                              <button
                                type="button"
                                className="p15-act-btn text-danger"
                                title="Archive Campaign"
                                aria-label="Archive Campaign"
                                onClick={() => setDeleteTarget(c)}
                              >
                                <FaIcon name="trash" size={13} />
                              </button>
                            </Can>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create / Edit Modal */}
        {showModal && (
          <div className="modal show d-block" style={{ background: "rgba(15,23,42,0.55)", zIndex: 1060 }}>
            <div className="modal-dialog modal-lg modal-dialog-scrollable">
              <form onSubmit={handleSave} className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">
                    {editingId ? `Edit Campaign #${editingId}` : "Create Campaign"}
                  </h5>
                  <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                </div>
                <div className="modal-body small">
                  {formErr && <div className="alert alert-danger py-2">{formErr}</div>}
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Campaign Name *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        required
                        placeholder="Winter Tech Offer 2026"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Slug (auto if blank)</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="winter-tech-offer-2026"
                        value={form.slug}
                        onChange={(e) => setForm({ ...form, slug: e.target.value })}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Public Banner Headline</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Flat 30% Off Selected IT Courses!"
                        value={form.headline}
                        onChange={(e) => setForm({ ...form, headline: e.target.value })}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Subtext</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Limited seats — lock your price online for 72 hours."
                        value={form.subtext}
                        onChange={(e) => setForm({ ...form, subtext: e.target.value })}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Discount Type *</label>
                      <select
                        className="form-select form-select-sm"
                        value={form.discount_type}
                        onChange={(e) => setForm({ ...form, discount_type: e.target.value as "percent" | "fixed" })}
                      >
                        <option value="percent">Percentage (%)</option>
                        <option value="fixed">Fixed Amount (৳)</option>
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Discount Value *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        max={form.discount_type === "percent" ? 100 : undefined}
                        className="form-control form-control-sm"
                        required
                        value={form.discount_value}
                        onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Max Discount Cap (৳)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="form-control form-control-sm"
                        placeholder="Optional cap"
                        value={form.max_discount_amount}
                        onChange={(e) => setForm({ ...form, max_discount_amount: e.target.value })}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Starts At (Asia/Dhaka) *</label>
                      <input
                        type="datetime-local"
                        className="form-control form-control-sm"
                        required
                        value={form.starts_at}
                        onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Ends At Exclusive (Asia/Dhaka) *</label>
                      <input
                        type="datetime-local"
                        className="form-control form-control-sm"
                        required
                        value={form.ends_at}
                        onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-semibold">Status</label>
                      <select
                        className="form-select form-select-sm"
                        value={form.status}
                        onChange={(e) => setForm({ ...form, status: e.target.value as "draft" | "active" | "paused" | "ended" })}
                      >
                        <option value="draft">Draft</option>
                        <option value="active">Active</option>
                        <option value="paused">Paused</option>
                        <option value="ended">Ended</option>
                      </select>
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-semibold">Usage / Seat Limit</label>
                      <input
                        type="number"
                        min="1"
                        className="form-control form-control-sm"
                        placeholder="Unlimited"
                        value={form.usage_limit}
                        onChange={(e) => setForm({ ...form, usage_limit: e.target.value })}
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-semibold">Priority</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={form.priority}
                        onChange={(e) => setForm({ ...form, priority: e.target.value })}
                      />
                    </div>
                    <div className="col-md-3 d-flex align-items-end pb-1">
                      <div className="form-check form-switch">
                        <input
                          id="camp_is_public"
                          type="checkbox"
                          className="form-check-input"
                          checked={form.is_public}
                          onChange={(e) => setForm({ ...form, is_public: e.target.checked })}
                        />
                        <label htmlFor="camp_is_public" className="form-check-label fw-semibold">
                          Show Public Banner
                        </label>
                      </div>
                    </div>

                    <div className="col-12">
                      <label className="form-label fw-semibold">
                        Target Courses * ({form.course_ids.length} selected)
                      </label>
                      <div
                        className="border rounded-2 p-2"
                        style={{ maxHeight: 170, overflowY: "auto" }}
                      >
                        <div className="row g-1">
                          {courses.map((c) => {
                            const checked = form.course_ids.includes(c.id);
                            return (
                              <div key={c.id} className="col-md-6">
                                <label className="d-flex align-items-center gap-2 px-2 py-1 rounded border bg-light-subtle cursor-pointer mb-0">
                                  <input
                                    type="checkbox"
                                    className="form-check-input mt-0"
                                    checked={checked}
                                    onChange={() => toggleCourse(c.id)}
                                  />
                                  <span className="text-truncate flex-grow-1">{c.name}</span>
                                  <span className="text-muted text-nowrap">৳{formatMoney(Number(c.coursefee || 0))}</span>
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {previewCourses.some((pc) => String(pc.IsActive ?? 1) === "0") && (
                      <div className="col-12">
                        <div className="alert alert-warning py-2 small mb-0">
                          <strong>Warning:</strong> One or more selected courses are <strong>inactive/hidden</strong> publicly. They will not show on the website offer banner until activated.
                        </div>
                      </div>
                    )}
                    {previewCourses.length > 0 && (
                      <div className="col-12">
                        <div className="border rounded-2 p-2 bg-light-subtle">
                          <div className="fw-semibold mb-1">Live Price Preview per Selected Course</div>
                          <div className="table-responsive">
                            <table className="table table-sm mb-0">
                              <thead>
                                <tr>
                                  <th>Course</th>
                                  <th className="text-end">Base Fee</th>
                                  <th className="text-end">Discount</th>
                                  <th className="text-end">Campaign Price</th>
                                </tr>
                              </thead>
                              <tbody>
                                {previewCourses.map((pc) => (
                                  <tr key={pc.id}>
                                    <td>{pc.name}</td>
                                    <td className="text-end text-muted text-decoration-line-through">৳{formatMoney(pc.base)}</td>
                                    <td className="text-end text-success fw-semibold">−৳{formatMoney(pc.disc)}</td>
                                    <td className="text-end fw-bold text-primary">৳{formatMoney(pc.final)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1" onClick={() => setShowModal(false)}>
                    <FaIcon name="x" size={13} /> Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
                    {saving ? "Saving…" : editingId ? "Save Changes" : "Create Campaign"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirm Modal */}
        {deleteTarget && (
          <div className="modal show d-block" style={{ background: "rgba(15,23,42,0.55)", zIndex: 1065 }}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">Archive Campaign?</h5>
                  <button type="button" className="btn-close" onClick={() => setDeleteTarget(null)} />
                </div>
                <div className="modal-body small">
                  Archive <strong>{deleteTarget.name}</strong>? It will stop applying immediately to new quotes. All historical enrollments and reports remain intact (soft-delete).
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setDeleteTarget(null)}>Cancel</button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={confirmDelete}>Archive Campaign</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
