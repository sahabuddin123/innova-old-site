"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

type StaffAttStatus = "present" | "late" | "half_day" | "leave" | "absent";

interface StaffSheetRow {
  staff_id: number;
  stuffid: string;
  name: string;
  designation: string;
  department: string;
  phone?: string | null;
  shift: string;
  status: StaffAttStatus | null;
  check_in_time: string;
  check_out_time: string;
  source?: string | null;
  verify_mode?: string | null;
  remarks: string;
}

interface StaffHistoryRow {
  attendance_date: string;
  total_marked: number;
  present_count: number;
  late_count: number;
  half_day_count: number;
  leave_count: number;
  absent_count: number;
}

interface StaffMonthlyRow {
  staff_id: number;
  stuffid: string;
  name: string;
  designation: string;
  total_days: number;
  present_days: number;
  late_days: number;
  half_days: number;
  leave_days: number;
  absent_days: number;
  attendance_pct: number;
}

function todayDhakaIso(): string {
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function formatSourceBadge(source?: string | null, verifyMode?: string | null) {
  if (!source) return <span className="text-muted">-</span>;
  if (source === "qr_card") return <span className="badge bg-info-subtle text-info border border-info-subtle">ID QR</span>;
  if (source.startsWith("zkteco")) {
    return (
      <span className="badge bg-primary-subtle text-primary border border-primary-subtle">
        ZKTeco{verifyMode ? ` · ${verifyMode}` : ""}
      </span>
    );
  }
  return <span className="badge bg-light text-dark border">Manual</span>;
}

export default function AdminStaffAttendancePage() {
  const [tab, setTab] = useState<"sheet" | "history" | "monthly">("sheet");
  const [date, setDate] = useState(todayDhakaIso());
  const [rows, setRows] = useState<StaffSheetRow[]>([]);
  const [summary, setSummary] = useState({ total: 0, present: 0, late: 0, half_day: 0, leave: 0, absent: 0, unmarked: 0 });
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saving, setSaving] = useState(false);

  const [history, setHistory] = useState<StaffHistoryRow[]>([]);
  const [histMeta, setHistMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [histPage, setHistPage] = useState(1);
  const [loadingHist, setLoadingHist] = useState(false);

  const [month, setMonth] = useState(todayDhakaIso().slice(0, 7));
  const [monthlyRows, setMonthlyRows] = useState<StaffMonthlyRow[]>([]);
  const [loadingMonthly, setLoadingMonthly] = useState(false);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [clearTarget, setClearTarget] = useState<{ date: string; count: number } | null>(null);
  const [clearing, setClearing] = useState(false);

  const loadSheet = useCallback(() => {
    setLoadingSheet(true);
    setErr("");
    apiFetch<{ summary: typeof summary; staff: StaffSheetRow[] }>(
      `/admin/staff-attendance/sheet?date=${encodeURIComponent(date)}`,
      { authRole: "admin" }
    )
      .then((res) => {
        setRows(
          (res.data?.staff || []).map((s) => ({
            ...s,
            status: s.status ?? "present",
            check_in_time: s.check_in_time || "",
            check_out_time: s.check_out_time || "",
            remarks: s.remarks || "",
          }))
        );
        if (res.data?.summary) setSummary(res.data.summary);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load staff attendance sheet."))
      .finally(() => setLoadingSheet(false));
  }, [date]);

  useEffect(() => {
    if (tab === "sheet") loadSheet();
  }, [tab, loadSheet]);

  const loadHistory = useCallback(() => {
    setLoadingHist(true);
    apiFetch<StaffHistoryRow[]>(`/admin/staff-attendance?per_page=20&page=${histPage}`, { authRole: "admin" })
      .then((res) => {
        setHistory(Array.isArray(res.data) ? res.data : []);
        if (res.meta) {
          setHistMeta({
            current_page: Number(res.meta.current_page ?? 1),
            last_page: Number(res.meta.last_page ?? 1),
            total: Number(res.meta.total ?? 0),
          });
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load staff attendance history."))
      .finally(() => setLoadingHist(false));
  }, [histPage]);

  useEffect(() => {
    if (tab === "history") loadHistory();
  }, [tab, loadHistory]);

  const loadMonthly = useCallback(() => {
    setLoadingMonthly(true);
    apiFetch<{ month: string; rows: StaffMonthlyRow[] }>(
      `/admin/staff-attendance?view=monthly&month=${encodeURIComponent(month)}`,
      { authRole: "admin" }
    )
      .then((res) => setMonthlyRows(res.data?.rows || []))
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load monthly staff report."))
      .finally(() => setLoadingMonthly(false));
  }, [month]);

  useEffect(() => {
    if (tab === "monthly") loadMonthly();
  }, [tab, loadMonthly]);

  function updateRow(staffId: number, patch: Partial<StaffSheetRow>) {
    setRows((prev) => prev.map((r) => (r.staff_id === staffId ? { ...r, ...patch } : r)));
  }

  async function handleSave() {
    if (rows.length === 0) return;
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/admin/staff-attendance", {
        method: "POST",
        authRole: "admin",
        body: {
          attendance_date: date,
          records: rows.map((r) => ({
            staff_id: r.staff_id,
            status: r.status || "present",
            check_in_time: r.check_in_time || undefined,
            check_out_time: r.check_out_time || undefined,
            remarks: r.remarks || undefined,
          })),
        },
      });
      setMsg(res.message || "Staff attendance saved.");
      loadSheet();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save staff attendance.");
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkPresent() {
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/admin/staff-attendance/bulk-present", {
        method: "POST",
        authRole: "admin",
        body: { attendance_date: date },
      });
      setMsg(res.message || "Marked all staff present.");
      loadSheet();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Bulk mark present failed.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmClearSession() {
    if (!clearTarget) return;
    setClearing(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/admin/staff-attendance/session", {
        method: "DELETE",
        authRole: "admin",
        body: { attendance_date: clearTarget.date },
      });
      setMsg(res.message || "Staff attendance session cleared.");
      setClearTarget(null);
      if (tab === "sheet") loadSheet();
      else loadHistory();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to clear staff attendance.");
    } finally {
      setClearing(false);
    }
  }

  const markedCount = summary.present + summary.late + summary.half_day + summary.leave + summary.absent;

  return (
    <AdminShell activeKey="staff-attendance">
      <div className="d-sm-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <div>
          <h1 className="h3 mb-1 text-gray-800">
            <FaIcon name="user-check" className="me-2" />Staff Attendance
          </h1>
          <div className="d-flex flex-wrap gap-2 small">
            <Link href="/admin/attendance?tab=qr-kiosk" className="text-decoration-none">
              <FaIcon name="qr-code" className="me-1" />Open QR Kiosk Scanner
            </Link>
            <span className="text-muted">|</span>
            <Link href="/admin/biometric" className="text-decoration-none">
              <FaIcon name="fingerprint" className="me-1" />ZKTeco Biometric Devices
            </Link>
          </div>
        </div>
        <div className="btn-group btn-group-sm">
          <button type="button" className={`btn ${tab === "sheet" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setTab("sheet")}>
            Daily Sheet
          </button>
          <button type="button" className={`btn ${tab === "history" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setTab("history")}>
            Daily History
          </button>
          <button type="button" className={`btn ${tab === "monthly" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setTab("monthly")}>
            Monthly Summary
          </button>
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      {tab === "sheet" && (
        <div className="card shadow-sm">
          <div className="card-body">
            <div className="row g-3 align-items-end mb-3">
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Date *</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="form-control form-control-sm" />
              </div>
              <div className="col-md-9 d-flex flex-wrap gap-2 justify-content-md-end">
                <Can anyOf={["attendance-create", "attendance-edit"]}>
                  <button type="button" disabled={saving || rows.length === 0} onClick={handleBulkPresent} className="btn btn-sm btn-success">
                    <FaIcon name="checks" className="me-1" />Bulk Mark All Present
                  </button>
                  <button type="button" disabled={saving || rows.length === 0} onClick={handleSave} className="btn btn-sm btn-primary">
                    {saving ? "Saving..." : "Save Staff Attendance"}
                  </button>
                </Can>
                <Can perm="attendance-edit">
                  <button
                    type="button"
                    data-testid="clear-staff-attendance-btn"
                    disabled={saving || markedCount === 0}
                    onClick={() => setClearTarget({ date, count: markedCount })}
                    className="btn btn-sm btn-outline-danger"
                  >
                    <FaIcon name="trash" className="me-1" />Clear Date
                  </button>
                </Can>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2 small mb-3">
              <span className="badge bg-secondary">Active Staff: {summary.total}</span>
              <span className="badge bg-success">Present: {summary.present}</span>
              <span className="badge bg-warning text-dark">Late: {summary.late}</span>
              <span className="badge bg-info text-dark">Half Day: {summary.half_day}</span>
              <span className="badge bg-primary">Leave: {summary.leave}</span>
              <span className="badge bg-danger">Absent: {summary.absent}</span>
              <span className="badge bg-light text-dark border">Unmarked: {summary.unmarked}</span>
            </div>

            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Staff ID</th>
                    <th>Name &amp; Designation</th>
                    <th style={{ width: 110 }}>Check-In</th>
                    <th style={{ width: 110 }}>Check-Out</th>
                    <th>Source</th>
                    <th style={{ width: 290 }}>Status</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingSheet ? (
                    <tr><td colSpan={7} className="text-center py-4 text-muted">Loading staff roster...</td></tr>
                  ) : rows.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-4 text-muted">No active staff found.</td></tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.staff_id}>
                        <td className="fw-semibold text-nowrap">{r.stuffid}</td>
                        <td>
                          <div className="fw-semibold">{r.name}</div>
                          <div className="text-muted" style={{ fontSize: 11 }}>{r.designation}</div>
                        </td>
                        <td>
                          <input
                            type="time"
                            value={r.check_in_time}
                            onChange={(e) => updateRow(r.staff_id, { check_in_time: e.target.value })}
                            className="form-control form-control-sm"
                          />
                        </td>
                        <td>
                          <input
                            type="time"
                            value={r.check_out_time}
                            onChange={(e) => updateRow(r.staff_id, { check_out_time: e.target.value })}
                            className="form-control form-control-sm"
                          />
                        </td>
                        <td>{formatSourceBadge(r.source, r.verify_mode)}</td>
                        <td>
                          <div className="btn-group btn-group-sm w-100" role="group">
                            {(
                              [
                                { k: "present", l: "Present", cls: "btn-success" },
                                { k: "late", l: "Late", cls: "btn-warning text-dark" },
                                { k: "half_day", l: "Half", cls: "btn-info text-dark" },
                                { k: "leave", l: "Leave", cls: "btn-primary" },
                                { k: "absent", l: "Absent", cls: "btn-danger" },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.k}
                                type="button"
                                onClick={() => updateRow(r.staff_id, { status: opt.k })}
                                className={`btn px-2 ${r.status === opt.k ? opt.cls : "btn-outline-secondary"}`}
                              >
                                {opt.l}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td>
                          <input
                            type="text"
                            value={r.remarks}
                            onChange={(e) => updateRow(r.staff_id, { remarks: e.target.value })}
                            placeholder="Note..."
                            className="form-control form-control-sm"
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "history" && (
        <div className="card shadow-sm">
          <div className="card-header fw-bold small">Recorded Staff Attendance Dates ({histMeta.total})</div>
          <div className="table-responsive">
            <table className="table table-bordered table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>Date</th>
                  <th>Marked</th>
                  <th>Present</th>
                  <th>Late</th>
                  <th>Half Day</th>
                  <th>Leave</th>
                  <th>Absent</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingHist ? (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">Loading...</td></tr>
                ) : history.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">No staff attendance sessions recorded yet.</td></tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.attendance_date}>
                      <td className="fw-semibold">{h.attendance_date}</td>
                      <td>{h.total_marked}</td>
                      <td className="text-success fw-semibold">{h.present_count}</td>
                      <td className="text-warning fw-semibold">{h.late_count}</td>
                      <td className="text-info fw-semibold">{h.half_day_count}</td>
                      <td className="text-primary fw-semibold">{h.leave_count}</td>
                      <td className="text-danger fw-semibold">{h.absent_count}</td>
                      <td className="text-center text-nowrap">
                        <div className="btn-group btn-group-sm">
                          <button type="button" className="btn btn-outline-primary" onClick={() => { setDate(h.attendance_date); setTab("sheet"); }}>
                            Open
                          </button>
                          <Can perm="attendance-edit">
                            <button type="button" className="btn btn-outline-danger" onClick={() => setClearTarget({ date: h.attendance_date, count: h.total_marked })}>
                              Clear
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
          {histMeta.last_page > 1 && (
            <div className="card-footer d-flex justify-content-between align-items-center small">
              <span className="text-muted">Page {histMeta.current_page} of {histMeta.last_page}</span>
              <div className="btn-group btn-group-sm">
                <button type="button" className="btn btn-outline-secondary" disabled={histMeta.current_page <= 1} onClick={() => setHistPage((p) => Math.max(1, p - 1))}>Previous</button>
                <button type="button" className="btn btn-outline-secondary" disabled={histMeta.current_page >= histMeta.last_page} onClick={() => setHistPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "monthly" && (
        <div className="card shadow-sm">
          <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
            <span className="fw-bold small">Monthly Staff Attendance Summary</span>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="form-control form-control-sm" style={{ width: 170 }} />
          </div>
          <div className="table-responsive">
            <table className="table table-bordered table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>Staff ID</th>
                  <th>Name</th>
                  <th>Designation</th>
                  <th>Total Days</th>
                  <th>Present</th>
                  <th>Late</th>
                  <th>Half Day</th>
                  <th>Leave</th>
                  <th>Absent</th>
                  <th style={{ width: 150 }}>Rate</th>
                </tr>
              </thead>
              <tbody>
                {loadingMonthly ? (
                  <tr><td colSpan={10} className="text-center py-4 text-muted">Loading...</td></tr>
                ) : monthlyRows.length === 0 ? (
                  <tr><td colSpan={10} className="text-center py-4 text-muted">No staff found.</td></tr>
                ) : (
                  monthlyRows.map((m) => (
                    <tr key={m.staff_id}>
                      <td className="fw-semibold">{m.stuffid}</td>
                      <td className="fw-semibold">{m.name}</td>
                      <td className="text-muted">{m.designation}</td>
                      <td>{m.total_days}</td>
                      <td className="text-success fw-semibold">{m.present_days}</td>
                      <td className="text-warning fw-semibold">{m.late_days}</td>
                      <td className="text-info fw-semibold">{m.half_days}</td>
                      <td className="text-primary fw-semibold">{m.leave_days}</td>
                      <td className="text-danger fw-semibold">{m.absent_days}</td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <div className="progress flex-grow-1" style={{ height: 6 }}>
                            <div
                              className={`progress-bar ${m.attendance_pct >= 80 ? "bg-success" : m.attendance_pct >= 50 ? "bg-warning" : "bg-danger"}`}
                              style={{ width: `${Math.min(100, m.attendance_pct)}%` }}
                            />
                          </div>
                          <span className="fw-semibold">{m.attendance_pct}%</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {clearTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Confirm Clear Staff Attendance</h5>
                <button type="button" className="btn-close" disabled={clearing} onClick={() => setClearTarget(null)} />
              </div>
              <div className="modal-body small">
                Delete all <strong>{clearTarget.count}</strong> staff attendance record(s) for <strong>{clearTarget.date}</strong>?
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={clearing} onClick={() => setClearTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" disabled={clearing} onClick={confirmClearSession}>
                  {clearing ? "Clearing..." : "Confirm Clear"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
