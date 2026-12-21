"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import StudentIdCardPair, { type IdCardPayload } from "@/components/admin/StudentIdCardPair";
import IcbdCertificateView, { type IcbdPrintPayload } from "@/components/IcbdCertificateView";
import { usePortalAuth } from "@/components/PortalShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { API_BASE_URL, apiFetch, getToken } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface DocRequestInfo {
  id: number;
  doc_type: string;
  status: "pending" | "approved" | "rejected";
  note?: string | null;
  admin_note?: string | null;
  requested_at?: string | null;
  reviewed_at?: string | null;
}

interface DocSection<T = unknown> {
  status: "approved" | "requested" | "not_approved" | "ineligible";
  eligible: boolean;
  approved: boolean;
  can_request: boolean;
  has_record?: boolean;
  certificate_id?: number | null;
  certificate_no?: string | null;
  reasons: string[];
  latest_request?: DocRequestInfo | null;
  data?: T | null;
}

interface BtebDocData {
  id: number;
  cno?: string | null;
  regNo?: string | null;
  Result?: string | null;
  pDate?: string | null;
  dDate?: string | null;
  session_name?: string | null;
  cimage_url?: string | null;
  verify_url?: string;
}

interface NsdaDocData {
  id: number;
  certificate_no?: string | null;
  course_name?: string | null;
  level?: string | null;
  batch_name?: string | null;
  result?: string | null;
  assessor_name?: string | null;
  issue_date?: string | null;
  delivery_date?: string | null;
  certificate_image_url?: string | null;
  download_url?: string | null;
}

interface DocumentsPayload {
  financial?: {
    course_due: number;
    bteb_reg_due?: number;
    nsda_reg_due?: number;
    reg_due: number;
    total_due: number;
    reg_status?: { code: string; label: string; label_bn: string; badge: string };
  };
  id_card: DocSection<IdCardPayload>;
  icbd_certificate: DocSection<IcbdPrintPayload>;
  bteb_certificate: DocSection<BtebDocData>;
  nsda_certificate?: DocSection<NsdaDocData> & { checklist?: Array<{ label: string; passed: boolean }> };
}

export default function StudentDocumentsPage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [data, setData] = useState<DocumentsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeDoc, setActiveDoc] = useState<"id_card" | "icbd_certificate" | "bteb_certificate" | "nsda_certificate">("id_card");
  const [requestNote, setRequestNote] = useState("");
  const [submittingReq, setSubmittingReq] = useState(false);
  const [downloadingIdCard, setDownloadingIdCard] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const loadDocs = useCallback(() => {
    if (!authData.student) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch<DocumentsPayload>("/user/documents", { authRole: "user" })
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [authData.student]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  async function submitRequest(docType: "id_card" | "icbd_certificate" | "bteb_certificate" | "nsda_certificate") {
    setSubmittingReq(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/user/documents/request", {
        method: "POST",
        authRole: "user",
        body: { doc_type: docType, note: requestNote.trim() || undefined },
      });
      setMsg(res.message || "Document request submitted.");
      setRequestNote("");
      loadDocs();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to submit document request.");
    } finally {
      setSubmittingReq(false);
    }
  }

  async function downloadIdCardPdf() {
    setDownloadingIdCard(true);
    setErr("");
    try {
      const token = getToken("user");
      const res = await fetch(`${API_BASE_URL}/user/documents/id-card/download`, {
        headers: {
          Accept: "application/pdf",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `student-id-card-${String(authData.student?.id || "me")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to download ID Card PDF.");
    } finally {
      setDownloadingIdCard(false);
    }
  }

  if (loading) {
    return (
      <div className="portal-card p-24">
        <div className="portal-skeleton mb-14" style={{ height: 26, width: "45%" }} />
        <div className="portal-skeleton" style={{ height: 180, width: "100%" }} />
      </div>
    );
  }

  if (!authData.student || !data) {
    return (
      <div className="alert alert-info rounded-16">
        {locale === "en" ? "No student profile found." : "শিক্ষার্থীর প্রোফাইল পাওয়া যায়নি।"}
      </div>
    );
  }

  const badgeFor = (sec: DocSection) => {
    if (sec.approved) return { cls: "bg-success", text: locale === "en" ? "Ready" : "প্রস্তুত" };
    if (sec.status === "requested") return { cls: "bg-info text-dark", text: locale === "en" ? "Requested" : "আবেদনকৃত" };
    if (!sec.eligible) return { cls: "bg-danger", text: locale === "en" ? "Blocked" : "শর্ত বাকি" };
    return { cls: "bg-warning text-dark", text: locale === "en" ? "Eligible" : "যোগ্য" };
  };

  const renderEligibilityCard = (
    docType: "id_card" | "icbd_certificate" | "bteb_certificate" | "nsda_certificate",
    title: string,
    sec: DocSection
  ) => (
    <div className="portal-card p-24" data-testid={`doc-locked-${docType}`}>
      <div className="d-flex flex-column align-items-center text-center mx-auto" style={{ maxWidth: 520 }}>
        <span
          className="rounded-circle d-inline-flex align-items-center justify-content-center mb-12"
          style={{
            width: 60,
            height: 60,
            background: sec.eligible ? "rgba(59, 130, 246, 0.14)" : "rgba(239, 68, 68, 0.14)",
            color: sec.eligible ? "#2563eb" : "#dc2626",
          }}
        >
          <FaIcon name={sec.eligible ? "clock" : "warning-circle"} size={24} />
        </span>

        <h6 className="fw-bold mb-8 portal-heading">{title}</h6>

        {/* Exact Eligibility Reasons */}
        <ul className="list-unstyled d-flex flex-column gap-6 mb-14 w-100 text-start">
          {sec.reasons.map((r, idx) => (
            <li key={idx} className="portal-card-soft px-14 py-10 small d-flex align-items-start gap-8">
              <FaIcon name={sec.eligible ? "info" : "x-circle"} className={`mt-1 ${sec.eligible ? "text-primary" : "text-danger"}`} />
              <span>{r}</span>
            </li>
          ))}
        </ul>

        {/* If fee due blocks eligibility, link straight to Fees */}
        {!sec.eligible && Number(data.financial?.total_due ?? 0) > 0 && (
          <Link href="/portal/payments" className="btn btn-sm rounded-pill px-20 py-8 fw-semibold portal-btn-bkash mb-12">
            <FaIcon name="credit-card" className="me-1" />
            {locale === "en"
              ? `Pay Due Fees (৳${Number(data.financial?.total_due ?? 0).toLocaleString("en-US")})`
              : `বকেয়া ফি পরিশোধ করুন (৳${Number(data.financial?.total_due ?? 0).toLocaleString("en-US")})`}
          </Link>
        )}

        {/* Latest request status */}
        {sec.latest_request && (
          <div className="alert alert-secondary py-8 px-14 small w-100 text-start mb-12 rounded-12">
            <strong>
              {locale === "en" ? "Latest Request:" : "সর্বশেষ আবেদন:"}{" "}
              <span className="text-uppercase">{sec.latest_request.status}</span>
            </strong>
            {sec.latest_request.admin_note && (
              <div className="mt-4">{locale === "en" ? "Admin Note:" : "অ্যাডমিন মন্তব্য:"} {sec.latest_request.admin_note}</div>
            )}
          </div>
        )}

        {/* Request action when eligible */}
        {sec.can_request && (
          <div className="w-100 d-flex flex-column gap-8">
            <input
              type="text"
              value={requestNote}
              onChange={(e) => setRequestNote(e.target.value)}
              placeholder={locale === "en" ? "Optional note for admin..." : "অ্যাডমিনের জন্য ঐচ্ছিক মন্তব্য..."}
              className="form-control form-control-sm rounded-12"
            />
            <button
              type="button"
              disabled={submittingReq}
              onClick={() => submitRequest(docType)}
              data-testid={`request-doc-${docType}`}
              className="btn rounded-12 py-10 fw-semibold portal-btn-primary"
            >
              <FaIcon name="paper-plane-tilt" className="me-1" />
              {submittingReq
                ? locale === "en" ? "Submitting Request..." : "জমা হচ্ছে..."
                : locale === "en" ? `Request ${title}` : `${title} এর আবেদন করুন`}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const idBadge = badgeFor(data.id_card);
  const icbdBadge = badgeFor(data.icbd_certificate);
  const btebBadge = badgeFor(data.bteb_certificate);
  const nsdaBadge = data.nsda_certificate ? badgeFor(data.nsda_certificate) : null;

  return (
    <div className="d-flex flex-column gap-16 gap-md-20">
      {msg && <div className="alert alert-success mb-0 rounded-16 portal-no-print">{msg}</div>}
      {err && <div className="alert alert-danger mb-0 rounded-16 portal-no-print">{err}</div>}

      {/* Header + 3 Tabs (ID Card, ICBD Certificate, BTEB Certificate) */}
      <div className="portal-card-lavender p-20 portal-no-print">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-10 mb-14">
          <div>
            <h5 className="fw-bold mb-2 portal-heading">
              {locale === "en" ? "ID Card & Certificates" : "আইডি কার্ড ও সার্টিফিকেট"}
            </h5>
            <small className="text-muted">
              {locale === "en"
                ? "Check eligibility, request official documents, or print/download approved copies."
                : "যোগ্যতা যাচাই করুন, অফিসিয়াল ডকুমেন্টের আবেদন করুন অথবা অনুমোদিত কপি ডাউনলোড/প্রিন্ট করুন।"}
            </small>
          </div>
          <Link
            href="/certificate-verify"
            className="btn btn-sm rounded-pill px-14 py-6 fw-semibold portal-btn-light"
          >
            <FaIcon name="seal-check" className="me-1" />
            {locale === "en" ? "Public Certificate Verify" : "সার্টিফিকেট যাচাই"}
          </Link>
        </div>

        <div className="d-flex flex-wrap portal-segmented-bar rounded-14 p-1 gap-6">
          <button
            type="button"
            onClick={() => setActiveDoc("id_card")}
            data-testid="doc-tab-idcard"
            className={`portal-pill-tab flex-fill d-flex align-items-center justify-content-center gap-6 py-8 ${
              activeDoc === "id_card" ? "active" : ""
            }`}
          >
            <FaIcon name="identification-card" />
            <span>{locale === "en" ? "ID Card" : "আইডি কার্ড"}</span>
            <span className={`badge rounded-pill ${idBadge.cls}`} style={{ fontSize: 10 }}>{idBadge.text}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDoc("icbd_certificate")}
            data-testid="doc-tab-icbd"
            className={`portal-pill-tab flex-fill d-flex align-items-center justify-content-center gap-6 py-8 ${
              activeDoc === "icbd_certificate" ? "active" : ""
            }`}
          >
            <FaIcon name="certificate" />
            <span>{locale === "en" ? "ICBD Certificate" : "ICBD সার্টিফিকেট"}</span>
            <span className={`badge rounded-pill ${icbdBadge.cls}`} style={{ fontSize: 10 }}>{icbdBadge.text}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDoc("bteb_certificate")}
            data-testid="doc-tab-bteb"
            className={`portal-pill-tab flex-fill d-flex align-items-center justify-content-center gap-6 py-8 ${
              activeDoc === "bteb_certificate" ? "active" : ""
            }`}
          >
            <FaIcon name="seal-check" />
            <span>{locale === "en" ? "BTEB Certificate" : "BTEB সার্টিফিকেট"}</span>
            <span className={`badge rounded-pill ${btebBadge.cls}`} style={{ fontSize: 10 }}>{btebBadge.text}</span>
          </button>

          {data.nsda_certificate && nsdaBadge && (
            <button
              type="button"
              onClick={() => setActiveDoc("nsda_certificate")}
              data-testid="doc-tab-nsda"
              className={`portal-pill-tab flex-fill d-flex align-items-center justify-content-center gap-6 py-8 ${
                activeDoc === "nsda_certificate" ? "active" : ""
              }`}
            >
              <FaIcon name="medal" />
              <span>{locale === "en" ? "NSDA Certificate" : "NSDA সার্টিফিকেট"}</span>
              <span className={`badge rounded-pill ${nsdaBadge.cls}`} style={{ fontSize: 10 }}>{nsdaBadge.text}</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: STUDENT ID CARD (Reuses P2-2/P2-6 StudentIdCardPair) */}
      {activeDoc === "id_card" && (
        !data.id_card.approved || !data.id_card.data ? (
          renderEligibilityCard("id_card", locale === "en" ? "Student ID Card" : "স্টুডেন্ট আইডি কার্ড", data.id_card)
        ) : (
          <div className="portal-card p-24 d-flex flex-column align-items-center gap-16" data-testid="portal-id-card-ready">
            <div className="d-flex flex-wrap gap-10 justify-content-center portal-no-print">
              <button
                type="button"
                disabled={downloadingIdCard}
                onClick={downloadIdCardPdf}
                data-testid="portal-download-idcard-pdf"
                className="btn btn-success rounded-pill px-20 fw-semibold"
              >
                <FaIcon name="file-pdf" className="me-1" />
                {downloadingIdCard
                  ? locale === "en" ? "Downloading..." : "ডাউনলোড হচ্ছে..."
                  : locale === "en" ? "Download ID Card PDF" : "PDF ডাউনলোড"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn rounded-pill px-20 fw-semibold portal-btn-primary"
              >
                <FaIcon name="printer" className="me-1" />
                {locale === "en" ? "Print ID Card" : "প্রিন্ট করুন"}
              </button>
            </div>
            <div className="portal-printable-doc">
              <StudentIdCardPair data={data.id_card.data} />
            </div>
          </div>
        )
      )}

      {/* TAB 2: ICBD CERTIFICATE (Reuses P2-4/P2-6 Landscape Print Design) */}
      {activeDoc === "icbd_certificate" && (
        !data.icbd_certificate.approved || !data.icbd_certificate.data ? (
          renderEligibilityCard("icbd_certificate", locale === "en" ? "ICBD Certificate" : "ICBD সার্টিফিকেট", data.icbd_certificate)
        ) : (
          <div className="portal-card p-20 d-flex flex-column gap-16" data-testid="portal-icbd-ready">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-10 portal-no-print">
              <div>
                <h6 className="fw-bold mb-0 portal-heading">
                  ICBD Certificate ({data.icbd_certificate.certificate_no})
                </h6>
                <small className="text-muted">
                  {locale === "en" ? "Official landscape completion certificate" : "অফিসিয়াল কোর্স সমাপ্তির সার্টিফিকেট"}
                </small>
              </div>
              <div className="d-flex flex-wrap gap-8">
                {data.icbd_certificate.certificate_no && (
                  <Link
                    href={`/certificate-verify/${encodeURIComponent(data.icbd_certificate.certificate_no)}`}
                    className="btn btn-sm rounded-pill px-14 fw-semibold portal-btn-light"
                  >
                    <FaIcon name="seal-check" className="me-1" />
                    {locale === "en" ? "Verify Online" : "অনলাইনে যাচাই"}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn btn-sm rounded-pill px-16 fw-semibold portal-btn-primary"
                >
                  <FaIcon name="printer" className="me-1" />
                  {locale === "en" ? "Print / Save PDF" : "প্রিন্ট / PDF"}
                </button>
              </div>
            </div>
            <IcbdCertificateView payload={data.icbd_certificate.data} />
          </div>
        )
      )}

      {/* TAB 3: BTEB BOARD CERTIFICATE */}
      {activeDoc === "bteb_certificate" && (
        !data.bteb_certificate.approved || !data.bteb_certificate.data ? (
          renderEligibilityCard("bteb_certificate", locale === "en" ? "BTEB Certificate" : "BTEB বোর্ড সার্টিফিকেট", data.bteb_certificate)
        ) : (
          <div className="portal-card p-24 d-flex flex-column gap-16" data-testid="portal-bteb-ready">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-10 portal-no-print">
              <div>
                <h6 className="fw-bold mb-0 portal-heading">
                  BTEB Certificate #{data.bteb_certificate.data.cno || "-"}
                </h6>
                <small className="text-muted">
                  Reg No: {data.bteb_certificate.data.regNo || "-"} · Result: {data.bteb_certificate.data.Result || "-"}
                </small>
              </div>
              <div className="d-flex flex-wrap gap-8">
                {data.bteb_certificate.data.cimage_url && (
                  <a
                    href={data.bteb_certificate.data.cimage_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="btn btn-sm btn-success rounded-pill px-14 fw-semibold"
                  >
                    <FaIcon name="download-simple" className="me-1" />
                    {locale === "en" ? "Download Copy" : "কপি ডাউনলোড"}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn btn-sm rounded-pill px-16 fw-semibold portal-btn-primary"
                >
                  <FaIcon name="printer" className="me-1" />
                  {locale === "en" ? "Print" : "প্রিন্ট"}
                </button>
              </div>
            </div>

            <div className="row g-3 small portal-card-soft p-16">
              <div className="col-sm-4">
                <span className="text-muted d-block">Certificate No</span>
                <strong>{data.bteb_certificate.data.cno || "-"}</strong>
              </div>
              <div className="col-sm-4">
                <span className="text-muted d-block">BTEB Registration No</span>
                <strong>{data.bteb_certificate.data.regNo || "-"}</strong>
              </div>
              <div className="col-sm-4">
                <span className="text-muted d-block">Session</span>
                <strong>{data.bteb_certificate.data.session_name || "-"}</strong>
              </div>
              <div className="col-sm-4">
                <span className="text-muted d-block">Grade / Result</span>
                <strong className="text-success">{data.bteb_certificate.data.Result || "-"}</strong>
              </div>
              <div className="col-sm-4">
                <span className="text-muted d-block">Publish Date</span>
                <strong>{data.bteb_certificate.data.pDate || "-"}</strong>
              </div>
              <div className="col-sm-4">
                <span className="text-muted d-block">Delivery Date</span>
                <strong>{data.bteb_certificate.data.dDate || "-"}</strong>
              </div>
            </div>

            {data.bteb_certificate.data.cimage_url && (
              <div className="text-center portal-printable-doc">
                <img
                  src={data.bteb_certificate.data.cimage_url}
                  alt="BTEB Certificate"
                  className="img-fluid rounded-12 border shadow-sm"
                  style={{ maxHeight: 680 }}
                />
              </div>
            )}
          </div>
        )
      )}

      {/* TAB 4: NSDA CERTIFICATE (P9) */}
      {activeDoc === "nsda_certificate" && data.nsda_certificate && (
        !data.nsda_certificate.approved || !data.nsda_certificate.data ? (
          <div className="d-flex flex-column gap-16">
            {data.nsda_certificate.checklist && (
              <div className="portal-card p-20">
                <h6 className="fw-bold mb-12 portal-heading">
                  {locale === "en" ? "NSDA Certificate Eligibility Checklist" : "NSDA সার্টিফিকেট যোগ্যতা তালিকা"}
                </h6>
                <div className="row g-2 small">
                  {data.nsda_certificate.checklist.map((c, idx) => (
                    <div key={idx} className="col-md-6">
                      <div className={`d-flex align-items-center gap-8 px-12 py-8 rounded-12 border ${c.passed ? "border-success bg-success bg-opacity-10" : "border-secondary bg-light"}`}>
                        <FaIcon name={c.passed ? "check-circle" : "circle"} className={c.passed ? "text-success" : "text-muted"} />
                        <span className={c.passed ? "fw-semibold text-success" : "text-muted"}>{c.label}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {renderEligibilityCard("nsda_certificate", locale === "en" ? "NSDA Certificate" : "NSDA সার্টিফিকেট", data.nsda_certificate)}
          </div>
        ) : (
          <div className="portal-card p-24 d-flex flex-column gap-16" data-testid="portal-nsda-ready">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-10 portal-no-print">
              <div>
                <h6 className="fw-bold mb-0 portal-heading">
                  NSDA Certificate {data.nsda_certificate.data.certificate_no || "-"}
                </h6>
                <small className="text-muted">
                  {data.nsda_certificate.data.course_name} {data.nsda_certificate.data.level ? `(${data.nsda_certificate.data.level})` : ""}
                </small>
              </div>
              <div className="d-flex flex-wrap gap-8">
                {data.nsda_certificate.data.download_url && (
                  <a
                    href={data.nsda_certificate.data.download_url}
                    className="btn btn-sm btn-success rounded-pill px-16 fw-semibold"
                  >
                    <FaIcon name="download-simple" className="me-1" />
                    {locale === "en" ? "Download Official Scan" : "অফিসিয়াল কপি ডাউনলোড"}
                  </a>
                )}
                <button type="button" onClick={() => window.print()} className="btn btn-sm rounded-pill px-16 fw-semibold portal-btn-primary">
                  <FaIcon name="printer" className="me-1" />
                  {locale === "en" ? "Print" : "প্রিন্ট"}
                </button>
              </div>
            </div>
            <div className="row g-3 small portal-card-soft p-16">
              <div className="col-sm-4"><span className="text-muted d-block">Certificate No</span><strong className="font-monospace">{data.nsda_certificate.data.certificate_no || "-"}</strong></div>
              <div className="col-sm-4"><span className="text-muted d-block">Result</span><strong className="text-success">{data.nsda_certificate.data.result || "Competent"}</strong></div>
              <div className="col-sm-4"><span className="text-muted d-block">Assessor</span><strong>{data.nsda_certificate.data.assessor_name || "-"}</strong></div>
              <div className="col-sm-4"><span className="text-muted d-block">Issue Date</span><strong>{data.nsda_certificate.data.issue_date || "-"}</strong></div>
              <div className="col-sm-4"><span className="text-muted d-block">Delivery Date</span><strong>{data.nsda_certificate.data.delivery_date || "-"}</strong></div>
              <div className="col-sm-4"><span className="text-muted d-block">Batch</span><strong>{data.nsda_certificate.data.batch_name || "-"}</strong></div>
            </div>
            {data.nsda_certificate.data.certificate_image_url && !data.nsda_certificate.data.certificate_image_url.toLowerCase().includes(".pdf") && (
              <div className="text-center portal-printable-doc">
                <img src={data.nsda_certificate.data.certificate_image_url} alt="NSDA Certificate" className="img-fluid rounded-12 border shadow-sm" style={{ maxHeight: 680 }} />
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
