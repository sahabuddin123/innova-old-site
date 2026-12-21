"use client";

import Link from "next/link";
import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";
import PayslipView, { type StudentPayslipPayload } from "@/components/PayslipView";
import { usePortalAuth } from "@/components/PortalShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { API_BASE_URL, apiFetch, getToken } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface FeeItem {
  id: number;
  invoice_no: string;
  paidamount: number;
  paymentType: number;
  type_label: string;
  paiddate?: string | null;
  paidremark?: string | null;
  channel: number;
  channel_label: string;
  is_cash: boolean;
  trxID?: string | null;
  display_trx_id: string;
  status: number;
  status_label: string;
  created_at?: string | null;
}

interface UnifiedRegStatus {
  code: string;
  label: string;
  label_bn: string;
  badge: string;
  blocks_certificate: boolean;
  override_reason?: string | null;
}

interface PaymentPayload {
  student?: Record<string, unknown>;
  fees?: FeeItem[];
  course_fee?: number;
  discount_pct?: number;
  discount_amount?: number;
  payable?: number;
  paid?: number;
  due_amount?: number;
  registration?: Record<string, unknown> | null;
  reg_status?: UnifiedRegStatus;
  reg_fees?: FeeItem[];
  reg_total?: number;
  reg_paid?: number;
  reg_due_amount?: number;
  total_payable?: number;
  total_paid?: number;
  total_due?: number;
  schedule_reference?: {
    admission_date?: string | null;
    batch_start_date?: string | null;
    batch_end_date?: string | null;
  };
}

declare global {
  interface Window {
    bKash?: {
      init: (opts: {
        paymentMode: "checkout";
        paymentRequest: { amount: string; intent: "sale" };
        createRequest: (req: unknown) => void;
        executeRequestOnAuthorization: () => void;
        onClose: () => void;
      }) => void;
      create: () => {
        onSuccess: (data: unknown) => void;
        onError: () => void;
      };
      execute: () => {
        onError: () => void;
      };
    };
  }
}

export default function StudentPaymentsPage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [data, setData] = useState<PaymentPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<"all" | "course" | "reg">("all");

  const [scriptsReady, setScriptsReady] = useState({ jq: false, bkash: false });
  const [paying, setPaying] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Admin-configured bKash & Nagad settings
  const [gw, setGw] = useState({
    bkashEnabled: true,
    bkashConfigured: true,
    bkashMode: "live" as "live" | "sandbox",
    bkashInstructions: "",
    nagadEnabled: false,
    nagadConfigured: false,
    nagadType: "manual" as "manual" | "api",
    nagadNumber: "",
    nagadInstructions: "",
  });
  const [nagadModal, setNagadModal] = useState<{ type: 1 | 2; amount: number } | null>(null);
  const [nagadSender, setNagadSender] = useState("");
  const [nagadTrx, setNagadTrx] = useState("");
  const [nagadSubmitting, setNagadSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<Record<string, unknown>>("/settings", { revalidate: 0 })
      .then((res) => {
        const d = res.data || {};
        setGw({
          bkashEnabled: String(d.bkash_enabled ?? "0") === "1",
          bkashConfigured: String(d.bkash_configured ?? "0") === "1",
          bkashMode: String(d.bkash_mode ?? "live") === "sandbox" ? "sandbox" : "live",
          bkashInstructions: String(d.bkash_instructions ?? ""),
          nagadEnabled: String(d.nagad_enabled ?? "0") === "1",
          nagadConfigured: String(d.nagad_configured ?? "0") === "1",
          nagadType: String(d.nagad_integration_type ?? "manual") === "api" ? "api" : "manual",
          nagadNumber: String(d.nagad_merchant_number ?? ""),
          nagadInstructions: String(d.nagad_instructions ?? ""),
        });
      })
      .catch(() => {});

    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      const nStatus = p.get("nagad");
      if (nStatus === "success") {
        setMsg(
          locale === "en"
            ? `Nagad payment completed! TrxID: ${p.get("trx") || ""}`
            : `নগদ পেমেন্ট সফল হয়েছে! TrxID: ${p.get("trx") || ""}`
        );
      } else if (nStatus === "failed") {
        setErr(
          locale === "en"
            ? `Nagad payment could not be completed (${p.get("reason") || "cancelled"}).`
            : `নগদ পেমেন্ট সম্পন্ন হয়নি (${p.get("reason") || "বাতিল"})।`
        );
      }
    }
  }, [locale]);

  async function startNagadCheckout(paymentType: 1 | 2, dueAmount: number) {
    if (dueAmount <= 0) return;
    setMsg("");
    setErr("");
    if (gw.nagadType === "manual") {
      setNagadSender("");
      setNagadTrx("");
      setNagadModal({ type: paymentType, amount: dueAmount });
      return;
    }
    setPaying(true);
    try {
      const res = await apiFetch<{ callBackUrl?: string }>("/user/nagad/create", {
        method: "POST",
        authRole: "user",
        body: { payment_type: paymentType },
      });
      if (res.data?.callBackUrl) {
        window.location.href = res.data.callBackUrl;
      } else {
        setErr("Unable to open Nagad checkout.");
        setPaying(false);
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Nagad payment initiation failed.");
      setPaying(false);
    }
  }

  async function submitNagadManual(e: React.FormEvent) {
    e.preventDefault();
    if (!nagadModal) return;
    setNagadSubmitting(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/user/nagad/submit-manual", {
        method: "POST",
        authRole: "user",
        body: {
          payment_type: nagadModal.type,
          sender_number: nagadSender.trim(),
          trx_id: nagadTrx.trim(),
        },
      });
      setMsg(
        res.message ||
          (locale === "en"
            ? "Nagad payment submitted! Pending admin verification."
            : "নগদ পেমেন্ট জমা হয়েছে! অ্যাডমিন যাচাইয়ের পর অনুমোদিত হবে।")
      );
      setNagadModal(null);
      loadPayments();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to submit Nagad TrxID.");
    } finally {
      setNagadSubmitting(false);
    }
  }

  // Payslip modal state
  const [payslipData, setPayslipData] = useState<StudentPayslipPayload | null>(null);
  const [payslipLoadingId, setPayslipLoadingId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const hiddenBkashBtnRef = useRef<HTMLButtonElement | null>(null);

  function copyTrx(trx: string) {
    if (!trx || trx === "-") return;
    navigator.clipboard?.writeText(trx).catch(() => {});
    setCopiedId(trx);
    setTimeout(() => setCopiedId((cur) => (cur === trx ? null : cur)), 1800);
  }

  const loadPayments = useCallback(() => {
    if (!authData.student) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch<PaymentPayload>("/user/payment-history", { authRole: "user" })
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [authData.student]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  async function openPayslip(feeId: number) {
    setPayslipLoadingId(feeId);
    setErr("");
    try {
      const res = await apiFetch<StudentPayslipPayload>(`/user/fees/${feeId}/payslip`, {
        authRole: "user",
      });
      setPayslipData(res.data || null);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to load payslip.");
    } finally {
      setPayslipLoadingId(null);
    }
  }

  async function downloadPayslipPdf(feeId: number) {
    setDownloadingId(feeId);
    setErr("");
    try {
      const token = getToken("user");
      const res = await fetch(`${API_BASE_URL}/user/fees/${feeId}/payslip/download`, {
        method: "GET",
        headers: {
          Accept: "application/pdf",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) {
        throw new Error(`PDF download failed (HTTP ${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `payslip_icbd${feeId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to download payslip PDF.");
    } finally {
      setDownloadingId(null);
    }
  }

  function startBkashCheckout(paymentType: 1 | 2, dueAmount: number) {
    if (dueAmount <= 0) return;
    setMsg("");
    setErr("");

    if (!window.bKash) {
      setErr(
        locale === "en"
          ? "bKash gateway script is still loading. Please try again in a moment."
          : "বিকাশ গেটওয়ে স্ক্রিপ্ট লোড হচ্ছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।"
      );
      return;
    }

    setPaying(true);
    let currentPaymentID = "";

    window.bKash.init({
      paymentMode: "checkout",
      paymentRequest: { amount: String(dueAmount), intent: "sale" },
      createRequest: async () => {
        try {
          const res = await apiFetch<Record<string, unknown>>("/user/bkash/create", {
            method: "POST",
            authRole: "user",
            body: { payment_type: paymentType },
          });
          const payload = res.data;
          if (payload && payload.paymentID) {
            currentPaymentID = String(payload.paymentID);
            window.bKash?.create().onSuccess(payload);
          } else {
            window.bKash?.create().onError();
            setErr(res.message || "Failed to initiate bKash payment.");
            setPaying(false);
          }
        } catch (error) {
          window.bKash?.create().onError();
          setErr(error instanceof Error ? error.message : "bKash payment initiation failed.");
          setPaying(false);
        }
      },
      executeRequestOnAuthorization: async () => {
        try {
          const res = await apiFetch<Record<string, unknown>>("/user/bkash/execute", {
            method: "POST",
            authRole: "user",
            body: { paymentID: currentPaymentID },
          });
          const execData = res.data;
          if (execData && execData.trxID) {
            setMsg(
              locale === "en"
                ? `Payment completed! TrxID: ${String(execData.trxID)}`
                : `পেমেন্ট সফল হয়েছে! TrxID: ${String(execData.trxID)}`
            );
            setPaying(false);
            loadPayments();
          } else {
            window.bKash?.execute().onError();
            setErr("bKash payment could not be completed.");
            setPaying(false);
          }
        } catch (error) {
          window.bKash?.execute().onError();
          setErr(error instanceof Error ? error.message : "bKash execution failed.");
          setPaying(false);
        }
      },
      onClose: () => setPaying(false),
    });

    hiddenBkashBtnRef.current?.click();
  }

  if (loading) {
    return (
      <div className="d-flex flex-column gap-16" data-testid="payments-skeleton">
        <div className="row gy-3">
          <div className="col-lg-6">
            <div className="portal-card-lavender p-24" style={{ minHeight: 180 }}>
              <div className="portal-skeleton mb-12" style={{ height: 22, width: "55%" }} />
              <div className="portal-skeleton" style={{ height: 70, width: "100%" }} />
            </div>
          </div>
          <div className="col-lg-6">
            <div className="portal-card-soft p-24" style={{ minHeight: 180 }}>
              <div className="portal-skeleton mb-12" style={{ height: 22, width: "55%" }} />
              <div className="portal-skeleton" style={{ height: 70, width: "100%" }} />
            </div>
          </div>
        </div>
        <div className="portal-card p-24" style={{ minHeight: 220 }}>
          <div className="portal-skeleton mb-14" style={{ height: 22, width: "35%" }} />
          <div className="portal-skeleton" style={{ height: 120, width: "100%" }} />
        </div>
      </div>
    );
  }

  if (!authData.student || !data) {
    return (
      <div className="alert alert-info rounded-16">
        {locale === "en" ? "No student payment record available." : "কোনো শিক্ষার্থীর পেমেন্ট রেকর্ড পাওয়া যায়নি।"}
      </div>
    );
  }

  const courseFees = Array.isArray(data.fees) ? data.fees : [];
  const regFees = Array.isArray(data.reg_fees) ? data.reg_fees : [];
  const allFees = [...courseFees, ...regFees].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
  const visibleFees = filterType === "course" ? courseFees : filterType === "reg" ? regFees : allFees;

  const coursePayable = Number(data.payable ?? 0);
  const coursePaid = Number(data.paid ?? 0);
  const courseDue = Number(data.due_amount ?? 0);

  const regTotal = Number(data.reg_total ?? 0);
  const regPaid = Number(data.reg_paid ?? 0);
  const regDue = Number(data.reg_due_amount ?? 0);
  const regStatus = data.reg_status;

  const combinedTotal = Number(data.total_payable ?? coursePayable + regTotal);
  const combinedPaid = Number(data.total_paid ?? coursePaid + regPaid);
  const combinedDue = Number(data.total_due ?? courseDue + regDue);
  const paidPct = combinedTotal > 0 ? Math.min(100, Math.round((combinedPaid / combinedTotal) * 100)) : 100;

  return (
    <>
      <Script
        src="https://code.jquery.com/jquery-3.7.1.min.js"
        strategy="afterInteractive"
        onLoad={() => setScriptsReady((s) => ({ ...s, jq: true }))}
      />
      {scriptsReady.jq && gw.bkashEnabled && gw.bkashConfigured && (
        <Script
          src={
            gw.bkashMode === "sandbox"
              ? "https://scripts.sandbox.bka.sh/versions/1.2.0-beta/checkout/bKash-checkout-sandbox.js"
              : "https://scripts.pay.bka.sh/versions/1.2.0-beta/checkout/bKash-checkout.js"
          }
          strategy="afterInteractive"
          onLoad={() => setScriptsReady((s) => ({ ...s, bkash: true }))}
        />
      )}

      <button type="button" id="bKash_button" ref={hiddenBkashBtnRef} className="d-none" aria-hidden="true">
        bKash
      </button>

      {/* Printable Payslip View Overlay (when a payslip is open) */}
      {payslipData ? (
        <div className="d-flex flex-column gap-16">
          <div className="portal-card p-16 d-flex flex-wrap justify-content-between align-items-center gap-10 portal-no-print">
            <div>
              <h5 className="fw-bold mb-0 portal-heading">
                {locale === "en" ? "Official Money Receipt / Payslip" : "অফিসিয়াল পে-স্লিপ"} ({payslipData.transaction.invoice_no})
              </h5>
              <small className="text-muted">
                {payslipData.transaction.type_label} · {payslipData.transaction.method_label}
              </small>
            </div>
            <div className="d-flex flex-wrap gap-8">
              <button
                type="button"
                disabled={downloadingId === payslipData.transaction.id}
                onClick={() => downloadPayslipPdf(payslipData.transaction.id)}
                data-testid="payslip-download-pdf-btn"
                className="btn btn-sm btn-success rounded-pill px-16 fw-semibold"
              >
                <FaIcon name="file-pdf" className="me-1" />
                {downloadingId === payslipData.transaction.id
                  ? locale === "en" ? "Downloading..." : "ডাউনলোড হচ্ছে..."
                  : locale === "en" ? "Download PDF" : "PDF ডাউনলোড"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                data-testid="payslip-print-btn"
                className="btn btn-sm rounded-pill px-16 fw-semibold portal-btn-primary"
              >
                <FaIcon name="printer" className="me-1" />
                {locale === "en" ? "Print Payslip" : "প্রিন্ট করুন"}
              </button>
              <button
                type="button"
                onClick={() => setPayslipData(null)}
                className="btn btn-sm rounded-pill px-16 fw-semibold portal-btn-light"
              >
                <FaIcon name="arrow-left" className="me-1" />
                {locale === "en" ? "Back to Payments" : "ফিরে যান"}
              </button>
            </div>
          </div>

          <PayslipView data={payslipData} dualCopy />
        </div>
      ) : (
        <div className="d-flex flex-column gap-16 gap-md-20">
          {msg && <div className="alert alert-success mb-0 rounded-16">{msg}</div>}
          {err && <div className="alert alert-danger mb-0 rounded-16">{err}</div>}

          {/* Mobile Fee Wallet Hero (< lg) */}
          <div className="d-lg-none portal-app-hero p-16" data-testid="mobile-payment-wallet">
            <div className="d-flex justify-content-between align-items-start gap-10 mb-12">
              <div>
                <div className="small opacity-75">
                  {locale === "en" ? "Total Outstanding Due" : "মোট বকেয়া ফি"}
                </div>
                <div className="fw-bold" style={{ fontSize: 28, lineHeight: 1.15 }}>
                  ৳{combinedDue.toLocaleString("en-US")}
                </div>
              </div>
              <span
                className="badge rounded-pill px-12 py-6 fw-semibold"
                style={{
                  background: combinedDue > 0 ? "rgba(251, 191, 36, 0.22)" : "rgba(16, 185, 129, 0.25)",
                  color: "#fff",
                  fontSize: 11,
                }}
              >
                {combinedDue > 0
                  ? locale === "en" ? `${paidPct}% Paid` : `${paidPct}% পরিশোধিত`
                  : locale === "en" ? "All Clear" : "সম্পূর্ণ পরিশোধ"}
              </span>
            </div>

            <div className="progress mb-10" style={{ height: 7, background: "rgba(255,255,255,0.2)", borderRadius: 999 }}>
              <div className="progress-bar bg-white" role="progressbar" style={{ width: `${paidPct}%`, borderRadius: 999 }} />
            </div>

            <div className="d-flex justify-content-between align-items-center small opacity-90">
              <span>{locale === "en" ? "Total" : "মোট"}: <strong>৳{combinedTotal.toLocaleString("en-US")}</strong></span>
              <span>{locale === "en" ? "Paid" : "পরিশোধ"}: <strong>৳{combinedPaid.toLocaleString("en-US")}</strong></span>
            </div>
          </div>

          {/* Course Fee & Registration Fee Summary Cards */}
          <div className="row gy-3 gy-md-4">
            <div className="col-lg-6">
              <div className="portal-card-lavender p-24 h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-start gap-8 mb-14">
                    <div>
                      <h6 className="fw-bold mb-2 portal-heading">
                        {locale === "en" ? "Course Fee Summary" : "কোর্স ফি সারসংক্ষেপ"}
                      </h6>
                      <small className="text-muted">
                        {data.schedule_reference?.batch_end_date
                          ? `${locale === "en" ? "Batch End:" : "ব্যাচ সমাপ্তি:"} ${data.schedule_reference.batch_end_date}`
                          : locale === "en"
                            ? "Computed from Course Fee minus Discount"
                            : "কোর্স ফি ও ডিসকাউন্ট হিসাব অনুযায়ী"}
                      </small>
                    </div>
                    {courseDue <= 0 && (
                      <span className="badge bg-success rounded-pill px-12 py-6 flex-shrink-0">
                        {locale === "en" ? "Paid in Full" : "সম্পূর্ণ পরিশোধিত"}
                      </span>
                    )}
                  </div>

                  <div className="row text-center g-2">
                    <div className="col-4">
                      <div className="portal-card p-10 p-md-12">
                        <small className="text-muted d-block">{locale === "en" ? "Payable" : "প্রদেয়"}</small>
                        <strong className="fs-6 portal-heading">৳{coursePayable.toLocaleString("en-US")}</strong>
                      </div>
                    </div>
                    <div className="col-4">
                      <div className="portal-card p-10 p-md-12">
                        <small className="text-muted d-block">{locale === "en" ? "Paid" : "পরিশোধ"}</small>
                        <strong className="fs-6 text-success">৳{coursePaid.toLocaleString("en-US")}</strong>
                      </div>
                    </div>
                    <div className="col-4">
                      <div className="portal-card p-10 p-md-12">
                        <small className="text-muted d-block">{locale === "en" ? "Due" : "বকেয়া"}</small>
                        <strong className={`fs-6 ${courseDue > 0 ? "text-danger" : "text-success"}`}>
                          ৳{courseDue.toLocaleString("en-US")}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                {courseDue > 0 && (gw.bkashEnabled && gw.bkashConfigured || gw.nagadEnabled && gw.nagadConfigured) && (
                  <div className="d-flex flex-column gap-2 mt-14">
                    {gw.bkashEnabled && gw.bkashConfigured && (
                      <button
                        type="button"
                        disabled={paying || !scriptsReady.bkash}
                        onClick={() => startBkashCheckout(1, courseDue)}
                        data-testid="bkash-pay-course"
                        className="btn w-100 rounded-14 py-10 fw-bold shadow-sm d-flex align-items-center justify-content-center gap-8 portal-btn-bkash"
                        style={{ minHeight: 46 }}
                      >
                        <FaIcon name="wallet" className="fs-5" />
                        <span>
                          {paying
                            ? locale === "en" ? "Opening bKash..." : "বিকাশ চালু হচ্ছে..."
                            : locale === "en"
                              ? `Pay Course Fee (৳${courseDue.toLocaleString("en-US")}) with bKash`
                              : `বিকাশে কোর্স ফি দিন (৳${courseDue.toLocaleString("en-US")})`}
                        </span>
                      </button>
                    )}
                    {gw.nagadEnabled && gw.nagadConfigured && (
                      <button
                        type="button"
                        disabled={paying}
                        onClick={() => startNagadCheckout(1, courseDue)}
                        data-testid="nagad-pay-course"
                        className="btn w-100 rounded-14 py-10 fw-bold shadow-sm d-flex align-items-center justify-content-center gap-8 text-white"
                        style={{ minHeight: 46, background: "#F6921E", borderColor: "#E07D0A" }}
                      >
                        <FaIcon name="wallet" className="fs-5" />
                        <span>
                          {locale === "en"
                            ? `Pay Course Fee (৳${courseDue.toLocaleString("en-US")}) with Nagad`
                            : `নগদে কোর্স ফি দিন (৳${courseDue.toLocaleString("en-US")})`}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="col-lg-6">
              <div className="portal-card-soft p-24 h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-start gap-8 mb-14">
                    <div>
                      <h6 className="fw-bold mb-2 portal-heading">
                        {locale === "en" ? "Registration Fee (BTEB / NSDA)" : "রেজিস্ট্রেশন ফি (BTEB / NSDA)"}
                      </h6>
                      <small className="text-muted">
                        {locale === "en" ? "Board & Exam Registration Account" : "বোর্ড ও পরীক্ষা রেজিস্ট্রেশন হিসাব"}
                      </small>
                    </div>
                    {regStatus && regStatus.code !== "none" ? (
                      <span
                        data-testid="fees-reg-status-badge"
                        className={`badge bg-${regStatus.badge} ${regStatus.badge === "warning" ? "text-dark" : ""} rounded-pill px-12 py-6 flex-shrink-0`}
                      >
                        {locale === "en" ? regStatus.label : regStatus.label_bn}
                      </span>
                    ) : (
                      <span className="badge bg-secondary rounded-pill px-12 py-6 flex-shrink-0">
                        {locale === "en" ? "Not Registered" : "নিবন্ধিত নয়"}
                      </span>
                    )}
                  </div>

                  <div className="row text-center g-2">
                    <div className="col-4">
                      <div className="portal-card p-10 p-md-12">
                        <small className="text-muted d-block">{locale === "en" ? "Total" : "মোট"}</small>
                        <strong className="fs-6 portal-heading">৳{regTotal.toLocaleString("en-US")}</strong>
                      </div>
                    </div>
                    <div className="col-4">
                      <div className="portal-card p-10 p-md-12">
                        <small className="text-muted d-block">{locale === "en" ? "Paid" : "পরিশোধ"}</small>
                        <strong className="fs-6 text-success">৳{regPaid.toLocaleString("en-US")}</strong>
                      </div>
                    </div>
                    <div className="col-4">
                      <div className="portal-card p-10 p-md-12">
                        <small className="text-muted d-block">{locale === "en" ? "Due" : "বকেয়া"}</small>
                        <strong className={`fs-6 ${regDue > 0 ? "text-danger" : "text-success"}`}>
                          ৳{regDue.toLocaleString("en-US")}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                {regDue > 0 && (gw.bkashEnabled && gw.bkashConfigured || gw.nagadEnabled && gw.nagadConfigured) && (
                  <div className="d-flex flex-column gap-2 mt-14">
                    {gw.bkashEnabled && gw.bkashConfigured && (
                      <button
                        type="button"
                        disabled={paying || !scriptsReady.bkash}
                        onClick={() => startBkashCheckout(2, regDue)}
                        data-testid="bkash-pay-reg"
                        className="btn w-100 rounded-14 py-10 fw-bold shadow-sm d-flex align-items-center justify-content-center gap-8 portal-btn-bkash"
                        style={{ minHeight: 46 }}
                      >
                        <FaIcon name="wallet" className="fs-5" />
                        <span>
                          {paying
                            ? locale === "en" ? "Opening bKash..." : "বিকাশ চালু হচ্ছে..."
                            : locale === "en"
                              ? `Pay Reg Fee (৳${regDue.toLocaleString("en-US")}) with bKash`
                              : `বিকাশে রেজিঃ ফি দিন (৳${regDue.toLocaleString("en-US")})`}
                        </span>
                      </button>
                    )}
                    {gw.nagadEnabled && gw.nagadConfigured && (
                      <button
                        type="button"
                        disabled={paying}
                        onClick={() => startNagadCheckout(2, regDue)}
                        data-testid="nagad-pay-reg"
                        className="btn w-100 rounded-14 py-10 fw-bold shadow-sm d-flex align-items-center justify-content-center gap-8 text-white"
                        style={{ minHeight: 46, background: "#F6921E", borderColor: "#E07D0A" }}
                      >
                        <FaIcon name="wallet" className="fs-5" />
                        <span>
                          {locale === "en"
                            ? `Pay Reg Fee (৳${regDue.toLocaleString("en-US")}) with Nagad`
                            : `নগদে রেজিঃ ফি দিন (৳${regDue.toLocaleString("en-US")})`}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Payment Records Table + Mobile Cards */}
          <div className="portal-card p-24">
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-stretch align-items-md-center gap-12 mb-16">
              <div className="d-flex align-items-center justify-content-between gap-8">
                <h5 className="fw-bold mb-0 portal-heading">{locale === "en" ? "Payment Records & Payslips" : "পেমেন্ট রেকর্ড ও পে-স্লিপ"}</h5>
                <Link
                  href="/portal/bkash-search"
                  className="btn btn-sm rounded-pill px-12 py-4 fw-semibold portal-btn-light d-inline-flex align-items-center gap-4"
                  style={{ fontSize: 12 }}
                >
                  <FaIcon name="magnifying-glass" />
                  <span>{locale === "en" ? "Verify TrxID" : "TrxID খুঁজুন"}</span>
                </Link>
              </div>

              <div className="d-flex portal-segmented-bar rounded-12 p-1 w-100 w-md-auto">
                {(["all", "course", "reg"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterType(t)}
                    className={`portal-pill-tab flex-fill flex-md-grow-0 ${filterType === t ? "active" : ""}`}
                  >
                    {t === "all"
                      ? locale === "en" ? "All" : "সব"
                      : t === "course"
                        ? locale === "en" ? "Course Fee" : "কোর্স ফি"
                        : locale === "en" ? "Reg Fee" : "রেজিঃ ফি"}
                  </button>
                ))}
              </div>
            </div>

            {visibleFees.length === 0 ? (
              <p className="text-muted mb-0">
                {locale === "en" ? "No fee transactions found." : "কোনো পেমেন্ট লেনদেন পাওয়া যায়নি।"}
              </p>
            ) : (
              <>
                {/* Mobile Transaction Cards (< md) */}
                <div className="d-md-none d-flex flex-column gap-10" data-testid="mobile-payment-cards">
                  {visibleFees.map((f) => {
                    const isCourse = Number(f.paymentType) === 1;
                    return (
                      <div key={f.id} className="portal-card-soft p-14 d-flex flex-column gap-10">
                        <div className="d-flex align-items-center justify-content-between gap-10">
                          <div className="d-flex align-items-center gap-10 min-w-0">
                            <span
                              className="rounded-12 d-inline-flex align-items-center justify-content-center flex-shrink-0 text-white"
                              style={{
                                width: 40,
                                height: 40,
                                background: isCourse
                                  ? "linear-gradient(135deg, #4338ca, #6366f1)"
                                  : "linear-gradient(135deg, #0284c7, #38bdf8)",
                              }}
                            >
                              <FaIcon name={isCourse ? "books" : "certificate"} size={18} />
                            </span>
                            <div className="min-w-0">
                              <div className="fw-bold text-truncate portal-heading" style={{ fontSize: 14 }}>
                                {isCourse
                                  ? locale === "en" ? "Course Fee" : "কোর্স ফি"
                                  : locale === "en" ? "Registration Fee" : "রেজিস্ট্রেশন ফি"}
                              </div>
                              <div className="text-muted" style={{ fontSize: 11 }}>
                                {f.invoice_no} · {f.paiddate || "-"} · {f.channel_label}
                              </div>
                            </div>
                          </div>

                          <div className="text-end flex-shrink-0">
                            <div className="fw-bold text-success" style={{ fontSize: 16 }}>
                              ৳{Number(f.paidamount || 0).toLocaleString("en-US")}
                            </div>
                            <span className={`badge rounded-pill ${f.status === 1 ? "bg-warning text-dark" : "bg-success"}`} style={{ fontSize: 10 }}>
                              {f.status_label}
                            </span>
                          </div>
                        </div>

                        {f.paidremark && f.paidremark !== "-" && (
                          <div className="text-muted small">{f.paidremark}</div>
                        )}

                        <div className="d-flex gap-8 pt-6 border-top border-secondary border-opacity-10">
                          <button
                            type="button"
                            disabled={payslipLoadingId === f.id}
                            onClick={() => openPayslip(f.id)}
                            className="btn btn-sm rounded-12 flex-fill fw-semibold portal-btn-primary"
                            style={{ minHeight: 38 }}
                          >
                            <FaIcon name="receipt" className="me-1" />
                            {payslipLoadingId === f.id
                              ? "..."
                              : locale === "en" ? "Payslip" : "পে-স্লিপ"}
                          </button>
                          <button
                            type="button"
                            disabled={downloadingId === f.id}
                            onClick={() => downloadPayslipPdf(f.id)}
                            className="btn btn-sm rounded-12 flex-fill fw-semibold portal-btn-light"
                            style={{ minHeight: 38 }}
                          >
                            <FaIcon name="file-pdf" className="me-1" />
                            {downloadingId === f.id ? "..." : "PDF"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="table-responsive d-none d-md-block">
                  <table className="table align-middle mb-0">
                    <thead>
                      <tr>
                        <th>{locale === "en" ? "Invoice #" : "ইনভয়েস"}</th>
                        <th>{locale === "en" ? "Date" : "তারিখ"}</th>
                        <th>{locale === "en" ? "Type" : "ধরন"}</th>
                        <th>{locale === "en" ? "Method" : "মাধ্যম"}</th>
                        <th>TrxID</th>
                        <th className="text-end">{locale === "en" ? "Amount" : "পরিমাণ"}</th>
                        <th>{locale === "en" ? "Note" : "মন্তব্য"}</th>
                        <th className="text-end">{locale === "en" ? "Payslip" : "পে-স্লিপ"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleFees.map((f) => {
                        const isCourse = Number(f.paymentType) === 1;
                        return (
                          <tr key={f.id}>
                            <td className="fw-semibold font-monospace">{f.invoice_no}</td>
                            <td className="text-nowrap">{f.paiddate || "-"}</td>
                            <td>
                              <span className={`badge rounded-pill ${isCourse ? "bg-primary" : "bg-info text-dark"}`}>
                                {isCourse
                                  ? locale === "en" ? "Course Fee" : "কোর্স ফি"
                                  : locale === "en" ? "Reg Fee" : "রেজিঃ ফি"}
                              </span>
                            </td>
                            <td>
                              <span className={`badge rounded-pill ${f.is_cash ? "bg-secondary" : "bg-danger"}`}>
                                {f.channel_label}
                              </span>
                            </td>
                            <td className="font-monospace small">
                              {f.trxID ? (
                                <button
                                  type="button"
                                  onClick={() => copyTrx(f.trxID!)}
                                  className="btn btn-link btn-sm p-0 text-decoration-none font-monospace"
                                  title="Copy TrxID"
                                >
                                  {f.trxID}{" "}
                                  <FaIcon name={copiedId === f.trxID ? "check" : "copy"} className={copiedId === f.trxID ? "text-success" : "text-muted"} />
                                </button>
                              ) : (
                                <span className="text-muted">-</span>
                              )}
                            </td>
                            <td className="fw-bold text-success text-end text-nowrap">
                              ৳{Number(f.paidamount || 0).toLocaleString("en-US")}
                            </td>
                            <td>{f.paidremark || "-"}</td>
                            <td className="text-end text-nowrap">
                              <div className="d-inline-flex gap-6">
                                <button
                                  type="button"
                                  disabled={payslipLoadingId === f.id}
                                  onClick={() => openPayslip(f.id)}
                                  data-testid={`open-payslip-${f.id}`}
                                  className="btn btn-sm rounded-pill px-12 fw-semibold portal-btn-primary"
                                >
                                  <FaIcon name="receipt" className="me-1" />
                                  {payslipLoadingId === f.id
                                    ? "..."
                                    : locale === "en" ? "View" : "দেখুন"}
                                </button>
                                <button
                                  type="button"
                                  disabled={downloadingId === f.id}
                                  onClick={() => downloadPayslipPdf(f.id)}
                                  data-testid={`pdf-payslip-${f.id}`}
                                  className="btn btn-sm rounded-pill px-10 fw-semibold portal-btn-light"
                                  title="Download PDF"
                                >
                                  <FaIcon name="file-pdf" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {/* Nagad Manual TrxID Verification Modal */}
      {nagadModal && (
        <div className="modal fade show d-block" tabIndex={-1} style={{ background: "rgba(0,0,0,0.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <form onSubmit={submitNagadManual} className="modal-content">
              <div className="modal-header" style={{ background: "#F6921E", color: "#fff" }}>
                <h5 className="modal-title fw-bold mb-0">
                  {locale === "en" ? "Pay via Nagad" : "নগদে পেমেন্ট করুন"} — ৳{nagadModal.amount.toLocaleString("en-US")}
                </h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setNagadModal(null)} />
              </div>
              <div className="modal-body d-flex flex-column gap-3">
                <div className="p-3 rounded-3 border bg-light text-dark">
                  <div className="small text-muted mb-1">
                    {locale === "en" ? "Send / Pay exact amount to this Nagad number:" : "নিচের নগদ নম্বরে সঠিক পরিমাণ টাকা পাঠান:"}
                  </div>
                  <div className="d-flex align-items-center justify-content-between gap-2">
                    <strong className="fs-5 font-monospace">{gw.nagadNumber}</strong>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-dark"
                      onClick={() => copyTrx(gw.nagadNumber)}
                    >
                      {copiedId === gw.nagadNumber ? "Copied" : "Copy"}
                    </button>
                  </div>
                  {gw.nagadInstructions && (
                    <div className="small mt-2 text-muted">{gw.nagadInstructions}</div>
                  )}
                </div>
                <div>
                  <label className="form-label fw-semibold">
                    {locale === "en" ? "Your Nagad Sender Number *" : "আপনার নগদ নম্বর *"}
                  </label>
                  <input
                    type="tel"
                    required
                    pattern="01[0-9]{9}"
                    placeholder="01XXXXXXXXX"
                    className="form-control"
                    value={nagadSender}
                    onChange={(e) => setNagadSender(e.target.value)}
                  />
                </div>
                <div>
                  <label className="form-label fw-semibold">
                    {locale === "en" ? "Nagad Transaction ID (TrxID) *" : "নগদ TrxID *"}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={5}
                    placeholder="e.g. 72A1BC3D4E"
                    className="form-control font-monospace"
                    value={nagadTrx}
                    onChange={(e) => setNagadTrx(e.target.value)}
                  />
                  <div className="form-text">
                    {locale === "en"
                      ? "Submitted as Pending and marked Paid once verified by admin."
                      : "জমা দেওয়ার পর অ্যাডমিন যাচাই করে অনুমোদন করবেন।"}
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setNagadModal(null)}>
                  {locale === "en" ? "Cancel" : "বাতিল"}
                </button>
                <button
                  type="submit"
                  disabled={nagadSubmitting}
                  className="btn text-white fw-semibold"
                  style={{ background: "#F6921E", borderColor: "#E07D0A" }}
                >
                  {nagadSubmitting
                    ? locale === "en" ? "Submitting..." : "জমা হচ্ছে..."
                    : locale === "en" ? "Submit Payment" : "পেমেন্ট জমা দিন"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
