"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/feeHelpers";
import { TableSkeleton, UpdatingIndicator, ErrorStateCard, useDelayedLoading } from "@/components/ui/Skeleton";
import { FaIcon } from "@/components/admin/FaIcon";

interface CouponRow {
  id: number;
  campaign_id?: number | null;
  campaign_name?: string | null;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  discount_badge: string;
  max_discount_amount?: number | null;
  course_id?: number | null;
  course_name?: string | null;
  starts_at: string;
  ends_at: string;
  usage_limit?: number | null;
  per_phone_limit: number;
  used_count: number;
  total_discount_given: number;
  status: string;
  effective_status: string;
}

interface SimpleOpt {
  id: number;
  name: string;
}

function toDhakaInput(offsetHours = 0) {
  const d = new Date(Date.now() + offsetHours * 3600 * 1000);
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d).replace(" ", "T");
}

export default function CouponsPage() {
  const [rows, setRows] = useState<CouponRow[]>([]);
  const [courses, setCourses] = useState<SimpleOpt[]>([]);
  const [campaigns, setCampaigns] = useState<SimpleOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CouponRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [canRestoreCode, setCanRestoreCode] = useState(false);

  const [form, setForm] = useState({
    code: "",
    campaign_id: "",
    course_id: "",
    discount_type: "percent" as "percent" | "fixed",
    discount_value: "15",
    max_discount_amount: "",
    starts_at: toDhakaInput(0),
    ends_at: toDhakaInput(168),
    usage_limit: "10",
    per_phone_limit: "1",
    status: "active",
  });

  const [bulk, setBulk] = useState({
    prefix: "INNOVA",
    quantity: "5",
    campaign_id: "",
    course_id: "",
    discount_type: "fixed" as "percent" | "fixed",
    discount_value: "500",
    max_discount_amount: "",
    starts_at: toDhakaInput(0),
    ends_at: toDhakaInput(168),
    usage_limit: "1",
    per_phone_limit: "1",
  });

  const showSkeleton = useDelayedLoading(loading && rows.length === 0, 120);

  const loadData = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setRefreshing(true);
    setError("");
    try {
      const qs = new URLSearchParams({ per_page: "50" });
      if (search.trim()) qs.set("search", search.trim());
      const res = await apiFetch<CouponRow[]>(`/admin/coupons?${qs.toString()}`, { authRole: "admin" });
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load coupons.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => {
    loadData(rows.length === 0);
  }, [loadData]);

  useEffect(() => {
    apiFetch<SimpleOpt[]>("/admin/courses?per_page=200", { authRole: "admin" })
      .then((res) => setCourses(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
    apiFetch<SimpleOpt[]>("/admin/campaigns?per_page=100", { authRole: "admin" })
      .then((res) => setCampaigns(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  async function handleCopy(c: CouponRow) {
    try {
      await navigator.clipboard.writeText(c.code);
      setCopiedId(c.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  }

  async function doCreateCoupon(restoreIfArchived = false) {
    setSaving(true);
    setFormErr("");
    setCanRestoreCode(false);
    try {
      const res = await apiFetch("/admin/coupons", {
        method: "POST",
        authRole: "admin",
        body: {
          ...form,
          code: form.code.trim().toUpperCase(),
          campaign_id: form.campaign_id ? Number(form.campaign_id) : null,
          course_id: form.course_id ? Number(form.course_id) : null,
          discount_value: Number(form.discount_value),
          max_discount_amount: form.max_discount_amount.trim() ? Number(form.max_discount_amount) : null,
          usage_limit: form.usage_limit.trim() ? Number(form.usage_limit) : null,
          per_phone_limit: Number(form.per_phone_limit || 1),
          restore_if_archived: restoreIfArchived,
        },
      });
      setMsg(res.message || (restoreIfArchived ? "Archived coupon restored & updated." : "Coupon created successfully."));
      setShowCreate(false);
      setCanRestoreCode(false);
      loadData();
    } catch (err) {
      const msgText = err instanceof Error ? err.message : "Failed to create coupon.";
      setFormErr(msgText);
      if (/archived/i.test(msgText)) {
        setCanRestoreCode(true);
      }
    } finally {
      setSaving(false);
    }
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    await doCreateCoupon(false);
  }

  async function submitBulk(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormErr("");
    try {
      await apiFetch("/admin/coupons/bulk-generate", {
        method: "POST",
        authRole: "admin",
        body: {
          ...bulk,
          quantity: Number(bulk.quantity),
          campaign_id: bulk.campaign_id ? Number(bulk.campaign_id) : null,
          course_id: bulk.course_id ? Number(bulk.course_id) : null,
          discount_value: Number(bulk.discount_value),
          max_discount_amount: bulk.max_discount_amount.trim() ? Number(bulk.max_discount_amount) : null,
          usage_limit: bulk.usage_limit.trim() ? Number(bulk.usage_limit) : 1,
          per_phone_limit: Number(bulk.per_phone_limit || 1),
        },
      });
      setMsg(`Generated ${bulk.quantity} coupon codes.`);
      setShowBulk(false);
      loadData();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : "Bulk generation failed.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/admin/coupons/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMsg(`Coupon ${deleteTarget.code} archived.`);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <AdminShell activeKey="coupons">
      <div className="p14-page">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
          <div className="d-flex align-items-center gap-2">
            <FaIcon name="receipt" size={22} className="text-primary flex-shrink-0" />
            <div>
              <h1 className="h4 mb-0 fw-bold">Coupon Codes</h1>
              <div className="small text-muted">Single or bulk codes. Atomic redemption with per-phone BD limit.</div>
            </div>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <Link href="/admin/campaigns" className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1">
              <FaIcon name="arrow-left" /> Campaigns
            </Link>
            <Can perm="coupons.create">
              <button
                type="button"
                className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
                onClick={() => { setFormErr(""); setShowBulk(true); }}
              >
              <FaIcon name="stack" size={14} /> Bulk Generate
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
                onClick={() => { setFormErr(""); setShowCreate(true); }}
                data-testid="create-coupon-btn"
              >
                <FaIcon name="plus" size={14} /> New Coupon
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

        <div className="p13-card p-3 mb-3 d-flex flex-wrap gap-2 align-items-center justify-content-between">
          <input
            type="text"
            className="form-control form-control-sm"
            style={{ maxWidth: 320 }}
            placeholder="Search coupon code…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {refreshing && <UpdatingIndicator label="Updating…" />}
        </div>

        <div className="p13-card overflow-hidden">
          {showSkeleton ? (
            <TableSkeleton rows={6} columns={8} />
          ) : (
            <div className={`table-responsive ${refreshing ? "p17-table-updating" : ""}`}>
              <table className="table table-hover align-middle mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th>Code</th>
                    <th>Discount</th>
                    <th>Scope</th>
                    <th>Usage Progress</th>
                    <th>Per Phone</th>
                    <th>Window</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center text-muted py-5">No coupons found.</td>
                    </tr>
                  ) : (
                    rows.map((c) => {
                      const pct = c.usage_limit ? Math.min(100, Math.round((c.used_count / c.usage_limit) * 100)) : 0;
                      return (
                        <tr key={c.id}>
                          <td className="text-nowrap">
                            <span className="font-monospace fw-bold px-2 py-1 rounded bg-light border me-2">
                              {c.code}
                            </span>
                            <button
                              type="button"
                              className="p15-act-btn"
                              title="Copy code"
                              aria-label="Copy code"
                              onClick={() => handleCopy(c)}
                            >
                              {copiedId === c.id ? <FaIcon name="check" size={13} className="text-success" /> : <FaIcon name="receipt" size={13} />}
                            </button>
                          </td>
                          <td>
                            <span className="badge bg-primary-subtle text-primary border">{c.discount_badge}</span>
                            {c.max_discount_amount ? (
                              <div className="text-muted" style={{ fontSize: 11 }}>cap ৳{formatMoney(c.max_discount_amount)}</div>
                            ) : null}
                          </td>
                          <td>
                            <div>{c.course_name || "All Courses"}</div>
                            {c.campaign_name && <div className="text-muted" style={{ fontSize: 11 }}>Campaign: {c.campaign_name}</div>}
                          </td>
                          <td style={{ minWidth: 135 }}>
                            <div className="d-flex justify-content-between" style={{ fontSize: 11.5 }}>
                              <span>{c.used_count} / {c.usage_limit ?? "∞"}</span>
                              <span className="text-success">৳{formatMoney(c.total_discount_given)}</span>
                            </div>
                            {c.usage_limit && (
                              <div className="progress mt-1" style={{ height: 5 }}>
                                <div className="progress-bar" style={{ width: `${pct}%` }} />
                              </div>
                            )}
                          </td>
                          <td>{c.per_phone_limit}</td>
                          <td className="text-nowrap" style={{ fontSize: 11.5 }}>
                            <div>{c.starts_at.replace("T", " ")}</div>
                            <div className="text-muted">→ {c.ends_at.replace("T", " ")}</div>
                          </td>
                          <td>
                            <span className={`badge rounded-pill text-capitalize ${c.effective_status === "active" ? "bg-success-subtle text-success" : "bg-secondary-subtle text-secondary"}`}>
                              {c.effective_status}
                            </span>
                          </td>
                          <td className="text-end">
                            <Can perm="coupons.delete">
                              <button
                                type="button"
                                className="p15-act-btn text-danger"
                                title="Archive Coupon"
                                aria-label="Archive Coupon"
                                onClick={() => setDeleteTarget(c)}
                              >
                                <FaIcon name="trash" size={13} />
                              </button>
                            </Can>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Single Create Modal */}
        {showCreate && (
          <div className="modal show d-block" style={{ background: "rgba(15,23,42,0.55)", zIndex: 1060 }}>
            <div className="modal-dialog modal-lg">
              <form onSubmit={submitCreate} className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">Create Coupon</h5>
                  <button type="button" className="btn-close" onClick={() => setShowCreate(false)} />
                </div>
                <div className="modal-body small">
                  {formErr && (
                    <div className="alert alert-danger py-2 d-flex flex-wrap align-items-center justify-content-between gap-2">
                      <span>{formErr}</span>
                      {canRestoreCode && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => doCreateCoupon(true)}
                          className="btn btn-sm btn-warning fw-semibold"
                        >
                          Restore &amp; Reuse
                        </button>
                      )}
                    </div>
                  )}
                  <div className="row g-3">
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Code *</label>
                      <input type="text" required className="form-control form-control-sm text-uppercase font-monospace" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="SAVE20" />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Discount Type *</label>
                      <select className="form-select form-select-sm" value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value as "percent" | "fixed" })}>
                        <option value="percent">Percent (%)</option>
                        <option value="fixed">Fixed (৳)</option>
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Value *</label>
                      <input type="number" step="0.01" min="0.01" required className="form-control form-control-sm" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Max Cap (৳)</label>
                      <input type="number" step="0.01" className="form-control form-control-sm" value={form.max_discount_amount} onChange={(e) => setForm({ ...form, max_discount_amount: e.target.value })} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Course Restriction</label>
                      <select className="form-select form-select-sm" value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })}>
                        <option value="">All Courses</option>
                        {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Link Campaign</label>
                      <select className="form-select form-select-sm" value={form.campaign_id} onChange={(e) => setForm({ ...form, campaign_id: e.target.value })}>
                        <option value="">Standalone</option>
                        {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Starts At (Dhaka) *</label>
                      <input type="datetime-local" required className="form-control form-control-sm" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Ends At Exclusive (Dhaka) *</label>
                      <input type="datetime-local" required className="form-control form-control-sm" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Total Usage Limit</label>
                      <input type="number" min="1" className="form-control form-control-sm" value={form.usage_limit} onChange={(e) => setForm({ ...form, usage_limit: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Per-Phone Limit</label>
                      <input type="number" min="1" className="form-control form-control-sm" value={form.per_phone_limit} onChange={(e) => setForm({ ...form, per_phone_limit: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1" onClick={() => setShowCreate(false)}><FaIcon name="x" size={13} /> Cancel</button>
                  <button type="submit" disabled={saving} className="btn btn-primary btn-sm">{saving ? "Saving…" : "Create Coupon"}</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Bulk Generate Modal */}
        {showBulk && (
          <div className="modal show d-block" style={{ background: "rgba(15,23,42,0.55)", zIndex: 1060 }}>
            <div className="modal-dialog modal-lg">
              <form onSubmit={submitBulk} className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">Bulk Generate Coupons</h5>
                  <button type="button" className="btn-close" onClick={() => setShowBulk(false)} />
                </div>
                <div className="modal-body small">
                  {formErr && <div className="alert alert-danger py-2">{formErr}</div>}
                  <div className="row g-3">
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Prefix</label>
                      <input type="text" className="form-control form-control-sm text-uppercase" value={bulk.prefix} onChange={(e) => setBulk({ ...bulk, prefix: e.target.value.toUpperCase() })} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Quantity (1–50)</label>
                      <input type="number" min="1" max="50" required className="form-control form-control-sm" value={bulk.quantity} onChange={(e) => setBulk({ ...bulk, quantity: e.target.value })} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Course</label>
                      <select className="form-select form-select-sm" value={bulk.course_id} onChange={(e) => setBulk({ ...bulk, course_id: e.target.value })}>
                        <option value="">All Courses</option>
                        {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Discount Type</label>
                      <select className="form-select form-select-sm" value={bulk.discount_type} onChange={(e) => setBulk({ ...bulk, discount_type: e.target.value as "percent" | "fixed" })}>
                        <option value="fixed">Fixed (৳)</option>
                        <option value="percent">Percent (%)</option>
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Value *</label>
                      <input type="number" step="0.01" min="0.01" required className="form-control form-control-sm" value={bulk.discount_value} onChange={(e) => setBulk({ ...bulk, discount_value: e.target.value })} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold">Uses / Code</label>
                      <input type="number" min="1" className="form-control form-control-sm" value={bulk.usage_limit} onChange={(e) => setBulk({ ...bulk, usage_limit: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Starts At</label>
                      <input type="datetime-local" required className="form-control form-control-sm" value={bulk.starts_at} onChange={(e) => setBulk({ ...bulk, starts_at: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Ends At</label>
                      <input type="datetime-local" required className="form-control form-control-sm" value={bulk.ends_at} onChange={(e) => setBulk({ ...bulk, ends_at: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowBulk(false)}>Cancel</button>
                  <button type="submit" disabled={saving} className="btn btn-primary btn-sm">{saving ? "Generating…" : `Generate ${bulk.quantity} Codes`}</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {deleteTarget && (
          <div className="modal show d-block" style={{ background: "rgba(15,23,42,0.55)", zIndex: 1065 }}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">Archive Coupon?</h5>
                  <button type="button" className="btn-close" onClick={() => setDeleteTarget(null)} />
                </div>
                <div className="modal-body small">
                  Archive <strong>{deleteTarget.code}</strong>? Past redemption records remain preserved.
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setDeleteTarget(null)}>Cancel</button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={confirmDelete}>Archive Coupon</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
