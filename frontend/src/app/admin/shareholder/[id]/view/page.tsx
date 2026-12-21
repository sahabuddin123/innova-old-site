"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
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
  designation?: string;
  email?: string;
  phone?: string;
  address?: string;
  dob?: string | null;
  gender?: string | null;
  shareType?: string | number;
  isActive?: number | string | boolean;
  image?: string | null;
  nid?: string | null;
  nid_back?: string | null;
  bank_name?: string | null;
  bank_account_name?: string | null;
  bank_account_number?: string | null;
  bank_branch?: string | null;
  bank_routing_number?: string | null;
  nominee_name?: string | null;
  nominee_relation?: string | null;
  nominee_phone?: string | null;
  nominee_photo?: string | null;
  investments?: InvestmentRow[];
}

function formatDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function formatGender(val?: string | null): string {
  if (!val) return "-";
  const v = val.toLowerCase();
  if (v === "male") return "Male";
  if (v === "female") return "Female";
  if (v === "other") return "Other";
  return val;
}

function renderShareType(val?: string | number): string {
  const s = String(val ?? "");
  if (s === "1") return "Shareholder";
  if (s === "2") return "Investor";
  if (s === "3") return "Owner";
  return s || "-";
}

function renderStatusBadge(val?: number | string | boolean) {
  const s = val === true ? "1" : val === false ? "0" : String(val ?? "");
  if (s === "1") return <span className="badge bg-success">Active</span>;
  if (s === "2") return <span className="badge bg-info text-dark">Pending</span>;
  if (s === "3") return <span className="badge bg-warning text-dark">Postponed</span>;
  return <span className="badge bg-danger">Inactive</span>;
}

function DocumentPreviewCard({ label, path }: { label: string; path?: string | null }) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [path]);

  return (
    <div className="border rounded p-3 h-100 bg-light-subtle">
      <div className="fw-semibold small text-muted mb-2">{label}</div>
      {path && !broken ? (
        <a href={assetUrl(path)} target="_blank" rel="noreferrer" className="d-block">
          <img
            src={assetUrl(path)}
            alt={label}
            className="img-fluid rounded border bg-white"
            style={{ maxHeight: 190, width: "100%", objectFit: "contain" }}
            onError={() => setBroken(true)}
          />
          <div className="small text-primary mt-1">Open full image</div>
        </a>
      ) : path && broken ? (
        <div className="text-muted small py-4 text-center border rounded bg-white">
          <FaIcon name="image-broken" className="fs-4 d-block mb-1" size={18} />
          File unavailable on server
        </div>
      ) : (
        <div className="text-muted small py-4 text-center border rounded bg-white">
          Not uploaded
        </div>
      )}
    </div>
  );
}

export default function ShareholderViewPage() {
  const params = useParams<{ id: string }>();
  const [target, setTarget] = useState<ShareholderDetail | null>(null);
  const [error, setError] = useState("");
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [nomineePhotoBroken, setNomineePhotoBroken] = useState(false);

  useEffect(() => {
    setAvatarBroken(false);
    setNomineePhotoBroken(false);
    apiFetch<ShareholderDetail>(`/admin/shareholders/${params.id}`, { authRole: "admin" })
      .then((res) => setTarget(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load shareholder."));
  }, [params.id]);

  const investments = target?.investments || [];
  const totalPaid = investments.reduce((acc, i) => acc + Number(i.amount || 0), 0);

  return (
    <AdminShell activeKey="shareholders">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="user" className="me-2" />Shareholder / Investor Profile
        </h1>
        <div className="d-flex gap-2">
          {target && (
            <Can anyOf={["investment-view", "investment-list"]}>
              <Link href={`/admin/investment/${target.id}/statement`} className="btn btn-outline-success">
                <FaIcon name="file-text" className="me-1" />Statement
              </Link>
            </Can>
          )}
          {target && (
            <Can perm="shareholder-edit">
              <Link href={`/admin/shareholder/${target.id}/edit`} className="btn btn-primary">
                <FaIcon name="pencil-simple" className="me-1" />Edit
              </Link>
            </Can>
          )}
          <Link href="/admin/shareholder" className="btn btn-success">
            All Investors
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {!target ? (
        <div className="tile text-center text-muted p-4">Loading...</div>
      ) : (
        <div className="row">
          {/* Left Column: Avatar + Personal + Nominee */}
          <div className="col-lg-4">
            <div className="card mb-4">
              <div className="card-body text-center">
                {target.image && !avatarBroken ? (
                  <img
                    src={assetUrl(target.image)}
                    alt={target.name}
                    className="rounded-circle img-fluid img-thumbnail mb-2"
                    style={{ width: 140, height: 140, objectFit: "cover" }}
                    onError={() => setAvatarBroken(true)}
                  />
                ) : (
                  <div
                    className="rounded-circle bg-primary-subtle text-primary d-inline-flex align-items-center justify-content-center fw-bold fs-2 mb-2"
                    style={{ width: 120, height: 120 }}
                  >
                    {(target.name || "?").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <h5 className="my-2 fw-bold">{target.name}</h5>
                <div className="d-flex justify-content-center align-items-center gap-2 mb-1">
                  <span className="badge bg-info-subtle text-info border">ID: {target.id}</span>
                  <span className="badge bg-primary-subtle text-primary border">
                    {renderShareType(target.shareType)}
                  </span>
                  {renderStatusBadge(target.isActive)}
                </div>
                <div className="small text-muted mt-1">{target.designation || "-"}</div>
              </div>
            </div>

            {/* Section 1: Personal Information */}
            <div className="card mb-4">
              <div className="card-header bg-primary text-white">
                <h5 className="mb-0 fs-6">1. Personal Information</h5>
              </div>
              <ul className="list-group list-group-flush">
                <li className="list-group-item d-flex justify-content-between py-2">
                  <span className="text-muted">Designation</span>
                  <span className="fw-medium">{target.designation || "-"}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between py-2">
                  <span className="text-muted">Phone</span>
                  <span className="fw-medium">{target.phone || "-"}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between py-2">
                  <span className="text-muted">Email</span>
                  <span className="fw-medium text-break">{target.email || "-"}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between py-2">
                  <span className="text-muted">Date of Birth</span>
                  <span className="fw-medium">{formatDate(target.dob)}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between py-2">
                  <span className="text-muted">Gender</span>
                  <span className="fw-medium">{formatGender(target.gender)}</span>
                </li>
                <li className="list-group-item py-2">
                  <div className="text-muted small mb-1">Address</div>
                  <div className="fw-medium">{target.address || "-"}</div>
                </li>
              </ul>
            </div>

            {/* Section 3: Nominee Information */}
            <div className="card mb-4">
              <div className="card-header bg-info text-white">
                <h5 className="mb-0 fs-6">3. Nominee Information</h5>
              </div>
              <div className="card-body">
                {target.nominee_photo && !nomineePhotoBroken && (
                  <div className="text-center mb-3">
                    <a href={assetUrl(target.nominee_photo)} target="_blank" rel="noreferrer">
                      <img
                        src={assetUrl(target.nominee_photo)}
                        alt={target.nominee_name || "Nominee Photo"}
                        className="rounded-circle img-thumbnail"
                        style={{ width: 96, height: 96, objectFit: "cover" }}
                        onError={() => setNomineePhotoBroken(true)}
                      />
                    </a>
                  </div>
                )}
                <ul className="list-group list-group-flush">
                  <li className="list-group-item d-flex justify-content-between px-0 py-2">
                    <span className="text-muted">Nominee Name</span>
                    <span className="fw-medium">{target.nominee_name || "-"}</span>
                  </li>
                  <li className="list-group-item d-flex justify-content-between px-0 py-2">
                    <span className="text-muted">Relation</span>
                    <span className="fw-medium">{target.nominee_relation || "-"}</span>
                  </li>
                  <li className="list-group-item d-flex justify-content-between px-0 py-2">
                    <span className="text-muted">Nominee Phone</span>
                    <span className="fw-medium">{target.nominee_phone || "-"}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Right Column: Bank + Documents + Investment History */}
          <div className="col-lg-8">
            {/* Section 2: Bank Information */}
            <div className="card mb-4">
              <div className="card-header bg-success text-white">
                <h5 className="mb-0 fs-6">2. Bank Information</h5>
              </div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-md-6">
                    <div className="small text-muted">Bank Name</div>
                    <div className="fw-semibold">{target.bank_name || "-"}</div>
                  </div>
                  <div className="col-md-6">
                    <div className="small text-muted">Account Name</div>
                    <div className="fw-semibold">{target.bank_account_name || "-"}</div>
                  </div>
                  <div className="col-md-4">
                    <div className="small text-muted">Account Number</div>
                    <div className="fw-semibold">{target.bank_account_number || "-"}</div>
                  </div>
                  <div className="col-md-4">
                    <div className="small text-muted">Branch</div>
                    <div className="fw-semibold">{target.bank_branch || "-"}</div>
                  </div>
                  <div className="col-md-4">
                    <div className="small text-muted">Routing Number</div>
                    <div className="fw-semibold">{target.bank_routing_number || "-"}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 4: Documents */}
            <div className="card mb-4">
              <div className="card-header bg-secondary text-white">
                <h5 className="mb-0 fs-6">4. Documents (NID / Passport)</h5>
              </div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-md-6">
                    <DocumentPreviewCard label="NID Front / Passport" path={target.nid} />
                  </div>
                  <div className="col-md-6">
                    <DocumentPreviewCard label="NID Back" path={target.nid_back} />
                  </div>
                </div>
              </div>
            </div>

            {/* Investment Ledger */}
            <div className="card mb-4">
              <div className="card-header bg-primary text-white d-flex justify-content-between align-items-center">
                <h5 className="mb-0 fs-6">Investment Summary &amp; History</h5>
                <Can perm="investment-create">
                  <Link href={`/admin/investment/${target.id}/create`} className="btn btn-sm btn-warning text-dark fw-semibold">
                    + Make Investment
                  </Link>
                </Can>
              </div>
              <div className="card-body table-responsive">
                <table className="table table-bordered align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th className="text-center">SL</th>
                      <th>Description</th>
                      <th className="text-center">Investment Date</th>
                      <th className="text-end">Total</th>
                      <Can perm="investment-edit">
                        <th className="text-center">Action</th>
                      </Can>
                    </tr>
                  </thead>
                  <tbody>
                    {investments.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center text-muted py-3">
                          No investment records yet.
                        </td>
                      </tr>
                    ) : (
                      investments.map((payfees, idx) => (
                        <tr key={payfees.id}>
                          <td className="text-center">{idx + 1}</td>
                          <td>{payfees.paidremark || "-"}</td>
                          <td className="text-center text-nowrap">{formatDate(payfees.recevedDate)}</td>
                          <td className="text-end text-nowrap">
                            {Number(payfees.amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })} BDT
                          </td>
                          <Can perm="investment-edit">
                            <td className="text-center">
                              <Link href={`/admin/investment/${payfees.id}/edit`} className="btn btn-sm btn-warning" title="Edit Investment">
                                <FaIcon name="pencil-simple" />
                              </Link>
                            </td>
                          </Can>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="table-light">
                      <th colSpan={3} className="text-end">
                        Total Invested:
                      </th>
                      <th className="text-end text-nowrap">
                        {totalPaid.toLocaleString("en-US", { minimumFractionDigits: 2 })} BDT
                      </th>
                      <Can perm="investment-edit">
                        <th />
                      </Can>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
