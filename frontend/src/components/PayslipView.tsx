"use client";

import { assetUrl } from "@/lib/api";
import { formatMoney } from "@/lib/feeHelpers";

export interface StudentPayslipPayload {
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
    payable_amount: number;
    total_paid: number;
    net_due: number;
    paid_amount: number;
    amount_in_words: string;
    generated_on: string;
    status_text: string;
    due_cleared: boolean;
    fee_scope?: "course" | "registration";
  };
}

function CopyCard({
  copyLabel,
  data,
}: {
  copyLabel: "Office Copy" | "Student Copy";
  data: StudentPayslipPayload;
}) {
  const { transaction, student, setting, summary } = data;
  const logoSrc = setting.site_logo ? assetUrl(setting.site_logo) : "/innova-logo.png";
  const description = `${transaction.paidremark || transaction.trxID || transaction.type_label} (${transaction.type_label} • ${transaction.method_label})`;
  const isPending = summary.status_text === "PENDING";
  const isRegScope = summary.fee_scope === "registration";

  return (
    <div className="portal-payslip-card portal-printable-white">
      <div className="d-flex justify-content-between align-items-start flex-wrap gap-10">
        <div>
          <span className="portal-payslip-copy-badge">{copyLabel}</span>
          <div className="mt-2">
            <img
              src={logoSrc}
              alt={setting.site_name}
              style={{ height: 38, maxWidth: 150, objectFit: "contain" }}
              onError={(e) => {
                const img = e.currentTarget as HTMLImageElement;
                if (!img.src.endsWith("/innova-logo.png")) img.src = "/innova-logo.png";
              }}
            />
          </div>
        </div>
        <div className="text-end small" style={{ color: "#475569", lineHeight: 1.4 }}>
          <div className="fw-bold fs-6" style={{ color: "#0f172a" }}>
            {setting.site_name}
          </div>
          {setting.address && <div>{setting.address}</div>}
          {setting.phone && <div>{setting.phone}</div>}
          {setting.email && <div>{setting.email}</div>}
        </div>
      </div>

      <div className="portal-payslip-title">Pay Slip</div>

      <div className="row g-2 mb-12 small">
        <div className="col-sm-6">
          <div>
            <span className="portal-payslip-meta-label">Student ID:</span> {student?.id ?? transaction.student_id}
          </div>
          <div>
            <span className="portal-payslip-meta-label">Student Name:</span> <strong>{student?.sname || "-"}</strong>
          </div>
          <div>
            <span className="portal-payslip-meta-label">Course:</span> {student?.students_courses?.name || "-"}
          </div>
          <div>
            <span className="portal-payslip-meta-label">Status:</span>{" "}
            <span className={`badge ${isPending ? "bg-warning text-dark" : "bg-success"}`}>
              {summary.status_text}
            </span>
          </div>
        </div>
        <div className="col-sm-6">
          <div>
            <span className="portal-payslip-meta-label">Invoice #:</span> <strong>{transaction.invoice_no}</strong>
          </div>
          <div>
            <span className="portal-payslip-meta-label">Invoice Date:</span> {transaction.invoice_date_formatted}
          </div>
          <div>
            <span className="portal-payslip-meta-label">Batch Name:</span> {student?.students_batchs?.batchnum || "-"}
          </div>
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-bordered table-sm align-middle mb-12 small">
          <thead className="table-light">
            <tr>
              <th className="text-center" style={{ width: "8%" }}>SL</th>
              <th style={{ width: "54%" }}>Description</th>
              <th className="text-center" style={{ width: "18%" }}>Pay Date</th>
              <th className="text-end" style={{ width: "20%" }}>Total</th>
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
      </div>

      <div className="row g-3 align-items-end">
        <div className="col-sm-6">
          <div className="portal-payslip-sign-box">
            <div className="portal-payslip-sign-line" />
            <div className="portal-payslip-sign-label">Authority Signature</div>
          </div>
        </div>
        <div className="col-sm-6">
          <table className="table table-sm mb-0 small">
            <tbody>
              <tr>
                <td>{isRegScope ? "Registration Fee:" : "Total Course Fee:"}</td>
                <td className="text-end fw-bold">{formatMoney(summary.total_course_fee)} BDT</td>
              </tr>
              {!isRegScope &&
                (summary.discount_lines && summary.discount_lines.length > 0 ? (
                  summary.discount_lines.map((dl, idx) => (
                    <tr key={idx}>
                      <td className="text-success">{dl.label} (−):</td>
                      <td className="text-end fw-bold text-success">{formatMoney(dl.amount)} BDT</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td>Discount (−):</td>
                    <td className="text-end fw-bold">{formatMoney(summary.discount_amount)} BDT</td>
                  </tr>
                ))}
              <tr>
                <td>Payable:</td>
                <td className="text-end fw-bold text-primary">{formatMoney(summary.payable_amount)} BDT</td>
              </tr>
              <tr>
                <td>Total Pay (-):</td>
                <td className="text-end fw-bold">{formatMoney(summary.total_paid)} BDT</td>
              </tr>
              <tr className="table-light">
                <td className="fw-bold">Net Due:</td>
                <td className={`text-end fw-bold ${summary.net_due > 0 ? "text-danger" : "text-success"}`}>
                  {formatMoney(summary.net_due)} BDT
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="text-center small mt-12 pt-8 border-top">
        <div>
          <strong>Received:</strong> {formatMoney(summary.paid_amount)} ({summary.amount_in_words})
        </div>
        <div style={{ color: "#64748b" }}>Generated on {summary.generated_on}</div>
      </div>
    </div>
  );
}

export default function PayslipView({
  data,
  dualCopy = true,
}: {
  data: StudentPayslipPayload;
  dualCopy?: boolean;
}) {
  return (
    <div className="portal-payslip-wrapper portal-printable-doc" data-testid="student-payslip-sheet">
      <CopyCard copyLabel="Student Copy" data={data} />
      {dualCopy && (
        <>
          <div className="portal-payslip-cut" />
          <CopyCard copyLabel="Office Copy" data={data} />
        </>
      )}
    </div>
  );
}
