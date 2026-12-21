"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface StaffOption {
  id: number;
  name: string;
}

const DAYS = [
  { key: 1, label: "Friday" },
  { key: 2, label: "Saturday" },
  { key: 3, label: "Sunday" },
  { key: 4, label: "Monday" },
  { key: 5, label: "Tuesday" },
  { key: 6, label: "Wednesday" },
  { key: 7, label: "Thursday" },
] as const;

export default function BatchsEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [courses, setCourses] = useState<Array<{ id: number; name: string }>>([]);
  const [branches, setBranches] = useState<Array<{ id: number; bname: string }>>([]);
  const [courseId, setCourseId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [origCap, setOrigCap] = useState(0);
  const [capReason, setCapReason] = useState("");
  const [stuffId, setStuffId] = useState("");
  const [batchnum, setBatchnum] = useState("");
  const [totalseat, setTotalseat] = useState("");
  const [startdate, setStartdate] = useState("");
  const [enddate, setEnddate] = useState("");
  const [isActive, setIsActive] = useState("1");
  const [days, setDays] = useState<Record<number, string>>({ 1: "0", 2: "0", 3: "0", 4: "0", 5: "0", 6: "0", 7: "0" });
  const [schedules, setSchedules] = useState<Record<number, string>>({ 1: "", 2: "", 3: "", 4: "", 5: "", 6: "", 7: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<Record<string, unknown>>(`/admin/batches/${params.id}`, { authRole: "admin" }),
      apiFetch<StaffOption[]>("/admin/staff?per_page=100", { authRole: "admin" }),
      apiFetch<Array<{ id: number; name: string }>>("/admin/courses?per_page=100", { authRole: "admin" }),
      apiFetch<Array<{ id: number; bname: string }>>("/admin/branches?per_page=50", { authRole: "admin" }),
    ])
      .then(([bRes, sRes, cRes, brRes]) => {
        const b = bRes.data || {};
        setCourseId(b.course_id ? String(b.course_id) : "");
        setBranchId(b.branch_id ? String(b.branch_id) : "");
        setOrigCap(Number(b.totalseat ?? 0));
        setStuffId(b.stuff_id ? String(b.stuff_id) : "");
        setBatchnum(String(b.batchnum || ""));
        setTotalseat(String(b.totalseat ?? ""));
        setStartdate(b.startdate ? String(b.startdate).slice(0, 10) : "");
        setEnddate(b.enddate ? String(b.enddate).slice(0, 10) : "");
        setIsActive(String(b.IsActive ?? "1"));

        const initDays: Record<number, string> = {};
        const initSched: Record<number, string> = {};
        DAYS.forEach((d) => {
          initDays[d.key] = String(b[`day${d.key}`] ?? "0") === "1" ? "1" : "0";
          initSched[d.key] = String(b[`schedule${d.key}`] ?? "");
        });
        setDays(initDays);
        setSchedules(initSched);
        setStaff(Array.isArray(sRes.data) ? sRes.data : []);
        setCourses(Array.isArray(cRes.data) ? cRes.data : []);
        setBranches(Array.isArray(brRes.data) ? brRes.data : []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load batch."))
      .finally(() => setLoading(false));
  }, [params.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        batchnum,
        totalseat: Number(totalseat),
        IsActive: Number(isActive),
      };
      if (courseId) payload.course_id = Number(courseId);
      if (branchId) payload.branch_id = Number(branchId);
      if (capReason.trim()) payload.capacity_override_reason = capReason.trim();
      if (stuffId) payload.stuff_id = Number(stuffId);
      if (startdate) payload.startdate = startdate;
      if (enddate) payload.enddate = enddate;
      DAYS.forEach((d) => {
        payload[`day${d.key}`] = days[d.key];
        payload[`schedule${d.key}`] = days[d.key] === "1" ? schedules[d.key] : "";
      });

      await apiFetch(`/admin/batches/${params.id}`, { method: "PUT", body: payload, authRole: "admin" });
      router.push("/admin/batchs");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="batches">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="chalkboard-teacher" className="me-2" />Edit Batch #{params.id}
        </h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-8 mx-auto">
          <div className="tile">
            <h3 className="tile-title">Update Batchs</h3>
            {loading ? (
              <div className="p-4 text-center text-muted">Loading...</div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="tile-body">
                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Course</label>
                      <select className="form-select" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                        <option value="">-- Select Course --</option>
                        {courses.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold">Branch <span className="text-danger">*</span></label>
                      <select className="form-select" value={branchId} onChange={(e) => setBranchId(e.target.value)} required>
                        <option value="">-- Select Branch --</option>
                        {branches.map((b) => <option key={b.id} value={String(b.id)}>{b.bname}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">Batch Coordinator (Optional)</label>
                    <select className="form-select" value={stuffId} onChange={(e) => setStuffId(e.target.value)}>
                      <option value="">Select</option>
                      {staff.map((item) => (
                        <option key={item.id} value={String(item.id)}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      Batch Name <span className="text-danger">*</span>
                    </label>
                    <input type="text" className="form-control" value={batchnum} onChange={(e) => setBatchnum(e.target.value)} required />
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      Total Seats <span className="text-danger">*</span>
                    </label>
                    <input type="number" className="form-control" value={totalseat} onChange={(e) => setTotalseat(e.target.value)} required />
                    {Number(totalseat) > origCap && origCap > 0 && (
                      <div className="mt-2">
                        <label className="form-label small fw-semibold text-danger">Capacity Override Reason * (logged)</label>
                        <input
                          type="text"
                          required
                          minLength={5}
                          className="form-control form-control-sm"
                          placeholder="e.g. Extra chairs added to Lab 2"
                          value={capReason}
                          onChange={(e) => setCapReason(e.target.value)}
                        />
                      </div>
                    )}
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">Batchs Start Date</label>
                    <input type="date" className="form-control" value={startdate} onChange={(e) => setStartdate(e.target.value)} />
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">Batchs End Date</label>
                    <input type="date" className="form-control" value={enddate} onChange={(e) => setEnddate(e.target.value)} />
                  </div>

                  <div className="mb-3">
                    <div className="row">
                      <div className="col-md-3">
                        <label className="form-label fw-semibold">Batch Schedule</label>
                      </div>
                      <div className="col-md-9">
                        {DAYS.map((d) => (
                          <div key={d.key} className="row align-items-center pb-2 g-2">
                            <div className="col-sm-6 d-flex align-items-center gap-3">
                              <span className="d-inline-flex align-items-center gap-1 fw-semibold" style={{ minWidth: "118px" }}>
                                <FaIcon name="calendar" />
                                {d.label}
                              </span>
                              <label htmlFor={`day${d.key}yes`} className="small mb-0 d-inline-flex align-items-center gap-1" style={{ cursor: "pointer" }}>
                                <input
                                  id={`day${d.key}yes`}
                                  type="radio"
                                  name={`day${d.key}`}
                                  value="1"
                                  checked={days[d.key] === "1"}
                                  onChange={() => setDays((p) => ({ ...p, [d.key]: "1" }))}
                                />
                                Yes
                              </label>
                              <label htmlFor={`day${d.key}no`} className="small mb-0 d-inline-flex align-items-center gap-1" style={{ cursor: "pointer" }}>
                                <input
                                  id={`day${d.key}no`}
                                  type="radio"
                                  name={`day${d.key}`}
                                  value="0"
                                  checked={days[d.key] === "0"}
                                  onChange={() => setDays((p) => ({ ...p, [d.key]: "0" }))}
                                />
                                No
                              </label>
                            </div>
                            <div className="col-sm-6">
                              {days[d.key] === "1" && (
                                <div className="input-group input-group-sm">
                                  <span className="input-group-text">
                                    <FaIcon name="clock" />
                                  </span>
                                  <input
                                    id={`schedule${d.key}`}
                                    type="text"
                                    className="form-control"
                                    placeholder="09:00 AM - 11:00 AM"
                                    value={schedules[d.key]}
                                    onChange={(e) => setSchedules((p) => ({ ...p, [d.key]: e.target.value }))}
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">Batchs Status</label>
                    <select className="form-select" value={isActive} onChange={(e) => setIsActive(e.target.value)}>
                      <option value="1">Running</option>
                      <option value="2">Upcomming</option>
                      <option value="3">Complete</option>
                      <option value="0">Postponed</option>
                    </select>
                  </div>
                </div>

                <div className="tile-footer">
                  <button className="btn btn-success me-3" type="submit" disabled={saving}>
                    {saving ? "Updating..." : "Update Batchs"}
                  </button>
                  <Link className="btn btn-danger" href="/admin/batchs">
                    Cancel
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
