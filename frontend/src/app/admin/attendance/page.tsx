"use client";

import { FormEvent, Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import QrCameraScanner from "@/components/QrCameraScanner";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface SheetStudent {
  student_id: number;
  sname: string;
  phone?: string | null;
  status: "present" | "absent" | "late" | null;
  check_in_time?: string | null;
  check_out_time?: string | null;
  source?: string | null;
  verify_mode?: string | null;
  remarks: string;
}

interface HistoryRow {
  batch_id: number;
  batch_name?: string | null;
  attendance_date: string;
  total_marked: number;
  present_count: number;
  absent_count: number;
  late_count: number;
}

interface ScanResult {
  person_type: "student" | "staff";
  action: string;
  status: string;
  attendance_date: string;
  check_in_time: string | null;
  check_out_time: string | null;
  source: string;
  message: string;
  person: {
    id: number;
    code: string;
    name: string;
    phone?: string | null;
    subtitle?: string;
    batch_id?: number;
    batch_name?: string;
    photo_url?: string | null;
  };
}

interface RecentScanRow {
  id: string;
  person_type: "student" | "staff";
  person_id: number;
  code: string;
  name: string;
  subtitle: string;
  status: string;
  source: string;
  verify_mode?: string | null;
  check_in_time?: string | null;
  check_out_time?: string | null;
  updated_at?: string | null;
}

interface QrSession {
  id: number;
  batch_id: number;
  batch_name: string;
  attendance_date: string;
  token: string;
  qr_payload: string;
  short_code: string;
  late_after_time: string | null;
  expires_at: string;
  expires_at_dhaka: string;
  is_active: boolean;
  is_valid: boolean;
  qr_svg_data_uri: string | null;
  checked_in_count: number;
  qr_checkin_count: number;
  batch_total_students: number;
}

function todayDhakaIso(): string {
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function playBeep(ok: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = ok ? "sine" : "sawtooth";
    osc.frequency.value = ok ? 880 : 280;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.12 : 0.22));
  } catch {
    // ignore audio block
  }
}

function renderSourceBadge(source?: string | null, verifyMode?: string | null) {
  if (!source) return <span className="text-muted">-</span>;
  if (source === "qr_session") return <span className="badge bg-info text-dark">Class QR</span>;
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

function AdminAttendanceInner() {
  const sp = useSearchParams();
  const initialTab = (() => {
    const t = sp.get("tab");
    if (t === "qr-kiosk" || t === "qr-classroom" || t === "history") return t;
    return "mark";
  })();

  const [tab, setTab] = useState<"mark" | "qr-kiosk" | "qr-classroom" | "history">(initialTab);
  const [batches, setBatches] = useState<Array<{ id: number; batchnum: string }>>([]);
  const [batchId, setBatchId] = useState(sp.get("batch_id") || "");
  const [date, setDate] = useState(todayDhakaIso());
  const [students, setStudents] = useState<SheetStudent[]>([]);
  const [summary, setSummary] = useState({ total: 0, present: 0, absent: 0, late: 0, unmarked: 0 });
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saving, setSaving] = useState(false);

  // History tab
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [histMeta, setHistMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [histPage, setHistPage] = useState(1);
  const [histSearch, setHistSearch] = useState("");
  const [loadingHist, setLoadingHist] = useState(false);

  // QR Kiosk tab
  const [kioskMode, setKioskMode] = useState<"auto" | "student" | "staff">("auto");
  const [kioskBatchId, setKioskBatchId] = useState("");
  const [kioskDate, setKioskDate] = useState(todayDhakaIso());
  const [kioskCheckType, setKioskCheckType] = useState<"auto" | "in" | "out">("auto");
  const [kioskLateAfter, setKioskLateAfter] = useState("");
  const [kioskPayload, setKioskPayload] = useState("");
  const [kioskCameraOn, setKioskCameraOn] = useState(false);
  const [kioskBeep, setKioskBeep] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [lastScan, setLastScan] = useState<ScanResult | null>(null);
  const [recentScans, setRecentScans] = useState<RecentScanRow[]>([]);
  const kioskInputRef = useRef<HTMLInputElement | null>(null);

  // Classroom QR Session tab
  const [qrBatchId, setQrBatchId] = useState(sp.get("batch_id") || "");
  const [qrDate, setQrDate] = useState(todayDhakaIso());
  const [qrDuration, setQrDuration] = useState("15");
  const [qrLateAfter, setQrLateAfter] = useState("");
  const [qrSessions, setQrSessions] = useState<QrSession[]>([]);
  const [activeSession, setActiveSession] = useState<QrSession | null>(null);
  const [projectorMode, setProjectorMode] = useState(false);
  const [qrBusy, setQrBusy] = useState(false);
  const [countdownText, setCountdownText] = useState("");
  const sessionsReqRef = useRef(0);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [clearTarget, setClearTarget] = useState<{ batch_id: number; batch_name: string; attendance_date: string; count: number } | null>(null);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    apiFetch<Array<{ id: number; batchnum: string }>>("/admin/batches?per_page=100", { authRole: "admin" })
      .then((r) => setBatches(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  const loadSheet = useCallback(() => {
    if (!batchId) {
      setStudents([]);
      return;
    }
    setLoadingSheet(true);
    setErr("");
    apiFetch<{ summary: typeof summary; students: SheetStudent[] }>(
      `/admin/attendance/sheet?batch_id=${encodeURIComponent(batchId)}&date=${encodeURIComponent(date)}`,
      { authRole: "admin" }
    )
      .then((res) => {
        setStudents(
          (res.data?.students || []).map((s) => ({
            ...s,
            status: s.status ?? "present",
            remarks: s.remarks || "",
          }))
        );
        if (res.data?.summary) setSummary(res.data.summary);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load attendance sheet."))
      .finally(() => setLoadingSheet(false));
  }, [batchId, date]);

  useEffect(() => {
    if (tab === "mark" && batchId) loadSheet();
  }, [tab, batchId, date, loadSheet]);

  const loadHistory = useCallback(() => {
    setLoadingHist(true);
    const qs = new URLSearchParams({ per_page: "20", page: String(histPage) });
    if (histSearch.trim()) qs.set("search", histSearch.trim());
    apiFetch<HistoryRow[]>(`/admin/attendance?${qs.toString()}`, { authRole: "admin" })
      .then((res) => {
        setHistory(Array.isArray(res.data) ? res.data : []);
        if (res.meta) {
          setHistMeta({
            current_page: Number(res.meta.current_page ?? 1),
            last_page: Number(res.meta.last_page ?? 1),
            per_page: Number(res.meta.per_page ?? 20),
            total: Number(res.meta.total ?? 0),
          });
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load attendance history."))
      .finally(() => setLoadingHist(false));
  }, [histPage, histSearch]);

  useEffect(() => {
    if (tab === "history") loadHistory();
  }, [tab, loadHistory]);

  const loadRecentScans = useCallback(async () => {
    try {
      const res = await apiFetch<{ scans: RecentScanRow[] }>(
        `/admin/attendance/qr/recent?date=${encodeURIComponent(kioskDate)}&limit=30&_t=${Date.now()}`,
        { authRole: "admin" }
      );
      setRecentScans(res.data?.scans || []);
    } catch {
      // ignore
    }
  }, [kioskDate]);

  useEffect(() => {
    if (tab === "qr-kiosk") {
      loadRecentScans();
      setTimeout(() => kioskInputRef.current?.focus(), 100);
    } else {
      setKioskCameraOn(false);
    }
  }, [tab, loadRecentScans]);

  const loadQrSessions = useCallback(async () => {
    const reqId = ++sessionsReqRef.current;
    try {
      const res = await apiFetch<QrSession[]>(`/admin/attendance/qr/sessions?_t=${Date.now()}`, { authRole: "admin" });
      if (reqId !== sessionsReqRef.current) return; // ignore stale response superseded by newer mutation
      const list = Array.isArray(res.data) ? res.data : [];
      setQrSessions(list);
      setActiveSession((prev) => {
        if (prev) {
          const updated = list.find((s) => s.id === prev.id);
          return updated || prev;
        }
        return list.find((s) => s.is_valid) || null;
      });
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (tab === "qr-classroom") {
      loadQrSessions();
    }
  }, [tab, loadQrSessions]);

  // Live countdown + auto-refresh attendance count while a classroom QR is active
  useEffect(() => {
    if (!activeSession || !activeSession.is_valid) {
      setCountdownText("");
      return;
    }
    const updateTimer = () => {
      const diffMs = new Date(activeSession.expires_at).getTime() - Date.now();
      if (diffMs <= 0) {
        setCountdownText("Expired");
        return;
      }
      const totalSec = Math.floor(diffMs / 1000);
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      setCountdownText(`${mins}m ${String(secs).padStart(2, "0")}s`);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    const poll = setInterval(() => {
      if (tab === "qr-classroom") loadQrSessions();
    }, 10000);
    return () => {
      clearInterval(timer);
      clearInterval(poll);
    };
  }, [activeSession, tab, loadQrSessions]);

  function setRowStatus(studentId: number, status: "present" | "absent" | "late") {
    setStudents((prev) => prev.map((s) => (s.student_id === studentId ? { ...s, status } : s)));
  }

  function setRowRemarks(studentId: number, remarks: string) {
    setStudents((prev) => prev.map((s) => (s.student_id === studentId ? { ...s, remarks } : s)));
  }

  async function handleSaveAttendance() {
    if (!batchId || students.length === 0) return;
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/admin/attendance", {
        method: "POST",
        authRole: "admin",
        body: {
          batch_id: Number(batchId),
          attendance_date: date,
          records: students.map((s) => ({
            student_id: s.student_id,
            status: s.status || "present",
            remarks: s.remarks || undefined,
          })),
        },
      });
      setMsg(res.message || "Attendance saved.");
      loadSheet();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save attendance.");
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkPresent() {
    if (!batchId) return;
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/admin/attendance/bulk-present", {
        method: "POST",
        authRole: "admin",
        body: { batch_id: Number(batchId), attendance_date: date },
      });
      setMsg(res.message || "Marked all present.");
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
      const res = await apiFetch("/admin/attendance/session", {
        method: "DELETE",
        authRole: "admin",
        body: {
          batch_id: clearTarget.batch_id,
          attendance_date: clearTarget.attendance_date,
        },
      });
      setMsg(res.message || "Attendance session cleared.");
      setClearTarget(null);
      if (tab === "mark") loadSheet();
      else loadHistory();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to clear attendance session.");
    } finally {
      setClearing(false);
    }
  }

  const executeKioskScan = useCallback(
    async (rawPayload: string, entryMethod: "qr" | "manual" = "qr") => {
      const payload = rawPayload.trim();
      if (!payload) return;
      setScanning(true);
      setErr("");
      setMsg("");
      try {
        const res = await apiFetch<Omit<ScanResult, "message">>("/admin/attendance/qr/scan", {
          method: "POST",
          authRole: "admin",
          body: {
            payload,
            mode: kioskMode,
            entry_method: entryMethod,
            batch_id: kioskBatchId ? Number(kioskBatchId) : undefined,
            date: kioskDate,
            check_type: kioskCheckType,
            late_after: kioskLateAfter || undefined,
          },
        });
        if (kioskBeep) playBeep(true);
        const scanData = res.data as Omit<ScanResult, "message">;
        setLastScan({
          ...scanData,
          message: res.message || "Attendance recorded.",
        });
        // Optimistically upsert into Live Feed immediately, then sync from backend
        if (scanData?.person) {
          const newRow: RecentScanRow = {
            id: `${scanData.person_type === "staff" ? "stf" : "stu"}-${scanData.person.id}-${Date.now()}`,
            person_type: scanData.person_type,
            person_id: scanData.person.id,
            code: scanData.person.code,
            name: scanData.person.name,
            subtitle: scanData.person.batch_name || scanData.person.subtitle || "-",
            status: scanData.status,
            source: scanData.source || (entryMethod === "manual" ? "manual" : "qr_card"),
            verify_mode: entryMethod === "manual" ? "manual" : "qr",
            check_in_time: scanData.check_in_time,
            check_out_time: scanData.check_out_time,
            updated_at: new Date().toISOString(),
          };
          setRecentScans((prev) => [
            newRow,
            ...prev.filter((r) => !(r.person_type === newRow.person_type && r.person_id === newRow.person_id)),
          ]);
        }
        setKioskPayload("");
        await loadRecentScans();
      } catch (e) {
        if (kioskBeep) playBeep(false);
        setErr(e instanceof Error ? e.message : "QR scan failed.");
      } finally {
        setScanning(false);
        setTimeout(() => kioskInputRef.current?.focus(), 60);
      }
    },
    [kioskMode, kioskBatchId, kioskDate, kioskCheckType, kioskLateAfter, kioskBeep, loadRecentScans]
  );

  function handleKioskFormSubmit(e: FormEvent) {
    e.preventDefault();
    executeKioskScan(kioskPayload, "manual");
  }

  async function handleGenerateQrSession(e: FormEvent) {
    e.preventDefault();
    if (!qrBatchId) {
      setErr("Select a batch to generate a classroom QR session.");
      return;
    }
    setQrBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch<QrSession>("/admin/attendance/qr/sessions", {
        method: "POST",
        authRole: "admin",
        body: {
          batch_id: Number(qrBatchId),
          attendance_date: qrDate,
          duration_minutes: Number(qrDuration) || 15,
          late_after_time: qrLateAfter || undefined,
        },
      });
      if (res.data) {
        sessionsReqRef.current += 1;
        setActiveSession(res.data);
        setQrSessions((prev) => [
          res.data,
          ...prev
            .filter((s) => s.id !== res.data.id)
            .map((s) =>
              s.batch_id === res.data.batch_id && s.attendance_date === res.data.attendance_date
                ? { ...s, is_active: false, is_valid: false }
                : s
            ),
        ]);
      }
      setMsg(res.message || "Classroom QR session generated.");
      void loadQrSessions();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to create QR session.");
    } finally {
      setQrBusy(false);
    }
  }

  async function handleRotateQr(sessionId: number) {
    setQrBusy(true);
    setErr("");
    try {
      const res = await apiFetch<QrSession>(`/admin/attendance/qr/sessions/${sessionId}/rotate`, {
        method: "POST",
        authRole: "admin",
        body: { duration_minutes: Number(qrDuration) || 15 },
      });
      if (res.data) {
        sessionsReqRef.current += 1;
        setActiveSession(res.data);
        setQrSessions((prev) => prev.map((s) => (s.id === res.data.id ? res.data : s)));
      }
      setMsg("QR code rotated — previous QR is now invalid.");
      void loadQrSessions();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to rotate QR.");
    } finally {
      setQrBusy(false);
    }
  }

  async function handleCloseQr(sessionId: number) {
    setQrBusy(true);
    setErr("");
    try {
      const res = await apiFetch<QrSession>(`/admin/attendance/qr/sessions/${sessionId}/close`, {
        method: "PATCH",
        authRole: "admin",
      });
      if (res.data) {
        sessionsReqRef.current += 1;
        if (activeSession?.id === sessionId) setActiveSession(res.data);
        setQrSessions((prev) => prev.map((s) => (s.id === res.data.id ? res.data : s)));
      }
      setProjectorMode(false);
      setMsg("Classroom QR session closed.");
      void loadQrSessions();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to close QR session.");
    } finally {
      setQrBusy(false);
    }
  }

  const markedCount = summary.present + summary.late + summary.absent;
  const selectedBatchName = batches.find((b) => String(b.id) === String(batchId))?.batchnum || `Batch #${batchId}`;

  return (
    <>
      <div className="d-sm-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <div>
          <h1 className="h3 mb-1 text-gray-800">
            <FaIcon name="calendar-check" className="me-2" />Student Attendance &amp; QR
          </h1>
          <div className="d-flex flex-wrap gap-2 small">
            <Link href="/admin/staff-attendance" className="text-decoration-none">
              <FaIcon name="user-check" className="me-1" />Staff Attendance
            </Link>
            <span className="text-muted">|</span>
            <Link href="/admin/biometric" className="text-decoration-none">
              <FaIcon name="fingerprint" className="me-1" />ZKTeco Biometric Devices
            </Link>
          </div>
        </div>
        <div className="btn-group btn-group-sm flex-wrap">
          <button type="button" className={`btn ${tab === "mark" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setTab("mark")} data-testid="tab-att-mark">
            Mark Attendance
          </button>
          <button type="button" className={`btn ${tab === "qr-kiosk" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setTab("qr-kiosk")} data-testid="tab-qr-kiosk">
            <FaIcon name="scan" className="me-1" />QR Scanner Kiosk
          </button>
          <button type="button" className={`btn ${tab === "qr-classroom" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setTab("qr-classroom")} data-testid="tab-qr-classroom">
            <FaIcon name="qr-code" className="me-1" />Classroom QR
          </button>
          <button type="button" className={`btn ${tab === "history" ? "btn-primary" : "btn-outline-primary"}`} onClick={() => setTab("history")} data-testid="tab-att-history">
            History
          </button>
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      {/* TAB 1: MARK ATTENDANCE */}
      {tab === "mark" && (
        <div className="card shadow-sm">
          <div className="card-body">
            <div className="row g-3 align-items-end mb-3">
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Batch *</label>
                <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="form-select form-select-sm">
                  <option value="">-- Select Batch --</option>
                  {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
                </select>
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Date *</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="form-control form-control-sm" />
              </div>
              <div className="col-md-5 d-flex flex-wrap gap-2 justify-content-md-end">
                <Can anyOf={["attendance-create", "attendance-edit"]}>
                  <button type="button" disabled={!batchId || saving || students.length === 0} onClick={handleBulkPresent} className="btn btn-sm btn-success">
                    <FaIcon name="checks" className="me-1" />Bulk Mark All Present
                  </button>
                  <button type="button" disabled={!batchId || saving || students.length === 0} onClick={handleSaveAttendance} className="btn btn-sm btn-primary">
                    {saving ? "Saving..." : "Save Attendance"}
                  </button>
                </Can>
                <Can perm="attendance-edit">
                  <button
                    type="button"
                    data-testid="clear-attendance-session-btn"
                    disabled={!batchId || saving || markedCount === 0}
                    onClick={() =>
                      setClearTarget({
                        batch_id: Number(batchId),
                        batch_name: selectedBatchName,
                        attendance_date: date,
                        count: markedCount,
                      })
                    }
                    className="btn btn-sm btn-outline-danger"
                  >
                    <FaIcon name="trash" className="me-1" />Clear Session
                  </button>
                </Can>
              </div>
            </div>

            {batchId && (
              <div className="d-flex flex-wrap gap-3 small mb-3">
                <span className="badge bg-secondary">Total: {summary.total}</span>
                <span className="badge bg-success">Present: {summary.present}</span>
                <span className="badge bg-warning text-dark">Late: {summary.late}</span>
                <span className="badge bg-danger">Absent: {summary.absent}</span>
                <span className="badge bg-light text-dark border">Unmarked: {summary.unmarked}</span>
              </div>
            )}

            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th style={{ width: 60 }}>ID</th>
                    <th>Student</th>
                    <th>Phone</th>
                    <th>In / Out</th>
                    <th>Source</th>
                    <th style={{ width: 230 }}>Attendance Status</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {!batchId ? (
                    <tr><td colSpan={7} className="text-center py-4 text-muted">Select a batch and date to mark attendance.</td></tr>
                  ) : loadingSheet ? (
                    <tr><td colSpan={7} className="text-center py-4 text-muted">Loading batch roster...</td></tr>
                  ) : students.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-4 text-muted">No students found in this batch.</td></tr>
                  ) : (
                    students.map((s) => (
                      <tr key={s.student_id}>
                        <td className="fw-semibold">#{s.student_id}</td>
                        <td className="fw-semibold">{s.sname}</td>
                        <td>{s.phone || "-"}</td>
                        <td className="text-nowrap font-monospace">
                          {s.check_in_time || s.check_out_time
                            ? `${s.check_in_time || "-"} / ${s.check_out_time || "-"}`
                            : "-"}
                        </td>
                        <td>{renderSourceBadge(s.source, s.verify_mode)}</td>
                        <td>
                          <div className="btn-group btn-group-sm w-100" role="group">
                            {(["present", "late", "absent"] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setRowStatus(s.student_id, st)}
                                className={`btn ${
                                  s.status === st
                                    ? st === "present" ? "btn-success" : st === "late" ? "btn-warning text-dark" : "btn-danger"
                                    : "btn-outline-secondary"
                                }`}
                              >
                                {st.charAt(0).toUpperCase() + st.slice(1)}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td>
                          <input
                            type="text"
                            value={s.remarks}
                            onChange={(e) => setRowRemarks(s.student_id, e.target.value)}
                            placeholder="Optional note..."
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

      {/* TAB 2: QR SCANNER KIOSK (STUDENT & STAFF ID CARDS) */}
      {tab === "qr-kiosk" && (
        <div className="row g-3">
          <div className="col-lg-6">
            <div className="card shadow-sm h-100">
              <div className="card-header d-flex justify-content-between align-items-center">
                <span className="fw-bold small"><FaIcon name="scan" className="me-1" />ID Card QR Scanner Kiosk</span>
                <label className="form-check-label small mb-0">
                  <input type="checkbox" className="form-check-input me-1" checked={kioskBeep} onChange={(e) => setKioskBeep(e.target.checked)} />
                  Beep Sound
                </label>
              </div>
              <div className="card-body d-flex flex-column gap-3">
                <div className="row g-2 small">
                  <div className="col-sm-4">
                    <label className="form-label fw-semibold mb-1">Target</label>
                    <select value={kioskMode} onChange={(e) => setKioskMode(e.target.value as "auto" | "student" | "staff")} className="form-select form-select-sm">
                      <option value="auto">Auto (Student &amp; Staff)</option>
                      <option value="student">Students Only</option>
                      <option value="staff">Staff Only</option>
                    </select>
                  </div>
                  <div className="col-sm-4">
                    <label className="form-label fw-semibold mb-1">Check Mode</label>
                    <select value={kioskCheckType} onChange={(e) => setKioskCheckType(e.target.value as "auto" | "in" | "out")} className="form-select form-select-sm">
                      <option value="auto">Auto (1st In, 2nd Out)</option>
                      <option value="in">Check-In Only</option>
                      <option value="out">Check-Out Only</option>
                    </select>
                  </div>
                  <div className="col-sm-4">
                    <label className="form-label fw-semibold mb-1">Date</label>
                    <input type="date" value={kioskDate} onChange={(e) => setKioskDate(e.target.value)} className="form-control form-control-sm" />
                  </div>
                  <div className="col-sm-7">
                    <label className="form-label fw-semibold mb-1">Restrict to Batch (Optional)</label>
                    <select value={kioskBatchId} onChange={(e) => setKioskBatchId(e.target.value)} className="form-select form-select-sm">
                      <option value="">-- Any Batch --</option>
                      {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
                    </select>
                  </div>
                  <div className="col-sm-5">
                    <label className="form-label fw-semibold mb-1">Late After (Opt)</label>
                    <input type="time" value={kioskLateAfter} onChange={(e) => setKioskLateAfter(e.target.value)} className="form-control form-control-sm" />
                  </div>
                </div>

                <Can anyOf={["attendance-create", "attendance-edit"]} fallback={<div className="alert alert-warning small mb-0">You do not have permission to record attendance.</div>}>
                  <form onSubmit={handleKioskFormSubmit} className="d-flex gap-2">
                    <input
                      ref={kioskInputRef}
                      type="text"
                      value={kioskPayload}
                      onChange={(e) => setKioskPayload(e.target.value)}
                      placeholder="Scan USB QR gun or enter /std/671, /emp/ICBDEP-2001, or ID..."
                      className="form-control form-control-sm"
                      disabled={scanning}
                      data-testid="qr-kiosk-input"
                    />
                    <button type="submit" disabled={scanning || !kioskPayload.trim()} className="btn btn-sm btn-primary text-nowrap" data-testid="qr-kiosk-submit">
                      {scanning ? "Scanning..." : "Check In/Out"}
                    </button>
                  </form>

                  <QrCameraScanner
                    active={kioskCameraOn}
                    onActiveChange={setKioskCameraOn}
                    onScan={(decoded) => executeKioskScan(decoded, "qr")}
                    startLabel="Start Webcam QR Scanner"
                    stopLabel="Stop Webcam"
                  />
                </Can>

                {lastScan && (
                  <div className="border border-success bg-success-subtle rounded p-3 d-flex align-items-center gap-3" data-testid="qr-kiosk-result">
                    {lastScan.person.photo_url ? (
                      <img src={lastScan.person.photo_url} alt={lastScan.person.name} className="rounded-circle border" style={{ width: 56, height: 56, objectFit: "cover" }} />
                    ) : (
                      <div className="rounded-circle bg-success text-white d-flex align-items-center justify-content-center fw-bold" style={{ width: 56, height: 56 }}>
                        {lastScan.person.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-grow-1 small">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <span className="fw-bold fs-6">{lastScan.person.name}</span>
                        <span className="badge bg-dark">{lastScan.person.code}</span>
                        <span className={`badge ${lastScan.status === "late" ? "bg-warning text-dark" : "bg-success"} text-capitalize`}>
                          {lastScan.status}
                        </span>
                      </div>
                      <div className="text-muted">{lastScan.person.subtitle || lastScan.person_type}</div>
                      <div className="fw-semibold text-success mt-1">
                        {lastScan.message} · In: {lastScan.check_in_time || "-"} | Out: {lastScan.check_out_time || "-"}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="card shadow-sm h-100">
              <div className="card-header d-flex justify-content-between align-items-center">
                <span className="fw-bold small">Live QR &amp; Biometric Feed ({kioskDate})</span>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={loadRecentScans}>
                  <FaIcon name="arrows-clockwise" className="me-1" />Refresh
                </button>
              </div>
              <div className="table-responsive">
                <table className="table table-hover align-middle small mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Person</th>
                      <th>Type</th>
                      <th>In / Out</th>
                      <th>Source</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentScans.length === 0 ? (
                      <tr><td colSpan={5} className="text-center py-4 text-muted">No QR or biometric scans recorded on {kioskDate} yet.</td></tr>
                    ) : (
                      recentScans.map((r) => (
                        <tr key={r.id}>
                          <td>
                            <div className="fw-semibold">{r.name} <span className="text-muted">({r.code})</span></div>
                            <div className="text-muted" style={{ fontSize: 11 }}>{r.subtitle}</div>
                          </td>
                          <td><span className="badge bg-light text-dark border text-capitalize">{r.person_type}</span></td>
                          <td className="font-monospace text-nowrap">{r.check_in_time || "-"} / {r.check_out_time || "-"}</td>
                          <td>{renderSourceBadge(r.source, r.verify_mode)}</td>
                          <td>
                            <span className={`badge ${r.status === "present" ? "bg-success" : r.status === "late" ? "bg-warning text-dark" : "bg-danger"} text-capitalize`}>
                              {r.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CLASSROOM DYNAMIC QR SESSION */}
      {tab === "qr-classroom" && (
        <div className="row g-3">
          <div className="col-lg-5">
            <div className="card shadow-sm mb-3">
              <div className="card-header fw-bold small"><FaIcon name="qr-code" className="me-1" />Start Classroom QR Check-In Session</div>
              <div className="card-body">
                <p className="small text-muted mb-3">
                  Generate an expiring QR code for students to scan from their Student Portal (<code>/portal/attendance</code>). Only students enrolled in the selected batch can check in.
                </p>
                <Can anyOf={["attendance-create", "attendance-edit"]} fallback={<div className="alert alert-warning small mb-0">You do not have permission to generate QR sessions.</div>}>
                  <form onSubmit={handleGenerateQrSession} className="row g-2 small">
                    <div className="col-12">
                      <label className="form-label fw-semibold mb-1">Batch *</label>
                      <select required value={qrBatchId} onChange={(e) => setQrBatchId(e.target.value)} className="form-select form-select-sm" data-testid="qr-session-batch-select">
                        <option value="">-- Select Batch --</option>
                        {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label fw-semibold mb-1">Date</label>
                      <input type="date" value={qrDate} onChange={(e) => setQrDate(e.target.value)} className="form-control form-control-sm" />
                    </div>
                    <div className="col-6">
                      <label className="form-label fw-semibold mb-1">Valid For</label>
                      <select value={qrDuration} onChange={(e) => setQrDuration(e.target.value)} className="form-select form-select-sm">
                        <option value="5">5 Minutes</option>
                        <option value="15">15 Minutes</option>
                        <option value="30">30 Minutes</option>
                        <option value="60">1 Hour</option>
                        <option value="120">2 Hours</option>
                      </select>
                    </div>
                    <div className="col-12">
                      <label className="form-label fw-semibold mb-1">Mark Late After (Optional)</label>
                      <input type="time" value={qrLateAfter} onChange={(e) => setQrLateAfter(e.target.value)} className="form-control form-control-sm" />
                    </div>
                    <div className="col-12 pt-1">
                      <button type="submit" disabled={qrBusy || !qrBatchId} className="btn btn-sm btn-primary w-100" data-testid="generate-qr-session-btn">
                        <FaIcon name="qr-code" className="me-1" />
                        {qrBusy ? "Generating..." : "Generate Classroom QR Code"}
                      </button>
                    </div>
                  </form>
                </Can>
              </div>
            </div>

            <div className="card shadow-sm">
              <div className="card-header fw-bold small">Recent Classroom QR Sessions</div>
              <div className="table-responsive">
                <table className="table table-hover align-middle small mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Batch &amp; Date</th>
                      <th>Code</th>
                      <th>Checked In</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {qrSessions.length === 0 ? (
                      <tr><td colSpan={5} className="text-center py-3 text-muted">No sessions yet.</td></tr>
                    ) : (
                      qrSessions.slice(0, 10).map((s) => (
                        <tr key={s.id} className={activeSession?.id === s.id ? "table-primary" : ""}>
                          <td>
                            <div className="fw-semibold">{s.batch_name}</div>
                            <div className="text-muted" style={{ fontSize: 11 }}>{s.attendance_date}</div>
                          </td>
                          <td className="font-monospace fw-bold">{s.short_code}</td>
                          <td>{s.checked_in_count} / {s.batch_total_students}</td>
                          <td>
                            {s.is_valid ? (
                              <span className="badge bg-success">Active</span>
                            ) : (
                              <span className="badge bg-secondary">Closed</span>
                            )}
                          </td>
                          <td className="text-end">
                            <button type="button" className="btn btn-sm btn-outline-primary py-0 px-2" onClick={() => setActiveSession(s)}>
                              View
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="col-lg-7">
            <div className="card shadow-sm h-100">
              <div className="card-header d-flex justify-content-between align-items-center">
                <span className="fw-bold small">Active Classroom QR Display</span>
                {activeSession?.is_valid && (
                  <button type="button" className="btn btn-sm btn-outline-dark" onClick={() => setProjectorMode(true)}>
                    <FaIcon name="arrows-out" className="me-1" />Projector Mode
                  </button>
                )}
              </div>
              <div className="card-body d-flex flex-column align-items-center justify-content-center text-center py-4" data-testid="active-qr-display">
                {!activeSession ? (
                  <div className="text-muted small py-5">
                    <FaIcon name="qr-code" className="fs-1 d-block mb-2 opacity-50" size={28} />
                    Select a batch on the left and click &ldquo;Generate Classroom QR Code&rdquo; to display it for students.
                  </div>
                ) : (
                  <>
                    <div className="fw-bold fs-5 mb-1">{activeSession.batch_name} — {activeSession.attendance_date}</div>
                    <div className="small text-muted mb-3">
                      Checked In: <strong className="text-success">{activeSession.checked_in_count} / {activeSession.batch_total_students}</strong>
                      {activeSession.is_valid && countdownText && (
                        <> · Expires in <strong className="text-primary">{countdownText}</strong></>
                      )}
                    </div>

                    {activeSession.is_valid && activeSession.qr_svg_data_uri ? (
                      <div className="p-3 bg-white border rounded shadow-sm mb-3">
                        <img src={activeSession.qr_svg_data_uri} alt="Classroom Attendance QR" style={{ width: 240, height: 240 }} />
                      </div>
                    ) : (
                      <div className="alert alert-secondary small px-4 py-3 mb-3">
                        This QR session is closed or expired. Rotate or generate a new session to reopen check-in.
                      </div>
                    )}

                    <div className="mb-3">
                      <div className="small text-muted">Manual Fallback Code (enter in Student Portal):</div>
                      <div className="fs-2 fw-bold font-monospace tracking-wider text-primary" data-testid="active-qr-short-code">
                        {activeSession.short_code}
                      </div>
                    </div>

                    <div className="d-flex flex-wrap gap-2 justify-content-center">
                      <Can anyOf={["attendance-create", "attendance-edit"]}>
                        <button type="button" disabled={qrBusy} onClick={() => handleRotateQr(activeSession.id)} className="btn btn-sm btn-warning text-dark" data-testid="rotate-qr-btn">
                          <FaIcon name="arrows-clockwise" className="me-1" />Rotate QR Code
                        </button>
                      </Can>
                      {activeSession.is_valid && (
                        <Can perm="attendance-edit">
                          <button type="button" disabled={qrBusy} onClick={() => handleCloseQr(activeSession.id)} className="btn btn-sm btn-outline-danger" data-testid="close-qr-btn">
                            <FaIcon name="x-circle" className="me-1" />Close Session
                          </button>
                        </Can>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ATTENDANCE HISTORY */}
      {tab === "history" && (
        <div className="card shadow-sm">
          <div className="card-header d-flex justify-content-between align-items-center gap-2">
            <span className="fw-bold small">Recorded Attendance Sessions ({histMeta.total})</span>
            <input
              type="search"
              value={histSearch}
              onChange={(e) => { setHistSearch(e.target.value); setHistPage(1); }}
              placeholder="Search batch..."
              className="form-control form-control-sm"
              style={{ width: 220 }}
            />
          </div>
          <div className="table-responsive">
            <table className="table table-bordered table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>Date</th>
                  <th>Batch</th>
                  <th>Marked</th>
                  <th>Present</th>
                  <th>Late</th>
                  <th>Absent</th>
                  <th className="text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {loadingHist ? (
                  <tr><td colSpan={7} className="text-center py-4 text-muted">Loading...</td></tr>
                ) : history.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-4 text-muted">No attendance records yet.</td></tr>
                ) : (
                  history.map((h) => (
                    <tr key={`${h.batch_id}-${h.attendance_date}`}>
                      <td className="fw-semibold">{h.attendance_date}</td>
                      <td>{h.batch_name || `Batch #${h.batch_id}`}</td>
                      <td>{h.total_marked}</td>
                      <td className="text-success fw-semibold">{h.present_count}</td>
                      <td className="text-warning fw-semibold">{h.late_count}</td>
                      <td className="text-danger fw-semibold">{h.absent_count}</td>
                      <td className="text-center text-nowrap">
                        <div className="btn-group btn-group-sm">
                          <button
                            type="button"
                            className="btn btn-outline-primary"
                            onClick={() => {
                              setBatchId(String(h.batch_id));
                              setDate(h.attendance_date);
                              setTab("mark");
                            }}
                          >
                            Open Sheet
                          </button>
                          <Can perm="attendance-edit">
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              onClick={() =>
                                setClearTarget({
                                  batch_id: h.batch_id,
                                  batch_name: h.batch_name || `Batch #${h.batch_id}`,
                                  attendance_date: h.attendance_date,
                                  count: h.total_marked,
                                })
                              }
                            >
                              Clear Session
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
              <span className="text-muted">Page {histMeta.current_page} of {histMeta.last_page} ({histMeta.total} total)</span>
              <div className="btn-group btn-group-sm">
                <button type="button" className="btn btn-outline-secondary" disabled={histMeta.current_page <= 1} onClick={() => setHistPage((p) => Math.max(1, p - 1))}>Previous</button>
                <button type="button" className="btn btn-outline-secondary" disabled={histMeta.current_page >= histMeta.last_page} onClick={() => setHistPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PROJECTOR FULL-SCREEN QR MODAL */}
      {projectorMode && activeSession?.is_valid && activeSession.qr_svg_data_uri && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.92)" }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content text-center p-4 border-0">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <span className="badge bg-primary fs-6">{activeSession.batch_name}</span>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setProjectorMode(false)}>Exit Projector</button>
              </div>
              <h4 className="fw-bold mb-1">Scan to Mark Attendance</h4>
              <div className="text-muted small mb-3">
                Open Student Portal → Attendance → Scan Class QR · Checked In: <strong>{activeSession.checked_in_count} / {activeSession.batch_total_students}</strong>
                {countdownText && <> · Time left: <strong className="text-danger">{countdownText}</strong></>}
              </div>
              <div className="mx-auto p-3 border rounded bg-white mb-3">
                <img src={activeSession.qr_svg_data_uri} alt="Projector QR" style={{ width: 340, height: 340 }} />
              </div>
              <div className="small text-muted">Manual Code:</div>
              <div className="display-5 fw-bold font-monospace text-primary mb-2">{activeSession.short_code}</div>
            </div>
          </div>
        </div>
      )}

      {/* CLEAR SESSION CONFIRM MODAL */}
      {clearTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }} data-testid="clear-session-modal">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Confirm Clear Attendance Session</h5>
                <button type="button" className="btn-close" disabled={clearing} onClick={() => setClearTarget(null)} />
              </div>
              <div className="modal-body small">
                Delete all <strong>{clearTarget.count}</strong> recorded attendance row(s) for{" "}
                <strong>{clearTarget.batch_name}</strong> on <strong>{clearTarget.attendance_date}</strong>?
                Student attendance percentages will recalculate immediately.
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={clearing} onClick={() => setClearTarget(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  data-testid="confirm-clear-session-btn"
                  disabled={clearing}
                  onClick={confirmClearSession}
                >
                  {clearing ? "Clearing..." : "Confirm Clear Session"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function AdminAttendancePage() {
  return (
    <AdminShell activeKey="attendance">
      <Suspense fallback={<div className="p-4 text-center text-muted">Loading...</div>}>
        <AdminAttendanceInner />
      </Suspense>
    </AdminShell>
  );
}
