"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface BiometricDevice {
  id: number;
  name: string;
  serial_number: string;
  branch_id: number | null;
  branch_name: string | null;
  connection_mode: "adms_push" | "lan_tcp" | "lan_udp";
  ip_address: string | null;
  port: number;
  has_comm_key: boolean;
  has_push_secret: boolean;
  late_threshold_time: string;
  default_target: "auto" | "student" | "staff";
  auto_match_id: boolean;
  is_active: boolean;
  is_online: boolean;
  last_sync_at: string | null;
  last_heartbeat_at: string | null;
  last_status: string | null;
  last_error: string | null;
  device_info?: Record<string, unknown> | null;
  adms_endpoint: string;
  adms_api_endpoint: string;
}

interface AdmsSetup {
  push_url: string;
  direct_backend_url?: string;
  api_push_url: string;
  getrequest_url: string;
  timezone: string;
  cli_sync_command: string;
  config_env_key?: string;
}

interface MappingRow {
  id: number;
  device_id: number | null;
  device_name: string;
  biometric_pin: string;
  person_type: "student" | "staff";
  person_id: number;
  person_code: string;
  person_name: string;
  person_subtitle: string;
  card_no: string | null;
  is_active: boolean;
}

interface PersonOption {
  id: number;
  label: string;
  suggested_pin: string;
}

interface PunchLogRow {
  id: number;
  device_id: number | null;
  device_name: string;
  device_sn: string;
  biometric_pin: string;
  punch_time: string;
  punch_state: number;
  punch_state_label: string;
  verify_mode: number;
  verify_mode_label: string;
  person_type: string | null;
  person_id: number | null;
  sync_source: string;
  processed: boolean;
  process_note: string | null;
}

interface DeviceFormState {
  id?: number;
  name: string;
  serial_number: string;
  branch_id: string;
  connection_mode: "adms_push" | "lan_tcp" | "lan_udp";
  ip_address: string;
  port: string;
  comm_key: string;
  clear_comm_key: boolean;
  push_secret: string;
  clear_push_secret: boolean;
  late_threshold_time: string;
  default_target: "auto" | "student" | "staff";
  auto_match_id: boolean;
  is_active: boolean;
  has_comm_key?: boolean;
  has_push_secret?: boolean;
}

const EMPTY_DEVICE_FORM: DeviceFormState = {
  name: "",
  serial_number: "",
  branch_id: "",
  connection_mode: "adms_push",
  ip_address: "",
  port: "4370",
  comm_key: "",
  clear_comm_key: false,
  push_secret: "",
  clear_push_secret: false,
  late_threshold_time: "09:15",
  default_target: "auto",
  auto_match_id: true,
  is_active: true,
};

export default function AdminBiometricPage() {
  const [tab, setTab] = useState<"devices" | "mappings" | "logs" | "import">("devices");
  const [devices, setDevices] = useState<BiometricDevice[]>([]);
  const [admsSetup, setAdmsSetup] = useState<AdmsSetup | null>(null);
  const [branches, setBranches] = useState<Array<{ id: number; bname: string }>>([]);
  const [batches, setBatches] = useState<Array<{ id: number; batchnum: string }>>([]);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [busyDeviceId, setBusyDeviceId] = useState<number | null>(null);

  // Device Modal
  const [showDeviceModal, setShowDeviceModal] = useState(false);
  const [deviceForm, setDeviceForm] = useState<DeviceFormState>(EMPTY_DEVICE_FORM);
  const [savingDevice, setSavingDevice] = useState(false);
  const [deleteDeviceTarget, setDeleteDeviceTarget] = useState<BiometricDevice | null>(null);

  // Mappings tab
  const [mappings, setMappings] = useState<MappingRow[]>([]);
  const [mapMeta, setMapMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [mapPage, setMapPage] = useState(1);
  const [mapSearch, setMapSearch] = useState("");
  const [mapTypeFilter, setMapTypeFilter] = useState("");
  const [loadingMaps, setLoadingMaps] = useState(false);
  const [mapDeviceId, setMapDeviceId] = useState("");
  const [mapPersonType, setMapPersonType] = useState<"student" | "staff">("student");
  const [personQuery, setPersonQuery] = useState("");
  const [personOptions, setPersonOptions] = useState<PersonOption[]>([]);
  const [selectedPersonId, setSelectedPersonId] = useState("");
  const [biometricPin, setBiometricPin] = useState("");
  const [cardNo, setCardNo] = useState("");
  const [savingMap, setSavingMap] = useState(false);
  const [deleteMapTarget, setDeleteMapTarget] = useState<MappingRow | null>(null);
  const [autoMapBatchId, setAutoMapBatchId] = useState("");

  // Punch Logs tab
  const [logs, setLogs] = useState<PunchLogRow[]>([]);
  const [logMeta, setLogMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [logPage, setLogPage] = useState(1);
  const [logDeviceFilter, setLogDeviceFilter] = useState("");
  const [logProcessedFilter, setLogProcessedFilter] = useState("");
  const [logSearch, setLogSearch] = useState("");
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [reprocessing, setReprocessing] = useState(false);

  // USB Import tab
  const [importDeviceId, setImportDeviceId] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<Record<string, number> | null>(null);

  const [msg, setMsg] = useState("");
  const [warn, setWarn] = useState("");
  const [err, setErr] = useState("");

  const loadDevices = useCallback(() => {
    setLoadingDevices(true);
    apiFetch<{ devices: BiometricDevice[]; adms_setup: AdmsSetup }>("/admin/biometric/devices", { authRole: "admin" })
      .then((res) => {
        const list = res.data?.devices || [];
        setDevices(list);
        if (list.length === 0) setWarn("");
        setAdmsSetup(res.data?.adms_setup || null);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load devices."))
      .finally(() => setLoadingDevices(false));
  }, []);

  useEffect(() => {
    loadDevices();
    apiFetch<Array<{ id: number; bname: string }>>("/admin/branches?per_page=100", { authRole: "admin" })
      .then((r) => setBranches(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
    apiFetch<Array<{ id: number; batchnum: string }>>("/admin/batches?per_page=100", { authRole: "admin" })
      .then((r) => setBatches(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, [loadDevices]);

  const loadMappings = useCallback(() => {
    setLoadingMaps(true);
    const qs = new URLSearchParams({ per_page: "25", page: String(mapPage) });
    if (mapSearch.trim()) qs.set("search", mapSearch.trim());
    if (mapTypeFilter) qs.set("person_type", mapTypeFilter);
    apiFetch<MappingRow[]>(`/admin/biometric/mappings?${qs.toString()}`, { authRole: "admin" })
      .then((res) => {
        setMappings(Array.isArray(res.data) ? res.data : []);
        if (res.meta) {
          setMapMeta({
            current_page: Number(res.meta.current_page ?? 1),
            last_page: Number(res.meta.last_page ?? 1),
            total: Number(res.meta.total ?? 0),
          });
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load mappings."))
      .finally(() => setLoadingMaps(false));
  }, [mapPage, mapSearch, mapTypeFilter]);

  useEffect(() => {
    if (tab === "mappings") loadMappings();
  }, [tab, loadMappings]);

  useEffect(() => {
    if (tab !== "mappings") return;
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ person_type: mapPersonType });
      if (personQuery.trim()) qs.set("search", personQuery.trim());
      apiFetch<PersonOption[]>(`/admin/biometric/person-options?${qs.toString()}`, { authRole: "admin" })
        .then((res) => setPersonOptions(Array.isArray(res.data) ? res.data : []))
        .catch(() => setPersonOptions([]));
    }, 200);
    return () => clearTimeout(t);
  }, [tab, mapPersonType, personQuery]);

  const loadLogs = useCallback(() => {
    setLoadingLogs(true);
    const qs = new URLSearchParams({ per_page: "25", page: String(logPage) });
    if (logDeviceFilter) qs.set("device_id", logDeviceFilter);
    if (logProcessedFilter !== "") qs.set("processed", logProcessedFilter);
    if (logSearch.trim()) qs.set("search", logSearch.trim());
    apiFetch<PunchLogRow[]>(`/admin/biometric/logs?${qs.toString()}`, { authRole: "admin" })
      .then((res) => {
        setLogs(Array.isArray(res.data) ? res.data : []);
        if (res.meta) {
          setLogMeta({
            current_page: Number(res.meta.current_page ?? 1),
            last_page: Number(res.meta.last_page ?? 1),
            total: Number(res.meta.total ?? 0),
          });
        }
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load biometric punch logs."))
      .finally(() => setLoadingLogs(false));
  }, [logPage, logDeviceFilter, logProcessedFilter, logSearch]);

  useEffect(() => {
    if (tab === "logs") loadLogs();
  }, [tab, loadLogs]);

  function openAddDevice() {
    setDeviceForm(EMPTY_DEVICE_FORM);
    setShowDeviceModal(true);
  }

  function openEditDevice(d: BiometricDevice) {
    setDeviceForm({
      id: d.id,
      name: d.name,
      serial_number: d.serial_number,
      branch_id: d.branch_id ? String(d.branch_id) : "",
      connection_mode: d.connection_mode,
      ip_address: d.ip_address || "",
      port: String(d.port || 4370),
      comm_key: "",
      clear_comm_key: false,
      push_secret: "",
      clear_push_secret: false,
      late_threshold_time: d.late_threshold_time || "09:15",
      default_target: d.default_target || "auto",
      auto_match_id: d.auto_match_id,
      is_active: d.is_active,
      has_comm_key: d.has_comm_key,
      has_push_secret: d.has_push_secret,
    });
    setShowDeviceModal(true);
  }

  async function handleSaveDevice(e: FormEvent) {
    e.preventDefault();
    setSavingDevice(true);
    setMsg("");
    setErr("");
    try {
      const payload: Record<string, unknown> = {
        name: deviceForm.name.trim(),
        serial_number: deviceForm.serial_number.trim(),
        branch_id: deviceForm.branch_id ? Number(deviceForm.branch_id) : null,
        connection_mode: deviceForm.connection_mode,
        ip_address: deviceForm.ip_address.trim() || null,
        port: Number(deviceForm.port) || 4370,
        late_threshold_time: deviceForm.late_threshold_time || "09:15",
        default_target: deviceForm.default_target,
        auto_match_id: deviceForm.auto_match_id,
        is_active: deviceForm.is_active,
      };
      if (deviceForm.comm_key.trim()) payload.comm_key = deviceForm.comm_key.trim();
      if (deviceForm.clear_comm_key) payload.clear_comm_key = true;
      if (deviceForm.push_secret.trim()) payload.push_secret = deviceForm.push_secret.trim();
      if (deviceForm.clear_push_secret) payload.clear_push_secret = true;

      const isEdit = Boolean(deviceForm.id);
      const res = await apiFetch(isEdit ? `/admin/biometric/devices/${deviceForm.id}` : "/admin/biometric/devices", {
        method: isEdit ? "PUT" : "POST",
        authRole: "admin",
        body: payload,
      });
      setMsg(res.message || "Device saved.");
      setShowDeviceModal(false);
      loadDevices();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save device.");
    } finally {
      setSavingDevice(false);
    }
  }

  async function handleDeleteDevice() {
    if (!deleteDeviceTarget) return;
    setBusyDeviceId(deleteDeviceTarget.id);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch(`/admin/biometric/devices/${deleteDeviceTarget.id}`, {
        method: "DELETE",
        authRole: "admin",
      });
      setMsg(res.message || "Device deleted.");
      setDeleteDeviceTarget(null);
      loadDevices();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to delete device.");
    } finally {
      setBusyDeviceId(null);
    }
  }

  async function runDeviceAction(id: number, action: "test" | "sync" | "sync-time") {
    setBusyDeviceId(id);
    setMsg("");
    setWarn("");
    setErr("");
    try {
      const res = await apiFetch<{ reachable?: boolean }>(`/admin/biometric/devices/${id}/${action}`, {
        method: "POST",
        authRole: "admin",
      });
      if (action === "test" && res.data?.reachable === false) {
        setWarn(res.message || "Device is not currently reachable or has not sent a heartbeat yet.");
      } else {
        setMsg(res.message || "Action completed.");
      }
      loadDevices();
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : "Device action failed.";
      if (action === "test") {
        setWarn(errMsg);
      } else {
        setErr(errMsg);
      }
      loadDevices();
    } finally {
      setBusyDeviceId(null);
    }
  }

  async function handleSaveMapping(e: FormEvent) {
    e.preventDefault();
    if (!selectedPersonId || !biometricPin.trim()) {
      setErr("Select a person and enter their ZKTeco User PIN.");
      return;
    }
    setSavingMap(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/admin/biometric/mappings", {
        method: "POST",
        authRole: "admin",
        body: {
          device_id: mapDeviceId ? Number(mapDeviceId) : null,
          person_type: mapPersonType,
          person_id: Number(selectedPersonId),
          biometric_pin: biometricPin.trim(),
          card_no: cardNo.trim() || null,
        },
      });
      setMsg(res.message || "PIN mapping saved.");
      setBiometricPin("");
      setCardNo("");
      setSelectedPersonId("");
      loadMappings();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save mapping.");
    } finally {
      setSavingMap(false);
    }
  }

  async function handleAutoMap(target: "staff" | "batch_students") {
    if (target === "batch_students" && !autoMapBatchId) {
      setErr("Select a batch to auto-map students.");
      return;
    }
    setSavingMap(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/admin/biometric/mappings/auto-generate", {
        method: "POST",
        authRole: "admin",
        body: {
          target,
          batch_id: target === "batch_students" ? Number(autoMapBatchId) : null,
          device_id: mapDeviceId ? Number(mapDeviceId) : null,
        },
      });
      setMsg(res.message || "Auto-mapping complete.");
      loadMappings();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Auto-mapping failed.");
    } finally {
      setSavingMap(false);
    }
  }

  async function handleDeleteMapping() {
    if (!deleteMapTarget) return;
    setSavingMap(true);
    try {
      const res = await apiFetch(`/admin/biometric/mappings/${deleteMapTarget.id}`, {
        method: "DELETE",
        authRole: "admin",
      });
      setMsg(res.message || "Mapping removed.");
      setDeleteMapTarget(null);
      loadMappings();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to delete mapping.");
    } finally {
      setSavingMap(false);
    }
  }

  async function handleReprocessLogs() {
    setReprocessing(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/admin/biometric/logs/reprocess", {
        method: "POST",
        authRole: "admin",
        body: logDeviceFilter ? { device_id: Number(logDeviceFilter) } : {},
      });
      setMsg(res.message || "Logs reprocessed.");
      loadLogs();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Reprocess failed.");
    } finally {
      setReprocessing(false);
    }
  }

  async function handleImportFile(e: FormEvent) {
    e.preventDefault();
    if (!importFile) {
      setErr("Choose an attlog.dat or CSV file first.");
      return;
    }
    setImporting(true);
    setMsg("");
    setErr("");
    setImportResult(null);
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      if (importDeviceId) fd.append("device_id", importDeviceId);
      const res = await apiFetch<Record<string, number>>("/admin/biometric/import", {
        method: "POST",
        authRole: "admin",
        body: fd,
      });
      setMsg(res.message || "Import complete.");
      setImportResult(res.data || null);
      setImportFile(null);
      loadDevices();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setImporting(false);
    }
  }

  function copyText(text: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => setMsg(`Copied: ${text}`)).catch(() => {});
    }
  }

  return (
    <AdminShell activeKey="biometric">
        <div className="d-sm-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <div>
          <h1 className="p14-page-title">
            <FaIcon name="fingerprint" />
            <span>ZKTeco Biometric Attendance</span>
          </h1>
          <p className="p14-template-subtitle mb-0 d-flex flex-wrap gap-2">
            <Link href="/admin/attendance" className="text-decoration-none">Student Attendance &amp; QR</Link>
            <span className="text-muted">|</span>
            <Link href="/admin/staff-attendance" className="text-decoration-none">Staff Attendance</Link>
          </p>
        </div>
        <div className="d-flex flex-wrap gap-1" role="tablist" aria-label="Biometric sections">
          <button type="button" className={`btn btn-sm ${tab === "devices" ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setTab("devices")} data-testid="bio-tab-devices">
            Devices ({devices.length})
          </button>
          <button type="button" className={`btn btn-sm ${tab === "mappings" ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setTab("mappings")} data-testid="bio-tab-mappings">
            User PIN Mappings
          </button>
          <button type="button" className={`btn btn-sm ${tab === "logs" ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setTab("logs")} data-testid="bio-tab-logs">
            Punch Logs
          </button>
          <button type="button" className={`btn btn-sm ${tab === "import" ? "btn-primary" : "btn-outline-secondary"}`} onClick={() => setTab("import")} data-testid="bio-tab-import">
            USB / CSV Import
          </button>
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small" data-testid="bio-success-alert">{msg}</div>}
      {devices.length > 0 && warn && <div className="alert alert-warning py-2 small" data-testid="bio-warning-alert">{warn}</div>}
      {err && <div className="alert alert-danger py-2 small" data-testid="bio-error-alert">{err}</div>}

      {/* TAB 1: DEVICES */}
      {tab === "devices" && (
        <div className="d-flex flex-column gap-3">
          {admsSetup && (
            <div className="card border-info-subtle bg-light shadow-sm">
              <div className="card-body py-3 small">
                <div className="fw-bold text-primary mb-2">
                  <FaIcon name="cloud-arrow-up" className="me-1" />ZKTeco Connection Setup Guide (ADMS Cloud Push + LAN Pull)
                </div>
                <div className="row g-2">
                  <div className="col-md-6">
                    <div className="text-muted mb-1">ADMS Push Endpoint (Enter in ZKTeco Cloud Server Settings):</div>
                    <div className="input-group input-group-sm">
                      <input type="text" readOnly value={admsSetup.push_url} className="form-control font-monospace bg-white" data-testid="adms-push-url-input" />
                      <button type="button" className="btn btn-outline-secondary" onClick={() => copyText(admsSetup.push_url)}>Copy</button>
                    </div>
                    <div className="text-muted mt-1" style={{ fontSize: 11 }}>
                      Config-driven via <code>{admsSetup.config_env_key || "ZKTECO_ADMS_BASE_URL"}</code> in backend <code>.env</code> (set to your LAN IP or live domain for hardware devices).
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="text-muted mb-1">Scheduled LAN Sync CLI (Windows Task Scheduler / Cron):</div>
                    <div className="input-group input-group-sm">
                      <input type="text" readOnly value={admsSetup.cli_sync_command} className="form-control font-monospace bg-white" />
                      <button type="button" className="btn btn-outline-secondary" onClick={() => copyText(admsSetup.cli_sync_command)}>Copy</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="card shadow-sm">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span className="fw-bold small">Registered ZKTeco Devices</span>
              <Can anyOf={["attendance-create", "attendance-edit"]}>
                <button type="button" className="btn btn-sm btn-primary" onClick={openAddDevice} data-testid="add-zkteco-device-btn">
                  <FaIcon name="plus" className="me-1" />Add ZKTeco Device
                </button>
              </Can>
            </div>
            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Device Name &amp; Serial</th>
                    <th>Branch</th>
                    <th>Mode &amp; Endpoint</th>
                    <th>Target / Late Cutoff</th>
                    <th>Status &amp; Last Sync</th>
                    <th className="text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingDevices ? (
                    <tr><td colSpan={6} className="text-center py-4 text-muted">Loading devices...</td></tr>
                  ) : devices.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-4 text-muted">No ZKTeco devices added yet. Click &ldquo;Add ZKTeco Device&rdquo; to register one.</td></tr>
                  ) : (
                    devices.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <div className="fw-semibold">{d.name}</div>
                          <div className="font-monospace text-muted" style={{ fontSize: 11 }}>SN: {d.serial_number}</div>
                        </td>
                        <td>{d.branch_name || "-"}</td>
                        <td>
                          <span className={`badge ${d.connection_mode === "adms_push" ? "bg-info text-dark" : "bg-primary"}`}>
                            {d.connection_mode === "adms_push" ? "ADMS Push" : d.connection_mode === "lan_tcp" ? "LAN TCP" : "LAN UDP"}
                          </span>
                          <div className="text-muted font-monospace mt-1" style={{ fontSize: 11 }}>
                            {d.connection_mode === "adms_push" ? "/iclock/cdata" : `${d.ip_address || "-"}:${d.port}`}
                          </div>
                        </td>
                        <td>
                          <span className="badge bg-light text-dark border text-capitalize">{d.default_target}</span>
                          <div className="text-muted mt-1" style={{ fontSize: 11 }}>Late after: {d.late_threshold_time}</div>
                        </td>
                        <td>
                          <div>
                            {!d.is_active ? (
                              <span className="badge bg-secondary">Disabled</span>
                            ) : d.is_online ? (
                              <span className="badge bg-success">Online</span>
                            ) : d.last_status === "offline" ? (
                              <span className="badge bg-danger">Offline</span>
                            ) : (
                              <span className="badge bg-warning text-dark">Awaiting Sync</span>
                            )}
                          </div>
                          <div className="text-muted mt-1" style={{ fontSize: 11 }}>
                            Sync: {d.last_sync_at || "Never"}
                          </div>
                          {d.last_error && (
                            <div className="text-danger" style={{ fontSize: 11, maxWidth: 240 }}>{d.last_error}</div>
                          )}
                        </td>
                        <td className="text-center text-nowrap">
                          <div className="btn-group btn-group-sm">
                            <button
                              type="button"
                              className="btn btn-outline-info"
                              disabled={busyDeviceId === d.id}
                              onClick={() => runDeviceAction(d.id, "test")}
                              title="Test Connectivity"
                            >
                              Test
                            </button>
                            <Can anyOf={["attendance-create", "attendance-edit"]}>
                              <button
                                type="button"
                                className="btn btn-outline-success"
                                disabled={busyDeviceId === d.id}
                                onClick={() => runDeviceAction(d.id, "sync")}
                                title="Pull Logs / Reprocess"
                              >
                                Sync
                              </button>
                            </Can>
                            <Can perm="attendance-edit">
                              <button
                                type="button"
                                className="btn btn-outline-secondary"
                                disabled={busyDeviceId === d.id}
                                onClick={() => runDeviceAction(d.id, "sync-time")}
                                title="Sync Device Clock"
                              >
                                Clock
                              </button>
                              <button type="button" className="btn btn-outline-primary" onClick={() => openEditDevice(d)}>
                                Edit
                              </button>
                              <button type="button" className="btn btn-outline-danger" onClick={() => setDeleteDeviceTarget(d)}>
                                Delete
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
          </div>
        </div>
      )}

      {/* TAB 2: USER PIN MAPPINGS */}
      {tab === "mappings" && (
        <div className="d-flex flex-column gap-3">
          <Can anyOf={["attendance-create", "attendance-edit"]}>
            <div className="card shadow-sm">
              <div className="card-header fw-bold small">Map ZKTeco User PIN to Student / Staff</div>
              <div className="card-body">
                <form onSubmit={handleSaveMapping} className="row g-2 align-items-end">
                  <div className="col-md-2">
                    <label className="form-label small fw-semibold mb-1">Device Scope</label>
                    <select value={mapDeviceId} onChange={(e) => setMapDeviceId(e.target.value)} className="form-select form-select-sm">
                      <option value="">All Devices (Global)</option>
                      {devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </div>
                  <div className="col-md-2">
                    <label className="form-label small fw-semibold mb-1">Person Type</label>
                    <select
                      value={mapPersonType}
                      onChange={(e) => { setMapPersonType(e.target.value as "student" | "staff"); setSelectedPersonId(""); }}
                      className="form-select form-select-sm"
                    >
                      <option value="student">Student</option>
                      <option value="staff">Staff</option>
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold mb-1">Search &amp; Select Person *</label>
                    <input
                      type="text"
                      value={personQuery}
                      onChange={(e) => setPersonQuery(e.target.value)}
                      placeholder={`Filter ${mapPersonType}...`}
                      className="form-control form-control-sm mb-1"
                    />
                    <select
                      value={selectedPersonId}
                      onChange={(e) => {
                        setSelectedPersonId(e.target.value);
                        const match = personOptions.find((o) => String(o.id) === e.target.value);
                        if (match && !biometricPin) setBiometricPin(match.suggested_pin);
                      }}
                      className="form-select form-select-sm"
                    >
                      <option value="">-- Choose {mapPersonType} --</option>
                      {personOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="col-md-2">
                    <label className="form-label small fw-semibold mb-1">ZKTeco PIN *</label>
                    <input
                      type="text"
                      value={biometricPin}
                      onChange={(e) => setBiometricPin(e.target.value)}
                      placeholder="e.g. 671 or 2001"
                      className="form-control form-control-sm"
                    />
                  </div>
                  <div className="col-md-2">
                    <label className="form-label small fw-semibold mb-1">RFID Card (Opt)</label>
                    <input
                      type="text"
                      value={cardNo}
                      onChange={(e) => setCardNo(e.target.value)}
                      placeholder="Card no"
                      className="form-control form-control-sm"
                    />
                  </div>
                  <div className="col-md-1">
                    <button type="submit" disabled={savingMap} className="btn btn-sm btn-primary w-100">
                      Save
                    </button>
                  </div>
                </form>

                <hr className="my-3" />
                <div className="d-flex flex-wrap align-items-center gap-2 small">
                  <span className="fw-semibold text-muted">Quick Auto-Map:</span>
                  <button type="button" disabled={savingMap} onClick={() => handleAutoMap("staff")} className="btn btn-sm btn-outline-success">
                    Auto-Map Active Staff (by Staff ID)
                  </button>
                  <select value={autoMapBatchId} onChange={(e) => setAutoMapBatchId(e.target.value)} className="form-select form-select-sm" style={{ width: 200 }}>
                    <option value="">-- Select Batch --</option>
                    {batches.map((b) => <option key={b.id} value={b.id}>{b.batchnum}</option>)}
                  </select>
                  <button type="button" disabled={savingMap || !autoMapBatchId} onClick={() => handleAutoMap("batch_students")} className="btn btn-sm btn-outline-primary">
                    Auto-Map Batch Students
                  </button>
                </div>
              </div>
            </div>
          </Can>

          <div className="card shadow-sm">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span className="fw-bold small">PIN Mappings ({mapMeta.total})</span>
              <div className="d-flex gap-2">
                <select value={mapTypeFilter} onChange={(e) => { setMapTypeFilter(e.target.value); setMapPage(1); }} className="form-select form-select-sm" style={{ width: 130 }}>
                  <option value="">All Types</option>
                  <option value="student">Students</option>
                  <option value="staff">Staff</option>
                </select>
                <input
                  type="search"
                  value={mapSearch}
                  onChange={(e) => { setMapSearch(e.target.value); setMapPage(1); }}
                  placeholder="Search PIN, name..."
                  className="form-control form-control-sm"
                  style={{ width: 200 }}
                />
              </div>
            </div>
            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>ZKTeco PIN</th>
                    <th>Type</th>
                    <th>Person</th>
                    <th>Batch / Designation</th>
                    <th>Scope</th>
                    <th>RFID Card</th>
                    <th className="text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingMaps ? (
                    <tr><td colSpan={7} className="text-center py-4 text-muted">Loading...</td></tr>
                  ) : mappings.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-4 text-muted">No explicit mappings yet (auto-match by ID still applies when enabled on device).</td></tr>
                  ) : (
                    mappings.map((m) => (
                      <tr key={m.id}>
                        <td className="font-monospace fw-bold">{m.biometric_pin}</td>
                        <td>
                          <span className={`badge ${m.person_type === "staff" ? "bg-primary" : "bg-info text-dark"} text-capitalize`}>
                            {m.person_type}
                          </span>
                        </td>
                        <td>
                          <span className="fw-semibold">{m.person_name}</span>{" "}
                          <span className="text-muted">({m.person_code})</span>
                        </td>
                        <td className="text-muted">{m.person_subtitle}</td>
                        <td>{m.device_name}</td>
                        <td className="font-monospace">{m.card_no || "-"}</td>
                        <td className="text-center">
                          <Can perm="attendance-edit">
                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setDeleteMapTarget(m)}>
                              Delete
                            </button>
                          </Can>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {mapMeta.last_page > 1 && (
              <div className="card-footer d-flex justify-content-between align-items-center small">
                <span className="text-muted">Page {mapMeta.current_page} of {mapMeta.last_page}</span>
                <div className="btn-group btn-group-sm">
                  <button type="button" className="btn btn-outline-secondary" disabled={mapMeta.current_page <= 1} onClick={() => setMapPage((p) => Math.max(1, p - 1))}>Prev</button>
                  <button type="button" className="btn btn-outline-secondary" disabled={mapMeta.current_page >= mapMeta.last_page} onClick={() => setMapPage((p) => p + 1)}>Next</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PUNCH LOGS */}
      {tab === "logs" && (
        <div className="card shadow-sm">
          <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span className="fw-bold small">Raw ZKTeco Punch Logs ({logMeta.total})</span>
            <div className="d-flex flex-wrap gap-2 align-items-center">
              <select value={logDeviceFilter} onChange={(e) => { setLogDeviceFilter(e.target.value); setLogPage(1); }} className="form-select form-select-sm" style={{ width: 160 }}>
                <option value="">All Devices</option>
                {devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select value={logProcessedFilter} onChange={(e) => { setLogProcessedFilter(e.target.value); setLogPage(1); }} className="form-select form-select-sm" style={{ width: 130 }}>
                <option value="">All Status</option>
                <option value="1">Matched</option>
                <option value="0">Unmapped</option>
              </select>
              <input
                type="search"
                value={logSearch}
                onChange={(e) => { setLogSearch(e.target.value); setLogPage(1); }}
                placeholder="Search PIN, SN, note..."
                className="form-control form-control-sm"
                style={{ width: 180 }}
              />
              <Can anyOf={["attendance-create", "attendance-edit"]}>
                <button type="button" disabled={reprocessing} onClick={handleReprocessLogs} className="btn btn-sm btn-outline-primary">
                  {reprocessing ? "Reprocessing..." : "Reprocess Unmapped"}
                </button>
              </Can>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table table-bordered table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>Punch Time</th>
                  <th>Device / SN</th>
                  <th>PIN</th>
                  <th>State</th>
                  <th>Verify</th>
                  <th>Sync Source</th>
                  <th>Status</th>
                  <th>Resolution Note</th>
                </tr>
              </thead>
              <tbody>
                {loadingLogs ? (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">Loading logs...</td></tr>
                ) : logs.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">No biometric punch logs recorded yet.</td></tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l.id}>
                      <td className="font-monospace text-nowrap">{l.punch_time}</td>
                      <td>
                        <div className="fw-semibold">{l.device_name}</div>
                        <div className="text-muted font-monospace" style={{ fontSize: 11 }}>{l.device_sn}</div>
                      </td>
                      <td className="font-monospace fw-bold">{l.biometric_pin}</td>
                      <td>{l.punch_state_label}</td>
                      <td className="text-capitalize">{l.verify_mode_label}</td>
                      <td><span className="badge bg-light text-dark border">{l.sync_source}</span></td>
                      <td>
                        {l.processed ? (
                          <span className="badge bg-success">Matched</span>
                        ) : (
                          <span className="badge bg-warning text-dark">Unmapped</span>
                        )}
                      </td>
                      <td className="text-muted">{l.process_note || "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {logMeta.last_page > 1 && (
            <div className="card-footer d-flex justify-content-between align-items-center small">
              <span className="text-muted">Page {logMeta.current_page} of {logMeta.last_page}</span>
              <div className="btn-group btn-group-sm">
                <button type="button" className="btn btn-outline-secondary" disabled={logMeta.current_page <= 1} onClick={() => setLogPage((p) => Math.max(1, p - 1))}>Prev</button>
                <button type="button" className="btn btn-outline-secondary" disabled={logMeta.current_page >= logMeta.last_page} onClick={() => setLogPage((p) => p + 1)}>Next</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: USB / CSV IMPORT */}
      {tab === "import" && (
        <div className="card shadow-sm">
          <div className="card-header fw-bold small">Import ZKTeco USB attlog.dat or CSV File</div>
          <div className="card-body">
            <p className="small text-muted">
              Export <code>attlog.dat</code> onto a USB flash drive from any ZKTeco machine (Menu → USB Manager → Download Attendance), or prepare a CSV with columns{" "}
              <code>pin,punch_time,punch_state,verify_mode</code>. Duplicates are skipped automatically.
            </p>
            <Can anyOf={["attendance-create", "attendance-edit"]}>
              <form onSubmit={handleImportFile} className="row g-3 align-items-end">
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Associate Device (Optional)</label>
                  <select value={importDeviceId} onChange={(e) => setImportDeviceId(e.target.value)} className="form-select form-select-sm">
                    <option value="">-- Generic USB Import --</option>
                    {devices.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.serial_number})</option>)}
                  </select>
                </div>
                <div className="col-md-5">
                  <label className="form-label small fw-semibold">Attendance Log File (.dat, .csv, .txt) *</label>
                  <input
                    type="file"
                    accept=".dat,.csv,.txt,.log"
                    onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                    className="form-control form-control-sm"
                    data-testid="bio-import-file-input"
                  />
                </div>
                <div className="col-md-3">
                  <button type="submit" disabled={importing || !importFile} className="btn btn-sm btn-primary w-100" data-testid="bio-import-submit-btn">
                    <FaIcon name="upload-simple" className="me-1" />
                    {importing ? "Importing..." : "Import Attendance File"}
                  </button>
                </div>
              </form>
            </Can>

            {importResult && (
              <div className="row g-2 mt-3" data-testid="bio-import-summary">
                <div className="col-6 col-md-2"><div className="border rounded p-2 text-center"><div className="small text-muted">Valid Rows</div><div className="fw-bold fs-5">{importResult.valid_rows ?? 0}</div></div></div>
                <div className="col-6 col-md-2"><div className="border rounded p-2 text-center"><div className="small text-muted">New Punches</div><div className="fw-bold fs-5 text-primary">{importResult.inserted ?? 0}</div></div></div>
                <div className="col-6 col-md-2"><div className="border rounded p-2 text-center"><div className="small text-muted">Matched</div><div className="fw-bold fs-5 text-success">{importResult.processed ?? 0}</div></div></div>
                <div className="col-6 col-md-2"><div className="border rounded p-2 text-center"><div className="small text-muted">Unmapped</div><div className="fw-bold fs-5 text-warning">{importResult.unmapped ?? 0}</div></div></div>
                <div className="col-6 col-md-2"><div className="border rounded p-2 text-center"><div className="small text-muted">Duplicates</div><div className="fw-bold fs-5 text-secondary">{importResult.duplicates ?? 0}</div></div></div>
                <div className="col-6 col-md-2"><div className="border rounded p-2 text-center"><div className="small text-muted">Skipped</div><div className="fw-bold fs-5 text-danger">{importResult.skipped_malformed ?? 0}</div></div></div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADD / EDIT DEVICE MODAL */}
      {showDeviceModal && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <form onSubmit={handleSaveDevice} className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">{deviceForm.id ? "Edit ZKTeco Device" : "Add ZKTeco Biometric Device"}</h5>
                <button type="button" className="btn-close" disabled={savingDevice} onClick={() => setShowDeviceModal(false)} />
              </div>
              <div className="modal-body small">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Device Name *</label>
                    <input
                      type="text"
                      required
                      value={deviceForm.name}
                      onChange={(e) => setDeviceForm({ ...deviceForm, name: e.target.value })}
                      placeholder="e.g. Head Office Reception K40"
                      className="form-control form-control-sm"
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Serial Number (SN) *</label>
                    <input
                      type="text"
                      required
                      value={deviceForm.serial_number}
                      onChange={(e) => setDeviceForm({ ...deviceForm, serial_number: e.target.value })}
                      placeholder="e.g. BJK7214560012"
                      className="form-control form-control-sm font-monospace"
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-semibold">Branch</label>
                    <select value={deviceForm.branch_id} onChange={(e) => setDeviceForm({ ...deviceForm, branch_id: e.target.value })} className="form-select form-select-sm">
                      <option value="">-- Select Branch --</option>
                      {branches.map((b) => <option key={b.id} value={b.id}>{b.bname}</option>)}
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-semibold">Connection Mode *</label>
                    <select
                      value={deviceForm.connection_mode}
                      onChange={(e) => setDeviceForm({ ...deviceForm, connection_mode: e.target.value as DeviceFormState["connection_mode"] })}
                      className="form-select form-select-sm"
                    >
                      <option value="adms_push">ADMS Cloud HTTP Push (/iclock)</option>
                      <option value="lan_tcp">Direct LAN TCP (Port 4370)</option>
                      <option value="lan_udp">Direct LAN UDP (Port 4370)</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-semibold">Attendance Target</label>
                    <select
                      value={deviceForm.default_target}
                      onChange={(e) => setDeviceForm({ ...deviceForm, default_target: e.target.value as DeviceFormState["default_target"] })}
                      className="form-select form-select-sm"
                    >
                      <option value="auto">Auto (Students &amp; Staff)</option>
                      <option value="student">Students Only</option>
                      <option value="staff">Staff Only</option>
                    </select>
                  </div>

                  {deviceForm.connection_mode !== "adms_push" && (
                    <>
                      <div className="col-md-5">
                        <label className="form-label fw-semibold">Device LAN IP Address *</label>
                        <input
                          type="text"
                          required
                          value={deviceForm.ip_address}
                          onChange={(e) => setDeviceForm({ ...deviceForm, ip_address: e.target.value })}
                          placeholder="192.168.1.201"
                          className="form-control form-control-sm font-monospace"
                        />
                      </div>
                      <div className="col-md-3">
                        <label className="form-label fw-semibold">Port</label>
                        <input
                          type="number"
                          value={deviceForm.port}
                          onChange={(e) => setDeviceForm({ ...deviceForm, port: e.target.value })}
                          className="form-control form-control-sm"
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label fw-semibold">CommKey (Optional)</label>
                        <input
                          type="password"
                          value={deviceForm.comm_key}
                          onChange={(e) => setDeviceForm({ ...deviceForm, comm_key: e.target.value })}
                          placeholder={deviceForm.has_comm_key ? "Saved — leave blank to keep" : "0 (default)"}
                          className="form-control form-control-sm"
                        />
                        {deviceForm.has_comm_key && (
                          <label className="form-check-label small mt-1 d-block">
                            <input type="checkbox" className="form-check-input me-1" checked={deviceForm.clear_comm_key} onChange={(e) => setDeviceForm({ ...deviceForm, clear_comm_key: e.target.checked })} />
                            Clear saved CommKey
                          </label>
                        )}
                      </div>
                    </>
                  )}

                  {deviceForm.connection_mode === "adms_push" && (
                    <div className="col-md-8">
                      <label className="form-label fw-semibold">Push Secret Token (Optional extra security)</label>
                      <input
                        type="password"
                        value={deviceForm.push_secret}
                        onChange={(e) => setDeviceForm({ ...deviceForm, push_secret: e.target.value })}
                        placeholder={deviceForm.has_push_secret ? "Saved — leave blank to keep" : "Leave blank for SN-only ADMS"}
                        className="form-control form-control-sm"
                      />
                      {deviceForm.has_push_secret && (
                        <label className="form-check-label small mt-1 d-block">
                          <input type="checkbox" className="form-check-input me-1" checked={deviceForm.clear_push_secret} onChange={(e) => setDeviceForm({ ...deviceForm, clear_push_secret: e.target.checked })} />
                          Clear saved Push Secret
                        </label>
                      )}
                    </div>
                  )}

                  <div className="col-md-4">
                    <label className="form-label fw-semibold">Late After Time</label>
                    <input
                      type="time"
                      value={deviceForm.late_threshold_time}
                      onChange={(e) => setDeviceForm({ ...deviceForm, late_threshold_time: e.target.value })}
                      className="form-control form-control-sm"
                    />
                  </div>
                  <div className="col-md-6 d-flex align-items-center gap-3 pt-2">
                    <label className="form-check-label">
                      <input type="checkbox" className="form-check-input me-1" checked={deviceForm.auto_match_id} onChange={(e) => setDeviceForm({ ...deviceForm, auto_match_id: e.target.checked })} />
                      Auto-match unmapped PINs to Student/Staff ID
                    </label>
                  </div>
                  <div className="col-md-6 d-flex align-items-center gap-3 pt-2">
                    <label className="form-check-label">
                      <input type="checkbox" className="form-check-input me-1" checked={deviceForm.is_active} onChange={(e) => setDeviceForm({ ...deviceForm, is_active: e.target.checked })} />
                      Device Active
                    </label>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={savingDevice} onClick={() => setShowDeviceModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={savingDevice} data-testid="save-zkteco-device-btn">
                  {savingDevice ? "Saving..." : "Save Device"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE DEVICE MODAL */}
      {deleteDeviceTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Confirm Delete ZKTeco Device</h5>
                <button type="button" className="btn-close" onClick={() => setDeleteDeviceTarget(null)} />
              </div>
              <div className="modal-body small">
                Delete device <strong>{deleteDeviceTarget.name}</strong> (SN: <code>{deleteDeviceTarget.serial_number}</code>)? Historical attendance records will remain intact.
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setDeleteDeviceTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={handleDeleteDevice}>Delete Device</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE MAPPING MODAL */}
      {deleteMapTarget && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Remove Biometric PIN Mapping</h5>
                <button type="button" className="btn-close" onClick={() => setDeleteMapTarget(null)} />
              </div>
              <div className="modal-body small">
                Remove mapping for PIN <code>{deleteMapTarget.biometric_pin}</code> ({deleteMapTarget.person_name})?
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setDeleteMapTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={handleDeleteMapping}>Remove</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
