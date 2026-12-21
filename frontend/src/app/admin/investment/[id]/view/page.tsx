"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface InvestmentRow {
  id: number;
  amount: number | string;
  recevedDate?: string;
  paidremark?: string;
}

interface ShareholderDetail {
  id: number;
  name: string;
  phone?: string;
  image?: string;
  investments?: InvestmentRow[];
}

function formatDate(val?: string): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function InvestmentViewSlipPage() {
  const params = useParams<{ id: string }>();
  const [target, setTarget] = useState<ShareholderDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<ShareholderDetail>(`/admin/shareholders/${params.id}`, { authRole: "admin" })
      .then((res) => setTarget(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load investment slip."));
  }, [params.id]);

  const investments = target?.investments || [];
  const totalPaid = investments.reduce((acc, i) => acc + Number(i.amount || 0), 0);

  return (
    <AdminShell activeKey="investments">
      <div className="d-sm-flex align-items-center justify-content-between mb-4 print_none d-print-none">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="user" className="me-2" />Investment
        </h1>
        <div className="d-flex gap-2">
          <Link href="/admin/investment" className="btn btn-success">
            All Investments
          </Link>
          <Link href={`/admin/investment/${params.id}/statement`} className="btn btn-info text-white">
            View Statement
          </Link>
          <button type="button" onClick={() => window.print()} className="btn btn-primary">
            Print
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {!target ? (
        <div className="tile text-center text-muted p-4">Loading...</div>
      ) : (
        <div className="tile">
          <div className="tile-body">
            <div className="row mb-3">
              <div className="col-lg-6">
                {target.image && <img width={100} src={assetUrl(target.image)} alt={target.name} />}
              </div>
              <div className="col-lg-6 text-end">
                <ul className="list-unstyled mb-0">
                  <li>
                    <b>INNOVA Computers BD</b>
                  </li>
                  <li>Masterpara, Charbata, Subarnachar, Noakhali.</li>
                  <li>+880 1844 463 963, +880 1817 682 323</li>
                  <li>innovacomputersbd@gmail.com</li>
                </ul>
              </div>
            </div>

            <h3 className="text-center border-bottom pb-2">Investment Slip</h3>

            <div className="d-flex justify-content-between my-3">
              <div>
                <div>
                  <strong>Investor ID:</strong> {target.id}
                </div>
                <div>
                  <strong>Investor Name:</strong> {target.name}
                </div>
              </div>
              <div className="text-end">
                <div>
                  <strong>Slip Make Date:</strong> {formatDate(new Date().toISOString())}
                </div>
                <div>
                  <strong>Phone:</strong> {target.phone || "-"}
                </div>
              </div>
            </div>

            <div className="table-responsive">
              <table className="table table-bordered">
                <thead>
                  <tr>
                    <th className="text-center">SL</th>
                    <th className="text-center">Description</th>
                    <th className="text-center">Investment Date</th>
                    <th className="text-center">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {investments.map((payfees, idx) => (
                    <tr key={payfees.id}>
                      <td className="text-center">{idx + 1}</td>
                      <td>{payfees.paidremark || "-"}</td>
                      <td className="text-center">{formatDate(payfees.recevedDate)}</td>
                      <td className="text-end">{Number(payfees.amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })} BDT</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th colSpan={3} className="text-end">
                      Total Investment:
                    </th>
                    <th className="text-end">{totalPaid.toLocaleString("en-US", { minimumFractionDigits: 2 })} BDT</th>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
