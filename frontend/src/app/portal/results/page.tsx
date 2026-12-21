"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePortalAuth } from "@/components/PortalShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch } from "@/lib/api";

interface ResultsPayload {
  exam_results?: Array<{
    id: number;
    exam_id: number;
    exam_title: string;
    exam_date: string;
    course_name: string;
    batch_name: string;
    marks_obtained: number | null;
    total_marks: number;
    pass_marks: number;
    percentage: number | null;
    passed: boolean | null;
    grade: string;
    remarks?: string | null;
  }>;
  icbd_results: Array<{
    id: number;
    certificate_no: string;
    course_name: string;
    batch_name: string;
    result: string;
    theory_hours: number;
    practical_hours: number;
    intern_hours: number;
    issue_date?: string | null;
    delivery_status: string;
  }>;
  bteb_results: Array<{
    id: number;
    certificate_no: string;
    reg_no: string;
    session_name: string;
    result: string;
    publish_date?: string | null;
    delivery_date?: string | null;
  }>;
  nsda_results?: Array<{
    id: number;
    course_name: string;
    level?: string | null;
    batch_name: string;
    registration_status: string;
    assessment_result: string;
    assessor_name: string;
    assessment_date?: string | null;
    certificate_no?: string | null;
    delivery_status: string;
  }>;
  academic_records: Array<{
    id: number;
    session_name: string;
    exam_name: string;
    exam_board: string;
    exam_session: string;
    pass_year: string;
    gpa: string;
  }>;
}

export default function StudentResultsPage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [data, setData] = useState<ResultsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authData.student) {
      setLoading(false);
      return;
    }
    apiFetch<ResultsPayload>("/user/results", { authRole: "user" })
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [authData.student]);

  if (loading) {
    return (
      <div className="portal-card p-24">
        <div className="portal-skeleton mb-14" style={{ height: 24, width: "35%" }} />
        <div className="portal-skeleton" style={{ height: 180, width: "100%" }} />
      </div>
    );
  }

  const examResults = data?.exam_results || [];
  const icbd = data?.icbd_results || [];
  const bteb = data?.bteb_results || [];
  const nsda = data?.nsda_results || [];
  const academic = data?.academic_records || [];

  return (
    <div className="d-flex flex-column gap-20">
      <div className="portal-card-lavender p-24 d-flex flex-wrap justify-content-between align-items-center gap-12">
        <div>
          <h5 className="fw-bold mb-2 portal-heading">
            {locale === "en" ? "Results & Certifications" : "ফলাফল ও সনদপত্র"}
          </h5>
          <small className="text-muted">
            {locale === "en"
              ? "Published course exam results, ICBD evaluations, BTEB board results, and academic records."
              : "প্রকাশিত কোর্স পরীক্ষার ফলাফল, ICBD মূল্যায়ন, BTEB বোর্ড ফলাফল এবং একাডেমিক তথ্য।"}
          </small>
        </div>
        <Link href="/portal/documents" className="btn btn-sm rounded-pill px-16 fw-semibold portal-btn-primary">
          {locale === "en" ? "Open Certificates" : "সার্টিফিকেট দেখুন"}
        </Link>
      </div>

      {/* Published Course Exam Results */}
      <div className="portal-card p-24" data-testid="portal-published-exam-results">
        <h6 className="fw-bold mb-14 portal-heading">
          {locale === "en" ? "Published Exam Results" : "প্রকাশিত পরীক্ষার ফলাফল"}
        </h6>
        {examResults.length === 0 ? (
          <p className="text-muted small mb-0">
            {locale === "en" ? "No published exam results yet." : "এখনো কোনো পরীক্ষার ফলাফল প্রকাশিত হয়নি।"}
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 small">
              <thead>
                <tr>
                  <th>{locale === "en" ? "Exam" : "পরীক্ষা"}</th>
                  <th>{locale === "en" ? "Date" : "তারিখ"}</th>
                  <th>{locale === "en" ? "Course / Batch" : "কোর্স / ব্যাচ"}</th>
                  <th>{locale === "en" ? "Marks" : "নম্বর"}</th>
                  <th>{locale === "en" ? "Grade" : "গ্রেড"}</th>
                  <th>{locale === "en" ? "Remarks" : "মন্তব্য"}</th>
                </tr>
              </thead>
              <tbody>
                {examResults.map((er) => (
                  <tr key={er.id}>
                    <td className="fw-semibold">{er.exam_title}</td>
                    <td>{er.exam_date}</td>
                    <td>
                      <div>{er.course_name}</div>
                      {er.batch_name && er.batch_name !== "-" && <small className="text-muted">{er.batch_name}</small>}
                    </td>
                    <td className="fw-semibold">
                      {er.marks_obtained !== null ? `${er.marks_obtained} / ${er.total_marks}` : "-"}
                      {er.percentage !== null && <span className="text-muted ms-1">({er.percentage}%)</span>}
                    </td>
                    <td>
                      <span className={`badge rounded-pill px-10 ${er.passed === false ? "bg-danger" : "bg-success"}`}>
                        {er.grade}
                      </span>
                    </td>
                    <td className="text-muted">{er.remarks || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ICBD Course Evaluation Results */}
      <div className="portal-card p-24">
        <h6 className="fw-bold mb-14 portal-heading">
          {locale === "en" ? "ICBD Course Results" : "ICBD কোর্স ফলাফল"}
        </h6>
        {icbd.length === 0 ? (
          <p className="text-muted small mb-0">
            {locale === "en" ? "No ICBD course results published yet." : "এখনো কোনো ICBD কোর্স ফলাফল প্রকাশিত হয়নি।"}
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th>Certificate ID</th>
                  <th>Course</th>
                  <th>Batch</th>
                  <th>Hours (T/P/I)</th>
                  <th>Grade</th>
                  <th>Issue Date</th>
                </tr>
              </thead>
              <tbody>
                {icbd.map((r) => (
                  <tr key={r.id}>
                    <td className="font-monospace fw-semibold">{r.certificate_no}</td>
                    <td>{r.course_name}</td>
                    <td>{r.batch_name}</td>
                    <td>{r.theory_hours}/{r.practical_hours}/{r.intern_hours}</td>
                    <td><span className="badge bg-success rounded-pill px-10">{r.result}</span></td>
                    <td>{r.issue_date || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* BTEB Board Results */}
      <div className="portal-card p-24">
        <h6 className="fw-bold mb-14 portal-heading">
          {locale === "en" ? "BTEB Board Examination Results" : "BTEB বোর্ড পরীক্ষার ফলাফল"}
        </h6>
        {bteb.length === 0 ? (
          <p className="text-muted small mb-0">
            {locale === "en" ? "No BTEB board results published yet." : "এখনো কোনো BTEB ফলাফল প্রকাশিত হয়নি।"}
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th>Certificate No</th>
                  <th>BTEB Reg No</th>
                  <th>Session</th>
                  <th>Result</th>
                  <th>Published</th>
                </tr>
              </thead>
              <tbody>
                {bteb.map((r) => (
                  <tr key={r.id}>
                    <td className="font-monospace fw-semibold">{r.certificate_no}</td>
                    <td className="font-monospace">{r.reg_no}</td>
                    <td>{r.session_name}</td>
                    <td><span className="badge bg-success rounded-pill px-10">{r.result}</span></td>
                    <td>{r.publish_date || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* NSDA Assessment Results (P9) */}
      <div className="portal-card p-24" data-testid="portal-nsda-results">
        <h6 className="fw-bold mb-14 portal-heading">
          {locale === "en" ? "NSDA Assessment Results" : "NSDA মূল্যায়ন ফলাফল"}
        </h6>
        {nsda.length === 0 ? (
          <p className="text-muted small mb-0">
            {locale === "en" ? "No NSDA assessment records yet." : "এখনো কোনো NSDA মূল্যায়ন তথ্য নেই।"}
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 small">
              <thead>
                <tr>
                  <th>Occupation / Level</th>
                  <th>Batch</th>
                  <th>Result</th>
                  <th>Assessor</th>
                  <th>Assessment Date</th>
                  <th>Certificate</th>
                </tr>
              </thead>
              <tbody>
                {nsda.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="fw-semibold">{r.course_name}</div>
                      {r.level && <span className="badge bg-info text-dark">{r.level}</span>}
                    </td>
                    <td>{r.batch_name}</td>
                    <td>
                      <span className={`badge rounded-pill px-10 ${r.assessment_result === "Competent" ? "bg-success" : "bg-secondary"}`}>
                        {r.assessment_result}
                      </span>
                    </td>
                    <td>{r.assessor_name}</td>
                    <td>{r.assessment_date || "-"}</td>
                    <td className="font-monospace">
                      {r.certificate_no ? `${r.certificate_no} (${r.delivery_status})` : r.delivery_status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Prior Board Academic Records */}
      {academic.length > 0 && (
        <div className="portal-card p-24">
          <h6 className="fw-bold mb-14 portal-heading">
            {locale === "en" ? "Registration Academic Records" : "রেজিস্ট্রেশন একাডেমিক রেকর্ড"}
          </h6>
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th>Trade Session</th>
                  <th>Exam</th>
                  <th>Board</th>
                  <th>Pass Year</th>
                  <th>GPA</th>
                </tr>
              </thead>
              <tbody>
                {academic.map((a) => (
                  <tr key={a.id}>
                    <td>{a.session_name}</td>
                    <td>{a.exam_name}</td>
                    <td>{a.exam_board}</td>
                    <td>{a.pass_year}</td>
                    <td className="fw-semibold">{a.gpa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
