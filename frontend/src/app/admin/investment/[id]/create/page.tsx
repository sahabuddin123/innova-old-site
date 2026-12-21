"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface ShareholderInfo {
  id: number;
  name: string;
}

export default function InvestmentCreatePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [shareHolder, setShareHolder] = useState<ShareholderInfo | null>(null);
  const [amount, setAmount] = useState("");
  const [recevedBy, setRecevedBy] = useState("");
  const [recevedDate, setRecevedDate] = useState(new Date().toISOString().slice(0, 10));
  const [paidremark, setPaidremark] = useState("");
  const [isActive, setIsActive] = useState("1");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<ShareholderInfo>(`/admin/shareholders/${params.id}`, { authRole: "admin" })
      .then((res) => setShareHolder(res.data))
      .catch(() => {});
  }, [params.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("shareholder_id", params.id);
      fd.append("amount", amount);
      fd.append("recevedBy", recevedBy);
      fd.append("recevedDate", recevedDate);
      fd.append("paidremark", paidremark);
      fd.append("isActive", isActive);
      if (imageFile) fd.append("image", imageFile);

      await apiFetch("/admin/investments", { method: "POST", body: fd, authRole: "admin" });
      router.push("/admin/investment");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save investment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="investments">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="money" className="me-2" />Create New Investment
        </h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-8 mx-auto">
          <div className="tile">
            <h3 className="tile-title">Make New Investment for {shareHolder?.name || `#${params.id}`}</h3>
            <form onSubmit={handleSubmit}>
              <div className="tile-body">
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Investment Amount <span className="text-danger">*</span>
                  </label>
                  <input type="number" className="form-control" value={amount} onChange={(e) => setAmount(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Received By <span className="text-danger">*</span>
                  </label>
                  <input type="text" className="form-control" value={recevedBy} onChange={(e) => setRecevedBy(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Received Date <span className="text-danger">*</span>
                  </label>
                  <input type="date" className="form-control" value={recevedDate} onChange={(e) => setRecevedDate(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Remarks <span className="text-danger">*</span>
                  </label>
                  <input type="text" className="form-control" value={paidremark} onChange={(e) => setPaidremark(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Supporting Documents</label>
                  <input type="file" accept="image/*" className="form-control" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Status <span className="text-danger">*</span>
                  </label>
                  <select className="form-select" value={isActive} onChange={(e) => setIsActive(e.target.value)} required>
                    <option value="">--Select--</option>
                    <option value="0">Waiting for approval</option>
                    <option value="1">Approved</option>
                    <option value="2">Pending</option>
                    <option value="3">Postponed</option>
                  </select>
                </div>
              </div>
              <div className="tile-footer">
                <button className="btn btn-primary me-3" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Investment"}
                </button>
                <Link className="btn btn-secondary" href="/admin/shareholder">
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
