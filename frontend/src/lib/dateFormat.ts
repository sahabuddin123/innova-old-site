const DHAKA_TZ = "Asia/Dhaka";

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface DhakaDateParts {
  day: string;
  month: string;
  year: string;
  short: string; // DD/MM/YY
  isoDate: string; // YYYY-MM-DD
}

/**
 * Format dates consistently in Asia/Dhaka (UTC+6).
 * - Plain YYYY-MM-DD strings (like seminar dates) are interpreted as calendar dates in Dhaka (never UTC-shifted).
 * - Plain YYYY-MM-DD HH:mm:ss strings (normalized by Laravel in Asia/Dhaka) use their Dhaka calendar date directly.
 * - ISO timestamps with timezone offsets / Z are converted to Asia/Dhaka via Intl.DateTimeFormat.
 */
export function formatDhakaDateParts(raw?: unknown): DhakaDateParts {
  const fallback: DhakaDateParts = { day: "01", month: "Jan", year: "2025", short: "", isoDate: "" };
  if (!raw) return fallback;
  const str = String(raw).trim();
  if (!str || str === "0000-00-00" || str.startsWith("1970-01-01")) return fallback;

  // Check if string has an explicit timezone suffix (Z or +HH:MM / -HH:MM after T)
  const hasTz = /T.*(Z|[+-]\d{2}:?\d{2})$/i.test(str);
  if (hasTz) {
    const d = new Date(str);
    if (!Number.isNaN(d.getTime())) {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: DHAKA_TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(d);
      const y = parts.find((p) => p.type === "year")?.value || "2025";
      const mNum = Number(parts.find((p) => p.type === "month")?.value || "1");
      const day = parts.find((p) => p.type === "day")?.value || "01";
      const mStr = String(mNum).padStart(2, "0");
      return {
        day,
        month: MONTHS_SHORT[mNum - 1] || "Jan",
        year: y,
        short: `${day}/${mStr}/${y.slice(-2)}`,
        isoDate: `${y}-${mStr}-${day}`,
      };
    }
  }

  // Calendar date or naive Dhaka datetime: YYYY-MM-DD[ HH:mm:ss]
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const y = match[1];
    const mNum = Number(match[2]);
    const day = match[3];
    if (Number(y) < 1980) return fallback;
    const mStr = String(mNum).padStart(2, "0");
    return {
      day,
      month: MONTHS_SHORT[mNum - 1] || "Jan",
      year: y,
      short: `${day}/${mStr}/${y.slice(-2)}`,
      isoDate: `${y}-${mStr}-${day}`,
    };
  }

  const d = new Date(str);
  if (Number.isNaN(d.getTime()) || d.getFullYear() < 1980) return fallback;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: DHAKA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value || "2025";
  const mNum = Number(parts.find((p) => p.type === "month")?.value || "1");
  const day = parts.find((p) => p.type === "day")?.value || "01";
  const mStr = String(mNum).padStart(2, "0");
  return {
    day,
    month: MONTHS_SHORT[mNum - 1] || "Jan",
    year: y,
    short: `${day}/${mStr}/${y.slice(-2)}`,
    isoDate: `${y}-${mStr}-${day}`,
  };
}

/**
 * Format 24-hour SQL time ("10:00:00", "14:30") into clean 12-hour format ("10:00 AM", "02:30 PM").
 */
export function formatTime12h(raw?: unknown): string {
  if (!raw) return "";
  const str = String(raw).trim();
  if (!str) return "";
  if (/\b(AM|PM)\b/i.test(str)) return str.toUpperCase();

  const m = str.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return str;
  let hour = Number(m[1]);
  const minute = m[2];
  if (Number.isNaN(hour) || hour < 0 || hour > 23) return str;
  const period = hour >= 12 ? "PM" : "AM";
  hour = hour % 12;
  if (hour === 0) hour = 12;
  return `${String(hour).padStart(2, "0")}:${minute} ${period}`;
}

export const COURSE_THUMB_FALLBACK = "/frontend/v2/assets/images/thumbs/about-img1.jpg";
