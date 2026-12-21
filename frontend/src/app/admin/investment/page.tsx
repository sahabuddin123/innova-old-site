"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface InvestmentRow {
  id: number;
  shareholder_id: number;
  amount: number | string;
  recevedDate?: string;
  paiddate?: string;
  image?: string;
  isActive?: number | string | boolean;
  share_holder_info?: { id: number; name: string } | Array<{ id: number; name: string }> | null;
  ShareHolderInfo?: { id: number; name: string } | Array<{ id: number; name: string }> | null;
}

function formatDate(val?: string): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
}

export default function InvestmentIndexPage() {
  const [rows, setRows] = useState<InvestmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<InvestmentRow[]>("/admin/investments?per_page=100", { authRole: "admin" })
      .then((res) => setRows(Array.isArray(res.data) ? res.data : []))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load investments."))
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(id: number) {
    if (!confirm("Are you sure you want to delete this investment?")) return;
    try {
      await apiFetch(`/admin/investments/${id}`, { method: "DELETE", authRole: "admin" });
      setMessage("Investment deleted successfully.");
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  function renderStatus(val?: number | string | boolean) {
    const s = val === true ? "1" : val === false ? "0" : String(val ?? "0");
    if (s === "1") return <b className="text-success">Approved</b>;
    if (s === "2") return <b className="text-info">Pending</b>;
    if (s === "3") return <b className="text-primary">Postponed</b>;
    return <b className="text-danger">Waiting for approval</b>;
  }

  return (
    <AdminShell activeKey="investments">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="users" className="me-2" />Investment
        </h1>
        <Can perm="shareholder-list">
          <Link href="/admin/shareholder" className="btn btn-primary">
            All Investor
          </Link>
        </Can>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-12">
          <div className="tile">
            <div className="tile-body table-responsive">
              {loading ? (
                <div className="p-4 text-center text-muted">Loading...</div>
              ) : (
                <table className="table table-bordered text-center align-middle">
                  <thead>
                    <tr>
                      <th>Tnx ID</th>
                      <th>Documents</th>
                      <th>Investor Name</th>
                      <th>Pay Amount</th>
                      <th>Pay Date</th>
                      <th>Status</th>
                      <th style={{ minWidth: "130px" }} className="text-center text-danger">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((fees) => {
                      const rawSh = fees.share_holder_info || fees.ShareHolderInfo;
                      const sh = Array.isArray(rawSh) ? rawSh[0] : rawSh;
                      return (
                        <tr key={fees.id}>
                          <td style={{ width: "7%" }}>{fees.id}</td>
                          <td>
                            {fees.image ? (
                              <img src={assetUrl(fees.image)} alt="Document" height={35} />
                            ) : (
                              <span className="text-muted small">Documents Not Added</span>
                            )}
                          </td>
                          <td>{sh?.name || `#${fees.shareholder_id}`}</td>
                          <td>{Number(fees.amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
                          <td>{formatDate(fees.recevedDate || fees.paiddate)}</td>
                          <td>{renderStatus(fees.isActive)}</td>
                          <td className="text-center">
                            <div className="btn-group" role="group">
                              <Can perm="investment-edit">
                                <Link href={`/admin/investment/${fees.id}/edit`} className="btn btn-sm btn-warning" title="Edit">
                                  <FaIcon name="pencil-simple" />
                                </Link>
                              </Can>
                              <Can anyOf={["investment-view", "investment-list"]}>
                                <Link href={`/admin/investment/${fees.id}/detail`} className="btn btn-sm btn-info text-white" title="Detail">
                                  <FaIcon name="eye" />
                                </Link>
                              </Can>
                              <Can perm="investment-delete">
                                <button type="button" onClick={() => handleDelete(fees.id)} className="btn btn-sm btn-danger" title="Delete">
                                  <FaIcon name="trash" />
                                </button>
                              </Can>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
