import type { Metadata } from "next";
import Link from "next/link";
import PageBanner from "@/components/PageBanner";
import { apiFetch, assetUrl } from "@/lib/api";
import { NOINDEX_METADATA } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...NOINDEX_METADATA,
  title: "Employee ID Verification",
};

interface EmployeePublicData {
  id: number;
  stuffid: string;
  name: string;
  designation?: string | null;
  department?: string | null;
  subject?: string | null;
  exprience?: string | null;
  contactType?: number | null;
  shift?: string | null;
  joiningdate?: string | null;
  gender?: number | null;
  bloodgroup?: number | null;
  religion?: number | null;
  link1?: string | null;
  link2?: string | null;
  link3?: string | null;
  link4?: string | null;
  image?: string | null;
  is_active?: number;
}

const BLOOD_GROUPS: Record<number, string> = {
  1: "A(+ve)",
  2: "O(+ve)",
  3: "B(+ve)",
  4: "AB(+ve)",
  5: "A(-ve)",
  6: "O(-ve)",
  7: "B(-ve)",
  8: "AB(-ve)",
};

const RELIGIONS: Record<number, string> = {
  1: "Islam",
  2: "Hindu",
  3: "Buddhist",
  4: "Christian",
};

function formatDate(d?: string | null) {
  if (!d) return "N/A";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return d;
  return parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default async function EmployeeIdVerifyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let employee: EmployeePublicData | null = null;
  let error = "";

  try {
    const res = await apiFetch<EmployeePublicData>(`/emp/${encodeURIComponent(id)}`);
    employee = res.data;
  } catch (err) {
    error = err instanceof Error ? err.message : "Employee ID not found.";
  }

  return (
    <>
      <PageBanner title="কর্মচারী আইডি যাচাই" titleEn="Employee ID Verification" />
      <div className="container py-5">
        {!employee ? (
          <div className="alert alert-warning">
            {error || "দুঃখিত! কর্মচারীর তথ্য পাওয়া যায়নি।"}
            <div className="mt-3">
              <Link href="/certificate-verify" className="btn btn-main btn-sm rounded-pill">
                আবার চেষ্টা করুন
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="text-center mb-4">
              <span className="badge bg-success fs-6 px-4 py-2 rounded-pill">
                <i className="ph-bold ph-seal-check me-2" />
                Verified Employee ID Card
              </span>
            </div>

            <div className="row gy-4">
              <div className="col-lg-4">
                <div className="card mb-4">
                  <div className="card-body text-center">
                    <img
                      src={
                        employee.image
                          ? assetUrl(employee.image)
                          : "/frontend/v2/assets/images/thumbs/user-img.png"
                      }
                      alt={employee.name}
                      className="rounded img-fluid img-thumbnail"
                      style={{ width: 150, height: 150, objectFit: "cover" }}
                    />
                    <h5 className="my-3">{employee.name}</h5>
                    <p className="p-0 text-info">
                      <b>
                        <mark>Employee ID : {employee.stuffid}</mark>
                      </b>
                    </p>
                    <div className="d-flex justify-content-center gap-2">
                      {employee.link1 && (
                        <a href={employee.link1} target="_blank" rel="noreferrer" className="btn btn-sm btn-primary">
                          FB
                        </a>
                      )}
                      {employee.link2 && (
                        <a href={employee.link2} target="_blank" rel="noreferrer" className="btn btn-sm btn-info text-white">
                          IN
                        </a>
                      )}
                      {employee.link3 && (
                        <a href={employee.link3} target="_blank" rel="noreferrer" className="btn btn-sm btn-dark">
                          GH
                        </a>
                      )}
                      {employee.link4 && (
                        <a href={employee.link4} target="_blank" rel="noreferrer" className="btn btn-sm btn-dark">
                          BE
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="card mb-4 mb-lg-0">
                  <div className="card-header bg-success">
                    <h5 className="text-white mb-0">Office Information</h5>
                  </div>
                  <div className="card-body p-0">
                    <ul className="list-group list-group-flush rounded-3">
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Designation</span>
                        <span>{employee.designation || "N/A"}</span>
                      </li>
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Department</span>
                        <span>{employee.department || "N/A"}</span>
                      </li>
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Subjects</span>
                        <span>{employee.subject || "N/A"}</span>
                      </li>
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Work Experience</span>
                        <span>{employee.exprience || "N/A"}</span>
                      </li>
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Contract Type</span>
                        <span>
                          {employee.contactType === 1
                            ? "Permanent"
                            : employee.contactType === 2
                              ? "Intern"
                              : "Contractual"}
                        </span>
                      </li>
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span className="text-info">Work Shift</span>
                        <span className="text-info">{employee.shift || "N/A"}</span>
                      </li>
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Joining Date</span>
                        <span>{formatDate(employee.joiningdate)}</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="col-lg-8">
                <div className="card mb-4">
                  <div className="card-header bg-primary">
                    <h5 className="text-white mb-0">Employee Informations</h5>
                  </div>
                  <div className="card-body">
                    <div className="row mb-3">
                      <div className="col-sm-4">Full Name :</div>
                      <div className="col-sm-8 text-muted">{employee.name}</div>
                    </div>
                    <hr />
                    <div className="row mb-3">
                      <div className="col-sm-4">Gender :</div>
                      <div className="col-sm-8 text-muted">
                        {employee.gender === 1 ? "Male" : employee.gender === 2 ? "Female" : "Others"}
                      </div>
                    </div>
                    <hr />
                    <div className="row mb-3">
                      <div className="col-sm-4">Blood Group :</div>
                      <div className="col-sm-8 text-muted">
                        {employee.bloodgroup ? BLOOD_GROUPS[employee.bloodgroup] || "N/A" : "N/A"}
                      </div>
                    </div>
                    <hr />
                    <div className="row mb-3">
                      <div className="col-sm-4">Religion :</div>
                      <div className="col-sm-8 text-muted">
                        {employee.religion ? RELIGIONS[employee.religion] || "N/A" : "N/A"}
                      </div>
                    </div>
                    <hr />
                    <div className="row">
                      <div className="col-sm-4">Employee Status :</div>
                      <div className="col-sm-8">
                        {employee.is_active === 1 ? (
                          <span className="text-success fw-bold">Active</span>
                        ) : employee.is_active === 2 ? (
                          <span className="text-info fw-bold">Postponed</span>
                        ) : (
                          <span className="text-danger fw-bold">Restricted</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
