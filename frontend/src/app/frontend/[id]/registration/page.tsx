import type { Metadata } from "next";
import Link from "next/link";
import PageBanner from "@/components/PageBanner";
import { apiFetch, assetUrl } from "@/lib/api";
import { NOINDEX_METADATA } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...NOINDEX_METADATA,
  title: "BTEB Registration Details",
};

const GENDER_MAP: Record<string, string> = {
  "1": "Male",
  "2": "Female",
  "3": "Others",
};

const RELIGION_MAP: Record<string, string> = {
  "1": "Islam",
  "2": "Hindu",
  "3": "Buddhist",
  "4": "Christian",
};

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

const EXAM_NAME_MAP: Record<string, string> = {
  "1": "JSC",
  "2": "JDC",
  "3": "SSC",
  "4": "Dakhil",
};

const EXAM_BOARD_MAP: Record<string, string> = {
  "1": "Barisal",
  "2": "Chittagong",
  "3": "Comilla",
  "4": "Dhaka",
  "5": "Dinajpur",
  "6": "Jessore",
  "7": "Mymensingh",
  "8": "Rajshahi",
  "9": "Sylhet",
  "10": "Madrasah",
  "11": "Technical",
  "12": "DIBS(Dhaka)",
};

function mapCode(map: Record<string, string>, val: unknown): string {
  if (val === null || val === undefined || String(val).trim() === "") return "-";
  const s = String(val).trim();
  return map[s] || s;
}

export default async function SingleRegistrationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let reg: Record<string, unknown> | null = null;

  try {
    const res = await apiFetch<Record<string, unknown>>(`/registrations/${id}`, { revalidate: 0 });
    reg = res.data;
  } catch {
    reg = null;
  }

  const student = (reg?.students_info || reg?.StudentsInfo || reg?.student) as Record<string, unknown> | undefined;
  const batch = (student?.students_batchs || student?.StudentsBatchs) as Record<string, unknown> | undefined;
  const course = (student?.students_courses || student?.StudentsCourses) as Record<string, unknown> | undefined;
  const session = (reg?.students_sessions || reg?.StudentsSessions) as Record<string, unknown> | undefined;

  const activeCode = Number(reg?.IsActive ?? 1);
  const statusLabel =
    activeCode === 1
      ? "Complete"
      : activeCode === 2
        ? "Waiting For Payments"
        : activeCode === 3
          ? "Postponed"
          : "Restricted";

  const genderLabel = mapCode(GENDER_MAP, student?.gender);
  const religionLabel = mapCode(RELIGION_MAP, student?.religion);
  const bloodLabel = mapCode(BLOOD_MAP, student?.bloodgroup);
  const nationalityLabel = String(student?.nationality || "Bangladeshi");
  const presentAddress = String(student?.present_address || "Subarnachar, Noakhali");
  const permanentAddress = String(student?.permanent_address || "Subarnachar, Noakhali");
  const examNameLabel = mapCode(EXAM_NAME_MAP, reg?.ExamName);
  const examBoardLabel = mapCode(EXAM_BOARD_MAP, reg?.ExamBoard);

  return (
    <>
      <PageBanner title="বাকাশিবো রেজিস্ট্রেশন" titleEn="BTEB Registration" breadcrumb="রেজিস্ট্রেশন" breadcrumbEn="Registration" />
      <div className="blog-page-section py-120">
        <div className="container">
          <div className="row gy-4 bg-main-25 rounded-16 p-12">
            <div className="col-lg-12">
              <div className="p-24 p-md-40">
                {reg ? (
                  <div className="row">
                    <div className="col-lg-4">
                      <div className="card mb-4">
                        <div className="card-body text-center">
                          {Boolean(student?.image) && (
                            <img
                              src={assetUrl(String(student?.image))}
                              alt={String(student?.sname || "")}
                              className="rounded-circle img-fluid img-thumbnail"
                              style={{ width: 150, height: 150, objectFit: "cover", margin: "0 auto" }}
                            />
                          )}
                          <h5 className="my-3">{String(student?.sname || reg.sname || "-")}</h5>
                          <p className="p-0 text-info">
                            <b>
                              <mark>Student ID : {String(student?.id || reg.student_id || "-")}</mark>
                            </b>
                          </p>
                        </div>
                      </div>

                      <div className="card mb-4 mb-lg-0">
                        <div className="card-header bg-success">
                          <h5 className="text-white mb-0">Registration Information</h5>
                        </div>
                        <div className="card-body p-0">
                          <ul className="list-group list-group-flush rounded-3">
                            <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                              <p className="mb-0">Batch Name</p>
                              <p className="mb-0 fw-semibold">{String(batch?.batchnum || "-")}</p>
                            </li>
                            <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                              <p className="mb-0">Course Name</p>
                              <p className="mb-0 fw-semibold text-end">{String(course?.name || "-")}</p>
                            </li>
                            <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                              <p className="mb-0">Course Duration</p>
                              <p className="mb-0">{course?.courseduration ? `${course.courseduration} Months` : "-"}</p>
                            </li>
                            <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                              <p className="mb-0">Course Modules</p>
                              <p className="mb-0">{String(course?.totalmoduls || "-")}</p>
                            </li>
                            <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                              <p className="mb-0">Registration Session</p>
                              <p className="mb-0 fw-semibold">{String(session?.sessionName || "-")}</p>
                            </li>
                            <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                              <p className="mb-0">Registration Date</p>
                              <p className="mb-0">{String(reg.regDate || "-")}</p>
                            </li>
                            <li className="list-group-item d-flex justify-content-between align-items-center py-2">
                              <p className="mb-0 text-info">Registration Status</p>
                              <p className="mb-0 text-success fw-bold">{statusLabel}</p>
                            </li>
                          </ul>
                        </div>
                      </div>
                    </div>

                    <div className="col-lg-8">
                      {/* Student Information (Public privacy-masked: DOB, mobile, email omitted) */}
                      <div className="card mb-4">
                        <div className="card-header bg-primary">
                          <h5 className="text-white mb-0">Student Information</h5>
                        </div>
                        <div className="card-body">
                          <div className="row mb-2">
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Full Name :</p></div>
                            <div className="col-sm-9"><p className="text-muted mb-0">{String(student?.sname || "-")}</p></div>
                          </div>
                          <hr />
                          <div className="row mb-2">
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Gender :</p></div>
                            <div className="col-sm-3"><p className="text-muted mb-0">{genderLabel}</p></div>
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Religion :</p></div>
                            <div className="col-sm-3"><p className="text-muted mb-0">{religionLabel}</p></div>
                          </div>
                          <hr />
                          <div className="row mb-2">
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Blood Group :</p></div>
                            <div className="col-sm-3"><p className="text-muted mb-0">{bloodLabel}</p></div>
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Nationality :</p></div>
                            <div className="col-sm-3"><p className="text-muted mb-0">{nationalityLabel}</p></div>
                          </div>
                          <hr />
                          <div className="row mb-2">
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Present Address :</p></div>
                            <div className="col-sm-9"><p className="text-muted mb-0">{presentAddress}</p></div>
                          </div>
                          <hr />
                          <div className="row">
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Permanent Address :</p></div>
                            <div className="col-sm-9"><p className="text-muted mb-0">{permanentAddress}</p></div>
                          </div>
                        </div>
                      </div>

                      {/* Education Qualification (Public privacy-masked: Roll, Reg No, GPA hidden) */}
                      <div className="card mb-4">
                        <div className="card-header bg-primary">
                          <h5 className="text-white mb-0">Education Qualification</h5>
                        </div>
                        <div className="card-body">
                          <div className="row mb-2">
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Board Exam Name :</p></div>
                            <div className="col-sm-3"><p className="text-primary fw-bold mb-0">{examNameLabel}</p></div>
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Board Name :</p></div>
                            <div className="col-sm-3"><p className="text-primary fw-bold mb-0">{examBoardLabel}</p></div>
                          </div>
                          <hr />
                          <div className="row">
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Board Exam Session :</p></div>
                            <div className="col-sm-3"><p className="text-info fw-bold mb-0">{String(reg.ExamSession || "-")}</p></div>
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Passing Year :</p></div>
                            <div className="col-sm-3"><p className="text-info fw-bold mb-0">{String(reg.PassYear || "-")}</p></div>
                          </div>
                        </div>
                      </div>

                      {/* Guardian Information (Public privacy-masked: mobile & occupation hidden) */}
                      <div className="card">
                        <div className="card-header bg-primary">
                          <h5 className="text-white mb-0">Guardian Information</h5>
                        </div>
                        <div className="card-body">
                          <div className="row mb-2">
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Father&apos;s Name :</p></div>
                            <div className="col-sm-3"><p className="text-muted mb-0">{String(student?.f_name || "-")}</p></div>
                            <div className="col-sm-3 fw-semibold"><p className="mb-0">Mother&apos;s Name :</p></div>
                            <div className="col-sm-3"><p className="text-muted mb-0">{String(student?.m_name || "-")}</p></div>
                          </div>
                          {Boolean(student?.g_name) && (
                            <>
                              <hr />
                              <div className="row">
                                <div className="col-sm-3 fw-semibold"><p className="mb-0">Guardian&apos;s Name :</p></div>
                                <div className="col-sm-3"><p className="text-muted mb-0">{String(student?.g_name)}</p></div>
                                <div className="col-sm-3 fw-semibold"><p className="mb-0">Relation :</p></div>
                                <div className="col-sm-3"><p className="text-muted mb-0">{String(student?.rel_g || "-")}</p></div>
                              </div>
                            </>
                          )}
                          <div className="mt-3 pt-2 border-top small text-muted">
                            <i className="ph ph-shield-check me-1 text-success"></i>
                            Sensitive personal records (date of birth, phone, email, exam roll/registration number, and GPA) are masked on public pages for student privacy.
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-40">
                    <p className="text-neutral-500">রেজিস্ট্রেশন তথ্য পাওয়া যায়নি।</p>
                    <Link href="/courses" className="btn btn-main rounded-pill mt-16">
                      সকল কোর্স দেখুন
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
