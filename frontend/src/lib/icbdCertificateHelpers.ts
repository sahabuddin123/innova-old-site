export type IcbdStatusCode = 1 | 2 | 3 | 4;

export interface IcbdStudentRef {
  id: number;
  sname: string;
  phone?: string | null;
  email?: string | null;
  image?: string | null;
  f_name?: string | null;
  m_name?: string | null;
  paddress?: string | null;
  course_id?: number | null;
  batch_id?: number | null;
}

export interface IcbdBatchRef {
  id: number;
  batchnum: string;
  startdate?: string | null;
  enddate?: string | null;
}

export interface IcbdCourseRef {
  id: number;
  name: string;
  courseduration?: string | number | null;
  totalmoduls?: string | number | null;
}

export interface IcbdCertificateRow {
  id: number;
  student_id: number;
  batch_id: number;
  course_id: number;
  certificate_no?: string | null;
  theory_hours?: number | null;
  practical_hours?: number | null;
  intern_hours?: number | null;
  result?: string | null;
  issue_date?: string | null;
  certificate_receiver?: string | null;
  delivery_date?: string | null;
  is_active?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  student?: IcbdStudentRef | null;
  batch?: IcbdBatchRef | null;
  course?: IcbdCourseRef | null;
}

export interface IcbdStatusCounts {
  all: number;
  printing_queue: number;
  waiting: number;
  delivered: number;
  cancelled: number;
}

export interface IcbdStatusMeta {
  code: IcbdStatusCode;
  key: keyof Omit<IcbdStatusCounts, "all">;
  label: string;
  badgeClass: string;
  icon: string;
}

export const ICBD_STATUS_DELIVERED: IcbdStatusCode = 1;
export const ICBD_STATUS_WAITING: IcbdStatusCode = 2;
export const ICBD_STATUS_PRINTING_QUEUE: IcbdStatusCode = 3;
export const ICBD_STATUS_CANCELLED: IcbdStatusCode = 4;

export const ICBD_STATUS_META: Record<IcbdStatusCode, IcbdStatusMeta> = {
  3: {
    code: 3,
    key: "printing_queue",
    label: "Printing Queue",
    badgeClass: "bg-warning text-dark",
    icon: "ph-printer",
  },
  2: {
    code: 2,
    key: "waiting",
    label: "Waiting",
    badgeClass: "bg-info text-dark",
    icon: "ph-clock",
  },
  1: {
    code: 1,
    key: "delivered",
    label: "Delivered",
    badgeClass: "bg-success text-white",
    icon: "ph-check-circle",
  },
  4: {
    code: 4,
    key: "cancelled",
    label: "Cancelled",
    badgeClass: "bg-danger text-white",
    icon: "ph-x-circle",
  },
};

export const ICBD_STATUS_OPTIONS: Array<{ value: IcbdStatusCode; label: string }> = [
  { value: 3, label: "Printing Queue" },
  { value: 2, label: "Waiting" },
  { value: 1, label: "Delivered" },
  { value: 4, label: "Cancelled" },
];

export const ICBD_STATUS_TABS: Array<{
  value: string;
  label: string;
  countKey: keyof IcbdStatusCounts;
  pillClass: string;
}> = [
  { value: "", label: "All", countKey: "all", pillClass: "bg-secondary text-white" },
  { value: "3", label: "Printing Queue", countKey: "printing_queue", pillClass: "bg-warning text-dark" },
  { value: "2", label: "Waiting", countKey: "waiting", pillClass: "bg-info text-dark" },
  { value: "1", label: "Delivered", countKey: "delivered", pillClass: "bg-success text-white" },
  { value: "4", label: "Cancelled", countKey: "cancelled", pillClass: "bg-danger text-white" },
];

export function getIcbdStatusMeta(val: unknown): IcbdStatusMeta {
  const num = Number(val);
  if (num === 1 || num === 2 || num === 3 || num === 4) {
    return ICBD_STATUS_META[num];
  }
  return ICBD_STATUS_META[3];
}

export function formatIcbdDate(val?: string | null): string {
  if (!val) return "-";
  const str = String(val).trim();
  if (!str || str === "0000-00-00" || str.startsWith("1970-01-01")) return "-";
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    if (year < 1980) return "-";
    const d = new Date(year, Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    }
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime()) || d.getFullYear() < 1980) return "-";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function toDateInputValue(val?: string | null): string {
  if (!val) return "";
  const str = String(val).trim();
  if (!str || str === "0000-00-00" || str.startsWith("1970-01-01")) return "";
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    if (Number(m[1]) < 1980) return "";
    return `${m[1]}-${m[2]}-${m[3]}`;
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime()) || d.getFullYear() < 1980) return "";
  return d.toISOString().slice(0, 10);
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeInitials(name?: string | null): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
