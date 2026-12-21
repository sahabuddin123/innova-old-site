"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import BatchModulesPanel from "@/components/admin/BatchModulesPanel";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface BatchStudent {
  id: number;
  sname: string;
  phone?: string;
  image?: string;
  balance?: number | string;
  total_pay?: number;
  total_due?: number;
  IsActive?: number | string;
  IsRegister?: number | string;
  admission_date?: string;
  created_at?: string;
  updated_at?: string;
  students_courses?: { id: number; name: string } | null;
}

interface RoutineSlot {
  id: number;
  day_of_week: number;
  day_label?: string;
  time_slot: string;
  subject: string;
  instructor_id?: number | null;
  instructor?: { id: number; name: string; designation?: string | null } | null;
  room?: string | null;
  is_active?: boolean;
}

interface CapacityLog {
  id: number;
  old_capacity: number;
  new_capacity: number;
  reason: string;
  created_at?: string;
  admin?: { id: number; name: string } | null;
}

interface BatchDetail {
  id: number;
  course_id?: number | null;
  branch_id?: number | null;
  course_name?: string | null;
  branch_name?: string | null;
  batchnum: string;
  totalseat?: number;
  active_seats?: number;
  total_students?: number;
  seat_capacity?: number;
  seats_available?: number;
  is_full?: boolean;
  is_over_capacity?: boolean;
  status?: string;
  IsActive?: number | string;
  capacity_logs?: CapacityLog[];
  routines?: RoutineSlot[];
  students?: BatchStudent[];
}

const ROUTINE_DAYS = [
  { val: 1, label: "Friday" },
  { val: 2, label: "Saturday" },
  { val: 3, label: "Sunday" },
  { val: 4, label: "Monday" },
  { val: 5, label: "Tuesday" },
  { val: 6, label: "Wednesday" },
  { val: 7, label: "Thursday" },
];

const STUDENT_SMS_OPTIONS = [
  { path: "due", label: "Due Remainder" },
  { path: "reminder", label: "Today Class Remainder" },
  { path: "schedule", label: "New Schedule Remainder" },
  { path: "today-postponed", label: "Today Postpond Remainder" },
  { path: "tomorrow-postponed", label: "Tomorrow Postpond Remainder" },
];

function formatShortDate(val?: string): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  const day = String(d.getDate()).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const yr = String(d.getFullYear()).slice(-2);
  return `${day}-${months[d.getMonth()]}-${yr}`;
}

export default function BatchStudentsViewPage() {
  const params = useParams<{ id: string }>();
  const [batch, setBatch] = useState<BatchDetail | null>(null);
  const [staffOptions, setStaffOptions] = useState<Array<{ id: number; name: string }>>([]);
  const [routineForm, setRoutineForm] = useState({
    day_of_week: "2",
    time_slot: "10:00 AM - 12:00 PM",
    subject: "",
    instructor_id: "",
    room: "",
  });
  const [savingRoutine, setSavingRoutine] = useState(false);
  const [deleteRoutineSlot, setDeleteRoutineSlot] = useState<RoutineSlot | null>(null);
  const [search, setSearch] = useState("");
  const [openSmsId, setOpenSmsId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Capacity override modal (P11 Phase A)
  const [showCapModal, setShowCapModal] = useState(false);
  const [newCap, setNewCap] = useState("");
  const [capReason, setCapReason] = useState("");
  const [savingCap, setSavingCap] = useState(false);

  async function submitCapacityOverride(e: React.FormEvent) {
    e.preventDefault();
    setSavingCap(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/batches/${params.id}/capacity`, {
        method: "POST",
        authRole: "admin",
        body: { new_capacity: Number(newCap), reason: capReason.trim() },
      });
      setMessage("Batch capacity updated and logged.");
      setShowCapModal(false);
      setCapReason("");
      reloadBatch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update capacity.");
    } finally {
      setSavingCap(false);
    }
  }

  function reloadBatch() {
    apiFetch<BatchDetail>(`/admin/batches/${params.id}`, { authRole: "admin" })
      .then((res) => setBatch(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load batch students."));
  }

  useEffect(() => {
    reloadBatch();
    apiFetch<Array<{ id: number; name: string }>>("/admin/staff?per_page=100", { authRole: "admin" })
      .then((r) => setStaffOptions(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, [params.id]);

  async function handleAddRoutine(e: React.FormEvent) {
    e.preventDefault();
    setSavingRoutine(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/batches/${params.id}/routines`, {
        method: "POST",
        authRole: "admin",
        body: {
          day_of_week: Number(routineForm.day_of_week),
          time_slot: routineForm.time_slot,
          subject: routineForm.subject,
          instructor_id: routineForm.instructor_id ? Number(routineForm.instructor_id) : null,
          room: routineForm.room || null,
        },
      });
      setMessage("Routine slot added.");
      setRoutineForm({ ...routineForm, subject: "", room: "" });
      reloadBatch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add routine slot.");
    } finally {
      setSavingRoutine(false);
    }
  }

  async function confirmDeleteRoutine() {
    if (!deleteRoutineSlot) return;
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/batches/${params.id}/routines/${deleteRoutineSlot.id}`, {
        method: "DELETE",
        authRole: "admin",
      });
      setMessage("Routine slot removed.");
      setDeleteRoutineSlot(null);
      reloadBatch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove routine slot.");
    }
  }

  async function handleDeleteStudent(id: number) {
    if (!confirm("Are You Sure? Click OK to delete this student.")) return;
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/students/${id}`, { method: "DELETE", authRole: "admin" });
      setMessage(`Student #${id} deleted successfully.`);
      setBatch((prev) => (prev ? { ...prev, students: (prev.students || []).filter((s) => s.id !== id) } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function sendStudentSms(stu: BatchStudent, smsPath: string, label: string) {
    setOpenSmsId(null);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/students/${stu.id}/sms/${smsPath}`, { method: "POST", authRole: "admin" });
      setMessage(`${label} SMS sent to ${stu.sname}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "SMS send failed.");
    }
  }

  function renderStudentStatus(val?: number | string) {
    const s = String(val ?? "");
    if (s === "1") return <b className="text-success">Regular</b>;
    if (s === "2") return <b className="text-info">Irregular</b>;
    if (s === "3") return <b className="text-primary">Complete</b>;
    if (s === "4") return <b className="text-danger">Restricted</b>;
    if (s === "5") return <b className="text-warning">Postponed</b>;
    return <b className="text-secondary">Inactive</b>;
  }

  const allStudents = batch?.students || [];
  const students = allStudents.filter((stu) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (stu.sname || "").toLowerCase().includes(q) || (stu.phone || "").toLowerCase().includes(q);
  });

  return (
    <AdminShell activeKey="batches">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <div>
          <h1 className="h3 mb-0 text-gray-800">
            <FaIcon name="users" />Students
          </h1>
          <div className="small text-muted mt-1">
            List of {params.id} Number batchs Students
            {batch ? ` • Batch: ${batch.batchnum} (Seats: ${batch.totalseat ?? "-"}, Enrolled: ${allStudents.length})` : ""}
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Can perm="attendance-list">
            <Link href={`/admin/attendance?batch_id=${params.id}`} className="btn btn-info text-white fw-semibold">
              <FaIcon name="calendar-check" className="me-1" />Mark Attendance
            </Link>
          </Can>
          <Can anyOf={["student-view", "student-list", "batch-view", "batch-list"]}>
            <Link href={`/admin/batchs/${params.id}/id-cards`} className="btn btn-warning text-dark fw-semibold">
              <FaIcon name="identification-card" className="me-1" />Print Batch ID Cards
            </Link>
          </Can>
          <Can perm="student-create">
            <Link href="/admin/students/create" className="btn btn-primary">
              Add Students
            </Link>
          </Can>
          <Link href="/admin/students" className="btn btn-success">
            All Students
          </Link>
          <Link href="/admin/batchs" className="btn btn-secondary">
            All Batches
          </Link>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {/* P11 Phase A: Course, Branch & Seat Capacity Card */}
      {batch && (
        <div className="card shadow-sm mb-4">
          <div className="card-body py-3 small d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div className="d-flex flex-wrap gap-4">
              <div><span className="text-muted d-block">Course</span><strong>{batch.course_name || "Unassigned"}</strong></div>
              <div><span className="text-muted d-block">Branch</span><strong>{batch.branch_name || "-"}</strong></div>
              <div>
                <span className="text-muted d-block">Seats (Active / Capacity)</span>
                <span className={`badge ${batch.is_over_capacity ? "bg-dark" : batch.is_full ? "bg-danger" : "bg-success"}`}>
                  {batch.active_seats ?? 0} / {batch.seat_capacity ?? batch.totalseat ?? 0}
                </span>
                {batch.is_over_capacity && <span className="text-danger fw-semibold ms-2">Over-capacity (grandfathered — no new seats)</span>}
                {!batch.is_over_capacity && batch.is_full && <span className="text-danger fw-semibold ms-2">FULL</span>}
              </div>
              <div><span className="text-muted d-block">Total Legacy Rows</span><strong>{batch.total_students ?? allStudents.length}</strong></div>
            </div>
            <Can perm="capacity-override">
              <button
                type="button"
                className="btn btn-sm btn-outline-warning text-dark fw-semibold"
                onClick={() => { setNewCap(String(batch.totalseat ?? 20)); setCapReason(""); setShowCapModal(true); }}
              >
                Increase / Adjust Capacity
              </button>
            </Can>
          </div>
          <div className="border-top px-3 py-2 bg-light small">
            <div className="fw-semibold mb-1">Capacity Change History</div>
            {(batch.capacity_logs || []).length === 0 ? (
              <div className="text-muted">No capacity changes yet.</div>
            ) : (
              (batch.capacity_logs || []).slice(0, 5).map((cl) => (
                <div key={cl.id} className="text-muted">
                  {cl.old_capacity} → <strong>{cl.new_capacity}</strong> — {cl.reason} {cl.admin?.name ? `(by ${cl.admin.name})` : ""}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* P11 Phase B: Batch Modules, Trainers & Progress */}
      <BatchModulesPanel batchId={params.id} staffOptions={staffOptions} />

      {showCapModal && batch && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <form onSubmit={submitCapacityOverride} className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Adjust Seat Capacity — {batch.batchnum}</h5>
                <button type="button" className="btn-close" onClick={() => setShowCapModal(false)} />
              </div>
              <div className="modal-body small d-flex flex-column gap-2">
                <div>Current capacity: <strong>{batch.totalseat}</strong> · Active seats: <strong>{batch.active_seats ?? 0}</strong></div>
                <div>
                  <label className="form-label fw-semibold">New Capacity *</label>
                  <input type="number" min={1} max={500} required className="form-control form-control-sm" value={newCap} onChange={(e) => setNewCap(e.target.value)} />
                </div>
                <div>
                  <label className="form-label fw-semibold">Reason * (min 5 chars, logged)</label>
                  <input type="text" required minLength={5} className="form-control form-control-sm" placeholder="e.g. Lab expanded to 30 desks" value={capReason} onChange={(e) => setCapReason(e.target.value)} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowCapModal(false)}>Cancel</button>
                <button type="submit" disabled={savingCap} className="btn btn-sm btn-primary">{savingCap ? "Saving..." : "Update Capacity"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Batch Class Routine Card (P5 Addendum) */}
      <div className="card shadow-sm mb-4" data-testid="admin-batch-routine-card">
        <div className="card-header d-flex justify-content-between align-items-center bg-light">
          <span className="fw-bold small">
            <FaIcon name="calendar-blank" className="me-1" />
            Batch Class Routine (Day, Time, Subject, Instructor) — Visible in Student Portal
          </span>
          <span className="badge bg-primary">{batch?.routines?.length ?? 0} slot(s)</span>
        </div>
        <div className="card-body small">
          <Can perm="batch-edit">
            <form onSubmit={handleAddRoutine} className="row g-2 align-items-end mb-3 pb-3 border-bottom">
              <div className="col-md-2">
                <label className="form-label fw-semibold mb-1">Day *</label>
                <select value={routineForm.day_of_week} onChange={(e) => setRoutineForm({ ...routineForm, day_of_week: e.target.value })} className="form-select form-select-sm">
                  {ROUTINE_DAYS.map((d) => <option key={d.val} value={d.val}>{d.label}</option>)}
                </select>
              </div>
              <div className="col-md-2">
                <label className="form-label fw-semibold mb-1">Time Slot *</label>
                <input type="text" required value={routineForm.time_slot} onChange={(e) => setRoutineForm({ ...routineForm, time_slot: e.target.value })} placeholder="10:00 AM - 12:00 PM" className="form-control form-control-sm" />
              </div>
              <div className="col-md-3">
                <label className="form-label fw-semibold mb-1">Subject / Topic *</label>
                <input type="text" required value={routineForm.subject} onChange={(e) => setRoutineForm({ ...routineForm, subject: e.target.value })} placeholder="e.g. MS Excel Practical" className="form-control form-control-sm" />
              </div>
              <div className="col-md-2">
                <label className="form-label fw-semibold mb-1">Instructor</label>
                <select value={routineForm.instructor_id} onChange={(e) => setRoutineForm({ ...routineForm, instructor_id: e.target.value })} className="form-select form-select-sm">
                  <option value="">Default Teacher</option>
                  {staffOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="col-md-2">
                <label className="form-label fw-semibold mb-1">Room / Lab</label>
                <input type="text" value={routineForm.room} onChange={(e) => setRoutineForm({ ...routineForm, room: e.target.value })} placeholder="Lab 1" className="form-control form-control-sm" />
              </div>
              <div className="col-md-1">
                <button type="submit" disabled={savingRoutine} className="btn btn-sm btn-primary w-100">
                  {savingRoutine ? "..." : "+ Add"}
                </button>
              </div>
            </form>
          </Can>

          {!batch?.routines || batch.routines.length === 0 ? (
            <div className="text-muted">
              No structured routine slots configured yet — students will see this batch&apos;s legacy day/schedule fields as fallback until slots are added above.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-bordered table-sm align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Day</th>
                    <th>Time</th>
                    <th>Subject</th>
                    <th>Instructor</th>
                    <th>Room</th>
                    <th className="text-center" style={{ width: 90 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {batch.routines.map((slot) => (
                    <tr key={slot.id}>
                      <td className="fw-semibold">{slot.day_label || ROUTINE_DAYS.find((d) => d.val === slot.day_of_week)?.label}</td>
                      <td>{slot.time_slot}</td>
                      <td>{slot.subject}</td>
                      <td>{slot.instructor?.name || "-"}</td>
                      <td>{slot.room || "-"}</td>
                      <td className="text-center">
                        <Can perm="batch-edit">
                          <button type="button" className="btn btn-sm btn-outline-danger py-0 px-2" onClick={() => setDeleteRoutineSlot(slot)}>
                            Remove
                          </button>
                        </Can>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {deleteRoutineSlot && (
        <div className="modal d-block" style={{ background: "rgba(15,23,42,0.5)" }} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Remove Routine Slot</h5>
                <button type="button" className="btn-close" onClick={() => setDeleteRoutineSlot(null)} />
              </div>
              <div className="modal-body small">
                Remove <strong>{deleteRoutineSlot.subject}</strong> ({deleteRoutineSlot.day_label}, {deleteRoutineSlot.time_slot})?
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setDeleteRoutineSlot(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={confirmDeleteRoutine}>Remove</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="row">
        <div className="col-md-12">
          <div className="tile">
            <div className="row mb-3">
              <div className="col-12 col-md-6 offset-md-6">
                <div className="d-flex gap-1">
                  <input
                    type="text"
                    placeholder="Enter Student name or mobile Number"
                    className="form-control form-control-sm"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <button type="button" className="btn btn-primary btn-sm px-3 text-nowrap flex-shrink-0" onClick={() => setSearch(search.trim())}>
                    Search
                  </button>
                </div>
              </div>
            </div>

            <div className="tile-body table-responsive" style={{ minHeight: "260px" }}>
              {!batch ? (
                <div className="p-4 text-center text-muted">Loading...</div>
              ) : (
                <table className="table table-bordered align-middle mb-0">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Image</th>
                      <th>Students name</th>
                      <th>Batch No</th>
                      <th>Course Name</th>
                      <th>Status</th>
                      <th>Total Pay</th>
                      <th>Total Due</th>
                      <th>Admission Date</th>
                      <th>Last Update</th>
                      <th style={{ width: "130px", minWidth: "130px" }} className="text-center text-danger">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="text-center text-muted py-4">
                          No students enrolled in this batch.
                        </td>
                      </tr>
                    ) : (
                      students.map((stu, idx) => {
                        const pay = Number(stu.total_pay ?? 0);
                        const due = Number(stu.total_due ?? Number(stu.balance ?? 0) - pay);
                        return (
                          <tr key={stu.id}>
                            <td className="text-nowrap">{idx + 1}</td>
                            <td>
                              {stu.image ? (
                                <img
                                  src={assetUrl(stu.image)}
                                  alt={stu.sname}
                                  style={{ height: 60, width: 60, objectFit: "cover", borderRadius: 4 }}
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).style.display = "none";
                                  }}
                                />
                              ) : (
                                <span className="text-muted small">no image</span>
                              )}
                            </td>
                            <td>{stu.sname}</td>
                            <td className="text-nowrap">{batch.batchnum}</td>
                            <td>{stu.students_courses?.name || "-"}</td>
                            <td className="text-nowrap">{renderStudentStatus(stu.IsActive)}</td>
                            <td className="text-nowrap text-success">
                              {pay.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="text-nowrap">
                              <b className="text-danger">
                                {due.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </b>
                            </td>
                            <td className="text-nowrap">{formatShortDate(stu.admission_date || stu.created_at)}</td>
                            <td className="text-nowrap">{formatShortDate(stu.updated_at)}</td>
                            <td className="text-center text-nowrap">
                              <div className="btn-group btn-group-sm position-relative" role="group">
                                <div className="btn-group btn-group-sm position-relative">
                                  <button
                                    type="button"
                                    className="btn btn-primary dropdown-toggle"
                                    title="Send SMS"
                                    onClick={() => setOpenSmsId(openSmsId === stu.id ? null : stu.id)}
                                  >
                                    <FaIcon name="envelope" />
                                  </button>
                                  {openSmsId === stu.id && (
                                    <div
                                      className="dropdown-menu show shadow-sm"
                                      style={{ position: "absolute", right: 0, left: "auto", top: "100%", zIndex: 1050, minWidth: "210px" }}
                                    >
                                      {STUDENT_SMS_OPTIONS.map((opt) => (
                                        <button
                                          key={opt.path}
                                          type="button"
                                          className="dropdown-item small"
                                          onClick={() => sendStudentSms(stu, opt.path, opt.label)}
                                        >
                                          {opt.label}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <Link href={`/admin/students/${stu.id}/view`} className="btn btn-info text-white" title="View Student">
                                  <FaIcon name="eye" />
                                </Link>
                                {String(stu.IsRegister) === "1" && (
                                  <Link href={`/admin/registration/${stu.id}/create`} className="btn btn-warning text-danger" title="Make Registration">
                                    <FaIcon name="certificate" />
                                  </Link>
                                )}
                                <Link href={`/admin/students/${stu.id}/edit`} className="btn btn-primary" title="Edit Student Information">
                                  <FaIcon name="pencil-simple" />
                                </Link>
                                <button type="button" onClick={() => handleDeleteStudent(stu.id)} className="btn btn-danger" title="Delete Student Information">
                                  <FaIcon name="trash" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
