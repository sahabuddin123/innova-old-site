import type { Metadata } from "next";
import Link from "next/link";
import PageBanner from "@/components/PageBanner";
import { apiFetch, assetUrl } from "@/lib/api";
import { NOINDEX_METADATA } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...NOINDEX_METADATA,
  title: "Student ID Verification",
};

interface StudentPublicData {
  id: number;
  sname: string;
  image?: string | null;
  is_active?: number;
  admission_date?: string | null;
  gender?: number | null;
  bloodgroup?: number | null;
  religion?: number | null;
  batch?: {
    batchnum?: string;
    startdate?: string;
  } | null;
  course?: {
    name?: string;
    courseduration?: string | number;
    totalmoduls?: string | number;
    totalproject?: string | number;
  } | null;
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

const STATUS_MAP: Record<number, { label: string; cls: string }> = {
  1: { label: "Regular", cls: "text-success" },
  2: { label: "Irregular", cls: "text-warning" },
  3: { label: "Complete", cls: "text-primary" },
  4: { label: "Restricted", cls: "text-danger" },
  5: { label: "Postponed", cls: "text-info" },
};

function formatDate(d?: string | null) {
  if (!d) return "N/A";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return d;
  return parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default async function StudentIdVerifyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let student: StudentPublicData | null = null;
  let error = "";

  try {
    const res = await apiFetch<StudentPublicData>(`/std/${encodeURIComponent(id)}`);
    student = res.data;
  } catch (err) {
    error = err instanceof Error ? err.message : "Student ID not found.";
  }

  const st = student?.is_active ? STATUS_MAP[student.is_active] : undefined;

  return (
    <>
      <PageBanner title="শিক্ষার্থী আইডি যাচাই" titleEn="Student ID Verification" />
      <div className="container py-5">
        {!student ? (
          <div className="alert alert-warning">
            {error || "দুঃখিত! শিক্ষার্থীর তথ্য পাওয়া যায়নি।"}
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
                Verified Student ID Card
              </span>
            </div>

            <div className="row gy-4">
              <div className="col-lg-4">
                <div className="card mb-4">
                  <div className="card-body text-center">
                    <img
                      src={
                        student.image
                          ? assetUrl(student.image)
                          : "/frontend/v2/assets/images/thumbs/user-img.png"
                      }
                      alt={student.sname}
                      className="rounded img-fluid img-thumbnail"
                      style={{ width: 150, height: 150, objectFit: "cover" }}
                    />
                    <h5 className="my-3">{student.sname}</h5>
                    <p className="p-0 text-info">
                      <b>
                        <mark>Student ID : {student.id}</mark>
                      </b>
                    </p>
                  </div>
                </div>

                <div className="card mb-4 mb-lg-0">
                  <div className="card-header bg-primary">
                    <h5 className="text-white mb-0">Academic Information</h5>
                  </div>
                  <div className="card-body p-0">
                    <ul className="list-group list-group-flush rounded-3">
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Batch Name</span>
                        <span>{student.batch?.batchnum || "N/A"}</span>
                      </li>
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Course Name</span>
                        <span>{student.course?.name || "N/A"}</span>
                      </li>
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Course Duration</span>
                        <span>
                          {student.course?.courseduration ? `${student.course.courseduration} Months` : "N/A"}
                        </span>
                      </li>
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Course Modules</span>
                        <span>{student.course?.totalmoduls || "N/A"}</span>
                      </li>
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Total Projects</span>
                        <span>{student.course?.totalproject || "N/A"}</span>
                      </li>
                      <li className="list-group-item d-flex justify-content-between py-2">
                        <span>Batch Start Date</span>
                        <span>{formatDate(student.batch?.startdate)}</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="col-lg-8">
                <div className="card mb-4">
                  <div className="card-header bg-primary">
                    <h5 className="text-white mb-0">Students Informations</h5>
                  </div>
                  <div className="card-body">
                    <div className="row mb-3">
                      <div className="col-sm-4">Full Name :</div>
                      <div className="col-sm-8 text-muted">{student.sname}</div>
                    </div>
                    <hr />
                    <div className="row mb-3">
                      <div className="col-sm-4">Gender :</div>
                      <div className="col-sm-8 text-muted">
                        {student.gender === 1 ? "Male" : student.gender === 2 ? "Female" : "Others"}
                      </div>
                    </div>
                    <hr />
                    <div className="row mb-3">
                      <div className="col-sm-4">Blood Group :</div>
                      <div className="col-sm-8 text-muted">
                        {student.bloodgroup ? BLOOD_GROUPS[student.bloodgroup] || "N/A" : "N/A"}
                      </div>
                    </div>
                    <hr />
                    <div className="row mb-3">
                      <div className="col-sm-4">Religion :</div>
                      <div className="col-sm-8 text-muted">
                        {student.religion ? RELIGIONS[student.religion] || "N/A" : "N/A"}
                      </div>
                    </div>
                    <hr />
                    <div className="row mb-3">
                      <div className="col-sm-4">Student Status :</div>
                      <div className="col-sm-8">
                        <span className={`fw-bold ${st?.cls || "text-muted"}`}>
                          {st?.label || "N/A"}
                        </span>
                      </div>
                    </div>
                    <hr />
                    <div className="row">
                      <div className="col-sm-4">Admission Date :</div>
                      <div className="col-sm-8 text-muted">{formatDate(student.admission_date)}</div>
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
