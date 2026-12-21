"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import {
  FinanceEntryStatusBadge,
  InvoiceImageWithFallback,
  formatFinanceAmount,
  formatFinanceDate,
} from "@/components/admin/FinanceEntryStatusBadge";
import { FaIcon } from "@/components/admin/FaIcon";

interface FinanceRecord {
  id: number;
  branch_id?: number | null;
  categoris_id?: number | null;
  bookNO?: string | null;
  invoiceID?: string | null;
  invoiceDate?: string | null;
  createDate?: string | null;
  title?: string | null;
  seller?: string | null;
  recever?: string | null;
  description?: string | null;
  amount?: string | number | null;
  amount_in_words?: string | null;
  month_name_bn?: string | null;
  IsActive?: number | null;
  image?: string | null;
  branches?: { id: number; bname: string } | null;
  income_category?: { id: number; categoris: string } | null;
  expanse_category?: { id: number; categoris: string } | null;
  setting?: {
    site_name?: string | null;
    site_logo?: string | null;
  };
}

interface FinanceViewPageProps {
  kind: "income" | "expense";
  recordId: string;
}

function toBnDigits(input: string | number): string {
  const digits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(input).replace(/\d/g, (d) => digits[Number(d)] || d);
}

function formatBnDateDMY(raw?: string | null): string {
  if (!raw) return "";
  const m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return toBnDigits(`${m[3]}/${m[2]}/${m[1]}`);
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return toBnDigits(raw);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear());
  return toBnDigits(`${dd}/${mm}/${yy}`);
}

function extractBnYear(raw?: string | null): string {
  if (!raw) return "";
  const m = String(raw).match(/^(\d{4})/);
  if (m) return toBnDigits(m[1]);
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? "" : toBnDigits(String(d.getFullYear()));
}

function formatBnVoucherAmount(raw?: string | number | null): string {
  if (raw === null || raw === undefined || raw === "") return "";
  const cleaned = String(raw).replace(/,/g, "").trim();
  if (cleaned === "" || Number.isNaN(Number(cleaned))) return cleaned;
  // Preserve integer presentation like live ("২০০০০") when whole number, otherwise 2 decimals
  const num = Number(cleaned);
  const formatted = Number.isInteger(num) ? String(num) : num.toFixed(2);
  return toBnDigits(formatted);
}

function FinanceViewInner({ kind, recordId }: FinanceViewPageProps) {
  const router = useRouter();
  const sp = useSearchParams();
  const isReportVoucher = sp.get("report") === "1";

  const isIncome = kind === "income";
  const endpoint = isIncome ? "/admin/incomes" : "/admin/expenses";
  const basePath = isIncome ? "/admin/income" : "/admin/expance";
  const activeKey = isReportVoucher ? "reports" : isIncome ? "incomes" : "expenses";
  const label = isIncome ? "Income" : "Expense";

  const [item, setItem] = useState<FinanceRecord | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<FinanceRecord>(`${endpoint}/${recordId}`, { authRole: "admin" })
      .then((res) => {
        if (active) setItem(res.data || null);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : `Failed to load ${label.toLowerCase()}.`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [endpoint, recordId, label]);

  const catName = isIncome
    ? item?.income_category?.categoris
    : item?.expanse_category?.categoris;

  // LIVE PARITY: ?report=1 renders exact singleRecordPrint.blade.php Bangla Voucher
  if (isReportVoucher) {
    const logoSrc = item?.setting?.site_logo ? assetUrl(item.setting.site_logo) : "/innova-logo.png";
    const invRaw = String(item?.invoiceID ?? "").trim();
    const bnVoucherNo = /^\d+$/.test(invRaw) ? toBnDigits(invRaw) : invRaw;
    const bnAmount = formatBnVoucherAmount(item?.amount);

    return (
      <AdminShell activeKey={activeKey}>
        <style>{`@media print { @page { size: A4 portrait; margin: 10mm 10mm; } }`}</style>

        <div className="d-sm-flex align-items-center justify-content-between mb-3 d-print-none flex-wrap gap-2">
          <h1 className="h4 mb-0 text-primary fw-bold">বিবরণ</h1>
          <div className="d-flex gap-2">
            <Link href={`${basePath}/${recordId}/view`} className="btn btn-outline-secondary btn-sm">
              Full Details
            </Link>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-info text-white btn-sm px-3"
            >
              <FaIcon name="printer" className="me-1" />প্রিন্ট
            </button>
          </div>
        </div>

        {error && <div className="alert alert-danger d-print-none">{error}</div>}

        {loading ? (
          <div className="tile p-4 text-center text-muted">লোড হচ্ছে...</div>
        ) : !item ? (
          <div className="tile p-4 text-center text-muted">রেকর্ড পাওয়া যায়নি।</div>
        ) : (
          <>
            <div className="tile">
              <div className="bangla-voucher-sheet single-voucher-sheet">
                <div className="text-center mb-3">
                  <img
                    src={logoSrc}
                    alt={item.setting?.site_name || "INNOVA COMPUTERS"}
                    style={{ maxWidth: 150, maxHeight: 54, objectFit: "contain" }}
                    onError={(e) => {
                      const img = e.currentTarget as HTMLImageElement;
                      if (!img.src.endsWith("/innova-logo.png")) img.src = "/innova-logo.png";
                    }}
                  />
                </div>

                <table className="bangla-voucher-meta">
                  <tbody>
                    <tr>
                      <td style={{ width: "35%" }}>প্রতিষ্ঠানের নামঃ ইনোভা কম্পিউটার্স বিডি ।</td>
                      <td style={{ width: "33%" }}>শাখার নামঃ {item.branches?.bname || ""}</td>
                      <td style={{ width: "32%" }}>ভাউচার নংঃ {bnVoucherNo}</td>
                    </tr>
                    <tr>
                      <td>খাতের নামঃ {catName || ""}</td>
                      <td>মাসের নামঃ {item.month_name_bn || ""}</td>
                      <td>সালঃ {extractBnYear(item.invoiceDate)}</td>
                    </tr>
                    <tr>
                      <td>বিক্রেতার নামঃ {item.seller || ""}</td>
                      <td>গ্রহণকারীর নামঃ {item.recever || ""}</td>
                      <td>তারিখঃ {formatBnDateDMY(item.invoiceDate)}</td>
                    </tr>
                    <tr>
                      <td colSpan={3}>
                        মেমো শিরোনামঃ <b>{item.title || ""}</b>
                      </td>
                    </tr>
                  </tbody>
                </table>

                <table className="bangla-voucher-table">
                  <thead>
                    <tr>
                      <th className="text-center" style={{ width: "70%" }}>
                        বিবরণী
                      </th>
                      <th className="text-center" style={{ width: "30%" }}>
                        টাকার পরিমাণ
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="text-center">{item.description || item.title || ""}</td>
                      <td className="text-center">{bnAmount}</td>
                    </tr>
                    <tr>
                      <td className="text-end">সর্বমোট পরিমাণ (অংকে):</td>
                      <td className="text-center">
                        <b>{bnAmount}</b>
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={2} className="text-start">
                        সর্বমোট পরিমাণ (কথায়): <b>{item.amount_in_words || ""}</b>
                      </td>
                    </tr>
                  </tbody>
                </table>

                <table className="bangla-voucher-signatures-4">
                  <tbody>
                    <tr>
                      <td className="text-start" style={{ width: "50%" }}>
                        <span className="bangla-voucher-sign-line"></span>
                        <br />
                        <span className="ps-4">গ্রহণকারীর স্বাক্ষর</span>
                      </td>
                      <td className="text-end" style={{ width: "50%" }}>
                        <span className="bangla-voucher-sign-line"></span>
                        <br />
                        <span className="pe-4">প্রস্তুতকারীর স্বাক্ষর</span>
                      </td>
                    </tr>
                    <tr>
                      <td className="text-start">
                        <span className="bangla-voucher-sign-line"></span>
                        <br />
                        <span className="ps-4">ইস্যুকারীর স্বাক্ষর</span>
                      </td>
                      <td className="text-end">
                        <span className="bangla-voucher-sign-line"></span>
                        <br />
                        <span className="pe-2">নির্বাহী পরিচালকের স্বাক্ষর</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-3 mb-4 d-print-none">
              <button
                type="button"
                onClick={() => router.back()}
                className="btn btn-warning btn-sm fw-semibold px-3"
              >
                <FaIcon name="arrow-left" className="me-1" />ফিরে যান
              </button>
            </div>
          </>
        )}
      </AdminShell>
    );
  }

  return (
    <AdminShell activeKey={activeKey}>
      <div className="d-sm-flex align-items-center justify-content-between mb-4 d-print-none">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name={isIncome ? "arrow-circle-down-left" : "arrow-circle-up-right"} className="me-2" />
          {label} #{recordId}
        </h1>
        <div className="d-flex gap-2">
          <Link href={`${basePath}/${recordId}/view?report=1`} className="btn btn-info text-white">
            <FaIcon name="printer" className="me-1" />প্রিন্ট ভাউচার
          </Link>
          <Link href={`${basePath}/${recordId}/edit`} className="btn btn-warning text-dark">
            Edit
          </Link>
          <button type="button" onClick={() => window.print()} className="btn btn-outline-primary">
            Print
          </button>
          <Link href={basePath} className="btn btn-secondary">
            Back to {label}
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="tile p-4 text-center text-muted">Loading...</div>
      ) : !item ? (
        <div className="tile p-4 text-center text-muted">Record not found.</div>
      ) : (
        <div className="row g-4">
          <div className="col-md-4">
            <div className="tile h-100">
              <h5 className="tile-title mb-3">ইনভয়েস ছবি (Invoice Image)</h5>
              <InvoiceImageWithFallback src={item.image} alt={item.title || `${label} #${item.id}`} height={320} />
            </div>
          </div>

          <div className="col-md-8">
            <div className="tile">
              <h5 className="tile-title mb-3">{isIncome ? "আয়ের বিবরণ" : "ব্যয়ের বিবরণ"} ({label} Details)</h5>
              <div className="table-responsive">
                <table className="table table-bordered align-middle mb-0">
                  <tbody>
                    <tr>
                      <th className="bg-light" style={{ width: "220px" }}>শাখার নাম (Branch)</th>
                      <td>{item.branches?.bname || "-"}</td>
                    </tr>
                    <tr>
                      <th className="bg-light">{isIncome ? "আয়ের খাত (Category)" : "ব্যয়ের খাত (Category)"}</th>
                      <td>{catName || "-"}</td>
                    </tr>
                    {isIncome && (
                      <tr>
                        <th className="bg-light">বই নং (Book No)</th>
                        <td>{item.bookNO || "-"}</td>
                      </tr>
                    )}
                    <tr>
                      <th className="bg-light">মেমো নং (Invoice ID)</th>
                      <td>{item.invoiceID || "-"}</td>
                    </tr>
                    <tr>
                      <th className="bg-light">মেমো তারিখ (Invoice Date)</th>
                      <td>{formatFinanceDate(item.invoiceDate)}</td>
                    </tr>
                    <tr>
                      <th className="bg-light">শিরোনাম (Title / Memo)</th>
                      <td>{item.title || "-"}</td>
                    </tr>
                    <tr>
                      <th className="bg-light">
                        {isIncome ? "ক্রেতার নাম (Received From / Buyer)" : "ক্রেতার নাম (Buyer / Paid To)"}
                      </th>
                      <td>{item.recever || "-"}</td>
                    </tr>
                    <tr>
                      <th className="bg-light">বিক্রেতার নাম (Seller / Accounts)</th>
                      <td>{item.seller || "-"}</td>
                    </tr>
                    <tr>
                      <th className="bg-light">টাকার পরিমাণ (Amount)</th>
                      <td className="fw-bold text-primary fs-5">{formatFinanceAmount(item.amount)} BDT</td>
                    </tr>
                    <tr>
                      <th className="bg-light">বিস্তারিত বর্ণনা (Description)</th>
                      <td className="text-break">{item.description || "-"}</td>
                    </tr>
                    <tr>
                      <th className="bg-light">এন্ট্রি তারিখ (Entry Date)</th>
                      <td>{formatFinanceDate(item.createDate)}</td>
                    </tr>
                    <tr>
                      <th className="bg-light">স্ট্যাটাস (Status)</th>
                      <td><FinanceEntryStatusBadge value={item.IsActive} /></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

export default function FinanceViewPage(props: FinanceViewPageProps) {
  return (
    <Suspense fallback={<div className="p-5 text-center text-muted">Loading...</div>}>
      <FinanceViewInner {...props} />
    </Suspense>
  );
}
