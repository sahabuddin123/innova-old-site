/**
 * Shared SEO-friendly URL slug utilities for INNOVA Computers BD.
 * Uses `{id}-{slug}` format so:
 *  - Zero DB migrations needed
 *  - Zero duplicate collisions (even for duplicate course names)
 *  - Old numeric URLs (/course-details/32, /instructors/2, /services/1) cleanly 308-redirect
 *  - Clean ASCII English slugs even for Bangla titles (no ugly %E0%A6%... encoding)
 */

const EXACT_BN_SLUGS: Record<string, string> = {
  // Services
  "কম্পিউটার ট্রেনিং": "computer-training",
  "গ্রাফিক ডিজাইন": "graphic-design",
  "ওয়েব ডিজাইন ও ডেভেলপমেন্ট": "web-design-and-development",
  "ওয়েব ডিজাইন ও ডেভেলপমেন্ট": "web-design-and-development",
  "ডিজিটাল মার্কেটিং": "digital-marketing",
  "অ্যান্ড্রয়েড অ্যাপ ডেভেলপমেন্ট": "android-app-development",
  "অ্যান্ড্রয়েড অ্যাপ ডেভেলপমেন্ট": "android-app-development",
  "ভিডিও এডিটিং": "video-editing",
  "মোশন গ্রাফিক": "motion-graphic",
  "মোশন গ্রাফিক্স": "motion-graphics",
  "কাস্টম সফটওয়্যার ডেভেলপমেন্ট": "custom-software-development",
  "কাস্টম সফটওয়্যার ডেভেলপমেন্ট": "custom-software-development",
  "কনটেন্ট রাইটিং": "content-writing",
  // Products
  "স্কুল ম্যানেজমেন্ট সিস্টেম": "school-management-system",
  "হাসপাতাল ম্যানেজমেন্ট সিস্টেম": "hospital-management-system",
  "এইচআরএম সফটওয়্যার": "hrm-software",
  "এইচআরএম সফটওয়্যার": "hrm-software",
  "ইনভেন্টরি ম্যানেজমেন্ট": "inventory-management",
  "এমপ্লয়ি পিসি মনিটরিং সিস্টেম": "employee-pc-monitoring-system",
  "এমপ্লয়ি পিসি মনিটরিং সিস্টেম": "employee-pc-monitoring-system",
  "অ্যাপয়েন্টমেন্ট ম্যানেজমেন্ট": "appointment-management",
  "অ্যাপয়েন্টমেন্ট ম্যানেজমেন্ট": "appointment-management",
  "গার্মেন্টস ম্যানেজমেন্ট": "garments-management",
  "অ্যাকাউন্টিং সফটওয়্যার": "accounting-software",
  "অ্যাকাউন্টিং সফটওয়্যার": "accounting-software",
  "ডিজিটাল অ্যাটেনডেন্স": "digital-attendance",
  "ডায়াগনস্টিক ম্যানেজমেন্ট": "diagnostic-management",
  "ডায়াগনস্টিক ম্যানেজমেন্ট": "diagnostic-management",
  "পয়েন্ট অফ সেল সফটওয়্যার": "point-of-sale-software",
  "পয়েন্ট অফ সেল সফটওয়্যার": "point-of-sale-software",
  // Courses (Bangla titles)
  "ওয়েব ডিজাইন": "web-design",
  "ওয়েব ডিজাইন": "web-design",
  "প্রফেশনাল গ্রাফিক ডিজাইন": "professional-graphic-design",
  "এইস এস সি আইসিটি": "hsc-ict",
  "ওয়েব ডেভেলপমেন্ট": "web-development",
  "ওয়েব ডেভেলপমেন্ট": "web-development",
  "স্পোকেন ইংলিশ": "spoken-english",
  "ওয়েব ডেভেলপমেন্ট উইথ পিএইচপি, লারাভেল অ্যান্ড ভিউ": "web-development-php-laravel-vue",
  "ফুল স্ট্যাক ডিজিটাল মার্কেটিং": "full-stack-digital-marketing",
  "সোশ্যাল মিডিয়া মার্কেটিং": "social-media-marketing",
  "সোশ্যাল মিডিয়া মার্কেটিং": "social-media-marketing",
  "এফিলিয়েট মার্কেটিং": "affiliate-marketing",
  "এফিলিয়েট মার্কেটিং": "affiliate-marketing",
  "ডিজিটাল প্রোডাক্ট ডিজাইন": "digital-product-design",
  // Blogs & Seminars
  "আধুনিক ওয়েবসাইট তৈরির মূল চাবিকাঠি": "modern-website-development-guide",
  "আধুনিক যুগের সৃজনশীলতার হাতিয়ার": "modern-graphic-design-tools",
  "আধুনিক ব্যবসার সাফল্যের চাবিকাঠি": "modern-business-digital-marketing",
  "ওয়েব ডেভেলপমেন্টের নয়া দিগন্ত: কোডিং থেকে ক্যারিয়ার": "web-development-career-seminar",
};

// Simple phonetic Bengali -> ASCII transliteration fallback for any future Bangla entries
const BN_MAP: Record<string, string> = {
  "অ": "o", "আ": "a", "ই": "i", "ঈ": "i", "উ": "u", "ঊ": "u", "ঋ": "ri",
  "এ": "e", "ঐ": "oi", "ও": "o", "ঔ": "ou",
  "ক": "k", "খ": "kh", "গ": "g", "ঘ": "gh", "ঙ": "ng",
  "চ": "ch", "ছ": "chh", "জ": "j", "ঝ": "jh", "ঞ": "n",
  "ট": "t", "ঠ": "th", "ড": "d", "ঢ": "dh", "ণ": "n",
  "ত": "t", "থ": "th", "দ": "d", "ধ": "dh", "ন": "n",
  "প": "p", "ফ": "f", "ব": "b", "ভ": "bh", "ম": "m",
  "য": "j", "র": "r", "ল": "l", "শ": "sh", "ষ": "sh", "স": "s", "হ": "h",
  "ড়": "r", "ড়": "r", "ঢ়": "rh", "ঢ়": "rh", "য়": "y", "য়": "y", "ৎ": "t",
  "ং": "ng", "ঃ": "h", "ঁ": "n",
  "া": "a", "ি": "i", "ী": "i", "ু": "u", "ূ": "u", "ৃ": "ri",
  "ে": "e", "ৈ": "oi", "ো": "o", "ৌ": "ou", "্": "",
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
  "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
};

function transliterateBn(text: string): string {
  let out = "";
  for (const ch of text) {
    out += ch in BN_MAP ? BN_MAP[ch] : ch;
  }
  return out;
}

export function toSlug(raw?: string | null, maxLen = 70): string {
  const trimmed = String(raw || "").trim().replace(/\s+/g, " ");
  if (!trimmed) return "";

  const exact = EXACT_BN_SLUGS[trimmed];
  if (exact) return exact;

  const latin = transliterateBn(trimmed)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

  if (!latin) return "";
  if (latin.length <= maxLen) return latin;
  const sliced = latin.slice(0, maxLen);
  const lastDash = sliced.lastIndexOf("-");
  return (lastDash > 20 ? sliced.slice(0, lastDash) : sliced).replace(/-+$/g, "");
}

export function parseEntityId(rawParam: string): string {
  const decoded = decodeURIComponent(String(rawParam || "").trim());
  const match = decoded.match(/^(\d+)(?:-|$)/);
  return match ? match[1] : decoded;
}

export function buildEntitySlug(id: string | number, title?: string | null): string {
  const numId = parseEntityId(String(id));
  const slug = toSlug(title);
  return slug ? `${numId}-${slug}` : numId;
}

export function coursePath(id: string | number, title?: string | null): string {
  return `/course-details/${buildEntitySlug(id, title)}`;
}

export function instructorPath(id: string | number, name?: string | null): string {
  return `/instructors/${buildEntitySlug(id, name)}`;
}

export function servicePath(id: string | number, title?: string | null): string {
  return `/services/${buildEntitySlug(id, title)}`;
}

export function productPath(id: string | number, title?: string | null): string {
  return `/products/${buildEntitySlug(id, title)}`;
}

export function blogPath(id: string | number, heading?: string | null): string {
  return `/blogs/${buildEntitySlug(id, heading)}`;
}

export function seminarRegPath(id: string | number, title?: string | null): string {
  return `/seminars/${buildEntitySlug(id, title)}/register`;
}
