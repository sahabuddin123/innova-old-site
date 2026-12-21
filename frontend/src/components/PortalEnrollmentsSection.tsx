"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface PortalModule {
  id: number;
  sequence: number;
  code?: string | null;
  title: string;
  type: string;
  status: string;
  trainer_name?: string | null;
}

interface PortalEnrollment {
  id: number;
  status: string;
  is_shared_class: boolean;
  enrollment_date?: string | null;
  course_name?: string | null;
  batch_name?: string | null;
  branch_name?: string | null;
  modules: PortalModule[];
  module_progress: { total: number; completed: number; percent: number };
  attendance: { sessions: number; present: number; percent: number | null };
  fees: { course_fee: number; discount_pct: number; net_payable: number; paid: number; due: number };
  results: Array<{
    id: number;
    exam_title: string;
    exam_date?: string | null;
    marks_obtained: number | null;
    total_marks: number;
    grade?: string | null;
  }>;
}

export default function PortalEnrollmentsSection() {
  const [enrollments, setEnrollments] = useState<PortalEnrollment[]>([]);
  const [totals, setTotals] = useState({ payable: 0, paid: 0, due: 0 });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    apiFetch<{ enrollments: PortalEnrollment[]; totals: typeof totals }>("/user/enrollments", { authRole: "user" })
      .then((res) => {
        setEnrollments(res.data?.enrollments || []);
        if (res.data?.totals) setTotals(res.data.totals);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded || enrollments.length === 0) return null;

  return (
    <div className="d-flex flex-column gap-16 mb-24" data-testid="portal-per-enrollment-list">
      <div className="portal-card-lavender p-20 d-flex flex-wrap justify-content-between align-items-center gap-12">
        <div>
          <h5 className="fw-bold mb-1 portal-heading">My Enrollments ({enrollments.length})</h5>
          <small className="text-muted">Per-enrollment modules, trainers, attendance, fees &amp; published results.</small>
        </div>
        <div className="d-flex gap-16 small">
          <div><span className="text-muted d-block">Total Payable</span><strong>৳{totals.payable.toLocaleString("en-US")}</strong></div>
          <div><span className="text-muted d-block">Total Paid</span><strong className="text-success">৳{totals.paid.toLocaleString("en-US")}</strong></div>
          <div><span className="text-muted d-block">Total Due</span><strong className={totals.due > 0 ? "text-danger" : "text-success"}>৳{totals.due.toLocaleString("en-US")}</strong></div>
        </div>
      </div>

      {enrollments.map((enr) => (
        <div key={enr.id} className="portal-card p-20" data-testid={`portal-enrollment-${enr.id}`}>
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-12 border-bottom pb-12 mb-12">
            <div>
              <h6 className="fw-bold mb-1 portal-heading">{enr.course_name || `Course #${enr.id}`}</h6>
              <div className="small text-muted">
                Batch: <strong>{enr.batch_name || "-"}</strong> · Branch: {enr.branch_name || "-"}
                {enr.enrollment_date ? ` · Enrolled: ${enr.enrollment_date}` : ""}
              </div>
            </div>
            <div className="d-flex gap-2 align-items-center">
              <span className={`badge text-capitalize ${enr.status === "active" ? "bg-success" : enr.status === "completed" ? "bg-primary" : "bg-secondary"}`}>
                {enr.status}
              </span>
              <span className="badge bg-info text-dark">
                Attendance: {enr.attendance.percent !== null ? `${enr.attendance.percent}% (${enr.attendance.present}/${enr.attendance.sessions})` : "N/A"}
              </span>
            </div>
          </div>

          <div className="row g-3 small mb-14">
            <div className="col-md-4"><div className="portal-card-soft p-12 rounded-12">
              <span className="text-muted d-block">Enrollment Fee</span>
              <strong>Net ৳{enr.fees.net_payable.toLocaleString("en-US")}</strong> · Paid <span className="text-success fw-semibold">৳{enr.fees.paid.toLocaleString("en-US")}</span> · Due <span className={enr.fees.due > 0 ? "text-danger fw-bold" : "text-success fw-semibold"}>৳{enr.fees.due.toLocaleString("en-US")}</span>
            </div></div>
            <div className="col-md-8"><div className="portal-card-soft p-12 rounded-12">
              <div className="d-flex justify-content-between mb-1">
                <span className="text-muted">Module Progress</span>
                <strong>{enr.module_progress.completed}/{enr.module_progress.total} ({enr.module_progress.percent}%)</strong>
              </div>
              <div className="progress" style={{ height: 6 }}>
                <div className="progress-bar bg-success" style={{ width: `${enr.module_progress.percent}%` }} />
              </div>
            </div></div>
          </div>

          {enr.modules.length > 0 && (
            <div className="table-responsive mb-12">
              <table className="table table-sm align-middle mb-0 small">
                <thead>
                  <tr><th>#</th><th>Module / Unit</th><th>Trainer</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {enr.modules.map((m) => (
                    <tr key={m.id}>
                      <td>{m.sequence}</td>
                      <td>{m.code ? <span className="font-monospace me-1 text-muted">[{m.code}]</span> : null}{m.title}</td>
                      <td>{m.trainer_name || <span className="text-muted">TBA</span>}</td>
                      <td><span className={`badge ${m.status === "completed" ? "bg-success" : m.status === "running" ? "bg-primary" : "bg-light text-dark border"}`}>{m.status === "completed" ? "Completed" : m.status === "running" ? "Running" : "Not Started"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {enr.results.length > 0 && (
            <div className="border-top pt-12">
              <div className="fw-semibold small mb-6">Published Exam Results</div>
              <div className="d-flex flex-wrap gap-8 small">
                {enr.results.map((r) => (
                  <span key={r.id} className="badge bg-primary-subtle text-primary border px-10 py-6">
                    {r.exam_title}: {r.marks_obtained ?? "-"}/{r.total_marks} {r.grade ? `(${r.grade})` : ""}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
