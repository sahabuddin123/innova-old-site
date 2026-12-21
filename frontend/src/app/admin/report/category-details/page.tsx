"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface CategoryDetailRow {
  serial: number;
  id: number;
  invoiceID?: string;
  invoiceDate?: string;
  day_month?: string;
  title?: string;
  description: string;
  amount: number;
  is_carry?: boolean;
}

interface PrintPageChunk {
  page: number;
  rows: CategoryDetailRow[];
  page_subtotal: number;
  page_subtotal_words: string;
}

interface CategoryDetailPayload {
  kind: "income" | "expense";
  category: { id: number; categoris: string };
  branch?: { id: number; bname: string; baddress?: string } | null;
  branch_name: string;
  branch_address?: string;
  serial_no: number;
  month?: number | null;
  year?: number | null;
  month_name_bn?: string;
  period?: { from?: string | null; to?: string | null };
  site_logo?: string | null;
  setting?: {
    site_name?: string | null;
    site_logo?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
  };
  total_amount: number;
  total_in_words: string;
  items: CategoryDetailRow[];
  print_pages?: PrintPageChunk[];
}

function toBnDigits(input: string | number): string {
  const digits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(input).replace(/\d/g, (d) => digits[Number(d)] || d);
}

function fmtBnAmountPlain(n?: number | null): string {
  return toBnDigits(Number(n ?? 0).toFixed(2));
}

function normalizeCategoryLabel(name?: string | null): string {
  if (!name) return "";
  return name.trim().replace(/\s+/g, " ").replace(/সাভিসিং/g, "সার্ভিসিং").replace(/সার্বিসিং/g, "সার্ভিসিং");
}

function VoucherHeader({ data }: { data: CategoryDetailPayload }) {
  const logoSrc =
    data.setting?.site_logo || data.site_logo
      ? assetUrl(data.setting?.site_logo || data.site_logo)
      : "/innova-logo.png";

  return (
    <>
      <div className="text-center mb-3">
        <img
          src={logoSrc}
          alt={data.setting?.site_name || "INNOVA COMPUTERS"}
          style={{ maxWidth: 150, maxHeight: 54, objectFit: "contain" }}
          onError={(e) => {
            const img = e.currentTarget as HTMLImageElement;
            if (!img.src.endsWith("/innova-logo.png")) img.src = "/innova-logo.png";
          }}
        />
      </div>
      <div className="bangla-voucher-header-grid">
        <div>প্রতিষ্ঠানের নামঃ ইনোভা কম্পিউটার্স বিডি</div>
        <div>শাখার নামঃ {data.branch_name || "-"}</div>
        <div>সিরিয়াল নংঃ {toBnDigits(String(data.serial_no ?? 1).padStart(2, "0"))}</div>
        <div>খাতের নামঃ {normalizeCategoryLabel(data.category?.categoris) || "-"}</div>
        <div>
          {data.month_name_bn
            ? `মাসের নামঃ ${data.month_name_bn}`
            : data.period?.from
              ? `সময়কালঃ ${toBnDigits(data.period.from)} - ${toBnDigits(data.period.to || "")}`
              : "সর্বসময়"}
        </div>
        <div>{data.year ? `সালঃ ${toBnDigits(data.year)} ইং` : ""}</div>
      </div>
    </>
  );
}

function CategoryDetailsContent() {
  const sp = useSearchParams();
  const kind = sp.get("type") === "income" ? "income" : "expense";
  const categoryId = sp.get("categoryId") || "";
  const branchId = sp.get("branchId") || "";
  const month = sp.get("month") || "";
  const year = sp.get("year") || "";
  const from = sp.get("from") || "";
  const to = sp.get("to") || "";
  const serial = sp.get("serial") || "";
  const categoryIds = sp.get("categoryIds") || "";

  const [data, setData] = useState<CategoryDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!categoryId) {
      setError("খাতের আইডি পাওয়া যায়নি।");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const base =
      kind === "income"
        ? `/admin/reports/income-category/${categoryId}`
        : `/admin/reports/expense-category/${categoryId}`;
    const urlPath = branchId ? `${base}/${branchId}` : base;
    const qs = new URLSearchParams();
    if (month) qs.set("month", month);
    if (year) qs.set("year", year);
    if (from && to) {
      qs.set("from", from);
      qs.set("to", to);
    }
    if (serial) qs.set("serial", serial);

    apiFetch<CategoryDetailPayload>(`${urlPath}${qs.toString() ? `?${qs}` : ""}`, { authRole: "admin" })
      .then((res) => setData(res.data || null))
      .catch((err) => setError(err instanceof Error ? err.message : "তথ্য লোড করতে ব্যর্থ হয়েছে।"))
      .finally(() => setLoading(false));
  }, [kind, categoryId, branchId, month, year, from, to, serial]);

  const backQs = new URLSearchParams();
  if (month) {
    backQs.set("tab", "monthly");
    if (branchId) backQs.set("branchId", branchId);
    backQs.set("month", month);
  } else {
    backQs.set("tab", kind === "income" ? "incomes" : "expenses");
    if (branchId) backQs.set("branchId", branchId);
    if (from) backQs.set("from", from);
    if (to) backQs.set("to", to);
    if (categoryIds) backQs.set("categoryIds", categoryIds);
  }
  const backHref = `/admin/report?${backQs.toString()}`;
  const entryViewBase = kind === "income" ? "/admin/income" : "/admin/expance";

  const printPages: PrintPageChunk[] =
    data?.print_pages && data.print_pages.length > 0
      ? data.print_pages
      : data
        ? [
            {
              page: 1,
              rows: data.items || [],
              page_subtotal: data.total_amount,
              page_subtotal_words: data.total_in_words,
            },
          ]
        : [];

  return (
    <AdminShell activeKey="reports">
      <style>{`@media print { @page { size: A4 portrait; margin: 10mm 10mm; } }`}</style>

      <div className="d-sm-flex align-items-center justify-content-between mb-3 d-print-none flex-wrap gap-2">
        <h1 className="h4 mb-0 text-primary fw-bold">
          {kind === "income" ? "আয় বিবরণ" : "ব্যয় বিবরণ"}
        </h1>
        <div className="d-flex gap-2">
          <Link href={backHref} className="btn btn-secondary btn-sm">
            Back to Report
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
      ) : data ? (
        <>
          {/* SCREEN VIEW (Exact Live Blade parity — full list, clickable descriptions to ?report=1) */}
          <div className="tile cat-voucher-screen">
            <div className="bangla-voucher-sheet">
              <VoucherHeader data={data} />

              <table className="bangla-voucher-table">
                <thead>
                  <tr>
                    <th className="text-center" style={{ width: "8%" }}>
                      ক্রঃ
                    </th>
                    <th className="text-center" style={{ width: "14%" }}>
                      তারিখ
                    </th>
                    <th className="text-center" style={{ width: "52%" }}>
                      বিবরণী
                    </th>
                    <th className="text-end" style={{ width: "26%" }}>
                      টাকার পরিমাণ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center py-3">
                        রেকর্ড নেই
                      </td>
                    </tr>
                  ) : (
                    data.items.map((item) => (
                      <tr key={item.id}>
                        <td className="text-center">&nbsp;</td>
                        <td className="text-center text-nowrap" title={item.invoiceDate || ""}>
                          {toBnDigits(item.day_month || "-")}
                        </td>
                        <td className="text-center">
                          <Link
                            href={`${entryViewBase}/${item.id}/view?report=1`}
                            className="text-decoration-none text-primary"
                          >
                            {item.description}
                          </Link>
                        </td>
                        <td className="text-end text-nowrap">{fmtBnAmountPlain(item.amount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <div className="bangla-voucher-total-area">
                <div className="bangla-voucher-words-box">
                  <strong>কথায়ঃ</strong>
                  <div className="mt-1 fw-semibold">{data.total_in_words}</div>
                </div>
                <div className="bangla-voucher-total-box">
                  <div className="label">সর্বমোট টাকার পরিমাণ অংকে</div>
                  <div className="amount">{fmtBnAmountPlain(data.total_amount)}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 mb-4 d-print-none">
            <Link href={backHref} className="btn btn-warning btn-sm fw-semibold px-3">
              <FaIcon name="arrow-left" className="me-1" />ফিরে যান
            </Link>
          </div>

          {/* PRINT VIEW (1-page A4 Portrait or multi-page 20 rows/page with পূর্বের জের + মন্তব্য + 5 signatures) */}
          <div className="cat-voucher-print">
            {printPages.map((pg, pIdx) => {
              const isLast = pIdx === printPages.length - 1;
              const isMulti = printPages.length > 1;
              const fillerCount = isMulti ? Math.max(0, 20 - pg.rows.length) : 0;

              return (
                <div
                  key={pg.page}
                  className="bangla-voucher-sheet"
                  style={!isLast ? { pageBreakAfter: "always", breakAfter: "page" } : undefined}
                >
                  <VoucherHeader data={data} />

                  <table className="bangla-voucher-table">
                    <thead>
                      <tr>
                        <th className="text-center" style={{ width: "8%" }}>
                          ক্রঃ
                        </th>
                        <th className="text-center" style={{ width: "14%" }}>
                          তারিখ
                        </th>
                        <th className="text-center" style={{ width: "52%" }}>
                          বিবরণী
                        </th>
                        <th className="text-end" style={{ width: "26%" }}>
                          টাকার পরিমাণ
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pg.rows.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="text-center">
                            রেকর্ড নেই
                          </td>
                        </tr>
                      ) : (
                        pg.rows.map((row) => (
                          <tr key={row.id}>
                            <td className="text-center">&nbsp;</td>
                            <td className="text-center">
                              {row.is_carry ? "\u00A0" : toBnDigits(row.day_month || "-")}
                            </td>
                            <td className="text-center">
                              {row.is_carry ? <strong>{row.description}</strong> : row.description}
                            </td>
                            <td className="text-end">
                              {row.is_carry ? (
                                <strong>{fmtBnAmountPlain(row.amount)}</strong>
                              ) : (
                                fmtBnAmountPlain(row.amount)
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                      {Array.from({ length: fillerCount }).map((_, fIdx) => (
                        <tr key={`fill-${fIdx}`}>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {isLast || !isMulti ? (
                    <div className="bangla-voucher-total-area">
                      <div className="bangla-voucher-words-box">
                        <strong>কথায়ঃ</strong>
                        <div className="mt-1 fw-semibold">{data.total_in_words}</div>
                      </div>
                      <div className="bangla-voucher-total-box">
                        <div className="label">সর্বমোট টাকার পরিমাণ অংকে</div>
                        <div className="amount">{fmtBnAmountPlain(data.total_amount)}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="bangla-voucher-total-area">
                      <div className="bangla-voucher-words-box">
                        <strong>পেজ সাব-টোটালঃ</strong>
                        <div className="mt-1 fw-semibold">{pg.page_subtotal_words}</div>
                      </div>
                      <div className="bangla-voucher-total-box">
                        <div className="label">পেজ সাব-টোটাল টাকা</div>
                        <div className="amount">{fmtBnAmountPlain(pg.page_subtotal)}</div>
                      </div>
                    </div>
                  )}

                  <div className="bangla-voucher-comment-section">
                    <div>মন্তব্যঃ</div>
                    <div className="bangla-voucher-comment-box">&nbsp;</div>
                  </div>

                  <div className="bangla-voucher-signatures-5">
                    <div className="sig-item">প্রস্তুতকারীর স্বাক্ষর</div>
                    <div className="sig-item">হিসাবরক্ষকের স্বাক্ষর</div>
                    <div className="sig-item">নিরীক্ষকের স্বাক্ষর</div>
                    <div className="sig-item">অডিট অফিসারের স্বাক্ষর</div>
                    <div className="sig-item">নির্বাহী পরিচালকের স্বাক্ষর</div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : null}
    </AdminShell>
  );
}

export default function CategoryDetailsPage() {
  return (
    <Suspense fallback={<div className="p-5 text-center text-muted">Loading...</div>}>
      <CategoryDetailsContent />
    </Suspense>
  );
}
