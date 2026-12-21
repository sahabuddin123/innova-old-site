import { API_BASE_URL, getToken } from "@/lib/api";

export const PAYMENT_TYPE_OPTIONS = [
  { value: "1", label: "Course Fee" },
  { value: "2", label: "BTEB Registration Fee" },
  { value: "3", label: "NSDA Registration Fee" },
] as const;

export const PAYMENT_METHOD_OPTIONS = [
  { value: "1", label: "Cash" },
  { value: "2", label: "Mobile Banking (bKash)" },
  { value: "3", label: "Bank Transfer" },
] as const;

export const PAYMENT_STATUS_OPTIONS = [
  { value: "0", label: "Paid" },
  { value: "1", label: "Pending" },
] as const;

export function formatMoney(val?: number | string | null): string {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return "0.00";
  return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatShortDate(val?: string | null): string {
  if (!val) return "-";
  const dateOnly = val.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const d = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function getPaymentMethodLabel(channel?: number | string | null): string {
  const c = String(channel ?? "1").trim();
  if (c === "2" || c.toLowerCase().includes("bkash") || c.toLowerCase().includes("mobile")) {
    return "Mobile Banking (bKash)";
  }
  if (c === "3" || c.toLowerCase().includes("bank")) {
    return "Bank Transfer";
  }
  return "Cash";
}

export function getPaymentTypeLabel(paymentType?: number | string | null): string {
  const t = String(paymentType ?? "1").trim();
  if (t === "2") return "BTEB Registration Fee";
  if (t === "3") return "NSDA Registration Fee";
  return "Course Fee";
}

export function isPendingFeeStatus(status?: number | string | null): boolean {
  const s = String(status ?? "0").trim().toLowerCase();
  return s === "1" || s === "pending" || s === "unpaid";
}

export async function downloadPayslipPdf(feeId: number | string): Promise<void> {
  const token = getToken("admin");
  const headers: Record<string, string> = {
    Accept: "application/pdf",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE_URL}/admin/fees/${feeId}/payslip/download`, { headers });
  if (!res.ok) {
    let errMsg = `Failed to download payslip PDF (HTTP ${res.status})`;
    try {
      const json = (await res.json()) as { message?: string };
      if (json.message) errMsg = json.message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(errMsg);
  }
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `payslip_${feeId}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}
