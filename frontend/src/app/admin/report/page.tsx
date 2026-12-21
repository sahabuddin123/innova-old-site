"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

type ReportTab = "summary" | "incomes" | "expenses" | "monthly" | "yearly";

interface YearlyReportPayload {
  report_title: string;
  setting?: ReportSetting;
  year: number;
  branch?: BranchItem | null;
  branch_name: string;
  months: Array<{
    month: number;
    month_param: string;
    month_name_bn: string;
    month_name_en: string;
    income: number;
    expense: number;
    net: number;
  }>;
  income_categories: Array<{ serial: number; category_id: number; category_name: string; entry_count: number; total_amount: number }>;
  expense_categories: Array<{ serial: number; category_id: number; category_name: string; entry_count: number; total_amount: number }>;
  total_income: number;
  total_income_words: string;
  total_expense: number;
  total_expense_words: string;
  net_balance: number;
  net_balance_words: string;
  generated_at: string;
}

interface BranchItem {
  id: number;
  bname: string;
  baddress?: string;
}

interface CategoryItem {
  id: number;
  categoris: string;
  branch_id?: number;
}

interface DeduplicatedCategoryOption {
  value: string; // comma-separated IDs e.g. "1" or "1,45"
  label: string;
}

interface GroupedCategoryRow {
  serial: number;
  categoris_id: number;
  category_name: string;
  entry_count: number;
  total_amount: number;
}

interface SummaryPayload {
  total_income: number;
  total_expense: number;
  total_student_fees: number;
  net_balance: number;
  income_only_net?: number;
  branch_breakdown?: Array<{
    branch_id: number;
    branch_name: string;
    total_income: number;
    total_expense: number;
    net_balance: number;
  }>;
  branches?: BranchItem[];
}

interface ReportSetting {
  site_name?: string | null;
  site_logo?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
}

interface CategoryReportPayload {
  report_title: string;
  setting?: ReportSetting;
  generated_at: string;
  branch?: BranchItem | null;
  branch_name: string;
  selected_category?: CategoryItem | null;
  period: { from?: string | null; to?: string | null };
  grouped_categories: GroupedCategoryRow[];
  total_amount: number;
  total_in_words: string;
  categories: CategoryItem[];
}

interface MonthlyReportPayload {
  report_title: string;
  site_logo?: string | null;
  setting?: ReportSetting;
  branch: BranchItem;
  month_param: string;
  month: number;
  year: number;
  month_name_bn: string;
  income_rows: Array<{ serial: number; category_id: number; category_name: string; total_amount: number }>;
  expense_rows: Array<{ serial: number; category_id: number; category_name: string; total_amount: number }>;
  grand_income: number;
  grand_income_words: string;
  grand_expense: number;
  grand_expense_words: string;
  balance: {
    this_month_income: number;
    this_month_expense: number;
    deficit: number;
    surplus: number;
    previous_month_deficit: number;
    previous_month_surplus: number;
    cumulative_income: number;
    cumulative_expense: number;
    cumulative_deficit: number;
    cumulative_surplus: number;
  };
}

function fmtMoney(n?: number | string | null): string {
  const num = Number(n ?? 0);
  if (!Number.isFinite(num)) return "0.00";
  return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function toBnDigits(input: string | number): string {
  const digits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(input).replace(/\d/g, (d) => digits[Number(d)] || d);
}

function normalizeCategoryLabel(name?: string | null): string {
  if (!name) return "";
  return name.trim().replace(/\s+/g, " ").replace(/সাভিসিং/g, "সার্ভিসিং").replace(/সার্বিসিং/g, "সার্ভিসিং");
}

function deduplicateCategories(list: CategoryItem[], branchId: string): DeduplicatedCategoryOption[] {
  const scoped = branchId ? list.filter((c) => !c.branch_id || String(c.branch_id) === branchId) : list;
  const byLabel = new Map<string, number[]>();
  scoped.forEach((c) => {
    const label = normalizeCategoryLabel(c.categoris);
    if (!label) return;
    const ids = byLabel.get(label) || [];
    ids.push(c.id);
    byLabel.set(label, ids);
  });
  return Array.from(byLabel.entries())
    .sort((a, b) => a[0].localeCompare(b[0], "bn"))
    .map(([label, ids]) => ({
      value: ids.join(","),
      label,
    }));
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (val: string | number) => {
    const s = String(val ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csvContent = "\uFEFF" + [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

function getDefaultMonthParam(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function getDefaultMonthRange(): { from: string; to: string } {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const lastDay = String(new Date(y, d.getMonth() + 1, 0).getDate()).padStart(2, "0");
  return { from: `${y}-${m}-01`, to: `${y}-${m}-${lastDay}` };
}

function ReportPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTab = searchParams.get("tab") as ReportTab | null;
  const urlBranchId = searchParams.get("branchId") || "";
  const urlMonth = searchParams.get("month") || "";
  const urlFrom = searchParams.get("from") || "";
  const urlTo = searchParams.get("to") || "";
  const urlYear = searchParams.get("year") || "";
  const urlCategory = searchParams.get("categoryIds") || "";

  const initialTab: ReportTab =
    urlTab && ["summary", "incomes", "expenses", "monthly", "yearly"].includes(urlTab) ? urlTab : "incomes";

  const [tab, setTab] = useState<ReportTab>(initialTab);
  const [branches, setBranches] = useState<BranchItem[]>([]);

  const defRange = useMemo(() => getDefaultMonthRange(), []);

  // Summary state
  const [sumBranchId, setSumBranchId] = useState(initialTab === "summary" ? urlBranchId : "");
  const [sumFrom, setSumFrom] = useState(initialTab === "summary" ? urlFrom : "");
  const [sumTo, setSumTo] = useState(initialTab === "summary" ? urlTo : "");
  const [summaryData, setSummaryData] = useState<SummaryPayload | null>(null);

  // Income report state
  const [incBranchId, setIncBranchId] = useState(initialTab === "incomes" ? urlBranchId : "");
  const [incCategoryIds, setIncCategoryIds] = useState(initialTab === "incomes" ? urlCategory : "");
  const [incFrom, setIncFrom] = useState(initialTab === "incomes" && urlFrom ? urlFrom : defRange.from);
  const [incTo, setIncTo] = useState(initialTab === "incomes" && urlTo ? urlTo : defRange.to);
  const [incomeReport, setIncomeReport] = useState<CategoryReportPayload | null>(null);

  // Expense report state
  const [expBranchId, setExpBranchId] = useState(initialTab === "expenses" ? urlBranchId : "");
  const [expCategoryIds, setExpCategoryIds] = useState(initialTab === "expenses" && urlCategory ? urlCategory : "all");
  const [expFrom, setExpFrom] = useState(initialTab === "expenses" && urlFrom ? urlFrom : defRange.from);
  const [expTo, setExpTo] = useState(initialTab === "expenses" && urlTo ? urlTo : defRange.to);
  const [expenseReport, setExpenseReport] = useState<CategoryReportPayload | null>(null);

  // Monthly financial statement state (preserves branchId + month when returning from drill-down!)
  const [monBranchId, setMonBranchId] = useState(initialTab === "monthly" && urlBranchId ? urlBranchId : "1");
  const [monMonth, setMonMonth] = useState(initialTab === "monthly" && urlMonth ? urlMonth : getDefaultMonthParam());
  const [monthlyReport, setMonthlyReport] = useState<MonthlyReportPayload | null>(null);

  // Yearly report state
  const [yrBranchId, setYrBranchId] = useState(initialTab === "yearly" ? urlBranchId : "1");
  const [yrYear, setYrYear] = useState(initialTab === "yearly" && urlYear ? urlYear : String(new Date().getFullYear()));
  const [yearlyReport, setYearlyReport] = useState<YearlyReportPayload | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (urlTab && ["summary", "incomes", "expenses", "monthly", "yearly"].includes(urlTab)) {
      setTab(urlTab);
      if (urlTab === "monthly") {
        if (urlBranchId) setMonBranchId(urlBranchId);
        if (urlMonth) setMonMonth(urlMonth);
      } else if (urlTab === "yearly") {
        if (searchParams.has("branchId")) setYrBranchId(urlBranchId);
        if (urlYear) setYrYear(urlYear);
      } else if (urlTab === "incomes") {
        if (urlBranchId !== undefined && searchParams.has("branchId")) setIncBranchId(urlBranchId);
        if (urlFrom) setIncFrom(urlFrom);
        if (urlTo) setIncTo(urlTo);
        if (urlCategory) setIncCategoryIds(urlCategory);
      } else if (urlTab === "expenses") {
        if (urlBranchId !== undefined && searchParams.has("branchId")) setExpBranchId(urlBranchId);
        if (urlFrom) setExpFrom(urlFrom);
        if (urlTo) setExpTo(urlTo);
        if (urlCategory) setExpCategoryIds(urlCategory);
      }
    }
  }, [urlTab, urlBranchId, urlMonth, urlFrom, urlTo, urlCategory, searchParams]);

  useEffect(() => {
    apiFetch<{ branches?: BranchItem[] }>("/admin/reports/filters", { authRole: "admin" })
      .then((res) => {
        setBranches(Array.isArray(res.data?.branches) ? res.data.branches : []);
      })
      .catch(() => {});
  }, []);

  function syncUrl(paramsObj: Record<string, string>) {
    const qs = new URLSearchParams();
    Object.entries(paramsObj).forEach(([k, v]) => {
      if (v !== "") qs.set(k, v);
    });
    router.replace(`/admin/report?${qs.toString()}`, { scroll: false });
  }

  function switchTab(next: ReportTab) {
    setTab(next);
    setError("");
    if (next === "monthly") {
      syncUrl({ tab: next, branchId: monBranchId, month: monMonth });
    } else if (next === "yearly") {
      syncUrl({ tab: next, branchId: yrBranchId, year: yrYear });
    } else if (next === "incomes") {
      syncUrl({ tab: next, branchId: incBranchId, from: incFrom, to: incTo, categoryIds: incCategoryIds });
    } else if (next === "expenses") {
      syncUrl({ tab: next, branchId: expBranchId, from: expFrom, to: expTo, categoryIds: expCategoryIds });
    } else {
      syncUrl({ tab: next, branchId: sumBranchId, from: sumFrom, to: sumTo });
    }
  }

  async function fetchSummary(bId = sumBranchId, f = sumFrom, t = sumTo) {
    if ((f && !t) || (!f && t)) {
      setError("অনুগ্রহ করে শুরুর এবং শেষের তারিখ নির্বাচন করুন।");
      return;
    }
    if (f && t && f > t) {
      setError("শুরুর তারিখ শেষের তারিখের পরে হতে পারবে না।");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (bId) qs.set("branch_id", bId);
      if (f && t) {
        qs.set("from", f);
        qs.set("to", t);
      }
      const res = await apiFetch<SummaryPayload>(`/admin/reports/summary${qs.toString() ? `?${qs}` : ""}`, { authRole: "admin" });
      setSummaryData(res.data || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load summary report.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchIncomeReport(bId = incBranchId, cIds = incCategoryIds, f = incFrom, t = incTo) {
    if (!f || !t) {
      setError("অনুগ্রহ করে শুরুর তারিখ এবং শেষের তারিখ নির্বাচন করুন।");
      return;
    }
    if (f > t) {
      setError("শুরুর তারিখ শেষের তারিখের পরে হতে পারবে না।");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (bId) qs.set("branch_id", bId);
      if (cIds && cIds !== "all") qs.set("categoris_ids", cIds);
      qs.set("from", f);
      qs.set("to", t);
      const res = await apiFetch<CategoryReportPayload>(`/admin/reports/incomes?${qs.toString()}`, { authRole: "admin" });
      setIncomeReport(res.data || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load income report.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchExpenseReport(bId = expBranchId, cIds = expCategoryIds, f = expFrom, t = expTo) {
    if (!cIds) {
      setError("অনুগ্রহ করে একটি ব্যয়ের খাত অথবা সকল খাত নির্বাচন করুন।");
      return;
    }
    if (!f || !t) {
      setError("অনুগ্রহ করে শুরুর তারিখ এবং শেষের তারিখ নির্বাচন করুন।");
      return;
    }
    if (f > t) {
      setError("শুরুর তারিখ শেষের তারিখের পরে হতে পারবে না।");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (bId) qs.set("branch_id", bId);
      if (cIds && cIds !== "all") qs.set("categoris_ids", cIds);
      qs.set("from", f);
      qs.set("to", t);
      const res = await apiFetch<CategoryReportPayload>(`/admin/reports/expenses?${qs.toString()}`, { authRole: "admin" });
      setExpenseReport(res.data || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load expense report.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchMonthlyReport(bId = monBranchId, m = monMonth) {
    if (!bId) {
      setError("অনুগ্রহ করে শাখা নির্বাচন করুন।");
      return;
    }
    if (!m) {
      setError("অনুগ্রহ করে মাস এবং সাল নির্বাচন করুন।");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ branch_id: bId, month: m });
      const res = await apiFetch<MonthlyReportPayload>(`/admin/reports/monthly?${qs.toString()}`, { authRole: "admin" });
      setMonthlyReport(res.data || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load monthly financial report.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchYearlyReport(bId = yrBranchId, y = yrYear) {
    if (!y || !/^\d{4}$/.test(y)) {
      setError("অনুগ্রহ করে সঠিক সাল নির্বাচন করুন।");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ year: y });
      if (bId) qs.set("branch_id", bId);
      const res = await apiFetch<YearlyReportPayload>(`/admin/reports/yearly?${qs.toString()}`, { authRole: "admin" });
      setYearlyReport(res.data || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load yearly financial report.");
    } finally {
      setLoading(false);
    }
  }

  // Load current tab data whenever tab or URL-restored parameters change
  useEffect(() => {
    if (tab === "summary") fetchSummary(sumBranchId, sumFrom, sumTo);
    if (tab === "incomes") fetchIncomeReport(incBranchId, incCategoryIds, incFrom, incTo);
    if (tab === "expenses") fetchExpenseReport(expBranchId, expCategoryIds, expFrom, expTo);
    if (tab === "monthly") fetchMonthlyReport(monBranchId, monMonth);
    if (tab === "yearly") fetchYearlyReport(yrBranchId, yrYear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, urlBranchId, urlMonth, urlYear, urlFrom, urlTo, urlCategory]);

  const incomeCategoryOptions = useMemo(
    () => deduplicateCategories(incomeReport?.categories || [], incBranchId),
    [incomeReport?.categories, incBranchId]
  );

  const expenseCategoryOptions = useMemo(
    () => deduplicateCategories(expenseReport?.categories || [], expBranchId),
    [expenseReport?.categories, expBranchId]
  );

  function handleExportCsv() {
    if (tab === "summary" && summaryData) {
      downloadCsv(
        `financial-summary-${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date())}.csv`,
        ["Branch", "Total Income (BDT)", "Total Expense (BDT)", "Net Balance (BDT)"],
        (summaryData.branch_breakdown || []).map((r) => [r.branch_name, r.total_income.toFixed(2), r.total_expense.toFixed(2), r.net_balance.toFixed(2)])
      );
    } else if (tab === "incomes" && incomeReport) {
      downloadCsv(
        `income-report-${incFrom}-to-${incTo}.csv`,
        ["Serial", "Category Name", "Entries", "Total Income (BDT)"],
        [
          ...incomeReport.grouped_categories.map((r) => [r.serial, normalizeCategoryLabel(r.category_name), r.entry_count, r.total_amount.toFixed(2)]),
          ["", "সর্বমোট", "", incomeReport.total_amount.toFixed(2)],
        ]
      );
    } else if (tab === "expenses" && expenseReport) {
      downloadCsv(
        `expense-report-${expFrom}-to-${expTo}.csv`,
        ["Serial", "Category Name", "Entries", "Total Expense (BDT)"],
        [
          ...expenseReport.grouped_categories.map((r) => [r.serial, normalizeCategoryLabel(r.category_name), r.entry_count, r.total_amount.toFixed(2)]),
          ["", "সর্বমোট", "", expenseReport.total_amount.toFixed(2)],
        ]
      );
    } else if (tab === "monthly" && monthlyReport) {
      const rows: Array<Array<string | number>> = [];
      monthlyReport.income_rows.forEach((r) => rows.push(["আয়", r.serial, normalizeCategoryLabel(r.category_name), r.total_amount.toFixed(2)]));
      rows.push(["আয়", "", "সর্বমোট আয়", monthlyReport.grand_income.toFixed(2)]);
      monthlyReport.expense_rows.forEach((r) => rows.push(["ব্যয়", r.serial, normalizeCategoryLabel(r.category_name), r.total_amount.toFixed(2)]));
      rows.push(["ব্যয়", "", "সর্বমোট ব্যয়", monthlyReport.grand_expense.toFixed(2)]);
      downloadCsv(`monthly-report-${monthlyReport.branch.bname}-${monthlyReport.month_param}.csv`, ["ধরণ", "ক্রমিক", "খাতের নাম", "টাকার পরিমাণ"], rows);
    } else if (tab === "yearly" && yearlyReport) {
      downloadCsv(
        `yearly-report-${yearlyReport.year}.csv`,
        ["Month", "Income (BDT)", "Expense (BDT)", "Net Balance (BDT)"],
        [
          ...yearlyReport.months.map((m) => [m.month_name_en, m.income.toFixed(2), m.expense.toFixed(2), m.net.toFixed(2)]),
          ["TOTAL", yearlyReport.total_income.toFixed(2), yearlyReport.total_expense.toFixed(2), yearlyReport.net_balance.toFixed(2)],
        ]
      );
    }
  }

  return (
    <AdminShell activeKey="reports">
      <div className="d-sm-flex align-items-center justify-content-between mb-4 d-print-none flex-wrap gap-2">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="chart-line" />
          {tab === "incomes"
            ? "আয়ের রিপোর্ট"
            : tab === "expenses"
              ? "ব্যয়ের রিপোর্ট"
              : tab === "monthly"
                ? "মাসিক অর্থনৈতিক প্রতিবেদন"
                : tab === "yearly"
                  ? "বার্ষিক অর্থনৈতিক প্রতিবেদন (Yearly Report)"
                  : "Financial Report Summary"}
        </h1>
        <div className="d-flex flex-wrap gap-2">
          <Link href="/admin/report/fee-reconciliation" className="btn btn-outline-info btn-sm text-nowrap">
            <FaIcon name="git-diff" className="me-1" />Fee Reconciliation
          </Link>
          <Link href="/admin/report/batch" className="btn btn-outline-dark btn-sm text-nowrap">
            <FaIcon name="table" className="me-1" />Batch Reports
          </Link>
          <button type="button" onClick={handleExportCsv} className="btn btn-outline-primary btn-sm text-nowrap">
            <FaIcon name="file-csv" className="me-1" />Export CSV
          </button>
          <button type="button" onClick={() => window.print()} className="btn btn-success btn-sm text-nowrap">
            <FaIcon name="printer" className="me-1" />প্রিন্ট করুন
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="mb-3 d-print-none overflow-x-auto pb-1" style={{ WebkitOverflowScrolling: "touch" }}>
        <ul className="nav nav-pills flex-nowrap flex-md-wrap gap-2" style={{ width: "max-content", maxWidth: "100%" }}>
          {[
            { key: "incomes" as const, label: "আয়ের রিপোর্ট", icon: "ph-arrow-circle-down-left" },
            { key: "expenses" as const, label: "ব্যয়ের রিপোর্ট", icon: "ph-arrow-circle-up-right" },
            { key: "monthly" as const, label: "মাসিক অর্থনৈতিক প্রতিবেদন", icon: "ph-calendar-blank" },
            { key: "yearly" as const, label: "বার্ষিক প্রতিবেদন (Yearly)", icon: "ph-calendar-dots" },
            { key: "summary" as const, label: "Summary Overview", icon: "ph-chart-pie-slice" },
          ].map((item) => (
            <li key={item.key} className="nav-item">
              <button
                type="button"
                onClick={() => switchTab(item.key)}
                className={`btn btn-sm ${tab === item.key ? "btn-primary" : "btn-outline-secondary"}`}
              >
                <FaIcon name={item.icon.replace(/^ph-/, "")} className="me-1" />
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {error && <div className="alert alert-danger d-print-none">{error}</div>}

      {/* TAB 1: INCOME REPORT */}
      {tab === "incomes" && (
        <>
          <div className="tile d-print-none">
            <h3 className="tile-title mb-3">আয়ের রিপোর্ট ফিল্টার</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                syncUrl({ tab: "incomes", branchId: incBranchId, from: incFrom, to: incTo, categoryIds: incCategoryIds });
                fetchIncomeReport();
              }}
            >
              <div className="row g-3 align-items-end">
                <div className="col-md-3">
                  <label className="form-label fw-semibold" htmlFor="inc_branch_id">
                    শাখা নির্বাচন করুন
                  </label>
                  <select
                    id="inc_branch_id"
                    className="form-select form-select-sm"
                    value={incBranchId}
                    onChange={(e) => {
                      setIncBranchId(e.target.value);
                      setIncCategoryIds("");
                    }}
                  >
                    <option value="">সকল শাখা</option>
                    {branches.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.bname}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label fw-semibold" htmlFor="inc_category_id">
                    খাত নির্বাচন করুন
                  </label>
                  <select
                    id="inc_category_id"
                    className="form-select form-select-sm"
                    value={incCategoryIds}
                    onChange={(e) => setIncCategoryIds(e.target.value)}
                  >
                    <option value="">সকল খাত</option>
                    {incomeCategoryOptions.map((opt) => (
                      <option key={opt.label} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-2">
                  <label className="form-label fw-semibold" htmlFor="inc_from">
                    শুরুর তারিখ <span className="text-danger">*</span>
                  </label>
                  <input
                    id="inc_from"
                    type="date"
                    className="form-control form-control-sm"
                    value={incFrom}
                    onChange={(e) => setIncFrom(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label fw-semibold" htmlFor="inc_to">
                    শেষের তারিখ <span className="text-danger">*</span>
                  </label>
                  <input
                    id="inc_to"
                    type="date"
                    className="form-control form-control-sm"
                    value={incTo}
                    onChange={(e) => setIncTo(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-2 d-flex gap-1">
                  <button type="submit" className="btn btn-primary btn-sm flex-grow-1" disabled={loading}>
                    {loading ? "লোড হচ্ছে..." : "রিপোর্ট দেখুন"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    title="২০২৪–২০২৬ সম্পূর্ণ সময়কাল"
                    onClick={() => {
                      setIncFrom("2024-01-01");
                      setIncTo("2026-12-31");
                      syncUrl({ tab: "incomes", branchId: incBranchId, from: "2024-01-01", to: "2026-12-31", categoryIds: incCategoryIds });
                      fetchIncomeReport(incBranchId, incCategoryIds, "2024-01-01", "2026-12-31");
                    }}
                  >
                    24-26
                  </button>
                </div>
              </div>
            </form>
          </div>

          <div className="tile">
            {loading ? (
              <div className="p-4 text-center text-muted">লোড হচ্ছে...</div>
            ) : incomeReport ? (
              <div>
                <div className="text-center mb-3">
                  <img
                    src={incomeReport.setting?.site_logo ? assetUrl(incomeReport.setting.site_logo) : "/innova-logo.png"}
                    alt={incomeReport.setting?.site_name || "Institute Logo"}
                    style={{ height: 44, objectFit: "contain" }}
                    className="mb-1"
                    onError={(e) => {
                      const img = e.currentTarget as HTMLImageElement;
                      if (!img.src.endsWith("/innova-logo.png")) img.src = "/innova-logo.png";
                    }}
                  />
                  {incomeReport.setting?.site_name && (
                    <div className="fw-bold text-primary">{incomeReport.setting.site_name}</div>
                  )}
                  {(incomeReport.setting?.phone || incomeReport.setting?.email) && (
                    <div className="small text-muted">
                      {[incomeReport.setting?.phone, incomeReport.setting?.email].filter(Boolean).join(" • ")}
                    </div>
                  )}
                  <h4 className="fw-bold mb-1 mt-1 text-dark">আয়ের রিপোর্ট</h4>
                  <div className="small text-muted fw-semibold">রিপোর্ট জেনারেটেড: {incomeReport.generated_at}</div>
                  <div className="mt-1">
                    শাখা: <strong>{incomeReport.branch_name.replace(" (All Branches)", "")}</strong>
                    <br />
                    রিপোর্ট সময়কাল: <strong>{incomeReport.period.from}</strong> থেকে <strong>{incomeReport.period.to}</strong>
                  </div>
                </div>

                <div className="table-responsive">
                  <table className="table table-bordered align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th className="text-center" style={{ width: 80 }}>
                          ক্রমিক
                        </th>
                        <th>খাতের নাম</th>
                        <th className="text-center" style={{ width: 100 }}>
                          সংখ্যা
                        </th>
                        <th className="text-end" style={{ width: 200 }}>
                          মোট আয় (৳)
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {incomeReport.grouped_categories.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="text-center text-muted py-4">
                            নির্বাচিত সময়ে কোনো আয় রেকর্ড পাওয়া যায়নি।
                          </td>
                        </tr>
                      ) : (
                        incomeReport.grouped_categories.map((row) => (
                          <tr key={row.categoris_id}>
                            <td className="text-center">{toBnDigits(row.serial)}</td>
                            <td>
                              <Link
                                href={`/admin/report/category-details?type=income&categoryId=${row.categoris_id}&branchId=${incBranchId || ""}&from=${incFrom}&to=${incTo}&serial=${row.serial}&categoryIds=${encodeURIComponent(incCategoryIds || "")}`}
                                className="text-decoration-none fw-semibold text-dark"
                              >
                                {normalizeCategoryLabel(row.category_name)}
                              </Link>
                            </td>
                            <td className="text-center">{toBnDigits(row.entry_count)}</td>
                            <td className="text-end fw-semibold">৳ {fmtMoney(row.total_amount)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="table-light fw-bold">
                        <td colSpan={3} className="text-end">
                          সর্বমোট
                        </td>
                        <td className="text-end text-success fs-6">৳ {fmtMoney(incomeReport.total_amount)}</td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="fw-semibold text-center bg-light">
                          কথায়: {incomeReport.total_in_words}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        </>
      )}

      {/* TAB 2: EXPENSE CATEGORY REPORT */}
      {tab === "expenses" && (
        <>
          <div className="tile d-print-none">
            <h3 className="tile-title mb-3">ব্যয়ের রিপোর্ট ফিল্টার</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                syncUrl({ tab: "expenses", branchId: expBranchId, from: expFrom, to: expTo, categoryIds: expCategoryIds });
                fetchExpenseReport();
              }}
            >
              <div className="row g-3 align-items-end">
                <div className="col-md-3">
                  <label className="form-label fw-semibold" htmlFor="exp_branch_id">
                    শাখা নির্বাচন করুন
                  </label>
                  <select
                    id="exp_branch_id"
                    className="form-select form-select-sm"
                    value={expBranchId}
                    onChange={(e) => {
                      setExpBranchId(e.target.value);
                      setExpCategoryIds("all");
                    }}
                  >
                    <option value="">সকল শাখা</option>
                    {branches.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.bname}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label fw-semibold" htmlFor="exp_category_id">
                    ব্যয়ের খাত <span className="text-danger">*</span>
                  </label>
                  <select
                    id="exp_category_id"
                    className="form-select form-select-sm"
                    value={expCategoryIds}
                    onChange={(e) => setExpCategoryIds(e.target.value)}
                    required
                  >
                    <option value="">-- খাত নির্বাচন করুন --</option>
                    <option value="all">সকল খাত</option>
                    {expenseCategoryOptions.map((opt) => (
                      <option key={opt.label} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-2">
                  <label className="form-label fw-semibold" htmlFor="exp_from">
                    শুরুর তারিখ <span className="text-danger">*</span>
                  </label>
                  <input
                    id="exp_from"
                    type="date"
                    className="form-control form-control-sm"
                    value={expFrom}
                    onChange={(e) => setExpFrom(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label fw-semibold" htmlFor="exp_to">
                    শেষের তারিখ <span className="text-danger">*</span>
                  </label>
                  <input
                    id="exp_to"
                    type="date"
                    className="form-control form-control-sm"
                    value={expTo}
                    onChange={(e) => setExpTo(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-2 d-flex gap-1">
                  <button type="submit" className="btn btn-primary btn-sm flex-grow-1" disabled={loading}>
                    {loading ? "লোড হচ্ছে..." : "রিপোর্ট দেখুন"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    title="২০২৪–২০২৬ সম্পূর্ণ সময়কাল"
                    onClick={() => {
                      setExpFrom("2024-01-01");
                      setExpTo("2026-12-31");
                      syncUrl({ tab: "expenses", branchId: expBranchId, from: "2024-01-01", to: "2026-12-31", categoryIds: expCategoryIds });
                      fetchExpenseReport(expBranchId, expCategoryIds, "2024-01-01", "2026-12-31");
                    }}
                  >
                    24-26
                  </button>
                </div>
              </div>
            </form>
          </div>

          <div className="tile">
            {loading ? (
              <div className="p-4 text-center text-muted">লোড হচ্ছে...</div>
            ) : expenseReport ? (
              <div>
                <div className="text-center mb-3">
                  <img
                    src={expenseReport.setting?.site_logo ? assetUrl(expenseReport.setting.site_logo) : "/innova-logo.png"}
                    alt={expenseReport.setting?.site_name || "Institute Logo"}
                    style={{ height: 44, objectFit: "contain" }}
                    className="mb-1"
                    onError={(e) => {
                      const img = e.currentTarget as HTMLImageElement;
                      if (!img.src.endsWith("/innova-logo.png")) img.src = "/innova-logo.png";
                    }}
                  />
                  {expenseReport.setting?.site_name && (
                    <div className="fw-bold text-primary">{expenseReport.setting.site_name}</div>
                  )}
                  {(expenseReport.setting?.phone || expenseReport.setting?.email) && (
                    <div className="small text-muted">
                      {[expenseReport.setting?.phone, expenseReport.setting?.email].filter(Boolean).join(" • ")}
                    </div>
                  )}
                  <h4 className="fw-bold mb-1 mt-1 text-dark">ব্যয়ের রিপোর্ট</h4>
                  <div className="small text-muted fw-semibold">রিপোর্ট জেনারেটেড: {expenseReport.generated_at}</div>
                  <div className="mt-1">
                    শাখা: <strong>{expenseReport.branch_name.replace(" (All Branches)", "")}</strong>
                    {expenseReport.selected_category && (
                      <>
                        {" "}
                        • খাত: <strong>{normalizeCategoryLabel(expenseReport.selected_category.categoris)}</strong>
                      </>
                    )}
                    <br />
                    রিপোর্ট সময়কাল: <strong>{expenseReport.period.from}</strong> থেকে <strong>{expenseReport.period.to}</strong>
                  </div>
                </div>

                <div className="table-responsive">
                  <table className="table table-bordered align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th className="text-center" style={{ width: 80 }}>
                          ক্রমিক
                        </th>
                        <th>খাতের নাম</th>
                        <th className="text-center" style={{ width: 100 }}>
                          সংখ্যা
                        </th>
                        <th className="text-end" style={{ width: 200 }}>
                          মোট ব্যয় (৳)
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenseReport.grouped_categories.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="text-center text-muted py-4">
                            নির্বাচিত খাত ও সময়ে কোনো ব্যয় রেকর্ড পাওয়া যায়নি।
                          </td>
                        </tr>
                      ) : (
                        expenseReport.grouped_categories.map((row) => (
                          <tr key={row.categoris_id}>
                            <td className="text-center">{toBnDigits(row.serial)}</td>
                            <td>
                              <Link
                                href={`/admin/report/category-details?type=expense&categoryId=${row.categoris_id}&branchId=${expBranchId || ""}&from=${expFrom}&to=${expTo}&serial=${row.serial}&categoryIds=${encodeURIComponent(expCategoryIds || "all")}`}
                                className="text-decoration-none fw-semibold text-dark"
                              >
                                {normalizeCategoryLabel(row.category_name)}
                              </Link>
                            </td>
                            <td className="text-center">{toBnDigits(row.entry_count)}</td>
                            <td className="text-end fw-semibold">৳ {fmtMoney(row.total_amount)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="table-light fw-bold">
                        <td colSpan={3} className="text-end">
                          সর্বমোট
                        </td>
                        <td className="text-end text-danger fs-6">৳ {fmtMoney(expenseReport.total_amount)}</td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="fw-semibold text-center bg-light">
                          কথায়: {expenseReport.total_in_words}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        </>
      )}

      {/* TAB 3: MONTHLY FINANCIAL REPORT (SIDE-BY-SIDE 1-PAGE A4 PORTRAIT PRINT — LIVE PARITY) */}
      {tab === "monthly" && (
        <>
          <style>{`@media print { @page { size: A4 portrait; margin: 5mm 6mm; } }`}</style>
          <div className="tile d-print-none">
            <h3 className="tile-title mb-3">মাসিক অর্থনৈতিক প্রতিবেদন ফিল্টার</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                syncUrl({ tab: "monthly", branchId: monBranchId, month: monMonth });
                fetchMonthlyReport();
              }}
            >
              <div className="row g-3 align-items-end">
                <div className="col-md-5">
                  <label className="form-label fw-semibold" htmlFor="mon_branch_id">
                    শাখা নির্বাচন করুন <span className="text-danger">*</span>
                  </label>
                  <select
                    id="mon_branch_id"
                    className="form-select form-select-sm"
                    value={monBranchId}
                    onChange={(e) => {
                      setMonBranchId(e.target.value);
                    }}
                    required
                  >
                    <option value="">শাখা নির্বাচন করুন</option>
                    {branches.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.bname}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-semibold" htmlFor="mon_month">
                    মাস এবং সাল <span className="text-danger">*</span>
                  </label>
                  <input
                    id="mon_month"
                    type="month"
                    className="form-control form-control-sm"
                    value={monMonth}
                    onChange={(e) => setMonMonth(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-3">
                  <button type="submit" className="btn btn-primary btn-sm w-100" disabled={loading}>
                    {loading ? "তৈরি হচ্ছে..." : "প্রতিবেদন দেখুন"}
                  </button>
                </div>
              </div>
            </form>
          </div>

          <div className="tile monthly-print-sheet">
            {loading ? (
              <div className="p-4 text-center text-muted">লোড হচ্ছে...</div>
            ) : monthlyReport ? (
              <div>
                <div className="text-center mb-2">
                  <img
                    src={
                      monthlyReport.setting?.site_logo || monthlyReport.site_logo
                        ? assetUrl(monthlyReport.setting?.site_logo || monthlyReport.site_logo)
                        : "/innova-logo.png"
                    }
                    alt={monthlyReport.setting?.site_name || "Institute Logo"}
                    style={{ height: 44, objectFit: "contain" }}
                    className="mb-1 monthly-print-logo"
                    onError={(e) => {
                      const img = e.currentTarget as HTMLImageElement;
                      if (!img.src.endsWith("/innova-logo.png")) img.src = "/innova-logo.png";
                    }}
                  />
                  {monthlyReport.setting?.site_name && (
                    <div className="fw-bold text-dark small">{monthlyReport.setting.site_name}</div>
                  )}
                  <h4 className="fw-bold mb-0 text-dark">অর্থনৈতিক প্রতিবেদন</h4>
                  {(monthlyReport.branch.baddress || monthlyReport.setting?.phone || monthlyReport.setting?.email) && (
                    <div className="small text-muted monthly-address">
                      {monthlyReport.branch.baddress ? `ঠিকানাঃ ${monthlyReport.branch.baddress}` : ""}
                      {monthlyReport.setting?.phone ? ` • ${monthlyReport.setting.phone}` : ""}
                      {monthlyReport.setting?.email ? ` • ${monthlyReport.setting.email}` : ""}
                    </div>
                  )}
                </div>

                <table className="table table-bordered table-sm mb-3 text-center fw-bold monthly-meta-table">
                  <tbody>
                    <tr className="table-light">
                      <td>মাসের নামঃ {monthlyReport.month_name_bn}</td>
                      <td>শাখার নামঃ {monthlyReport.branch.bname}</td>
                      <td>সালঃ {toBnDigits(monthlyReport.year)} ইং</td>
                    </tr>
                  </tbody>
                </table>

                <div className="monthly-print-grid">
                  {/* LEFT SIDE: INCOME CATEGORIES + BALANCE + CUMULATIVE */}
                  <div className="monthly-print-col">
                    <h5 className="fw-bold text-center bg-light border py-1 mb-0 text-success">আয় সমূহ</h5>
                    <table className="table table-bordered table-sm align-middle mb-2">
                      <thead>
                        <tr>
                          <th className="text-center" style={{ width: 52 }}>
                            ক্রমিক
                          </th>
                          <th>খাতের নাম</th>
                          <th className="text-end" style={{ width: 120 }}>
                            টাকার পরিমাণ
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {monthlyReport.income_rows.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="text-center text-muted">
                              কোনো আয় খাত নেই
                            </td>
                          </tr>
                        ) : (
                          monthlyReport.income_rows.map((row) => (
                            <tr key={row.category_id}>
                              <td className="text-center">{toBnDigits(row.serial)}</td>
                              <td>
                                <Link
                                  href={`/admin/report/category-details?type=income&categoryId=${row.category_id}&branchId=${monthlyReport.branch.id}&month=${monthlyReport.month_param}&year=${monthlyReport.year}&serial=${row.serial}`}
                                  className="text-decoration-none text-dark fw-semibold"
                                >
                                  {normalizeCategoryLabel(row.category_name)}
                                </Link>
                              </td>
                              <td className="text-end">{toBnDigits(fmtMoney(row.total_amount))}/-</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="table-light fw-bold">
                          <td colSpan={2} className="text-end">
                            সর্বমোট আয়ঃ
                          </td>
                          <td className="text-end text-success">{toBnDigits(fmtMoney(monthlyReport.grand_income))}/-</td>
                        </tr>
                        <tr>
                          <td colSpan={3} className="small fw-semibold bg-light text-center">
                            কথায়ঃ {monthlyReport.grand_income_words}।
                          </td>
                        </tr>
                      </tfoot>
                    </table>

                    <h6 className="fw-bold text-center bg-light border py-1 mb-0">ব্যালেন্স</h6>
                    <table className="table table-bordered table-sm mb-2">
                      <tbody>
                        <tr>
                          <td>এই মাসের আয়</td>
                          <td className="text-end fw-bold">{toBnDigits(fmtMoney(monthlyReport.balance.this_month_income))}/-</td>
                        </tr>
                        <tr>
                          <td>এই মাসের ব্যয়</td>
                          <td className="text-end fw-bold">{toBnDigits(fmtMoney(monthlyReport.balance.this_month_expense))}/-</td>
                        </tr>
                        <tr className="text-danger fw-bold">
                          <td>ঘাটতি</td>
                          <td className="text-end">{toBnDigits(fmtMoney(monthlyReport.balance.deficit))}/-</td>
                        </tr>
                        <tr className="text-success fw-bold">
                          <td>উদ্ধৃত</td>
                          <td className="text-end">{toBnDigits(fmtMoney(monthlyReport.balance.surplus))}/-</td>
                        </tr>
                      </tbody>
                    </table>

                    <h6 className="fw-bold text-center bg-light border py-1 mb-0">বিগত মাস গুলোর সাথে সমন্বয়</h6>
                    <table className="table table-bordered table-sm mb-0">
                      <tbody>
                        <tr>
                          <td style={{ width: "62%" }}>বিগত মাসের ঘাটতি</td>
                          <td className="text-end fw-bold">{toBnDigits(fmtMoney(monthlyReport.balance.previous_month_deficit))}/-</td>
                        </tr>
                        <tr>
                          <td>বিগত মাসের উদ্ধৃত</td>
                          <td className="text-end fw-bold">{toBnDigits(fmtMoney(monthlyReport.balance.previous_month_surplus))}/-</td>
                        </tr>
                        <tr className="table-success fw-bold">
                          <td>বিগত মাস গুলো সহ সর্বমোট আয়</td>
                          <td className="text-end">{toBnDigits(fmtMoney(monthlyReport.balance.cumulative_income))}/-</td>
                        </tr>
                        <tr className="table-danger fw-bold">
                          <td>বিগত মাস গুলো সহ সর্বমোট ব্যয়</td>
                          <td className="text-end">{toBnDigits(fmtMoney(monthlyReport.balance.cumulative_expense))}/-</td>
                        </tr>
                        <tr className="text-danger fw-bold">
                          <td>সর্বমোট ঘাটতি</td>
                          <td className="text-end">{toBnDigits(fmtMoney(monthlyReport.balance.cumulative_deficit))}/-</td>
                        </tr>
                        <tr className="text-success fw-bold">
                          <td>সর্বমোট উদ্ধৃত</td>
                          <td className="text-end">{toBnDigits(fmtMoney(monthlyReport.balance.cumulative_surplus))}/-</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* RIGHT SIDE: EXPENSE CATEGORIES */}
                  <div className="monthly-print-col">
                    <h5 className="fw-bold text-center bg-light border py-1 mb-0 text-danger">ব্যয় সমূহ</h5>
                    <table className="table table-bordered table-sm align-middle mb-0">
                      <thead>
                        <tr>
                          <th className="text-center" style={{ width: 52 }}>
                            ক্রমিক
                          </th>
                          <th>খাতের নাম</th>
                          <th className="text-end" style={{ width: 120 }}>
                            টাকার পরিমাণ
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {monthlyReport.expense_rows.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="text-center text-muted">
                              কোনো ব্যয় খাত নেই
                            </td>
                          </tr>
                        ) : (
                          monthlyReport.expense_rows.map((row) => (
                            <tr key={row.category_id}>
                              <td className="text-center">{toBnDigits(row.serial)}</td>
                              <td>
                                <Link
                                  href={`/admin/report/category-details?type=expense&categoryId=${row.category_id}&branchId=${monthlyReport.branch.id}&month=${monthlyReport.month_param}&year=${monthlyReport.year}&serial=${row.serial}`}
                                  className="text-decoration-none text-dark fw-semibold"
                                >
                                  {normalizeCategoryLabel(row.category_name)}
                                </Link>
                              </td>
                              <td className="text-end">{toBnDigits(fmtMoney(row.total_amount))}/-</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="table-light fw-bold">
                          <td colSpan={2} className="text-end">
                            সর্বমোট ব্যয়ঃ
                          </td>
                          <td className="text-end text-danger">{toBnDigits(fmtMoney(monthlyReport.grand_expense))}/-</td>
                        </tr>
                        <tr>
                          <td colSpan={3} className="small fw-semibold bg-light text-center">
                            কথায়ঃ {monthlyReport.grand_expense_words}।
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </>
      )}

      {/* TAB 4: SUMMARY OVERVIEW */}
      {tab === "summary" && (
        <>
          <div className="tile d-print-none">
            <h3 className="tile-title mb-3">Financial Summary Filter</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                syncUrl({ tab: "summary", branchId: sumBranchId, from: sumFrom, to: sumTo });
                fetchSummary();
              }}
            >
              <div className="row g-3 align-items-end">
                <div className="col-md-4">
                  <label className="form-label fw-semibold" htmlFor="sum_branch_id">
                    Branch
                  </label>
                  <select
                    id="sum_branch_id"
                    className="form-select form-select-sm"
                    value={sumBranchId}
                    onChange={(e) => setSumBranchId(e.target.value)}
                  >
                    <option value="">All Branches</option>
                    {branches.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.bname}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label fw-semibold" htmlFor="sum_from">
                    From Date
                  </label>
                  <input
                    id="sum_from"
                    type="date"
                    className="form-control form-control-sm"
                    value={sumFrom}
                    onChange={(e) => setSumFrom(e.target.value)}
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label fw-semibold" htmlFor="sum_to">
                    To Date
                  </label>
                  <input
                    id="sum_to"
                    type="date"
                    className="form-control form-control-sm"
                    value={sumTo}
                    onChange={(e) => setSumTo(e.target.value)}
                  />
                </div>
                <div className="col-md-2">
                  <button type="submit" className="btn btn-primary btn-sm w-100" disabled={loading}>
                    {loading ? "Loading..." : "Apply Filter"}
                  </button>
                </div>
              </div>
            </form>
          </div>

          <div className="tile">
            {loading ? (
              <div className="p-4 text-center text-muted">Loading financial summary...</div>
            ) : summaryData ? (
              <div>
                <div className="row g-3 mb-4">
                  {[
                    { label: "Total Income", value: summaryData.total_income, cls: "border-start border-4 border-success text-success" },
                    { label: "Total Expense", value: summaryData.total_expense, cls: "border-start border-4 border-danger text-danger" },
                    { label: "Total Student Fees", value: summaryData.total_student_fees, cls: "border-start border-4 border-info text-info" },
                    { label: "Net Balance (Income + Fees - Expense)", value: summaryData.net_balance, cls: "border-start border-4 border-primary text-primary" },
                  ].map((card) => (
                    <div key={card.label} className="col-md-3">
                      <div className={`p-3 border rounded bg-white shadow-sm h-100 d-flex flex-column justify-content-between ${card.cls}`}>
                        <div className="small text-muted text-uppercase fw-bold">{card.label}</div>
                        <div className="h5 fw-bold mb-0 mt-1">৳ {fmtMoney(card.value)}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <h5 className="fw-bold mb-2">Branch-wise Income &amp; Expense Breakdown</h5>
                <div className="table-responsive">
                  <table className="table table-bordered align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>#</th>
                        <th>Branch Name</th>
                        <th className="text-end">Total Income (৳)</th>
                        <th className="text-end">Total Expense (৳)</th>
                        <th className="text-end">Net Balance (৳)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(summaryData.branch_breakdown || []).map((row, idx) => (
                        <tr key={row.branch_id}>
                          <td>{idx + 1}</td>
                          <td className="fw-semibold">{row.branch_name}</td>
                          <td className="text-end text-success fw-semibold">৳ {fmtMoney(row.total_income)}</td>
                          <td className="text-end text-danger fw-semibold">৳ {fmtMoney(row.total_expense)}</td>
                          <td className={`text-end fw-bold ${row.net_balance >= 0 ? "text-primary" : "text-danger"}`}>
                            ৳ {fmtMoney(row.net_balance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="p-4 text-center text-muted">No summary data available.</div>
            )}
          </div>
        </>
      )}
      {/* ================================================================= */}
      {/* TAB 4B: YEARLY FINANCIAL REPORT                                    */}
      {/* ================================================================= */}
      {tab === "yearly" && (
        <>
          <div className="tile d-print-none">
            <h5 className="fw-bold mb-3">বার্ষিক অর্থনৈতিক প্রতিবেদন ফিল্টার (Yearly Report)</h5>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                syncUrl({ tab: "yearly", branchId: yrBranchId, year: yrYear });
                fetchYearlyReport(yrBranchId, yrYear);
              }}
              className="row g-3 align-items-end"
            >
              <div className="col-md-5">
                <label className="form-label small fw-bold">শাখা নির্বাচন করুন (Branch)</label>
                <select className="form-select" value={yrBranchId} onChange={(e) => setYrBranchId(e.target.value)}>
                  <option value="">সকল শাখা (All Branches)</option>
                  {branches.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.bname}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-bold">সাল নির্বাচন করুন (Year) *</label>
                <select className="form-select" value={yrYear} onChange={(e) => setYrYear(e.target.value)}>
                  {Array.from({ length: 10 }, (_, idx) => new Date().getFullYear() + 1 - idx).map((y) => (
                    <option key={y} value={String(y)}>
                      {y} ({toBnDigits(y)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-3">
                <button type="submit" className="btn btn-primary w-100" disabled={loading}>
                  <FaIcon name="funnel" className="me-1" />
                  {loading ? "লোড হচ্ছে..." : "বার্ষিক রিপোর্ট দেখুন"}
                </button>
              </div>
            </form>
          </div>

          <div className="tile report-print-sheet">
            {loading && !yearlyReport ? (
              <div className="p-4 text-center text-muted">বার্ষিক প্রতিবেদন লোড হচ্ছে...</div>
            ) : yearlyReport ? (
              <div>
                <div className="text-center border-bottom pb-3 mb-3">
                  <h4 className="fw-bold mb-1">{yearlyReport.setting?.site_name || "INNOVA Computers BD"}</h4>
                  <div className="small text-muted">
                    {[yearlyReport.setting?.address, yearlyReport.setting?.phone, yearlyReport.setting?.email]
                      .filter(Boolean)
                      .join(" • ")}
                  </div>
                  <h5 className="fw-bold text-primary mt-2 mb-0">
                    বার্ষিক অর্থনৈতিক প্রতিবেদন — {toBnDigits(yearlyReport.year)} ({yearlyReport.year})
                  </h5>
                  <div className="small text-muted mt-1">শাখা: {yearlyReport.branch_name}</div>
                </div>

                <div className="row g-3 mb-4">
                  <div className="col-md-4">
                    <div className="p-3 border rounded border-start border-4 border-success bg-white">
                      <div className="small text-muted fw-bold">বার্ষিক মোট আয় (Total Income)</div>
                      <div className="h5 fw-bold text-success mb-0 mt-1">৳ {fmtMoney(yearlyReport.total_income)}</div>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="p-3 border rounded border-start border-4 border-danger bg-white">
                      <div className="small text-muted fw-bold">বার্ষিক মোট ব্যয় (Total Expense)</div>
                      <div className="h5 fw-bold text-danger mb-0 mt-1">৳ {fmtMoney(yearlyReport.total_expense)}</div>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="p-3 border rounded border-start border-4 border-primary bg-white">
                      <div className="small text-muted fw-bold">নিট উদ্বৃত্ত / ঘাটতি (Net Balance)</div>
                      <div className={`h5 fw-bold mb-0 mt-1 ${yearlyReport.net_balance >= 0 ? "text-primary" : "text-danger"}`}>
                        ৳ {fmtMoney(yearlyReport.net_balance)}
                      </div>
                    </div>
                  </div>
                </div>

                <h6 className="fw-bold mb-2">মাসভিত্তিক আয় ও ব্যয়ের সারসংক্ষেপ (Month-by-Month Breakdown)</h6>
                <div className="table-responsive mb-4">
                  <table className="table table-bordered table-sm align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>#</th>
                        <th>মাস (Month)</th>
                        <th className="text-end">আয় (Income ৳)</th>
                        <th className="text-end">ব্যয় (Expense ৳)</th>
                        <th className="text-end">নিট ব্যালেন্স (Net ৳)</th>
                        <th className="text-center d-print-none">বিস্তারিত</th>
                      </tr>
                    </thead>
                    <tbody>
                      {yearlyReport.months.map((m) => (
                        <tr key={m.month}>
                          <td>{toBnDigits(m.month)}</td>
                          <td className="fw-semibold">
                            {m.month_name_bn} ({m.month_name_en})
                          </td>
                          <td className="text-end text-success">{fmtMoney(m.income)}</td>
                          <td className="text-end text-danger">{fmtMoney(m.expense)}</td>
                          <td className={`text-end fw-semibold ${m.net >= 0 ? "text-primary" : "text-danger"}`}>
                            {fmtMoney(m.net)}
                          </td>
                          <td className="text-center d-print-none">
                            {yrBranchId ? (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary py-0 px-2"
                                onClick={() => {
                                  setMonBranchId(yrBranchId);
                                  setMonMonth(m.month_param);
                                  setTab("monthly");
                                  syncUrl({ tab: "monthly", branchId: yrBranchId, month: m.month_param });
                                }}
                              >
                                Monthly View
                              </button>
                            ) : (
                              <span className="text-muted small">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="table-light fw-bold">
                      <tr>
                        <td colSpan={2}>সর্বমোট (Grand Total)</td>
                        <td className="text-end text-success">৳ {fmtMoney(yearlyReport.total_income)}</td>
                        <td className="text-end text-danger">৳ {fmtMoney(yearlyReport.total_expense)}</td>
                        <td className={`text-end ${yearlyReport.net_balance >= 0 ? "text-primary" : "text-danger"}`}>
                          ৳ {fmtMoney(yearlyReport.net_balance)}
                        </td>
                        <td className="d-print-none" />
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="row g-3">
                  <div className="col-md-6">
                    <h6 className="fw-bold mb-2 text-success">খাতভিত্তিক আয় ({yearlyReport.year})</h6>
                    <table className="table table-bordered table-sm mb-0">
                      <thead className="table-light">
                        <tr>
                          <th>#</th>
                          <th>খাতের নাম</th>
                          <th className="text-end">পরিমাণ (৳)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {yearlyReport.income_categories.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="text-center text-muted">কোনো তথ্য নেই</td>
                          </tr>
                        ) : (
                          yearlyReport.income_categories.map((r) => (
                            <tr key={r.category_id}>
                              <td>{toBnDigits(r.serial)}</td>
                              <td>{normalizeCategoryLabel(r.category_name)}</td>
                              <td className="text-end">{fmtMoney(r.total_amount)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="col-md-6">
                    <h6 className="fw-bold mb-2 text-danger">খাতভিত্তিক ব্যয় ({yearlyReport.year})</h6>
                    <table className="table table-bordered table-sm mb-0">
                      <thead className="table-light">
                        <tr>
                          <th>#</th>
                          <th>খাতের নাম</th>
                          <th className="text-end">পরিমাণ (৳)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {yearlyReport.expense_categories.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="text-center text-muted">কোনো তথ্য নেই</td>
                          </tr>
                        ) : (
                          yearlyReport.expense_categories.map((r) => (
                            <tr key={r.category_id}>
                              <td>{toBnDigits(r.serial)}</td>
                              <td>{normalizeCategoryLabel(r.category_name)}</td>
                              <td className="text-end">{fmtMoney(r.total_amount)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 text-center text-muted">বার্ষিক প্রতিবেদন দেখতে সাল নির্বাচন করুন।</div>
            )}
          </div>
        </>
      )}

    </AdminShell>
  );
}

export default function AdminReportPage() {
  return (
    <Suspense fallback={<div className="p-5 text-center text-muted">Loading...</div>}>
      <ReportPageContent />
    </Suspense>
  );
}
