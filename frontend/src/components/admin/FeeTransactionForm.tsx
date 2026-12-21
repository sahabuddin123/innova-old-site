"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { ApiError, apiFetch } from "@/lib/api";
import {
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  PAYMENT_TYPE_OPTIONS,
  formatMoney,
} from "@/lib/feeHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface StudentFeeSummary {
  student: {
    id: number;
    sname: string;
    phone?: string | null;
    students_courses?: { id: number; name: string } | null;
    students_batchs?: { id: number; batchnum: string } | null;
  };
  summary: {
    total_course_fee: number;
    discount_amount: number;
    payable_amount: number;
    total_paid: number;
    net_due: number;
  };
}

interface StudentListOption {
  id: number;
  sname: string;
  phone?: string;
  course_name?: string;
  batch_name?: string;
  balance?: number;
  total_paid?: number;
  due_amount?: number;
}

interface FeeTransactionFormProps {
  mode: "create" | "edit";
  paramId: string;
}

interface CollectionBranchOption {
  id: number;
  bname: string;
  baddress?: string;
}

export default function FeeTransactionForm({ mode, paramId }: FeeTransactionFormProps) {
  const router = useRouter();
  const isCreateFixedStudent = mode === "create" && paramId && paramId !== "0";

  const [studentId, setStudentId] = useState(isCreateFixedStudent ? paramId : "");
  const [studentSearch, setStudentSearch] = useState("");
  const [studentOptions, setStudentOptions] = useState<StudentListOption[]>([]);
  const [summaryData, setSummaryData] = useState<StudentFeeSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  const [branches, setBranches] = useState<CollectionBranchOption[]>([]);
  const [branchId, setBranchId] = useState("");
  const [branchTouched, setBranchTouched] = useState(false);
  const [autoIncomeEnabled, setAutoIncomeEnabled] = useState(true);
  const [effectiveDate, setEffectiveDate] = useState("2026-12-20");

  const [paidamount, setPaidamount] = useState("");
  const [paymentType, setPaymentType] = useState("1");
  const [channel, setChannel] = useState("1");
  const [paiddate, setPaiddate] = useState(mode === "create" ? new Date().toISOString().slice(0, 10) : "");
  const [paidremark, setPaidremark] = useState(mode === "create" ? "Tuition Fee" : "");
  const [trxID, setTrxID] = useState("");
  const [status, setStatus] = useState("0");

  const [loadingRecord, setLoadingRecord] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    const qs = studentId && /^\d+$/.test(studentId) ? `?student_id=${studentId}` : "";
    apiFetch<{
      branches: CollectionBranchOption[];
      default_branch_id: number;
      auto_income_enabled: boolean;
      effective_date: string;
    }>(`/admin/fees/collection-branches${qs}`, { authRole: "admin" })
      .then((res) => {
        const list = Array.isArray(res.data?.branches) ? res.data.branches : [];
        setBranches(list);
        setAutoIncomeEnabled(Boolean(res.data?.auto_income_enabled));
        if (res.data?.effective_date) setEffectiveDate(String(res.data.effective_date));
        if (!branchTouched && mode === "create" && res.data?.default_branch_id) {
          setBranchId(String(res.data.default_branch_id));
        }
      })
      .catch(() => {});
  }, [studentId, mode, branchTouched]);

  useEffect(() => {
    if (mode !== "edit") return;
    setLoadingRecord(true);
    apiFetch<Record<string, unknown>>(`/admin/fees/${paramId}`, { authRole: "admin" })
      .then((res) => {
        const row = res.data || {};
        setStudentId(String(row.student_id ?? ""));
        const existingBr = row.branch_id ?? row.suggested_branch_id ?? "";
        if (existingBr) {
          setBranchId(String(existingBr));
          setBranchTouched(true);
        }
        setPaidamount(row.paidamount !== null && row.paidamount !== undefined ? String(row.paidamount) : "");
        setPaymentType(String(row.paymentType ?? "1"));
        setChannel(String(row.channel ?? "1"));
        setPaiddate(String(row.paiddate ?? "").slice(0, 10));
        setPaidremark(String(row.paidremark ?? ""));
        setTrxID(String(row.trxID ?? ""));
        setStatus(String(row.status ?? "0"));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load transaction."))
      .finally(() => setLoadingRecord(false));
  }, [mode, paramId]);

  useEffect(() => {
    if (mode !== "create" || isCreateFixedStudent) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      const qs = new URLSearchParams({ per_page: "30" });
      if (studentSearch.trim()) qs.set("search", studentSearch.trim());
      apiFetch<StudentListOption[]>(`/admin/fees/student-summary?${qs.toString()}`, {
        authRole: "admin",
        signal: ctrl.signal,
      })
        .then((res) => setStudentOptions(Array.isArray(res.data) ? res.data : []))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [mode, isCreateFixedStudent, studentSearch]);

  useEffect(() => {
    if (!studentId || !/^\d+$/.test(studentId)) {
      setSummaryData(null);
      return;
    }
    setSummaryLoading(true);
    apiFetch<StudentFeeSummary>(`/admin/fees/student/${studentId}`, { authRole: "admin" })
      .then((res) => setSummaryData(res.data || null))
      .catch(() => setSummaryData(null))
      .finally(() => setSummaryLoading(false));
  }, [studentId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const payload = {
        student_id: studentId ? Number(studentId) : "",
        branch_id: branchId ? Number(branchId) : null,
        paidamount: paidamount.trim() === "" ? "" : Number(paidamount),
        paymentType,
        channel,
        paiddate,
        paidremark,
        trxID: trxID.trim() || null,
        status,
      };

      if (mode === "edit") {
        await apiFetch(`/admin/fees/${paramId}`, {
          method: "PUT",
          body: payload,
          authRole: "admin",
        });
        router.push("/admin/payments/all");
      } else {
        const res = await apiFetch<{ id?: number }>(`/admin/fees`, {
          method: "POST",
          body: payload,
          authRole: "admin",
        });
        const newId = res.data?.id;
        if (newId) {
          router.push(`/admin/payments/${newId}/view`);
        } else {
          router.push("/admin/payments/all");
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setFieldErrors(err.errors);
      }
      setError(err instanceof Error ? err.message : "Failed to save payment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey={mode === "create" ? "fees-summary" : "fees"}>
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="money" className="me-2" />
          {mode === "create" ? "Generate Student Payment" : `Edit Fee Transaction #${paramId}`}
        </h1>
        <div className="d-flex gap-2">
          {studentId && /^\d+$/.test(studentId) && (
            <Link href={`/admin/payments/student/${studentId}/view`} className="btn btn-info text-white btn-sm">
              View Payments
            </Link>
          )}
          <Link href="/admin/payments" className="btn btn-outline-secondary btn-sm">
            Students List
          </Link>
          <Link href="/admin/payments/all" className="btn btn-secondary btn-sm">
            Transactions
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Student Fee Summary Header */}
      {summaryLoading ? (
        <div className="tile mb-4 text-muted small">Loading student summary...</div>
      ) : summaryData ? (
        <div className="tile mb-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
            <div>
              <h2 className="h5 fw-bold mb-1">
                #{summaryData.student.id} — {summaryData.student.sname}
              </h2>
              <div className="small text-muted">
                {summaryData.student.phone && <span className="me-3">Phone: {summaryData.student.phone}</span>}
                {summaryData.student.students_courses?.name && (
                  <span className="me-3">Course: {summaryData.student.students_courses.name}</span>
                )}
                {summaryData.student.students_batchs?.batchnum && (
                  <span>Batch: {summaryData.student.students_batchs.batchnum}</span>
                )}
              </div>
            </div>
            <Link href={`/admin/payments/student/${summaryData.student.id}/view`} className="btn btn-sm btn-outline-primary">
              Full Payment Ledger
            </Link>
          </div>
          <div className="row g-2">
            <div className="col-6 col-md">
              <div className="p-2 border rounded bg-light">
                <div className="small text-muted">Total Course Fee</div>
                <div className="fw-bold">৳ {formatMoney(summaryData.summary.total_course_fee)}</div>
              </div>
            </div>
            <div className="col-6 col-md">
              <div className="p-2 border rounded bg-light">
                <div className="small text-muted">Discount (-)</div>
                <div className="fw-bold">৳ {formatMoney(summaryData.summary.discount_amount)}</div>
              </div>
            </div>
            <div className="col-6 col-md">
              <div className="p-2 border rounded bg-light">
                <div className="small text-muted">Payable</div>
                <div className="fw-bold text-primary">৳ {formatMoney(summaryData.summary.payable_amount)}</div>
              </div>
            </div>
            <div className="col-6 col-md">
              <div className="p-2 border rounded bg-light">
                <div className="small text-muted">Total Paid</div>
                <div className="fw-bold text-success">৳ {formatMoney(summaryData.summary.total_paid)}</div>
              </div>
            </div>
            <div className="col-6 col-md">
              <div className="p-2 border rounded bg-light">
                <div className="small text-muted">Net Due</div>
                <div className={`fw-bold ${summaryData.summary.net_due > 0 ? "text-danger" : "text-success"}`}>
                  ৳ {formatMoney(summaryData.summary.net_due)}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div className="tile" style={{ maxWidth: 820 }}>
        {loadingRecord ? (
          <div className="p-4 text-center text-muted">Loading...</div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              {mode === "create" && !isCreateFixedStudent && (
                <div className="col-12">
                  <label className="form-label fw-semibold" htmlFor="fee_student_id">
                    Select Student <span className="text-danger">*</span>
                  </label>
                  <input
                    type="search"
                    className="form-control form-control-sm mb-2"
                    placeholder="Type student name, phone, or ID to filter..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                  />
                  <select
                    id="fee_student_id"
                    className={`form-select ${fieldErrors.student_id ? "is-invalid" : ""}`}
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    required
                  >
                    <option value="">-- Choose Student --</option>
                    {studentOptions.map((st) => (
                      <option key={st.id} value={String(st.id)}>
                        #{st.id} - {st.sname} {st.phone ? `(${st.phone})` : ""} — Due: ৳{formatMoney(st.due_amount)}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.student_id && <div className="invalid-feedback">{fieldErrors.student_id[0]}</div>}
                </div>
              )}

              <div className="col-md-6">
                <label className="form-label fw-semibold" htmlFor="fee_branch_id">
                  Collecting Branch <span className="text-danger">*</span>
                </label>
                <select
                  id="fee_branch_id"
                  className={`form-select ${fieldErrors.branch_id ? "is-invalid" : ""}`}
                  value={branchId}
                  onChange={(e) => {
                    setBranchId(e.target.value);
                    setBranchTouched(true);
                  }}
                  required
                >
                  <option value="">-- Choose Branch --</option>
                  {branches.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.bname} (#{b.id})
                    </option>
                  ))}
                </select>
                {fieldErrors.branch_id && <div className="invalid-feedback">{fieldErrors.branch_id[0]}</div>}
                <div className="form-text small">
                  {autoIncomeEnabled && status === "0" && paiddate >= effectiveDate
                    ? "Approved fees on/after " + effectiveDate + " auto-post to Income in this branch."
                    : "Only Head Office (#1) and Khaserhat (#3) collect course & registration fees."}
                </div>
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold" htmlFor="fee_paidamount">
                  Amount (BDT) <span className="text-danger">*</span>
                </label>
                <input
                  id="fee_paidamount"
                  type="number"
                  step="any"
                  min="0.01"
                  className={`form-control ${fieldErrors.paidamount ? "is-invalid" : ""}`}
                  placeholder="Enter amount (e.g. 1000)"
                  value={paidamount}
                  onChange={(e) => setPaidamount(e.target.value)}
                  required
                />
                {fieldErrors.paidamount && <div className="invalid-feedback">{fieldErrors.paidamount[0]}</div>}
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold" htmlFor="fee_channel">
                  Payment Method <span className="text-danger">*</span>
                </label>
                <select
                  id="fee_channel"
                  className={`form-select ${fieldErrors.channel ? "is-invalid" : ""}`}
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  required
                >
                  {PAYMENT_METHOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.channel && <div className="invalid-feedback">{fieldErrors.channel[0]}</div>}
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold" htmlFor="fee_paymentType">
                  Payment Type <span className="text-danger">*</span>
                </label>
                <select
                  id="fee_paymentType"
                  className={`form-select ${fieldErrors.paymentType ? "is-invalid" : ""}`}
                  value={paymentType}
                  onChange={(e) => setPaymentType(e.target.value)}
                  required
                >
                  {PAYMENT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.paymentType && <div className="invalid-feedback">{fieldErrors.paymentType[0]}</div>}
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold" htmlFor="fee_paiddate">
                  Pay Date <span className="text-danger">*</span>
                </label>
                <input
                  id="fee_paiddate"
                  type="date"
                  className={`form-control ${fieldErrors.paiddate ? "is-invalid" : ""}`}
                  value={paiddate}
                  onChange={(e) => setPaiddate(e.target.value)}
                  required
                />
                {fieldErrors.paiddate && <div className="invalid-feedback">{fieldErrors.paiddate[0]}</div>}
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold" htmlFor="fee_status">
                  Status <span className="text-danger">*</span>
                </label>
                <select
                  id="fee_status"
                  className={`form-select ${fieldErrors.status ? "is-invalid" : ""}`}
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  required
                >
                  {PAYMENT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.status && <div className="invalid-feedback">{fieldErrors.status[0]}</div>}
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold" htmlFor="fee_trxID">
                  Transaction / Reference ID (optional)
                </label>
                <input
                  id="fee_trxID"
                  type="text"
                  className="form-control"
                  placeholder="bKash TxnID / Bank Ref"
                  value={trxID}
                  onChange={(e) => setTrxID(e.target.value)}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold" htmlFor="fee_paidremark">
                  Note / Remarks
                </label>
                <textarea
                  id="fee_paidremark"
                  rows={2}
                  className={`form-control ${fieldErrors.paidremark ? "is-invalid" : ""}`}
                  placeholder="Cash Pay / Tuition Fee"
                  value={paidremark}
                  onChange={(e) => setPaidremark(e.target.value)}
                />
                {fieldErrors.paidremark && <div className="invalid-feedback">{fieldErrors.paidremark[0]}</div>}
              </div>
            </div>

            <div className="tile-footer d-flex gap-2 mt-4">
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? "Saving..." : mode === "create" ? "Make Payment & Generate Payslip" : "Update Payment"}
              </button>
              <Link href="/admin/payments/all" className="btn btn-secondary">
                Cancel
              </Link>
            </div>
          </form>
        )}
      </div>
    </AdminShell>
  );
}
