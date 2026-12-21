export type AdmissionStatusKey =
  | "waiting"
  | "contacted"
  | "interested"
  | "follow_up"
  | "admitted"
  | "not_interested";

export const ADMISSION_STATUS_OPTIONS: Array<{
  value: AdmissionStatusKey;
  label: string;
  badgeClass: string;
}> = [
  { value: "waiting", label: "Waiting for Contact", badgeClass: "bg-warning text-dark" },
  { value: "contacted", label: "Contacted", badgeClass: "bg-info text-white" },
  { value: "interested", label: "Interested", badgeClass: "bg-primary" },
  { value: "follow_up", label: "Follow-up", badgeClass: "bg-secondary text-white" },
  { value: "admitted", label: "Admitted", badgeClass: "bg-success" },
  { value: "not_interested", label: "Not Interested", badgeClass: "bg-danger" },
];

export const CLASS_TYPE_OPTIONS = [
  { value: "0", label: "Offline" },
  { value: "1", label: "Online" },
] as const;

export function getAdmissionStatusMeta(status?: string | null) {
  return (
    ADMISSION_STATUS_OPTIONS.find((opt) => opt.value === status) || ADMISSION_STATUS_OPTIONS[0]
  );
}

export function getClassTypeLabel(val?: number | string | null): "Online" | "Offline" {
  const s = String(val ?? "0").trim().toLowerCase();
  if (s === "1" || s === "online" || s.includes("অনলাইন")) return "Online";
  return "Offline";
}

export function formatAdmissionDate(val?: string | null): string {
  if (!val) return "-";
  const ymdOnly = val.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d = ymdOnly
    ? new Date(Number(ymdOnly[1]), Number(ymdOnly[2]) - 1, Number(ymdOnly[3]))
    : new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

export function buildStudentConvertHref(lead: {
  id: number;
  username?: string | null;
  phone?: string | null;
  email?: string | null;
  courseId?: number | string | null;
}): string {
  const qs = new URLSearchParams();
  if (lead.username) qs.set("name", lead.username);
  if (lead.phone) qs.set("phone", lead.phone);
  if (lead.email) qs.set("email", lead.email);
  if (lead.courseId !== undefined && lead.courseId !== null && String(lead.courseId) !== "") {
    qs.set("course_id", String(lead.courseId));
  }
  qs.set("admission_id", String(lead.id));
  return `/admin/students/create?${qs.toString()}`;
}
