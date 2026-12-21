"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";

interface ShareholderOption {
  id: number;
  name: string;
}

export default function InvestmentWithdrawCreatePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [shareholders, setShareholders] = useState<ShareholderOption[]>([]);
  const [shareholderId, setShareholderId] = useState(params.id && params.id !== "0" ? params.id : "");
  const [amount, setAmount] = useState("");
  const [withdrawDate, setWithdrawDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [branchName, setBranchName] = useState("");
  const [payBy, setPayBy] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [remarks, setRemarks] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<ShareholderOption[]>("/admin/shareholders?per_page=100", { authRole: "admin" })
      .then((res) => setShareholders(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("shareholder_id", shareholderId);
      fd.append("amount", amount);
      if (withdrawDate) fd.append("withdraw_date", withdrawDate);
      if (method) fd.append("method", method);
      if (receiverName) fd.append("receiver_name", receiverName);
      if (branchName) fd.append("branch_name", branchName);
      if (payBy) fd.append("pay_by", payBy);
      if (accountNumber) fd.append("account_number", accountNumber);
      if (remarks) fd.append("remarks", remarks);
      if (attachment) fd.append("attachment", attachment);

      await apiFetch("/admin/investment-withdraws", { method: "POST", body: fd, authRole: "admin" });
      router.push("/admin/investment-withdraw");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create investment withdraw.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="investment-withdraws">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">New Investment Withdraw</h1>
        <Link href="/admin/investment-withdraw" className="btn btn-secondary">
          Back
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tile">
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold">Shareholder</label>
            <select className="form-select" value={shareholderId} onChange={(e) => setShareholderId(e.target.value)} required>
              <option value="">Select shareholder</option>
              {shareholders.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="mb-3">
            <label className="form-label fw-semibold">Amount</label>
            <input type="number" step="0.01" className="form-control" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div className="mb-3">
            <label className="form-label fw-semibold">Withdraw Date</label>
            <input type="date" className="form-control" value={withdrawDate} onChange={(e) => setWithdrawDate(e.target.value)} />
          </div>
          <div className="mb-3">
            <label className="form-label fw-semibold">Payer Name</label>
            <input type="text" className="form-control" value={method} onChange={(e) => setMethod(e.target.value)} />
          </div>
          <div className="mb-3">
            <label className="form-label fw-semibold">Receiver Name</label>
            <input type="text" className="form-control" placeholder="Name of person receiving payment" value={receiverName} onChange={(e) => setReceiverName(e.target.value)} />
          </div>
          <div className="mb-3">
            <label className="form-label fw-semibold">Branch Name</label>
            <input type="text" className="form-control" placeholder="Branch name (optional)" value={branchName} onChange={(e) => setBranchName(e.target.value)} />
          </div>
          <div className="mb-3">
            <label className="form-label fw-semibold">Payment Method</label>
            <select className="form-select" value={payBy} onChange={(e) => setPayBy(e.target.value)}>
              <option value="">Select</option>
              <option value="bank">Bank Transfer</option>
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
              <option value="cash">Cash</option>
            </select>
          </div>
          <div className="mb-3">
            <label className="form-label fw-semibold">Attachment (optional)</label>
            <input type="file" accept="image/*" className="form-control" onChange={(e) => setAttachment(e.target.files?.[0] || null)} />
          </div>
          <div className="mb-3">
            <label className="form-label fw-semibold">Account Number</label>
            <input type="text" className="form-control" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} />
          </div>
          <div className="mb-3">
            <label className="form-label fw-semibold">Remarks</label>
            <textarea rows={3} className="form-control" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>
          <div className="text-end">
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
