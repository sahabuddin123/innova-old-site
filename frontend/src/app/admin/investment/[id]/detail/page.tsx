"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";

interface InvestmentDetail {
  id: number;
  shareholder_id: number;
  amount: number | string;
  recevedBy?: string;
  recevedDate?: string;
  paidremark?: string;
  image?: string;
  isActive?: number | string | boolean;
  created_at?: string;
  updated_at?: string;
  share_holder_info?: { id: number; name: string } | Array<{ id: number; name: string }> | null;
  ShareHolderInfo?: { id: number; name: string } | Array<{ id: number; name: string }> | null;
}

export default function InvestmentDetailPage() {
  const params = useParams<{ id: string }>();
  const [inv, setInv] = useState<InvestmentDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<InvestmentDetail>(`/admin/investments/${params.id}`, { authRole: "admin" })
      .then((res) => setInv(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load investment detail."));
  }, [params.id]);

  const rawSh = inv?.share_holder_info || inv?.ShareHolderInfo;
  const sh = Array.isArray(rawSh) ? rawSh[0] : rawSh;

  return (
    <AdminShell activeKey="investments">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0">Investment Detail</h1>
        {inv && (
          <div className="d-flex gap-2">
            <Link href={`/admin/investment/${inv.shareholder_id}/statement`} className="btn btn-info text-white">
              View Statement
            </Link>
            <Link href={`/admin/investment/${inv.shareholder_id}/view`} className="btn btn-secondary">
              Back to Shareholder
            </Link>
          </div>
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {!inv ? (
        <div className="tile text-center text-muted p-4">Loading...</div>
      ) : (
        <>
          <div className="card">
            <div className="card-body">
              <div className="row">
                <div className="col-md-6">
                  <h5 className="card-title">Investment Information</h5>
                  <table className="table table-sm table-bordered">
                    <tbody>
                      <tr>
                        <th>Investment ID:</th>
                        <td>{inv.id}</td>
                      </tr>
                      <tr>
                        <th>Shareholder:</th>
                        <td>
                          <strong>{sh?.name || `#${inv.shareholder_id}`}</strong>
                        </td>
                      </tr>
                      <tr>
                        <th>Amount:</th>
                        <td>
                          <strong>{Number(inv.amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })} BDT</strong>
                        </td>
                      </tr>
                      <tr>
                        <th>Investment Date:</th>
                        <td>{inv.recevedDate || "-"}</td>
                      </tr>
                      <tr>
                        <th>Received By:</th>
                        <td>{inv.recevedBy || "N/A"}</td>
                      </tr>
                      <tr>
                        <th>Remarks:</th>
                        <td>{inv.paidremark || "-"}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="col-md-6">
                  <h5 className="card-title">Investment Image</h5>
                  {inv.image ? (
                    <img src={assetUrl(inv.image)} alt="Investment" style={{ maxHeight: "300px", maxWidth: "100%", objectFit: "cover" }} />
                  ) : (
                    <div className="alert alert-info">No image attached</div>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <Link href={`/admin/investment/${inv.id}/edit`} className="btn btn-warning text-dark">
              Edit
            </Link>
            <Link href={`/admin/investment/${inv.shareholder_id}/view`} className="btn btn-secondary">
              Back
            </Link>
          </div>
        </>
      )}
    </AdminShell>
  );
}
