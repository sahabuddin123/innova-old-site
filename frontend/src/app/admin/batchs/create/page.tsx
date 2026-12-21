"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

export default function BatchsCreatePage() {
  const router = useRouter();
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [courses, setCourses] = useState<Array<{ id: number; name: string }>>([]);
  const [branches, setBranches] = useState<Array<{ id: number; bname: string }>>([]);
  const [courseId, setCourseId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [stuffId, setStuffId] = useState("");
  const [batchnum, setBatchnum] = useState("");
  const [totalseat, setTotalseat] = useState("");
  const [startdate, setStartdate] = useState("");
  const [enddate, setEnddate] = useState("");
  const [isActive, setIsActive] = useState("1");
  const [days, setDays] = useState<Record<number, string>>({ 1: "0", 2: "0", 3: "0", 4: "0", 5: "0", 6: "0", 7: "0" });
  const [schedules, setSchedules] = useState<Record<number, string>>({ 1: "", 2: "", 3: "", 4: "", 5: "", 6: "", 7: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<StaffOption[]>("/admin/staff?per_page=100", { authRole: "admin" })
      .then((res) => setStaff(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
    apiFetch<Array<{ id: number; name: string }>>("/admin/courses?per_page=100", { authRole: "admin" })
      .then((res) => setCourses(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
    apiFetch<Array<{ id: number; bname: string }>>("/admin/branches?per_page=50", { authRole: "admin" })
      .then((res) => setBranches(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        course_id: Number(courseId),
        branch_id: Number(branchId),
        batchnum,
        totalseat: Number(totalseat),
        IsActive: Number(isActive),
      };
      if (stuffId) payload.stuff_id = Number(stuffId);
      if (startdate) payload.startdate = startdate;
      if (enddate) payload.enddate = enddate;
      DAYS.forEach((d) => {
        payload[`day${d.key}`] = days[d.key];
        if (days[d.key] === "1" && schedules[d.key]) {
          payload[`schedule${d.key}`] = schedules[d.key];
        }
      });

      await apiFetch("/admin/batches", { method: "POST", body: payload, authRole: "admin" });
      router.push("/admin/batchs");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save batch.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="batches">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="chalkboard-teacher" className="me-2" />Create New Batch
        </h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-8 mx-auto">
          <div className="tile">
            <h3 className="tile-title">Create Batch</h3>
            <form onSubmit={handleSubmit}>
              <div className="tile-body">
                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Course (Single Course per Batch) <span className="text-danger">*</span>
                    </label>
                    <select className="form-select" value={courseId} onChange={(e) => setCourseId(e.target.value)} required>
                      <option value="">-- Select Course --</option>
                      {courses.map((c) => (
                        <option key={c.id} value={String(c.id)}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">
                      Branch <span className="text-danger">*</span>
                    </label>
                    <select className="form-select" value={branchId} onChange={(e) => setBranchId(e.target.value)} required>
                      <option value="">-- Select Branch --</option>
                      {branches.map((b) => (
                        <option key={b.id} value={String(b.id)}>{b.bname}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Batch Coordinator (Optional)
                  </label>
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
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Batch Start Date <span className="text-danger">*</span>
                  </label>
                  <input type="date" className="form-control" value={startdate} onChange={(e) => setStartdate(e.target.value)} required />
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">Batch End Date</label>
                  <input type="date" className="form-control" value={enddate} onChange={(e) => setEnddate(e.target.value)} />
                </div>

                <div className="mb-3">
                  <div className="row">
                    <div className="col-md-3">
                      <label className="form-label fw-semibold">
                        Batch Schedule <span className="text-danger">*</span>
                      </label>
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
                  <label className="form-label fw-semibold">Batch Status</label>
                  <select className="form-select" value={isActive} onChange={(e) => setIsActive(e.target.value)}>
                    <option value="1">Running</option>
                    <option value="2">Upcoming</option>
                    <option value="3">Complete</option>
                    <option value="0">Postponed</option>
                  </select>
                </div>
              </div>

              <div className="tile-footer">
                <button className="btn btn-primary me-3" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Batch"}
                </button>
                <Link className="btn btn-secondary" href="/admin/batchs">
                  Cancel
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
