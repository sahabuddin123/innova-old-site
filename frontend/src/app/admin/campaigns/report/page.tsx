"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/feeHelpers";
import { TableSkeleton, ErrorStateCard, UpdatingIndicator, useDelayedLoading } from "@/components/ui/Skeleton";
import { FaIcon } from "@/components/admin/FaIcon";

interface ReportRow {
  campaign_id: number;
  name: string;
  status: string;
  discount_badge: string;
  leads: number;
  converted_leads?: number;
  walk_in_admissions?: number;
  admissions: number;
  dropped_or_transferred?: number;
  conversion_pct: number;
  gross_fee: number;
  discount_given: number;
  net_payable: number;
  collected: number;
  redemptions: number;
}

interface ReportPayload {
  rows: ReportRow[];
  totals: {
    leads: number;
    converted_leads?: number;
    walk_in_admissions?: number;
    admissions: number;
    dropped_or_transferred?: number;
    conversion_pct: number;
    gross_fee: number;
    discount_given: number;
    net_payable: number;
    collected: number;
    redemptions: number;
  };
  standalone_coupons: { redemptions: number; discount_given: number };
  filters: {
    campaigns: Array<{ id: number; name: string; status: string }>;
    courses: Array<{ id: number; name: string }>;
    branches: Array<{ id: number; bname: string }>;
  };
}

export default function CampaignReportPage() {
  const [data, setData] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const showSkeleton = useDelayedLoading(loading && !data, 120);

  const load = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setRefreshing(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (campaignId) qs.set("campaign_id", campaignId);
      if (courseId) qs.set("course_id", courseId);
      if (branchId) qs.set("branch_id", branchId);
      if (from) qs.set("from", from);
      if (to) qs.set("to", to);
      const res = await apiFetch<ReportPayload>(`/admin/campaigns/report?${qs.toString()}`, { authRole: "admin" });
      setData(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load campaign report.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [campaignId, courseId, branchId, from, to]);

  useEffect(() => {
    load(!data);
  }, [load]);

  const totals = data?.totals;

  return (
    <AdminShell activeKey="campaign-report">
      <div className="p14-page">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
          <div className="d-flex align-items-center gap-2">
            <FaIcon name="sliders" size={22} className="text-primary flex-shrink-0" />
            <div>
              <h1 className="h4 mb-0 fw-bold">Campaign Report</h1>
              <div className="small text-muted">Leads, conversions, discounts given, fee collections &amp; coupon redemptions.</div>
            </div>
          </div>
          <div className="d-flex gap-2">
            <Link href="/admin/campaigns" className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1">
              <FaIcon name="arrow-left" /> Campaigns
            </Link>
            <Link href="/admin/coupons" className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1">
              <FaIcon name="receipt" size={14} /> Coupons
            </Link>
          </div>
        </div>

        {error && <ErrorStateCard message={error} onRetry={() => load(true)} />}

        {/* Filters */}
        <div className="p13-card p-3 mb-3">
          <div className="row g-2 align-items-end small">
            <div className="col-md-3">
              <label className="form-label mb-1 fw-semibold">Campaign</label>
              <select className="form-select form-select-sm" value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
                <option value="">All Campaigns</option>
                {data?.filters.campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label mb-1 fw-semibold">Course</label>
              <select className="form-select form-select-sm" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                <option value="">All Courses</option>
                {data?.filters.courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label mb-1 fw-semibold">Branch</label>
              <select className="form-select form-select-sm" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                <option value="">All Branches</option>
                {data?.filters.branches.map((b) => <option key={b.id} value={b.id}>{b.bname}</option>)}
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label mb-1 fw-semibold">From</label>
              <input type="date" className="form-control form-control-sm" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="col-md-2">
              <label className="form-label mb-1 fw-semibold">To</label>
              <input type="date" className="form-control form-control-sm" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
          {refreshing && <div className="mt-2"><UpdatingIndicator label="Refreshing report…" /></div>}
        </div>

        {/* Summary KPI Strip */}
        <div className="row g-3 mb-3">
          {[
            { label: "Total Leads", value: totals?.leads ?? 0, sub: `${totals?.conversion_pct ?? 0}% converted` },
            { label: "Campaign Admissions", value: totals?.admissions ?? 0, sub: `${totals?.redemptions ?? 0} linked redemptions` },
            { label: "Discount Given", value: `৳${formatMoney(totals?.discount_given ?? 0)}`, sub: `of ৳${formatMoney(totals?.gross_fee ?? 0)} gross` },
            { label: "Collected", value: `৳${formatMoney(totals?.collected ?? 0)}`, sub: `৳${formatMoney(totals?.net_payable ?? 0)} net payable` },
          ].map((k, idx) => (
            <div key={idx} className="col-6 col-lg-3">
              <div className="p13-card p-3 h-100">
                <div className="small text-muted fw-medium mb-1">{k.label}</div>
                <div className="fs-4 fw-bold" style={{ fontVariantNumeric: "tabular-nums" }}>{k.value}</div>
                <div className="small text-muted mt-1">{k.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className="p13-card overflow-hidden">
          {showSkeleton ? (
            <TableSkeleton rows={5} columns={9} />
          ) : (
            <div className={`table-responsive ${refreshing ? "p17-table-updating" : ""}`}>
              <table className="table table-hover align-middle mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th>Campaign</th>
                    <th>Offer</th>
                    <th className="text-end">Leads</th>
                    <th className="text-end">Admissions (Active/Done)</th>
                    <th className="text-end">Walk-ins</th>
                    <th className="text-end">Dropped / Transf.</th>
                    <th className="text-end">Conv. %</th>
                    <th className="text-end">Gross Fee</th>
                    <th className="text-end">Discount Given</th>
                    <th className="text-end">Collected</th>
                    <th className="text-end">Redemptions</th>
                  </tr>
                </thead>
                <tbody>
                  {!data || data.rows.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="text-center text-muted py-5">No campaign activity in this filter range.</td>
                    </tr>
                  ) : (
                    data.rows.map((r) => (
                      <tr key={r.campaign_id}>
                        <td>
                          <div className="fw-semibold">{r.name}</div>
                          <span className="badge rounded-pill bg-light text-dark border text-capitalize" style={{ fontSize: 10.5 }}>{r.status}</span>
                        </td>
                        <td><span className="badge bg-danger-subtle text-danger">{r.discount_badge}</span></td>
                        <td className="text-end">{r.leads}</td>
                        <td className="text-end fw-semibold">{r.admissions}</td>
                        <td className="text-end text-muted">{r.walk_in_admissions ?? 0}</td>
                        <td className="text-end text-muted">{r.dropped_or_transferred ?? 0}</td>
                        <td className="text-end">{r.conversion_pct}%</td>
                        <td className="text-end">৳{formatMoney(r.gross_fee)}</td>
                        <td className="text-end text-success fw-semibold">৳{formatMoney(r.discount_given)}</td>
                        <td className="text-end fw-semibold">৳{formatMoney(r.collected)}</td>
                        <td className="text-end">{r.redemptions}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                {totals && data && data.rows.length > 0 && (
                  <tfoot className="table-light fw-bold">
                    <tr>
                      <td colSpan={2}>Total</td>
                      <td className="text-end">{totals.leads}</td>
                      <td className="text-end">{totals.admissions}</td>
                      <td className="text-end">{totals.walk_in_admissions ?? 0}</td>
                      <td className="text-end">{totals.dropped_or_transferred ?? 0}</td>
                      <td className="text-end">{totals.conversion_pct}%</td>
                      <td className="text-end">৳{formatMoney(totals.gross_fee)}</td>
                      <td className="text-end text-success">৳{formatMoney(totals.discount_given)}</td>
                      <td className="text-end">৳{formatMoney(totals.collected)}</td>
                      <td className="text-end">{totals.redemptions}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </div>

        {data?.standalone_coupons && (
          <div className="p13-card p-3 mt-3 d-flex align-items-center justify-content-between flex-wrap gap-2 small">
            <div className="d-flex align-items-center gap-2">
              <FaIcon name="sliders" size={15} className="text-primary" />
              <strong>Standalone Coupon Redemptions:</strong>
              <span>{data.standalone_coupons.redemptions} redemption(s)</span>
            </div>
            <div className="fw-semibold text-success">
              Total Standalone Coupon Discount: ৳{formatMoney(data.standalone_coupons.discount_given)}
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
