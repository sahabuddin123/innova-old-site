export type TemplateType =
  | "student_certificate"
  | "staff_certificate"
  | "student_id_card"
  | "staff_id_card";

export type ValidityMode = "course_duration" | "months" | "fixed_date";

export interface DocumentTemplateRow {
  id: number;
  name: string;
  type: TemplateType;
  is_default: boolean;
  status: boolean;
  title?: string | null;
  subtitle?: string | null;
  body?: string | null;
  hours_line?: string | null;
  footer_note?: string | null;
  terms_text?: string | null;
  accent_color?: string | null;
  secondary_color?: string | null;
  logo_path?: string | null;
  signature_image?: string | null;
  signature_name?: string | null;
  signature_title?: string | null;
  validity_mode?: ValidityMode | null;
  validity_months?: number | null;
  validity_fixed_date?: string | null;
  background_style?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface TemplateOption {
  id: number;
  name: string;
  type: TemplateType;
  is_default: boolean;
  accent_color?: string | null;
  secondary_color?: string | null;
}

export interface TemplateTypeCounts {
  all: number;
  student_certificate: number;
  staff_certificate: number;
  student_id_card: number;
  staff_id_card: number;
}

export interface TemplateTypeMeta {
  value: TemplateType;
  label: string;
  shortLabel: string;
  badgeClass: string;
  icon: string;
  isCertificate: boolean;
  isIdCard: boolean;
}

export const TEMPLATE_TYPE_META: Record<TemplateType, TemplateTypeMeta> = {
  student_certificate: {
    value: "student_certificate",
    label: "Student Certificate",
    shortLabel: "Student Cert",
    badgeClass: "bg-primary text-white",
    icon: "ph-seal-check",
    isCertificate: true,
    isIdCard: false,
  },
  staff_certificate: {
    value: "staff_certificate",
    label: "Staff Certificate",
    shortLabel: "Staff Cert",
    badgeClass: "bg-info text-dark",
    icon: "ph-medal",
    isCertificate: true,
    isIdCard: false,
  },
  student_id_card: {
    value: "student_id_card",
    label: "Student ID Card",
    shortLabel: "Student ID",
    badgeClass: "bg-success text-white",
    icon: "ph-identification-card",
    isCertificate: false,
    isIdCard: true,
  },
  staff_id_card: {
    value: "staff_id_card",
    label: "Staff ID Card",
    shortLabel: "Staff ID",
    badgeClass: "bg-warning text-dark",
    icon: "ph-identification-badge",
    isCertificate: false,
    isIdCard: true,
  },
};

export const TEMPLATE_TABS: Array<{
  value: string;
  label: string;
  countKey: keyof TemplateTypeCounts;
  pillClass: string;
}> = [
  { value: "", label: "All Templates", countKey: "all", pillClass: "bg-secondary text-white" },
  { value: "student_certificate", label: "Student Certificate", countKey: "student_certificate", pillClass: "bg-primary text-white" },
  { value: "staff_certificate", label: "Staff Certificate", countKey: "staff_certificate", pillClass: "bg-info text-dark" },
  { value: "student_id_card", label: "Student ID Card", countKey: "student_id_card", pillClass: "bg-success text-white" },
  { value: "staff_id_card", label: "Staff ID Card", countKey: "staff_id_card", pillClass: "bg-warning text-dark" },
];

export const PLACEHOLDERS_BY_TYPE: Record<TemplateType, string[]> = {
  student_certificate: [
    "{name}",
    "{course}",
    "{theory_hours}",
    "{practical_hours}",
    "{intern_hours}",
    "{issue_date}",
    "{certificate_no}",
    "{signature_name}",
    "{signature_title}",
    "{institute_name}",
  ],
  staff_certificate: [
    "{name}",
    "{designation}",
    "{id_no}",
    "{joining_date}",
    "{issue_date}",
    "{certificate_no}",
    "{phone}",
    "{signature_name}",
    "{signature_title}",
    "{institute_name}",
  ],
  student_id_card: [
    "{name}",
    "{course}",
    "{id_no}",
    "{phone}",
    "{blood_group}",
    "{validity}",
    "{signature_name}",
    "{signature_title}",
    "{institute_name}",
  ],
  staff_id_card: [
    "{name}",
    "{designation}",
    "{id_no}",
    "{joining_date}",
    "{phone}",
    "{blood_group}",
    "{validity}",
    "{signature_name}",
    "{signature_title}",
    "{institute_name}",
  ],
};

export const SAMPLE_PREVIEW_VARS: Record<string, string> = {
  name: "Md Akbar Hossain",
  course: "Microsoft Office Management",
  theory_hours: "60",
  practical_hours: "100",
  intern_hours: "40",
  issue_date: "2026-12-19",
  certificate_no: "ICBD0013",
  designation: "EXECUTIVE DIRECTOR",
  id_no: "ICBDEP-2001",
  joining_date: "01-JAN-2020",
  phone: "+880 1844 463 963",
  blood_group: "B(+ve)",
  validity: "19/12/2027",
  signature_name: "Sahab Uddin",
  signature_title: "Executive Director",
  institute_name: "INNOVA Computers BD",
};

export function interpolatePreview(text?: string | null, overrides?: Record<string, string>): string {
  if (!text) return "";
  const vars = { ...SAMPLE_PREVIEW_VARS, ...(overrides || {}) };
  let out = text;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{${k}}`).join(v);
  }
  return out;
}

export function getTemplateTypeMeta(type?: string | null): TemplateTypeMeta {
  if (
    type === "student_certificate" ||
    type === "staff_certificate" ||
    type === "student_id_card" ||
    type === "staff_id_card"
  ) {
    return TEMPLATE_TYPE_META[type];
  }
  return TEMPLATE_TYPE_META.student_certificate;
}

export function formatValidityRule(tpl: Partial<DocumentTemplateRow>): string {
  if (tpl.validity_mode === "course_duration") {
    return "Course Duration (fallback: batch end date)";
  }
  if (tpl.validity_mode === "fixed_date" && tpl.validity_fixed_date) {
    return `Fixed Date: ${String(tpl.validity_fixed_date).slice(0, 10)}`;
  }
  const m = Number(tpl.validity_months || 12);
  return `+${m} Month${m === 1 ? "" : "s"} from issue date`;
}

export function formatTemplateOptionLabel(t: Pick<TemplateOption, "name" | "is_default">): string {
  if (t.is_default && !/\(default\)/i.test(t.name)) {
    return `${t.name} (Default)`;
  }
  return t.name;
}
