"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";

interface EmiDetail {
  id: number;
  bank_loan_id: number;
  loan_label: string;
  bank_name: string;
  shareholder_name: string;
  billing_month: string | null;
  due_date: string | null;
  payment_date: string | null;
  emi_amount: number;
  savings_amount: number;
  payment_method: string | null;
  display_status: string;
  display_label: string;
  days_overdue: number;
  is_auto_generated: boolean;
  approved_by_name: string | null;
  approved_at: string | null;
  paid_by_name: string | null;
  paid_at: string | null;
  rejected_reason: string | null;
  linked_expense?: { id: number; invoiceID: string; invoiceDate: string; amount: number; title: string } | null;
  remarks: string | null;
}

function fmtTaka(v: number) {
  return `৳${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function EmiInstallmentViewPage() {
  const params = useParams<{ id: string }>();
  const [item, setItem] = useState<EmiDetail | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    apiFetch<EmiDetail>(`/admin/emi-installments/${params.id}`, { authRole: "admin" })
      .then((res) => setItem(res.data || null))
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load installment."));
  }, [params.id]);

  return (
    <AdminShell activeKey="emi-installments">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">EMI Installment #{params.id}</h1>
        <div className="d-flex gap-2">
          {item && (
            <Link href={`/admin/bank-loan/${item.bank_loan_id}/view`} className="btn btn-sm btn-outline-info">View Loan</Link>
          )}
          <Can perm="emi-installment-edit">
            <Link href={`/admin/emi-installment/${params.id}/edit`} className="btn btn-sm btn-primary">Edit</Link>
          </Can>
          <Link href="/admin/emi-installment" className="btn btn-sm btn-secondary">Back</Link>
        </div>
      </div>

      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      {!item ? (
        <div className="card shadow-sm"><div className="card-body text-center py-4 text-muted small">Loading...</div></div>
      ) : (
        <div className="card shadow-sm">
          <div className="card-header d-flex justify-content-between align-items-center">
            <span className="fw-bold small">{item.loan_label}</span>
            <span className={`badge ${
              item.display_status === "paid" ? "bg-success"
              : item.display_status === "overdue" ? "bg-danger"
              : item.display_status === "pending_approval" ? "bg-warning text-dark"
              : item.display_status === "rejected" ? "bg-secondary"
              : "bg-info text-dark"
            }`}>
              {item.display_label}{item.days_overdue > 0 ? ` (${item.days_overdue}d overdue)` : ""}
            </span>
          </div>
          <div className="card-body row g-3 small">
            <div className="col-md-4"><span className="text-muted d-block">Shareholder</span><strong>{item.shareholder_name}</strong></div>
            <div className="col-md-4"><span className="text-muted d-block">Billing Month</span><strong>{item.billing_month || "-"}</strong></div>
            <div className="col-md-4"><span className="text-muted d-block">Due Date</span><strong>{item.due_date || "-"}</strong></div>
            <div className="col-md-4"><span className="text-muted d-block">EMI Amount</span><strong className="text-primary">{fmtTaka(item.emi_amount)}</strong></div>
            <div className="col-md-4"><span className="text-muted d-block">Savings</span><strong>{fmtTaka(item.savings_amount)}</strong></div>
            <div className="col-md-4"><span className="text-muted d-block">Origin</span><strong>{item.is_auto_generated ? "Auto-Generated" : "Manual"}</strong></div>
            <div className="col-md-4"><span className="text-muted d-block">Approved By / At</span><strong>{item.approved_by_name || "-"}{item.approved_at ? ` (${item.approved_at})` : ""}</strong></div>
            <div className="col-md-4"><span className="text-muted d-block">Paid By / At</span><strong>{item.paid_by_name || "-"}{item.paid_at ? ` (${item.paid_at})` : ""}</strong></div>
            <div className="col-md-4"><span className="text-muted d-block">Payment Method</span><strong>{item.payment_method || "-"}</strong></div>
            {item.rejected_reason && (
              <div className="col-12"><div className="alert alert-danger py-2 mb-0"><strong>Rejection Reason:</strong> {item.rejected_reason}</div></div>
            )}
            {item.linked_expense && (
              <div className="col-12">
                <div className="alert alert-success py-2 mb-0 d-flex justify-content-between align-items-center">
                  <span>
                    <strong>Linked Expense #{item.linked_expense.id}:</strong> {item.linked_expense.title} ({fmtTaka(item.linked_expense.amount)} on {item.linked_expense.invoiceDate})
                  </span>
                  <Link href={`/admin/expance/${item.linked_expense.id}/view`} className="btn btn-sm btn-outline-success">Open Expense</Link>
                </div>
              </div>
            )}
            <div className="col-12"><span className="text-muted d-block">Remarks</span><div>{item.remarks || "-"}</div></div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
