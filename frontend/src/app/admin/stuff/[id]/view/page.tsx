"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface StaffDetail {
  id: number;
  stuffid?: string | null;
  name: string;
  fname?: string | null;
  mname?: string | null;
  gender?: string | number | null;
  dob?: string | null;
  bloodgroup?: string | number | null;
  religion?: string | number | null;
  maritalStatus?: string | number | null;
  phone?: string | null;
  email?: string | null;
  nid?: string | null;
  education?: string | null;
  subject?: string | null;
  designation?: string | null;
  department?: string | null;
  salary?: number | string | null;
  contactType?: string | null;
  shift?: string | null;
  exprience?: string | null;
  address?: string | null;
  image?: string | null;
  joiningdate?: string | null;
  bio?: string | null;
  IsActive?: number | boolean | null;
  isTeacher?: number | boolean | null;
}

const BLOOD_MAP: Record<string, string> = {
  "1": "A(+ve)",
  "2": "O(+ve)",
  "3": "B(+ve)",
  "4": "AB(+ve)",
  "5": "A(-ve)",
  "6": "O(-ve)",
  "7": "B(-ve)",
  "8": "AB(-ve)",
};

function formatDate(val?: string | null): string {
  if (!val || val === "0000-00-00") return "-";
  const m = String(val).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (!Number.isNaN(d.getTime())) {
      return `${String(d.getDate()).padStart(2, "0")}-${months[d.getMonth()]}-${d.getFullYear()}`;
    }
  }
  return String(val);
}

function getInitials(name?: string | null): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function StaffViewPage() {
  const params = useParams<{ id: string }>();
  const [staff, setStaff] = useState<StaffDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [photoBroken, setPhotoBroken] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError("");
    apiFetch<StaffDetail>(`/admin/staff/${params.id}`, { authRole: "admin" })
      .then((res) => {
        setStaff(res.data || null);
        setPhotoBroken(false);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load staff profile."))
      .finally(() => setLoading(false));
  }, [params.id]);

  const bloodLabel = staff?.bloodgroup ? BLOOD_MAP[String(staff.bloodgroup)] || String(staff.bloodgroup) : "-";
  const isActive = staff?.IsActive === 1 || staff?.IsActive === true || String(staff?.IsActive ?? "") === "1";

  return (
    <AdminShell activeKey="staff">
      <div className="d-sm-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="user-gear" className="me-2" />
          Staff Profile {staff?.name ? `• ${staff.name}` : `#${params.id}`}
        </h1>
        <div className="d-flex flex-wrap gap-2">
          <Can anyOf={["stuff-view", "stuff-list"]}>
            <Link href={`/admin/stuffidcard/${params.id}`} className="btn btn-primary btn-sm">
              <FaIcon name="identification-badge" className="me-1" />ID Card
            </Link>
            <Link href={`/admin/stuff/${params.id}/certificate`} className="btn btn-info text-white btn-sm">
              <FaIcon name="medal" className="me-1" />Staff Certificate
            </Link>
          </Can>
          <Can perm="stuff-edit">
            <Link href={`/admin/stuff/${params.id}/edit`} className="btn btn-warning text-dark btn-sm">
              <FaIcon name="pencil-simple" className="me-1" />Edit
            </Link>
          </Can>
          <Can perm="stuff-list">
            <Link href="/admin/stuff" className="btn btn-secondary btn-sm">
              All Staff
            </Link>
          </Can>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="tile p-4 text-center text-muted">Loading staff profile...</div>
      ) : !staff ? (
        <div className="tile p-4 text-center text-muted">Staff record not found.</div>
      ) : (
        <div className="row g-4">
          <div className="col-lg-4">
            <div className="card shadow-sm mb-4">
              <div className="card-body text-center">
                {staff.image && !photoBroken ? (
                  <img
                    src={assetUrl(staff.image)}
                    alt={staff.name}
                    className="rounded-circle img-thumbnail"
                    style={{ width: 136, height: 136, objectFit: "cover" }}
                    onError={() => setPhotoBroken(true)}
                  />
                ) : (
                  <div
                    className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold bg-primary bg-opacity-10 text-primary border"
                    style={{ width: 136, height: 136, fontSize: 38 }}
                  >
                    {getInitials(staff.name)}
                  </div>
                )}
                <h5 className="mt-3 mb-1 fw-bold">{staff.name}</h5>
                <div className="text-muted small text-uppercase fw-semibold mb-2">
                  {staff.designation || "Staff"}
                </div>
                <div className="d-flex justify-content-center flex-wrap gap-2 mb-2">
                  <span className="badge bg-primary">{staff.stuffid || `ICBDEP-${staff.id}`}</span>
                  <span className={`badge ${isActive ? "bg-success" : "bg-secondary"}`}>
                    {isActive ? "Active" : "Inactive"}
                  </span>
                  {Boolean(staff.isTeacher) && <span className="badge bg-info text-dark">Instructor</span>}
                </div>
                {staff.department && <div className="small text-muted">Department: {staff.department}</div>}
              </div>
            </div>

            <Can anyOf={["stuff-view", "stuff-list"]}>
              <div className="card shadow-sm">
                <div className="card-header bg-light fw-semibold small">
                  <FaIcon name="files" className="me-1" />Generate Documents
                </div>
                <div className="card-body d-grid gap-2">
                  <Link href={`/admin/stuffidcard/${staff.id}`} className="btn btn-outline-primary btn-sm">
                    <FaIcon name="identification-badge" className="me-1" />Generate / Download Staff ID Card
                  </Link>
                  <Link href={`/admin/stuff/${staff.id}/certificate`} className="btn btn-outline-info btn-sm">
                    <FaIcon name="medal" className="me-1" />Generate / Print Staff Certificate
                  </Link>
                  <Can perm="template-list">
                    <Link href="/admin/templates" className="btn btn-outline-secondary btn-sm">
                      <FaIcon name="sliders-horizontal" className="me-1" />Manage Templates
                    </Link>
                  </Can>
                </div>
              </div>
            </Can>
          </div>

          <div className="col-lg-8">
            <div className="card shadow-sm mb-4">
              <div className="card-header bg-primary py-2">
                <h6 className="mb-0 fw-bold text-white">
                  <FaIcon name="briefcase" className="me-1" />Employment Information
                </h6>
              </div>
              <div className="card-body small">
                <div className="row g-2">
                  <div className="col-sm-4 fw-semibold text-muted">Employee ID</div>
                  <div className="col-sm-8">{staff.stuffid || `ICBDEP-${staff.id}`}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-4 fw-semibold text-muted">Designation</div>
                  <div className="col-sm-8">{staff.designation || "-"}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-4 fw-semibold text-muted">Department</div>
                  <div className="col-sm-8">{staff.department || "-"}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-4 fw-semibold text-muted">Joining Date</div>
                  <div className="col-sm-8">{formatDate(staff.joiningdate)}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-4 fw-semibold text-muted">Shift / Contract</div>
                  <div className="col-sm-8">
                    {[staff.shift, staff.contactType].filter(Boolean).join(" • ") || "-"}
                  </div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-4 fw-semibold text-muted">Salary</div>
                  <div className="col-sm-8">
                    {staff.salary !== null && staff.salary !== undefined && staff.salary !== ""
                      ? `${Number(staff.salary).toLocaleString("en-US", { minimumFractionDigits: 2 })} BDT`
                      : "-"}
                  </div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-4 fw-semibold text-muted">Experience</div>
                  <div className="col-sm-8">{staff.exprience || "-"}</div>
                </div>
              </div>
            </div>

            <div className="card shadow-sm">
              <div className="card-header bg-dark py-2">
                <h6 className="mb-0 fw-bold text-white">
                  <FaIcon name="identification-card" className="me-1" />Personal &amp; Contact Details
                </h6>
              </div>
              <div className="card-body small">
                <div className="row g-2">
                  <div className="col-sm-3 fw-semibold text-muted">Phone</div>
                  <div className="col-sm-3">{staff.phone || "-"}</div>
                  <div className="col-sm-3 fw-semibold text-muted">Email</div>
                  <div className="col-sm-3">{staff.email || "-"}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-3 fw-semibold text-muted">Father&apos;s Name</div>
                  <div className="col-sm-3">{staff.fname || "-"}</div>
                  <div className="col-sm-3 fw-semibold text-muted">Mother&apos;s Name</div>
                  <div className="col-sm-3">{staff.mname || "-"}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-3 fw-semibold text-muted">Date of Birth</div>
                  <div className="col-sm-3">{formatDate(staff.dob)}</div>
                  <div className="col-sm-3 fw-semibold text-muted">Blood Group</div>
                  <div className="col-sm-3">{bloodLabel}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-3 fw-semibold text-muted">NID</div>
                  <div className="col-sm-3">{staff.nid || "-"}</div>
                  <div className="col-sm-3 fw-semibold text-muted">Education</div>
                  <div className="col-sm-3">{staff.education || "-"}</div>
                  <div className="col-12"><hr className="my-1" /></div>
                  <div className="col-sm-3 fw-semibold text-muted">Address</div>
                  <div className="col-sm-9">{staff.address || "-"}</div>
                  {staff.bio && (
                    <>
                      <div className="col-12"><hr className="my-1" /></div>
                      <div className="col-sm-3 fw-semibold text-muted">Bio</div>
                      <div className="col-sm-9">{staff.bio}</div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
