"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface ShareholderOption {
  id: number;
  name: string;
  phone?: string | null;
}

interface BranchOption {
  id: number;
  bname: string;
}

function calcEmi(principal: number, ratePct: number, months: number, method: "flat" | "reducing"): number {
  if (!principal || principal <= 0 || !months || months <= 0) return 0;
  if (method === "reducing") {
    if (ratePct <= 0) return Math.round((principal / months) * 100) / 100;
    const r = ratePct / 100 / 12;
    const f = Math.pow(1 + r, months);
    return Math.round(((principal * r * f) / (f - 1)) * 100) / 100;
  }
  const totalInterest = principal * (ratePct / 100) * (months / 12);
  return Math.round(((principal + totalInterest) / months) * 100) / 100;
}

function deriveMaturity(loanDate: string, months: number): string {
  if (!loanDate || !months || months <= 0) return "";
  const parts = loanDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return "";
  const d = new Date(Date.UTC(parts[0], parts[1] - 1 + (months - 1) + 1, 0));
  return d.toISOString().slice(0, 10);
}

function todayIso(): string {
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export default function BankLoanForm({ mode, loanId }: { mode: "create" | "edit"; loanId?: string }) {
  const router = useRouter();
  const [shareholders, setShareholders] = useState<ShareholderOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);

  const [shareholderId, setShareholderId] = useState("");
  const [branchId, setBranchId] = useState("1");
  const [bankName, setBankName] = useState("");
  const [loanAmount, setLoanAmount] = useState("");
  const [interestRate, setInterestRate] = useState("15");
  const [interestMethod, setInterestMethod] = useState<"flat" | "reducing">("flat");
  const [loanTermMonths, setLoanTermMonths] = useState("12");
  const [loanDate, setLoanDate] = useState(todayIso());
  const [maturityDate, setMaturityDate] = useState(() => deriveMaturity(todayIso(), 12));
  const [emiAmount, setEmiAmount] = useState("");
  const [emiManualOverride, setEmiManualOverride] = useState(false);
  const [maturityManualOverride, setMaturityManualOverride] = useState(false);
  const [savingsAmount, setSavingsAmount] = useState("0");
  const [status, setStatus] = useState("active");
  const [remarks, setRemarks] = useState("");

  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    apiFetch<ShareholderOption[]>("/admin/shareholders?per_page=100", { authRole: "admin" })
      .then((r) => setShareholders(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
    apiFetch<BranchOption[]>("/admin/branches?per_page=100", { authRole: "admin" })
      .then((r) => setBranches(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (mode !== "edit" || !loanId) return;
    setLoading(true);
    apiFetch<Record<string, unknown>>(`/admin/bank-loans/${loanId}`, { authRole: "admin" })
      .then((r) => {
        const d = r.data || {};
        setShareholderId(d.shareholder_id ? String(d.shareholder_id) : "");
        setBranchId(d.branch_id ? String(d.branch_id) : "1");
        setBankName(String(d.bank_name || ""));
        setLoanAmount(String(d.loan_amount ?? ""));
        setInterestRate(String(d.interest_rate ?? "0"));
        setInterestMethod(d.interest_method === "reducing" ? "reducing" : "flat");
        setLoanTermMonths(String(d.loan_term_months ?? "12"));
        setLoanDate(d.loan_date ? String(d.loan_date).slice(0, 10) : "");
        setMaturityDate(d.maturity_date ? String(d.maturity_date).slice(0, 10) : "");
        setEmiAmount(String(d.emi_amount ?? d.installment_count ?? ""));
        setSavingsAmount(String(d.savings_amount ?? "0"));
        setStatus(String(d.status || "active"));
        setRemarks(String(d.remarks || ""));
        // On edit: NEVER auto-recalculate existing loans' EMI or maturity
        setEmiManualOverride(true);
        setMaturityManualOverride(true);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load bank loan."))
      .finally(() => setLoading(false));
  }, [mode, loanId]);

  // Auto-calculate EMI & Maturity for NEW loans only (unless manually overridden)
  const principalNum = Number(loanAmount) || 0;
  const rateNum = Number(interestRate) || 0;
  const termNum = Number(loanTermMonths) || 0;
  const calculatedEmi = calcEmi(principalNum, rateNum, termNum, interestMethod);

  useEffect(() => {
    if (mode !== "create" || emiManualOverride) return;
    if (calculatedEmi > 0) {
      setEmiAmount(String(Math.round(calculatedEmi)));
    } else {
      setEmiAmount("");
    }
  }, [mode, emiManualOverride, calculatedEmi]);

  useEffect(() => {
    if (mode !== "create" || maturityManualOverride) return;
    if (loanDate && termNum > 0) {
      setMaturityDate(deriveMaturity(loanDate, termNum));
    }
  }, [mode, maturityManualOverride, loanDate, termNum]);

  const effectiveEmi = Number(emiAmount) || 0;
  const totalPayablePreview = effectiveEmi > 0 && termNum > 0 ? effectiveEmi * termNum : 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr("");
    try {
      const payload = {
        shareholder_id: shareholderId ? Number(shareholderId) : null,
        branch_id: branchId ? Number(branchId) : 1,
        bank_name: bankName.trim(),
        loan_amount: Number(loanAmount),
        interest_rate: Number(interestRate),
        interest_method: interestMethod,
        loan_term_months: Number(loanTermMonths),
        loan_date: loanDate,
        maturity_date: maturityDate || null,
        emi_amount: Number(emiAmount) || undefined,
        savings_amount: Number(savingsAmount) || 0,
        status,
        remarks: remarks.trim() || null,
      };
      if (mode === "edit" && loanId) {
        await apiFetch(`/admin/bank-loans/${loanId}`, { method: "PUT", authRole: "admin", body: payload });
      } else {
        await apiFetch("/admin/bank-loans", { method: "POST", authRole: "admin", body: payload });
      }
      router.push("/admin/bank-loan");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save bank loan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="bank-loans">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="p14-page-title">
          <FaIcon name="bank" />
          <span>{mode === "edit" ? `Edit Bank Loan #${loanId}` : "Create Bank / NGO Loan"}</span>
        </h1>
        <Link href="/admin/bank-loan" className="btn btn-outline-secondary">
          <FaIcon name="arrow-left" />Back to Loans
        </Link>
      </div>

      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      <div className="card shadow-sm">
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4 text-muted small">Loading loan details...</div>
          ) : (
            <form onSubmit={handleSubmit} className="row g-3 small">
              <div className="col-md-4">
                <label className="form-label fw-semibold">Bank / NGO Name *</label>
                <input
                  type="text"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. Asa NGO Loan or NRBC Bank"
                  className="form-control form-control-sm"
                  data-testid="loan-bank-name"
                />
                <div className="form-text" style={{ fontSize: 11 }}>
                  Names containing &ldquo;Bank&rdquo; post paid EMIs to <strong>ব্যাংক লোন</strong>; others post to <strong>এনজিও লোন</strong>.
                </div>
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Shareholder / Guarantor</label>
                <select
                  value={shareholderId}
                  onChange={(e) => setShareholderId(e.target.value)}
                  className="form-select form-select-sm"
                  data-testid="loan-shareholder-select"
                >
                  <option value="">-- Select Shareholder --</option>
                  {shareholders.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}{s.phone ? ` (${s.phone})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Branch</label>
                <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="form-select form-select-sm">
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.bname}</option>
                  ))}
                </select>
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Principal Amount (৳) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(e.target.value)}
                  className="form-control form-control-sm"
                  data-testid="loan-amount"
                />
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Interest Rate (% p.a.) *</label>
                <input
                  type="number"
                  required
                  min="0"
                  max="200"
                  step="0.01"
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  className="form-control form-control-sm"
                  data-testid="loan-interest-rate"
                />
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Interest Method</label>
                <select
                  value={interestMethod}
                  onChange={(e) => {
                    setInterestMethod(e.target.value as "flat" | "reducing");
                    if (mode === "create") setEmiManualOverride(false);
                  }}
                  className="form-select form-select-sm"
                  data-testid="loan-interest-method"
                >
                  <option value="flat">Flat Rate</option>
                  <option value="reducing">Reducing Balance</option>
                </select>
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Tenure (Months) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  max="360"
                  value={loanTermMonths}
                  onChange={(e) => setLoanTermMonths(e.target.value)}
                  className="form-control form-control-sm"
                  data-testid="loan-term-months"
                />
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">EMI Amount (৳) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={emiAmount}
                  onChange={(e) => {
                    setEmiAmount(e.target.value);
                    setEmiManualOverride(true);
                  }}
                  className="form-control form-control-sm fw-bold"
                  data-testid="loan-emi-amount"
                />
                {mode === "create" ? (
                  <div className="form-text" style={{ fontSize: 11 }}>
                    Auto-calculated: <strong>৳{calculatedEmi.toLocaleString("en-IN")}</strong>{" "}
                    {emiManualOverride && (
                      <button type="button" className="btn btn-link btn-sm p-0 ms-1" style={{ fontSize: 11 }} onClick={() => setEmiManualOverride(false)}>
                        Reset
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="form-text text-muted" style={{ fontSize: 11 }}>
                    Existing loan EMI is preserved unless edited manually.
                  </div>
                )}
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Loan Start Date *</label>
                <input
                  type="date"
                  required
                  value={loanDate}
                  onChange={(e) => setLoanDate(e.target.value)}
                  className="form-control form-control-sm"
                  data-testid="loan-date"
                />
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Maturity Date</label>
                <input
                  type="date"
                  value={maturityDate}
                  onChange={(e) => {
                    setMaturityDate(e.target.value);
                    setMaturityManualOverride(true);
                  }}
                  className="form-control form-control-sm"
                  data-testid="loan-maturity-date"
                />
                {mode === "create" && maturityManualOverride && (
                  <button type="button" className="btn btn-link btn-sm p-0" style={{ fontSize: 11 }} onClick={() => setMaturityManualOverride(false)}>
                    Auto-derive maturity
                  </button>
                )}
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Initial Savings (৳)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={savingsAmount}
                  onChange={(e) => setSavingsAmount(e.target.value)}
                  className="form-control form-control-sm"
                />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="form-select form-select-sm">
                  <option value="active">Active</option>
                  <option value="overdue">Overdue</option>
                  <option value="settled">Settled</option>
                </select>
              </div>

              <div className="col-md-8">
                <label className="form-label fw-semibold">Remarks</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional notes about the loan..."
                  className="form-control form-control-sm"
                />
              </div>

              {totalPayablePreview > 0 && (
                <div className="col-12">
                  <div className="alert alert-light border d-flex flex-wrap gap-4 py-2 px-3 mb-0 small">
                    <span>Principal: <strong>৳{principalNum.toLocaleString("en-IN")}</strong></span>
                    <span>Monthly EMI: <strong>৳{effectiveEmi.toLocaleString("en-IN")}</strong></span>
                    <span>Total Payable ({termNum}m): <strong className="text-primary">৳{totalPayablePreview.toLocaleString("en-IN")}</strong></span>
                    <span>Total Interest: <strong>৳{Math.max(0, totalPayablePreview - principalNum).toLocaleString("en-IN")}</strong></span>
                  </div>
                </div>
              )}

              <div className="col-12 d-flex gap-2 pt-2">
                <button type="submit" disabled={saving} className="btn btn-sm btn-primary" data-testid="loan-submit-btn">
                  {saving ? "Saving..." : mode === "edit" ? "Update Bank Loan" : "Create Bank Loan"}
                </button>
                <Link href="/admin/bank-loan" className="btn btn-sm btn-outline-secondary">Cancel</Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
