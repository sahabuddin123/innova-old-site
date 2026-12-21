"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { ApiError, apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface LoanOption {
  id: number;
  label: string;
  bank_name: string;
  loan_amount: number;
  emi_amount: number;
  shareholder_id: number | null;
  shareholder_name: string;
  computed_status: string;
}

interface ShareholderOption {
  id: number;
  name: string;
}

function endOfCurrentMonthIso(): string {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0));
  return d.toISOString().slice(0, 10);
}

function EmiFormInner({ mode, emiId }: { mode: "create" | "edit"; emiId?: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const preselectedLoanId = sp.get("loan_id") || "";

  const [loans, setLoans] = useState<LoanOption[]>([]);
  const [shareholders, setShareholders] = useState<ShareholderOption[]>([]);

  const [bankLoanId, setBankLoanId] = useState(preselectedLoanId);
  const [shareholderId, setShareholderId] = useState("");
  const [dueDate, setDueDate] = useState(endOfCurrentMonthIso());
  const [billingMonth, setBillingMonth] = useState(endOfCurrentMonthIso().slice(0, 7));
  const [emiAmount, setEmiAmount] = useState("");
  const [savingsAmount, setSavingsAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [remarks, setRemarks] = useState("");

  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [dupWarning, setDupWarning] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<LoanOption[]>("/admin/emi-installments/loan-options", { authRole: "admin" })
      .then((r) => {
        const opts = Array.isArray(r.data) ? r.data : [];
        setLoans(opts);
        if (mode === "create" && preselectedLoanId) {
          const found = opts.find((o) => String(o.id) === preselectedLoanId);
          if (found) {
            setEmiAmount(String(found.emi_amount));
            if (found.shareholder_id) setShareholderId(String(found.shareholder_id));
          }
        }
      })
      .catch(() => {});
    apiFetch<ShareholderOption[]>("/admin/shareholders?per_page=100", { authRole: "admin" })
      .then((r) => setShareholders(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, [mode, preselectedLoanId]);

  useEffect(() => {
    if (mode !== "edit" || !emiId) return;
    setLoading(true);
    apiFetch<Record<string, unknown>>(`/admin/emi-installments/${emiId}`, { authRole: "admin" })
      .then((r) => {
        const d = r.data || {};
        setBankLoanId(d.bank_loan_id ? String(d.bank_loan_id) : "");
        setShareholderId(d.shareholder_id ? String(d.shareholder_id) : "");
        const dd = String(d.due_date || d.payment_date || "").slice(0, 10);
        setDueDate(dd);
        setBillingMonth(String(d.billing_month || dd.slice(0, 7) || ""));
        setEmiAmount(String(d.emi_amount ?? ""));
        setSavingsAmount(String(d.savings_amount ?? "0"));
        setPaymentMethod(String(d.payment_method || ""));
        setRemarks(String(d.remarks || ""));
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load installment."))
      .finally(() => setLoading(false));
  }, [mode, emiId]);

  function handleLoanChange(val: string) {
    setBankLoanId(val);
    const found = loans.find((l) => String(l.id) === val);
    if (found) {
      setEmiAmount(String(found.emi_amount));
      if (found.shareholder_id) setShareholderId(String(found.shareholder_id));
    }
  }

  async function submitInstallment(confirmDuplicate = false) {
    setSaving(true);
    setErr("");
    try {
      const payload = {
        bank_loan_id: Number(bankLoanId),
        shareholder_id: shareholderId ? Number(shareholderId) : null,
        billing_month: billingMonth || (dueDate ? dueDate.slice(0, 7) : undefined),
        due_date: dueDate,
        payment_date: dueDate,
        emi_amount: Number(emiAmount),
        savings_amount: Number(savingsAmount) || 0,
        payment_method: paymentMethod || null,
        remarks: remarks.trim() || null,
        ...(confirmDuplicate ? { confirm_duplicate: true } : {}),
      };

      if (mode === "edit" && emiId) {
        await apiFetch(`/admin/emi-installments/${emiId}`, { method: "PUT", authRole: "admin", body: payload });
      } else {
        await apiFetch("/admin/emi-installments", { method: "POST", authRole: "admin", body: payload });
      }
      setDupWarning(null);
      router.push("/admin/emi-installment");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setDupWarning(e.message || "An installment already exists for this loan and month. Confirm to create another?");
      } else {
        setErr(e instanceof Error ? e.message : "Failed to save installment.");
      }
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitInstallment(false);
  }

  return (
    <>
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <div>
          <h1 className="p14-page-title">
            <FaIcon name="receipt" />
            <span>{mode === "edit" ? `Edit EMI Installment #${emiId}` : "Add Manual EMI Installment"}</span>
          </h1>
          {mode === "create" && (
            <p className="p14-template-subtitle mb-0">
              Manually created installments start as <strong>Approved (Due)</strong> and must still be marked Paid separately.
            </p>
          )}
        </div>
        <Link href="/admin/emi-installment" className="btn btn-outline-secondary">
          <FaIcon name="arrow-left" />Back to Installments
        </Link>
      </div>

      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      <div className="card shadow-sm">
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4 text-muted small">Loading...</div>
          ) : (
            <form onSubmit={handleSubmit} className="row g-3 small">
              <div className="col-md-6">
                <label className="form-label fw-semibold">Bank / NGO Loan *</label>
                <select
                  required
                  value={bankLoanId}
                  onChange={(e) => handleLoanChange(e.target.value)}
                  className="form-select form-select-sm"
                  data-testid="emi-loan-select"
                >
                  <option value="">-- Select Loan --</option>
                  {loans.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label} ({l.computed_status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">Shareholder</label>
                <select value={shareholderId} onChange={(e) => setShareholderId(e.target.value)} className="form-select form-select-sm">
                  <option value="">-- Auto from Loan --</option>
                  {shareholders.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">EMI Amount (৳) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={emiAmount}
                  onChange={(e) => setEmiAmount(e.target.value)}
                  className="form-control form-control-sm fw-bold"
                  data-testid="emi-amount-input"
                />
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Savings Amount (৳)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={savingsAmount}
                  onChange={(e) => setSavingsAmount(e.target.value)}
                  className="form-control form-control-sm"
                />
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Billing Month *</label>
                <input
                  type="month"
                  required
                  value={billingMonth}
                  onChange={(e) => {
                    const ym = e.target.value;
                    setBillingMonth(ym);
                    if (ym && /^\d{4}-\d{2}$/.test(ym)) {
                      const [y, m] = ym.split("-").map(Number);
                      const lastDay = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
                      setDueDate(lastDay);
                    }
                  }}
                  className="form-control form-control-sm"
                  data-testid="emi-billing-month"
                />
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Due Date *</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => {
                    setDueDate(e.target.value);
                    if (e.target.value.length >= 7) setBillingMonth(e.target.value.slice(0, 7));
                  }}
                  className="form-control form-control-sm"
                  data-testid="emi-due-date"
                />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Preferred Payment Method</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="form-select form-select-sm">
                  <option value="">-- Set on Mark Paid --</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>

              <div className="col-md-8">
                <label className="form-label fw-semibold">Remarks</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional note..."
                  className="form-control form-control-sm"
                />
              </div>

              <div className="col-12 d-flex gap-2 pt-2">
                <button type="submit" disabled={saving} className="btn btn-sm btn-primary" data-testid="emi-submit-btn">
                  {saving ? "Saving..." : mode === "edit" ? "Update Installment" : "Create Installment (Approved)"}
                </button>
                <Link href="/admin/emi-installment" className="btn btn-sm btn-outline-secondary">Cancel</Link>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* DUPLICATE MONTH WARNING MODAL */}
      {dupWarning && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }} data-testid="emi-dup-warning-modal">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header bg-warning-subtle">
                <h5 className="modal-title fs-6 fw-bold">Duplicate Loan + Month Warning</h5>
                <button type="button" className="btn-close" disabled={saving} onClick={() => setDupWarning(null)} />
              </div>
              <div className="modal-body small">{dupWarning}</div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" disabled={saving} onClick={() => setDupWarning(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-warning text-dark" disabled={saving} onClick={() => submitInstallment(true)} data-testid="confirm-dup-emi-btn">
                  Create Anyway
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function EmiInstallmentForm({ mode, emiId }: { mode: "create" | "edit"; emiId?: string }) {
  return (
    <AdminShell activeKey="emi-installments">
      <Suspense fallback={<div className="p-4 text-center text-muted">Loading...</div>}>
        <EmiFormInner mode={mode} emiId={emiId} />
      </Suspense>
    </AdminShell>
  );
}
