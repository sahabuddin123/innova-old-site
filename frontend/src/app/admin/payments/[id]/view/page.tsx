"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { downloadPayslipPdf, formatMoney } from "@/lib/feeHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface PayslipPayload {
  transaction: {
    id: number;
    student_id: number;
    paidamount: number | string;
    paymentType: number | string;
    channel: number | string;
    paiddate?: string | null;
    paidremark?: string | null;
    trxID?: string | null;
    status: number;
    invoice_no: string;
    invoice_date_formatted: string;
    pay_date_short: string;
    method_label: string;
    type_label: string;
    status_label: string;
  };
  student?: {
    id: number;
    sname: string;
    phone?: string | null;
    students_courses?: { id: number; name: string } | null;
    students_batchs?: { id: number; batchnum: string } | null;
  } | null;
  setting: {
    site_name: string;
    address: string;
    phone: string;
    email: string;
    site_logo?: string | null;
  };
  summary: {
    total_course_fee: number;
    discount_amount: number;
    discount_lines?: Array<{ source: string; label: string; amount: number }>;
    campaign_discount_amount?: number;
    coupon_discount_amount?: number;
    payable_amount: number;
    total_paid: number;
    net_due: number;
    paid_amount: number;
    amount_in_words: string;
    generated_on: string;
    status_text: string;
    due_cleared: boolean;
  };
}

function PayslipCopyCard({ copyLabel, data }: { copyLabel: "Office Copy" | "Student Copy"; data: PayslipPayload }) {
  const { transaction, student, setting, summary } = data;
  const logoSrc = setting.site_logo ? assetUrl(setting.site_logo) : "/innova-logo.png";
  const description = `${transaction.paidremark || transaction.trxID || transaction.type_label} (${transaction.type_label} • ${transaction.method_label})`;
  const isPending = summary.status_text === "PENDING";

  return (
    <div className="payslip-copy-card p18-payslip-light" style={{ background: "#ffffff", color: "#0f172a" }}>
      <div className="d-flex justify-content-between align-items-start gap-3">
        <div>
          <span className="payslip-copy-badge">{copyLabel}</span>
          <div className="mt-2">
            <img
              src={logoSrc}
              alt="INNOVA Computers BD"
              className="payslip-logo"
              style={{ height: 40, maxWidth: 150, objectFit: "contain" }}
              onError={(e) => {
                const img = e.currentTarget as HTMLImageElement;
                if (!img.src.endsWith("/innova-logo.png")) img.src = "/innova-logo.png";
              }}
            />
          </div>
        </div>
        <div className="text-end payslip-institute-info">
          <div className="fw-bold text-dark fs-6">{setting.site_name}</div>
          {setting.address && <div>{setting.address}</div>}
          {setting.phone && <div>{setting.phone}</div>}
          {setting.email && <div>{setting.email}</div>}
        </div>
      </div>

      <div className="payslip-title">Pay Slip</div>

      <div className="row g-2 mb-2 payslip-meta-row">
        <div className="col-sm-6">
          <div>
            <span className="payslip-meta-label">Student ID:</span> {student?.id ?? transaction.student_id}
          </div>
          <div>
            <span className="payslip-meta-label">Student Name:</span> <strong>{student?.sname || "-"}</strong>
          </div>
          <div>
            <span className="payslip-meta-label">Course:</span> {student?.students_courses?.name || "-"}
          </div>
          <div>
            <span className="payslip-meta-label">Status:</span>{" "}
            <span className={`badge ${isPending ? "bg-warning text-dark" : "bg-success"}`}>{summary.status_text}</span>
          </div>
        </div>
        <div className="col-sm-6">
          <div>
            <span className="payslip-meta-label">Invoice #:</span> <strong>{transaction.invoice_no}</strong>
          </div>
          <div>
            <span className="payslip-meta-label">Invoice Date:</span> {transaction.invoice_date_formatted}
          </div>
          <div>
            <span className="payslip-meta-label">Batch Name:</span> {student?.students_batchs?.batchnum || "-"}
          </div>
        </div>
      </div>

      <table className="table table-bordered table-sm align-middle mb-2 payslip-items-table">
        <thead className="table-light">
          <tr>
            <th className="text-center" style={{ width: "7%" }}>
              SL
            </th>
            <th style={{ width: "55%" }}>Description</th>
            <th className="text-center" style={{ width: "18%" }}>
              Pay Date
            </th>
            <th className="text-end" style={{ width: "20%" }}>
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="text-center">1</td>
            <td>{description}</td>
            <td className="text-center text-nowrap">{transaction.pay_date_short}</td>
            <td className="text-end text-nowrap fw-semibold">{formatMoney(summary.paid_amount)} BDT</td>
          </tr>
        </tbody>
      </table>

      <div className="row g-2 align-items-end payslip-bottom-row">
        <div className="col-sm-6">
          <div className="payslip-sign-box">
            <div className="payslip-sign-line"></div>
            <div className="payslip-sign-label">Authority Signature</div>
          </div>
        </div>
        <div className="col-sm-6">
          <table className="table table-sm mb-0 payslip-totals-table">
            <tbody>
              <tr>
                <td>Total Course Fee:</td>
                <td className="text-end fw-bold text-nowrap">{formatMoney(summary.total_course_fee)} BDT</td>
              </tr>
              {summary.discount_lines && summary.discount_lines.length > 0 ? (
                summary.discount_lines.map((dl, idx) => (
                  <tr key={idx}>
                    <td className="text-success">{dl.label} (−):</td>
                    <td className="text-end fw-bold text-success text-nowrap">{formatMoney(dl.amount)} BDT</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td>Discount (−):</td>
                  <td className="text-end fw-bold text-nowrap">{formatMoney(summary.discount_amount)} BDT</td>
                </tr>
              )}
              <tr>
                <td>Payable:</td>
                <td className="text-end fw-bold text-primary text-nowrap">{formatMoney(summary.payable_amount)} BDT</td>
              </tr>
              <tr>
                <td>Total Pay (-):</td>
                <td className="text-end fw-bold text-nowrap">{formatMoney(summary.total_paid)} BDT</td>
              </tr>
              <tr className="table-light">
                <td className="fw-bold">Net Due:</td>
                <td className={`text-end fw-bold text-nowrap ${summary.net_due > 0 ? "text-danger" : "text-success"}`}>
                  {formatMoney(summary.net_due)} BDT
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="payslip-footer text-center">
        <div>
          <strong>Received:</strong> {formatMoney(summary.paid_amount)} ({summary.amount_in_words})
        </div>
        <div className="text-muted">Generated on {summary.generated_on}</div>
      </div>
    </div>
  );
}

export default function FeePayslipPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<PayslipPayload | null>(null);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setError("");
    apiFetch<PayslipPayload>(`/admin/fees/${params.id}/payslip`, { authRole: "admin" })
      .then((res) => setData(res.data || null))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load payslip."));
  }, [params.id]);

  async function handleDownloadPdf() {
    setDownloading(true);
    setError("");
    try {
      await downloadPayslipPdf(params.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download PDF.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <AdminShell activeKey="fees">
      <div className="d-sm-flex align-items-center justify-content-between mb-4 d-print-none">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="file-text" className="me-2" />Fee Payslip #{params.id}
        </h1>
        <div className="d-flex flex-wrap gap-2">
          <button type="button" onClick={handleDownloadPdf} disabled={!data || downloading} className="btn btn-success btn-sm">
            {downloading ? "Downloading PDF..." : "Download PDF"}
          </button>
          <button type="button" onClick={() => window.print()} disabled={!data} className="btn btn-primary btn-sm">
            Print
          </button>
          {data?.student?.id && (
            <Link href={`/admin/payments/student/${data.student.id}/view`} className="btn btn-info text-white btn-sm">
              View Student Payments
            </Link>
          )}
          <Link href="/admin/payments/all" className="btn btn-secondary btn-sm">
            Back
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger d-print-none">{error}</div>}

      {!data ? (
        <div className="tile p-4 text-center text-muted">Loading...</div>
      ) : (
        <div className="payslip-print-wrapper">
          <PayslipCopyCard copyLabel="Office Copy" data={data} />
          <div className="payslip-cut-divider" />
          <PayslipCopyCard copyLabel="Student Copy" data={data} />
        </div>
      )}
    </AdminShell>
  );
}
