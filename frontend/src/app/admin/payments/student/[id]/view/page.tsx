"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import {
  downloadPayslipPdf,
  formatMoney,
  formatShortDate,
  getPaymentMethodLabel,
  getPaymentTypeLabel,
  isPendingFeeStatus,
} from "@/lib/feeHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface StudentFeesResponse {
  student: {
    id: number;
    sname: string;
    phone?: string | null;
    image?: string | null;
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
  transactions: Array<{
    id: number;
    paidamount: number | string;
    paymentType: string | number;
    channel?: number | string | null;
    paiddate?: string | null;
    paidremark?: string | null;
    trxID?: string | null;
    status?: number | string | null;
    method_label?: string;
    type_label?: string;
    status_label?: string;
  }>;
}

export default function StudentPaymentsViewPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<StudentFeesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [approvingId, setApprovingId] = useState<number | null>(null);

  const loadStudentFees = useCallback(() => {
    setLoading(true);
    setError("");
    apiFetch<StudentFeesResponse>(`/admin/fees/student/${params.id}`, { authRole: "admin" })
      .then((res) => setData(res.data || null))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load student payments."))
      .finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    loadStudentFees();
  }, [loadStudentFees]);

  async function handleDownload(feeId: number) {
    setDownloadingId(feeId);
    setError("");
    try {
      await downloadPayslipPdf(feeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF download failed.");
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleApprove(feeId: number) {
    setApprovingId(feeId);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/fees/${feeId}/status`, {
        method: "PATCH",
        body: { status: 0 },
        authRole: "admin",
      });
      setMessage(`Payment #${feeId} approved. Totals updated.`);
      loadStudentFees();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approve failed.");
    } finally {
      setApprovingId(null);
    }
  }

  return (
    <AdminShell activeKey="fees-summary">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="receipt" className="me-2" />Payments Details
        </h1>
        <div className="d-flex gap-2">
          <Link href={`/admin/payments/${params.id}/create`} className="btn btn-success btn-sm">
            + Pay Fee
          </Link>
          <Link href="/admin/payments" className="btn btn-secondary btn-sm">
            Back to Students List
          </Link>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="tile p-4 text-center text-muted">Loading...</div>
      ) : data ? (
        <>
          <div className="tile mb-4">
            <div className="d-flex flex-wrap align-items-center gap-3 mb-3 pb-3 border-bottom">
              {data.student.image && (
                <img
                  src={assetUrl(data.student.image)}
                  alt={data.student.sname}
                  style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8, border: "1px solid #e2e8f0" }}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                />
              )}
              <div className="flex-grow-1">
                <h2 className="h5 fw-bold mb-1">
                  #{data.student.id} — {data.student.sname}
                </h2>
                <div className="small text-muted d-flex flex-wrap gap-3">
                  <span>
                    <strong>Phone:</strong> {data.student.phone || "-"}
                  </span>
                  <span>
                    <strong>Course:</strong> {data.student.students_courses?.name || "-"}
                  </span>
                  <span>
                    <strong>Batch:</strong> {data.student.students_batchs?.batchnum || "-"}
                  </span>
                </div>
              </div>
              <div>
                <span className={`badge ${data.summary.net_due <= 0 ? "bg-success" : "bg-warning text-dark"} fs-6`}>
                  {data.summary.net_due <= 0 ? "PAID IN FULL" : "BALANCE DUE"}
                </span>
              </div>
            </div>

            <div className="row g-3">
              <div className="col-6 col-md">
                <div className="p-3 border rounded bg-light">
                  <div className="small text-muted">Total Course Fee</div>
                  <div className="fs-6 fw-bold">৳ {formatMoney(data.summary.total_course_fee)}</div>
                </div>
              </div>
              <div className="col-6 col-md">
                <div className="p-3 border rounded bg-light">
                  <div className="small text-muted">Discount (-)</div>
                  <div className="fs-6 fw-bold">৳ {formatMoney(data.summary.discount_amount)}</div>
                </div>
              </div>
              <div className="col-6 col-md">
                <div className="p-3 border rounded bg-light">
                  <div className="small text-muted">Payable Fee</div>
                  <div className="fs-6 fw-bold text-primary">৳ {formatMoney(data.summary.payable_amount)}</div>
                </div>
              </div>
              <div className="col-6 col-md">
                <div className="p-3 border rounded bg-light">
                  <div className="small text-muted">Total Paid (-)</div>
                  <div className="fs-6 fw-bold text-success">৳ {formatMoney(data.summary.total_paid)}</div>
                </div>
              </div>
              <div className="col-6 col-md">
                <div className="p-3 border rounded bg-light">
                  <div className="small text-muted">Net Due</div>
                  <div className={`fs-6 fw-bold ${data.summary.net_due > 0 ? "text-danger" : "text-success"}`}>
                    ৳ {formatMoney(data.summary.net_due)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="tile">
            <h3 className="tile-title mb-3">Payment Transactions ({data.transactions.length})</h3>
            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Tnx ID</th>
                    <th>Pay Date</th>
                    <th className="text-end">Amount</th>
                    <th>Method</th>
                    <th>Remarks</th>
                    <th>Status</th>
                    <th className="text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.transactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center text-muted py-4">
                        No payment records found for this student.
                      </td>
                    </tr>
                  ) : (
                    data.transactions.map((txn) => {
                      const pending = isPendingFeeStatus(txn.status);
                      return (
                        <tr key={txn.id}>
                          <td className="text-nowrap fw-semibold">
                            #icbd{txn.id}
                            {txn.trxID && <div className="small text-muted">{txn.trxID}</div>}
                          </td>
                          <td className="text-nowrap">{formatShortDate(txn.paiddate)}</td>
                          <td className="text-end text-nowrap fw-semibold">৳ {formatMoney(txn.paidamount)}</td>
                          <td className="text-nowrap">
                            <div>{txn.method_label || getPaymentMethodLabel(txn.channel)}</div>
                            <div className="small text-muted">{txn.type_label || getPaymentTypeLabel(txn.paymentType)}</div>
                          </td>
                          <td>{txn.paidremark || "-"}</td>
                          <td className="text-nowrap">
                            {pending ? (
                              <span className="badge bg-warning text-dark">Pending</span>
                            ) : (
                              <span className="badge bg-success">Paid / Approved</span>
                            )}
                          </td>
                          <td className="text-center text-nowrap">
                            <div className="btn-group btn-group-sm" role="group">
                              {pending && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-success"
                                  disabled={approvingId === txn.id}
                                  onClick={() => handleApprove(txn.id)}
                                >
                                  {approvingId === txn.id ? "..." : "Approve"}
                                </button>
                              )}
                              <Link href={`/admin/payments/${txn.id}/view`} className="btn btn-sm btn-info text-white">
                                View Payslip
                              </Link>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-success"
                                disabled={downloadingId === txn.id}
                                onClick={() => handleDownload(txn.id)}
                              >
                                {downloadingId === txn.id ? "..." : "Download Payslip"}
                              </button>
                              <Link href={`/admin/payments/${txn.id}/edit`} className="btn btn-sm btn-primary">
                                Edit
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </AdminShell>
  );
}
