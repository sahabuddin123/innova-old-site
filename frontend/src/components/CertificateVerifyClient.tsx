"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PageBanner from "@/components/PageBanner";
import CertificateVerifyView, { type CertificateVerifyPayload } from "@/components/CertificateVerifyView";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";
import { AccreditationTrustStrip, CERT_VERIFY_TRUST_LINE } from "@/components/AccreditationsSection";

export default function CertificateVerifyClient() {
  const router = useRouter();
  const { dict } = useLanguage();
  const [slnum, setSlnum] = useState("");
  const [regNo, setRegNo] = useState("");
  const [nsdaCertNo, setNsdaCertNo] = useState("");
  const [empId, setEmpId] = useState("");
  const [stdId, setStdId] = useState("");
  const [icbdResult, setIcbdResult] = useState<CertificateVerifyPayload | null>(null);
  const [btebResult, setBtebResult] = useState<Record<string, unknown> | null>(null);
  const [nsdaResult, setNsdaResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function verifySerial(e: React.FormEvent) {
    e.preventDefault();
    if (!slnum.trim()) return;
    setLoading(true);
    setError("");
    setIcbdResult(null);
    setBtebResult(null);
    setNsdaResult(null);
    try {
      const res = await apiFetch<CertificateVerifyPayload>(
        `/certificate-verify/${encodeURIComponent(slnum.trim())}`
      );
      setIcbdResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "দুঃখিত! সার্টিফিকেট খুঁজে পাওয়া যায়নি।");
    } finally {
      setLoading(false);
    }
  }

  async function verifyBteb(e: React.FormEvent) {
    e.preventDefault();
    if (!regNo.trim()) return;
    setLoading(true);
    setError("");
    setIcbdResult(null);
    setBtebResult(null);
    setNsdaResult(null);
    try {
      const res = await apiFetch<Record<string, unknown>>("/certificate-verify-bteb", {
        method: "POST",
        body: { regNo: regNo.trim() },
      });
      setBtebResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "দুঃখিত! সার্টিফিকেট খুঁজে পাওয়া যায়নি।");
    } finally {
      setLoading(false);
    }
  }

  async function verifyNsda(e: React.FormEvent) {
    e.preventDefault();
    if (!nsdaCertNo.trim()) return;
    setLoading(true);
    setError("");
    setIcbdResult(null);
    setBtebResult(null);
    setNsdaResult(null);
    try {
      const res = await apiFetch<Record<string, unknown>>("/certificate-verify-nsda", {
        method: "POST",
        body: { certificate_no: nsdaCertNo.trim() },
      });
      setNsdaResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "দুঃখিত! NSDA সার্টিফিকেট খুঁজে পাওয়া যায়নি।");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageBanner title={dict.verify.pageTitle} />
      <section className="py-120">
        <div className="container">
          <AccreditationTrustStrip text={CERT_VERIFY_TRUST_LINE} />
          <div className="row gy-4">
            <div className="col-lg-3 col-md-6">
              <form
                onSubmit={verifySerial}
                className="bg-main-25 border border-neutral-30 rounded-16 p-24 p-sm-32 h-100"
              >
                <h4 className="mb-16">{dict.verify.icbdTitle}</h4>
                <input
                  type="text"
                  required
                  value={slnum}
                  onChange={(e) => setSlnum(e.target.value)}
                  placeholder={dict.verify.icbdPlaceholder}
                  className="common-input bg-white border border-neutral-30 rounded-pill w-100 mb-16"
                />
                <button type="submit" disabled={loading} className="btn btn-main rounded-pill w-100">
                  {dict.verify.icbdBtn}
                </button>
              </form>
            </div>

            <div className="col-lg-3 col-md-6">
              <form
                onSubmit={verifyBteb}
                className="bg-main-25 border border-neutral-30 rounded-16 p-24 p-sm-32 h-100"
              >
                <h4 className="mb-16">{dict.verify.btebTitle}</h4>
                <input
                  type="text"
                  required
                  value={regNo}
                  onChange={(e) => setRegNo(e.target.value)}
                  placeholder={dict.verify.btebPlaceholder}
                  className="common-input bg-white border border-neutral-30 rounded-pill w-100 mb-16"
                />
                <button type="submit" disabled={loading} className="btn btn-outline-main rounded-pill w-100">
                  {dict.verify.btebBtn}
                </button>
              </form>
            </div>

            <div className="col-lg-3 col-md-6">
              <form
                onSubmit={verifyNsda}
                className="bg-main-25 border border-neutral-30 rounded-16 p-24 p-sm-32 h-100"
                data-testid="nsda-verify-form"
              >
                <h4 className="mb-16">NSDA Certificate</h4>
                <input
                  type="text"
                  required
                  value={nsdaCertNo}
                  onChange={(e) => setNsdaCertNo(e.target.value)}
                  placeholder="e.g. NSDA-2026-001234"
                  className="common-input bg-white border border-neutral-30 rounded-pill w-100 mb-16"
                />
                <button type="submit" disabled={loading} className="btn btn-main rounded-pill w-100">
                  Verify NSDA
                </button>
              </form>
            </div>

            <div className="col-lg-3 col-md-6">
              <div className="bg-main-25 border border-neutral-30 rounded-16 p-24 p-sm-32 h-100">
                <h4 className="mb-16">{dict.verify.idCardTitle}</h4>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (stdId.trim()) router.push(`/std/${encodeURIComponent(stdId.trim())}`);
                  }}
                  className="d-flex gap-2 mb-12"
                >
                  <input
                    type="text"
                    value={stdId}
                    onChange={(e) => setStdId(e.target.value)}
                    placeholder={dict.verify.stdPlaceholder}
                    className="common-input bg-white border border-neutral-30 rounded-pill w-100"
                  />
                  <button type="submit" className="btn btn-main rounded-pill flex-shrink-0">
                    Student
                  </button>
                </form>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (empId.trim()) router.push(`/emp/${encodeURIComponent(empId.trim())}`);
                  }}
                  className="d-flex gap-2"
                >
                  <input
                    type="text"
                    value={empId}
                    onChange={(e) => setEmpId(e.target.value)}
                    placeholder={dict.verify.empPlaceholder}
                    className="common-input bg-white border border-neutral-30 rounded-pill w-100"
                  />
                  <button type="submit" className="btn btn-outline-main rounded-pill flex-shrink-0">
                    Staff
                  </button>
                </form>
              </div>
            </div>
          </div>

          {error && <div className="alert alert-warning mt-24">{error}</div>}

          {icbdResult && (
            <div className="mt-32 bg-white border border-neutral-30 rounded-16">
              <CertificateVerifyView data={icbdResult} />
            </div>
          )}

          {btebResult && (
            <div className="card mt-24 border-neutral-30 rounded-16">
              <div className="card-header">
                <strong>বাকাশিবো (BTEB) সার্টিফিকেট তথ্য</strong>
              </div>
              <div className="card-body">
                <p>
                  <strong>রেজিস্ট্রেশন নম্বর:</strong> {String(btebResult.regNo || "N/A")}
                </p>
                <p>
                  <strong>সার্টিফিকেট নম্বর:</strong> {String(btebResult.cno || "N/A")}
                </p>
                <p>
                  <strong>রোল নম্বর:</strong> {String(btebResult.roll || "N/A")}
                </p>
                <p className="mb-0">
                  <strong>ফলাফল:</strong> {String(btebResult.result || "N/A")}
                </p>
              </div>
            </div>
          )}

          {nsdaResult && (
            <div className="card mt-24 border-success rounded-16" data-testid="nsda-verify-result">
              <div className="card-header bg-success text-white">
                <strong>NSDA সার্টিফিকেট যাচাইকৃত (National Skills Development Authority)</strong>
              </div>
              <div className="card-body row g-3">
                <div className="col-md-4"><strong>Certificate No:</strong> <span className="font-monospace">{String(nsdaResult.certificate_no || "-")}</span></div>
                <div className="col-md-4"><strong>Trainee (Masked):</strong> {String(nsdaResult.student_name_masked || "-")}</div>
                <div className="col-md-4"><strong>Level:</strong> {String(nsdaResult.level || "-")}</div>
                <div className="col-md-6"><strong>Occupation / Course:</strong> {String(nsdaResult.course_name || "-")}</div>
                <div className="col-md-3"><strong>Result:</strong> <span className="badge bg-success">{String(nsdaResult.result || "Competent")}</span></div>
                <div className="col-md-3"><strong>Status:</strong> {String(nsdaResult.status_label || "-")}</div>
                <div className="col-md-4"><strong>Assessor:</strong> {String(nsdaResult.assessor_name || "-")}</div>
                <div className="col-md-4"><strong>Assessment Date:</strong> {String(nsdaResult.assessment_date || "-")}</div>
                <div className="col-md-4"><strong>Issue Date:</strong> {String(nsdaResult.issue_date || "-")}</div>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
