"use client";

import Link from "next/link";
import { assetUrl } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";

export interface CertificateVerifyPayload {
  certificate?: {
    id?: number;
    certificate_no?: string;
    issue_date?: string;
    created_at?: string;
    result?: string;
    is_active?: number;
    student_id?: number;
    student_name?: string;
    batch_id?: number;
    course_id?: number;
    theory_hours?: number | string;
    practical_hours?: number | string;
    intern_hours?: number | string;
    attachment?: string | null;
    course?: {
      id?: number;
      name?: string;
      courseduration?: string | number;
      totalmoduls?: string | number;
    } | null;
  } | null;
  student?: {
    id?: number;
    student_id?: string | number;
    sname?: string;
    f_name?: string;
    m_name?: string;
    phone?: string;
    image?: string | null;
  } | null;
  batch?: {
    id?: number;
    batchnum?: string;
  } | null;
  batches?: Array<{ id?: number; batchnum?: string }>;
  courses?: Array<{
    id?: number;
    name?: string;
    courseduration?: string | number;
    totalmoduls?: string | number;
  }>;
}

function getStatusBadge(isActive?: number) {
  if (isActive === 1) return { label: "বৈধ", cls: "bg-success" };
  if (isActive === 2) return { label: "প্রক্রিয়াধীন", cls: "bg-info" };
  if (isActive === 3) return { label: "প্রিন্টিং কিউ", cls: "bg-warning text-dark" };
  if (isActive === 4) return { label: "বাতিল", cls: "bg-danger" };
  return { label: "অজানা", cls: "bg-secondary" };
}

function formatDate(dateStr?: string) {
  if (!dateStr) return "N/A";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function CertificateVerifyView({
  data,
  errorMessage,
  retryHref = "/certificate-verify",
}: {
  data?: CertificateVerifyPayload | null;
  errorMessage?: string;
  retryHref?: string;
}) {
  const { dict } = useLanguage();
  const certificate = data?.certificate;
  const student = data?.student;
  const course =
    certificate?.course ||
    data?.courses?.find((c) => c.id === certificate?.course_id) ||
    null;
  const batch =
    data?.batch ||
    data?.batches?.find((b) => b.id === certificate?.batch_id) ||
    null;

  const badge = getStatusBadge(certificate?.is_active);
  const qrTarget = `https://innovacomputersbd.com/certifiocate-verify/${certificate?.certificate_no || ""}`;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(qrTarget)}`;

  return (
    <div className="container py-5">
      <div className="row mb-3">
        <div className="col-12">
          <h2 className="h4">{dict.verify.certBreadcrumb}</h2>
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb p-0 bg-transparent">
              <li className="breadcrumb-item">
                <Link href="/">{dict.common.home}</Link>
              </li>
              <li className="breadcrumb-item active" aria-current="page">
                {dict.verify.certBreadcrumb}
              </li>
            </ol>
          </nav>
        </div>
      </div>

      {errorMessage ? (
        <div className="row">
          <div className="col-12">
            <div className="alert alert-warning">{errorMessage}</div>
            <Link href={retryHref} className="btn btn-secondary me-2">
              {dict.common.tryAgain}
            </Link>
            <Link href="/" className="btn btn-link">
              {dict.common.backToHome}
            </Link>
          </div>
        </div>
      ) : certificate ? (
        <div className="row gy-4">
          <div className="col-md-8">
            <div className="card mb-3">
              <div className="card-header">
                <strong>সার্টিফিকেটের তথ্য</strong>
              </div>
              <div className="card-body">
                <p>
                  <strong>সার্টিফিকেট নম্বর:</strong> {certificate.certificate_no || "N/A"}
                </p>
                <p>
                  <strong>ইস্যু তারিখ:</strong>{" "}
                  {certificate.created_at
                    ? formatDate(certificate.created_at)
                    : certificate.issue_date || "N/A"}
                </p>
                <p>
                  <strong>ফলাফল:</strong> {certificate.result || "N/A"}
                </p>
                <p className="mb-0">
                  <strong>স্ট্যাটাস:</strong>{" "}
                  <span className={`badge ${badge.cls}`}>{badge.label}</span>
                </p>
              </div>
            </div>

            <div className="card mb-3">
              <div className="card-header">
                <strong>শিক্ষার্থীর তথ্য</strong>
              </div>
              <div className="card-body">
                <p>
                  <strong>স্টুডেন্ট আইডি:</strong>{" "}
                  {student?.student_id ?? certificate.student_id ?? "N/A"}
                </p>
                <p>
                  <strong>নাম:</strong> {student?.sname || certificate.student_name || "N/A"}
                </p>
                <p>
                  <strong>পিতা:</strong> {student?.f_name || "N/A"}
                </p>
                <p className="mb-0">
                  <strong>মাতা:</strong> {student?.m_name || "N/A"}
                </p>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <strong>কোর্স ও ব্যাচ</strong>
              </div>
              <div className="card-body">
                <p>
                  <strong>কোর্স:</strong> {course?.name || "N/A"}
                </p>
                <p>
                  <strong>ব্যাচ:</strong> {batch?.batchnum || "N/A"}
                </p>
                <p>
                  <strong>সময়কাল:</strong> {course?.courseduration || "N/A"} মাস
                </p>
                <p>
                  <strong>মডিউল:</strong> {course?.totalmoduls || "N/A"}
                </p>
                <p>
                  <strong>তাত্ত্বিক:</strong> {certificate.theory_hours || "N/A"} ঘন্টা
                </p>
                <p>
                  <strong>ব্যবহারিক:</strong> {certificate.practical_hours || "N/A"} ঘন্টা
                </p>
                <p className="mb-0">
                  <strong>শিক্ষানবিষ:</strong> {certificate.intern_hours || "N/A"} ঘন্টা
                </p>
              </div>
            </div>
          </div>

          <div className="col-md-4">
            <div className="card mb-3">
              <div className="card-header">
                <strong>শিক্ষার্থীর ছবি</strong>
              </div>
              <div className="card-body text-center">
                {student?.image ? (
                  <img
                    src={assetUrl(student.image)}
                    alt={student.sname || "Student Image"}
                    className="img-thumbnail"
                    style={{ maxWidth: 180 }}
                  />
                ) : (
                  <>
                    <img
                      src="/frontend/v2/assets/images/thumbs/user-img.png"
                      alt="No Image"
                      className="img-thumbnail"
                      style={{ maxWidth: 180 }}
                    />
                    <p className="mt-2 text-muted mb-0">ছবি পাওয়া যায়নি</p>
                  </>
                )}
              </div>
            </div>

            <div className="card text-center mb-3">
              <div className="card-header">ভেরিফিকেশন</div>
              <div className="card-body">
                <img src={qrSrc} alt="QR" className="qr mb-2" style={{ width: 110, height: 110 }} />
                <p className="mb-2">
                  <strong>ভেরিফাই করা হয়েছে</strong>
                </p>
                <p className="text-muted small mb-3">{new Date().toLocaleString("en-GB")}</p>
                <Link
                  href="/"
                  className="btn btn-outline-primary mt-2"
                  style={{
                    padding: "14px",
                    borderRadius: "9px",
                    color: "#fff",
                    background: "linear-gradient(214.38deg,#8b79ff -2.24%, #0a1e58 59.38%)",
                    fontSize: "16px",
                    border: "none",
                  }}
                >
                  হোমে ফিরে যান
                </Link>
              </div>
            </div>

            {certificate.attachment && (
              <div className="card">
                <div className="card-header">সংযুক্ত সার্টিফিকেট</div>
                <div className="card-body text-center">
                  <a
                    href={assetUrl(certificate.attachment)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm btn-primary"
                  >
                    সার্টিফিকেট দেখুন
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="row">
          <div className="col-12">
            <div className="alert alert-info">কোনো সার্টিফিকেট তথ্য পাওয়া যায়নি।</div>
          </div>
        </div>
      )}
    </div>
  );
}
