"use client";

import { useState } from "react";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface TrxResult {
  found?: boolean;
  trx_id?: string;
  invoice_no?: string;
  amount?: number | null;
  currency?: string;
  status?: string;
  date?: string;
  channel?: string;
  fee_type?: string;
}

export default function BkashSearchPage() {
  const { locale } = useLanguage();
  const [trxID, setTrxID] = useState("");
  const [result, setResult] = useState<TrxResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = trxID.trim();
    if (!cleaned) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await apiFetch<TrxResult>("/user/bkash/search-transaction", {
        method: "POST",
        authRole: "user",
        body: { trxID: cleaned },
      });
      if (res.data && res.data.found) {
        setResult(res.data);
      } else {
        setError(
          locale === "en"
            ? "Transaction not found — please check the TrxID and try again."
            : "ট্রানজেকশন পাওয়া যায়নি — অনুগ্রহ করে সঠিক TrxID যাচাই করে আবার চেষ্টা করুন।"
        );
      }
    } catch {
      setError(
        locale === "en"
          ? "Transaction not found — please check the TrxID and try again."
          : "ট্রানজেকশন পাওয়া যায়নি — অনুগ্রহ করে সঠিক TrxID যাচাই করে আবার চেষ্টা করুন।"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-16">
      <div className="portal-card-lavender p-24">
        <div className="d-flex align-items-center gap-10 mb-8">
          <span
            className="rounded-12 d-inline-flex align-items-center justify-content-center text-white flex-shrink-0"
            style={{ width: 40, height: 40, background: "#e2136e" }}
          >
            <FaIcon name="magnifying-glass" className="fs-5" />
          </span>
          <div>
            <h5 className="fw-bold mb-0 portal-heading">
              {locale === "en" ? "Verify bKash Transaction" : "বিকাশ ট্রানজেকশন যাচাই"}
            </h5>
            <small className="text-muted">
              {locale === "en"
                ? "Enter your bKash TrxID to check payment status"
                : "আপনার বিকাশ TrxID দিয়ে পেমেন্ট স্ট্যাটাস যাচাই করুন"}
            </small>
          </div>
        </div>

        <form onSubmit={handleSearch} className="d-flex flex-column flex-sm-row gap-10 mt-14">
          <input
            type="text"
            required
            value={trxID}
            onChange={(e) => setTrxID(e.target.value)}
            placeholder={locale === "en" ? "Enter bKash TrxID (e.g. 9G7H2K...)" : "বিকাশ TrxID লিখুন (যেমন: 9G7H2K...)"}
            className="form-control rounded-14 px-16"
            style={{ minHeight: 46 }}
          />
          <button
            type="submit"
            disabled={loading}
            className="btn rounded-14 px-24 fw-bold portal-btn-bkash flex-shrink-0"
            style={{ minHeight: 46 }}
          >
            {loading
              ? locale === "en" ? "Searching..." : "খোঁজা হচ্ছে..."
              : locale === "en" ? "Search TrxID" : "যাচাই করুন"}
          </button>
        </form>
      </div>

      {error && (
        <div className="alert alert-warning mb-0 rounded-16 d-flex align-items-center gap-10" data-testid="bkash-friendly-error">
          <FaIcon name="info" className="fs-5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="portal-card p-24" data-testid="bkash-verified-result">
          <div className="d-flex align-items-center justify-content-between gap-10 mb-14">
            <h6 className="fw-bold mb-0 portal-heading">
              {locale === "en" ? "Transaction Verified" : "ট্রানজেকশন যাচাই হয়েছে"}
            </h6>
            <span className="badge bg-success rounded-pill px-12 py-6">
              {result.status || "Completed"}
            </span>
          </div>
          <div className="d-flex flex-column gap-8 small">
            <div className="d-flex justify-content-between border-bottom border-secondary border-opacity-10 pb-6">
              <span className="text-muted">TrxID</span>
              <strong className="font-monospace">{result.trx_id || "-"}</strong>
            </div>
            {result.invoice_no && (
              <div className="d-flex justify-content-between border-bottom border-secondary border-opacity-10 pb-6">
                <span className="text-muted">{locale === "en" ? "Invoice #" : "ইনভয়েস"}</span>
                <strong className="font-monospace">{result.invoice_no}</strong>
              </div>
            )}
            <div className="d-flex justify-content-between border-bottom border-secondary border-opacity-10 pb-6">
              <span className="text-muted">{locale === "en" ? "Amount" : "পরিমাণ"}</span>
              <strong className="text-success">
                {result.amount != null ? `৳${Number(result.amount).toLocaleString("en-US")}` : "-"}
              </strong>
            </div>
            <div className="d-flex justify-content-between border-bottom border-secondary border-opacity-10 pb-6">
              <span className="text-muted">{locale === "en" ? "Channel" : "মাধ্যম"}</span>
              <strong>{result.channel || "bKash"}</strong>
            </div>
            {result.fee_type && (
              <div className="d-flex justify-content-between border-bottom border-secondary border-opacity-10 pb-6">
                <span className="text-muted">{locale === "en" ? "Fee Type" : "ফিয়ের ধরন"}</span>
                <strong>{result.fee_type}</strong>
              </div>
            )}
            <div className="d-flex justify-content-between">
              <span className="text-muted">{locale === "en" ? "Date" : "তারিখ"}</span>
              <strong>{result.date || "-"}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
