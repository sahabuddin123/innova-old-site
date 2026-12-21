"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";

interface BranchOpt {
  id: number;
  bname: string;
}

interface SeatRow {
  batch_id: number;
  batchnum: string;
  course_name: string;
  branch_name: string;
  status: string;
  capacity: number;
  active_seats: number;
  available_seats: number;
  utilization_pct: number;
  completed_count: number;
  dropped_count: number;
  is_over_capacity: boolean;
  is_full: boolean;
}

interface CollectionRow {
  batch_id: number | null;
  batchnum: string;
  course_name: string;
  branch_name: string;
  is_unlinked: boolean;
  tx_count: number;
  course_fee_total: number;
  bteb_fee_total: number;
  nsda_fee_total: number;
  grand_total: number;
}

interface TrainerRow {
  trainer_id: number;
  trainer_name: string;
  designation: string;
  total_modules: number;
  running_modules: number;
  running_batches: number;
  weekly_sessions: number;
  conflict_overrides_count: number;
  conflict_overrides: Array<{ batchnum: string; module_title: string; reason: string }>;
}

const fmtTaka = (v: number) => `৳${Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function BatchReportsPage() {
  const [tab, setTab] = useState<"seats" | "collection" | "trainers">("seats");
  const [branches, setBranches] = useState<BranchOpt[]>([]);
  const [branchId, setBranchId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [seatRows, setSeatRows] = useState<SeatRow[]>([]);
  const [seatTotals, setSeatTotals] = useState({ batches: 0, capacity: 0, active_seats: 0, utilization_pct: 0, over_capacity_batches: 0, unique_persons: 0 });

  const [colRows, setColRows] = useState<CollectionRow[]>([]);
  const [colTotals, setColTotals] = useState({ tx_count: 0, course_fee_total: 0, bteb_fee_total: 0, nsda_fee_total: 0, grand_total: 0, unlinked_tx_count: 0, unlinked_amount: 0 });

  const [trainerRows, setTrainerRows] = useState<TrainerRow[]>([]);
  const [trainerTotals, setTrainerTotals] = useState({ trainers: 0, total_modules_assigned: 0, running_modules: 0, conflict_overrides: 0 });

  const load = useCallback(() => {
    setLoading(true);
    setErr("");
    if (tab === "seats") {
      const qs = new URLSearchParams();
      if (branchId) qs.set("branch_id", branchId);
      apiFetch<{ branches: BranchOpt[]; rows: SeatRow[]; totals: typeof seatTotals }>(
        `/admin/reports/seat-utilization?${qs.toString()}`,
        { authRole: "admin" }
      )
        .then((res) => {
          setBranches(res.data?.branches || []);
          setSeatRows(res.data?.rows || []);
          if (res.data?.totals) setSeatTotals(res.data.totals);
        })
        .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load report."))
        .finally(() => setLoading(false));
    } else if (tab === "collection") {
      const qs = new URLSearchParams();
      if (branchId) qs.set("branch_id", branchId);
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);
      apiFetch<{ branches: BranchOpt[]; rows: CollectionRow[]; totals: typeof colTotals }>(
        `/admin/reports/collection-by-batch?${qs.toString()}`,
        { authRole: "admin" }
      )
        .then((res) => {
          setBranches(res.data?.branches || []);
          setColRows(res.data?.rows || []);
          if (res.data?.totals) setColTotals(res.data.totals);
        })
        .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load report."))
        .finally(() => setLoading(false));
    } else {
      apiFetch<{ rows: TrainerRow[]; totals: typeof trainerTotals }>(
        "/admin/reports/trainer-load",
        { authRole: "admin" }
      )
        .then((res) => {
          setTrainerRows(res.data?.rows || []);
          if (res.data?.totals) setTrainerTotals(res.data.totals);
        })
        .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load report."))
        .finally(() => setLoading(false));
    }
  }, [tab, branchId, fromDate, toDate]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AdminShell activeKey="reports">
      <Can
        perm="report-list"
        fallback={<div className="alert alert-danger">403 Forbidden — You do not have permission to view reports.</div>}
      >
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 d-print-none">
          <div>
            <h4 className="mb-0 fw-bold">Batch Reports</h4>
            <small className="text-muted">Seat Utilization · Collection by Batch · Trainer Load</small>
          </div>
          <div className="d-flex gap-2">
            <Link href="/admin/report" className="btn btn-sm btn-outline-secondary">Financial Reports</Link>
            <button type="button" className="btn btn-sm btn-dark" onClick={() => window.print()}>Print Report</button>
          </div>
        </div>

        <div className="card border-0 shadow-sm mb-3 d-print-none">
          <div className="card-body py-2 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div className="btn-group btn-group-sm">
              <button type="button" className={`btn ${tab === "seats" ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setTab("seats")} data-testid="tab-report-seats">Seat Utilization</button>
              <button type="button" className={`btn ${tab === "collection" ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setTab("collection")} data-testid="tab-report-collection">Collection by Batch</button>
              <button type="button" className={`btn ${tab === "trainers" ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setTab("trainers")} data-testid="tab-report-trainers">Trainer Load</button>
            </div>
            {tab !== "trainers" && (
              <div className="d-flex flex-wrap gap-2 align-items-center">
                <select className="form-select form-select-sm" style={{ width: 170 }} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                  <option value="">All Branches</option>
                  {branches.map((b) => <option key={b.id} value={String(b.id)}>{b.bname}</option>)}
                </select>
                {tab === "collection" && (
                  <>
                    <input type="date" className="form-control form-control-sm" style={{ width: 145 }} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                    <input type="date" className="form-control form-control-sm" style={{ width: 145 }} value={toDate} onChange={(e) => setToDate(e.target.value)} />
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {err && <div className="alert alert-danger py-2 small">{err}</div>}

        <div className="card border-0 shadow-sm p-3">
          <div className="text-center border-bottom pb-2 mb-3">
            <h5 className="fw-bold mb-0">
              INNOVA Computers BD — {tab === "seats" ? "Batch Seat Utilization Report" : tab === "collection" ? "Fee Collection by Batch Report" : "Trainer Load Report"}
            </h5>
            <small className="text-muted">Generated {new Date().toLocaleDateString("en-GB")}</small>
          </div>

          {loading ? (
            <div className="text-center py-4 text-muted">Loading...</div>
          ) : tab === "seats" ? (
            <>
              <div className="row g-2 mb-3 small text-center">
                <div className="col-6 col-md-2"><div className="border rounded p-2"><div className="text-muted">Batches</div><div className="fw-bold fs-6">{seatTotals.batches}</div></div></div>
                <div className="col-6 col-md-2"><div className="border rounded p-2"><div className="text-muted">Total Seats</div><div className="fw-bold fs-6">{seatTotals.capacity}</div></div></div>
                <div className="col-6 col-md-2"><div className="border rounded p-2"><div className="text-muted">Active Seats</div><div className="fw-bold fs-6 text-primary">{seatTotals.active_seats}</div></div></div>
                <div className="col-6 col-md-2"><div className="border rounded p-2"><div className="text-muted">Utilization</div><div className="fw-bold fs-6">{seatTotals.utilization_pct}%</div></div></div>
                <div className="col-6 col-md-2"><div className="border rounded p-2"><div className="text-muted">Over-Cap</div><div className="fw-bold fs-6 text-danger">{seatTotals.over_capacity_batches}</div></div></div>
                <div className="col-6 col-md-2"><div className="border rounded p-2"><div className="text-muted">Unique Persons</div><div className="fw-bold fs-6 text-success">{seatTotals.unique_persons}</div></div></div>
              </div>
              <div className="table-responsive">
                <table className="table table-bordered table-sm align-middle small mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Batch</th><th>Course</th><th>Branch</th><th className="text-center">Status</th>
                      <th className="text-end">Cap</th><th className="text-end">Active</th><th className="text-end">% Filled</th>
                      <th className="text-end">Completed</th><th className="text-end">Dropped</th><th className="text-center">Flag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {seatRows.map((r) => (
                      <tr key={r.batch_id} className={r.is_over_capacity ? "table-danger" : ""}>
                        <td className="fw-semibold">{r.batchnum}</td>
                        <td>{r.course_name}</td>
                        <td>{r.branch_name}</td>
                        <td className="text-center text-capitalize">{r.status}</td>
                        <td className="text-end">{r.capacity}</td>
                        <td className="text-end fw-semibold">{r.active_seats}</td>
                        <td className="text-end">{r.utilization_pct}%</td>
                        <td className="text-end">{r.completed_count}</td>
                        <td className="text-end">{r.dropped_count}</td>
                        <td className="text-center">
                          {r.is_over_capacity ? <span className="badge bg-dark">OVER</span> : r.is_full ? <span className="badge bg-danger">FULL</span> : <span className="badge bg-success">OK</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="table-light fw-bold">
                    <tr>
                      <td colSpan={4}>TOTAL ({seatTotals.batches} batches · {seatTotals.unique_persons} unique persons)</td>
                      <td className="text-end">{seatTotals.capacity}</td>
                      <td className="text-end">{seatTotals.active_seats}</td>
                      <td className="text-end">{seatTotals.utilization_pct}%</td>
                      <td colSpan={3}>{seatTotals.over_capacity_batches} grandfathered over-cap</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          ) : tab === "collection" ? (
            <div className="table-responsive">
              <table className="table table-bordered table-sm align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Batch</th><th>Course</th><th>Branch</th><th className="text-end">Tx Count</th>
                    <th className="text-end">Course Fee</th><th className="text-end">BTEB Reg</th><th className="text-end">NSDA Reg</th><th className="text-end">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {colRows.map((r, i) => (
                    <tr key={r.batch_id ?? `unlinked-${i}`} className={r.is_unlinked ? "table-warning" : ""}>
                      <td className="fw-semibold">{r.batchnum}</td>
                      <td>{r.course_name}</td>
                      <td>{r.branch_name}</td>
                      <td className="text-end">{r.tx_count}</td>
                      <td className="text-end">{fmtTaka(r.course_fee_total)}</td>
                      <td className="text-end">{fmtTaka(r.bteb_fee_total)}</td>
                      <td className="text-end">{fmtTaka(r.nsda_fee_total)}</td>
                      <td className="text-end fw-semibold">{fmtTaka(r.grand_total)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="table-light fw-bold">
                  <tr>
                    <td colSpan={3}>GRAND TOTAL (Unlinked: {colTotals.unlinked_tx_count} tx / {fmtTaka(colTotals.unlinked_amount)})</td>
                    <td className="text-end">{colTotals.tx_count}</td>
                    <td className="text-end">{fmtTaka(colTotals.course_fee_total)}</td>
                    <td className="text-end">{fmtTaka(colTotals.bteb_fee_total)}</td>
                    <td className="text-end">{fmtTaka(colTotals.nsda_fee_total)}</td>
                    <td className="text-end text-primary">{fmtTaka(colTotals.grand_total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <>
              <div className="row g-2 mb-3 small text-center">
                <div className="col-6 col-md-3"><div className="border rounded p-2"><div className="text-muted">Trainers Assigned</div><div className="fw-bold fs-6">{trainerTotals.trainers}</div></div></div>
                <div className="col-6 col-md-3"><div className="border rounded p-2"><div className="text-muted">Total Modules</div><div className="fw-bold fs-6">{trainerTotals.total_modules_assigned}</div></div></div>
                <div className="col-6 col-md-3"><div className="border rounded p-2"><div className="text-muted">Running Modules</div><div className="fw-bold fs-6 text-primary">{trainerTotals.running_modules}</div></div></div>
                <div className="col-6 col-md-3"><div className="border rounded p-2"><div className="text-muted">Conflict Overrides</div><div className="fw-bold fs-6 text-warning">{trainerTotals.conflict_overrides}</div></div></div>
              </div>
              <div className="table-responsive">
                <table className="table table-bordered table-sm align-middle small mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Trainer</th><th>Designation</th><th className="text-end">Total Modules</th>
                      <th className="text-end">Running Modules</th><th className="text-end">Running Batches</th>
                      <th className="text-end">Weekly Sessions</th><th>Conflict Overrides</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trainerRows.length === 0 ? (
                      <tr><td colSpan={7} className="text-center py-3 text-muted">No trainers assigned to batch modules yet.</td></tr>
                    ) : trainerRows.map((t) => (
                      <tr key={t.trainer_id}>
                        <td className="fw-semibold">{t.trainer_name}</td>
                        <td>{t.designation}</td>
                        <td className="text-end">{t.total_modules}</td>
                        <td className="text-end fw-semibold text-primary">{t.running_modules}</td>
                        <td className="text-end">{t.running_batches}</td>
                        <td className="text-end">{t.weekly_sessions}</td>
                        <td>
                          {t.conflict_overrides.length === 0 ? "-" : t.conflict_overrides.map((o, idx) => (
                            <div key={idx} className="text-warning">{o.batchnum}: {o.reason}</div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </Can>
    </AdminShell>
  );
}
