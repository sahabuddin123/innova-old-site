import { apiFetch } from "@/lib/api";
import { INSTITUTE_NAP, SITE_URL } from "@/lib/seo";
import { coursePath } from "@/lib/slug";

export const dynamic = "force-dynamic";

interface SeoManifestItem {
  id: number;
  title?: string;
  fee?: number;
  duration?: string | number | null;
}

interface SeoManifestAccreditation {
  id: number;
  name_en?: string;
  label_en?: string;
  identifier?: string | null;
  credential_type?: string | null;
  recognized_by?: string | null;
}

export async function GET() {
  let courses: SeoManifestItem[] = [];
  let accreditations: SeoManifestAccreditation[] = [];
  try {
    const res = await apiFetch<{ courses?: SeoManifestItem[]; accreditations?: SeoManifestAccreditation[] }>("/seo-manifest", { revalidate: 0 });
    courses = Array.isArray(res.data?.courses) ? res.data.courses : [];
    accreditations = Array.isArray(res.data?.accreditations) ? res.data.accreditations : [];
  } catch {
    courses = [];
    accreditations = [];
  }
  const accredLines = accreditations.map((a) => {
    const idTxt = a.identifier ? ` (ID: ${a.identifier})` : "";
    const recTxt = a.recognized_by ? ` — ${a.recognized_by}` : "";
    return `- ${a.name_en || a.label_en}${idTxt}${recTxt}`;
  });

  const isNsdaLevel = (c: SeoManifestItem) => /\(Level-\d+\)/i.test(c.title || "");
  const formatCourseLine = (c: SeoManifestItem) => {
    const feeTxt = c.fee && c.fee > 0 ? `Fee: ৳${c.fee}` : "Fee: Contact Office";
    const durTxt = c.duration ? `, Duration: ${c.duration} months` : "";
    return `- [${c.title || `Course #${c.id}`}](${SITE_URL}${coursePath(c.id, c.title)}) (${feeTxt}${durTxt})`;
  };
  const nsdaCourses = courses.filter(isNsdaLevel);
  const otherCourses = courses.filter((c) => !isNsdaLevel(c));
  const nsdaLines = nsdaCourses.map(formatCourseLine);
  const otherLines = otherCourses.map(formatCourseLine);

  const body = [
    `# ${INSTITUTE_NAP.name}`,
    "",
    `> Practical IT training, computer courses, freelancing skills, HSC ICT, and BTEB/NSDA certification preparation in Subarnachar, Noakhali, Bangladesh.`,
    "",
    `## Locations & Contact`,
    `- Head Office: ${INSTITUTE_NAP.headOffice.full}`,
    `- Branch: ${INSTITUTE_NAP.khasherhatBranch.full}`,
    `- Phone: ${INSTITUTE_NAP.phones.join(" / ")}`,
    `- Email: ${INSTITUTE_NAP.email}`,
    `- Website: ${SITE_URL}`,
    `- Facebook: ${INSTITUTE_NAP.facebookUrl}`,
    "",
    ...(accredLines.length > 0 ? [`## Accreditations & Memberships`, ...accredLines, ""] : []),
    `## Key Pages`,
    `- [Home](${SITE_URL}/)`,
    `- [All Courses](${SITE_URL}/courses)`,
    `- [Online Admission](${SITE_URL}/admission)`,
    `- [Freelancing Courses](${SITE_URL}/freelancing)`,
    `- [Seminars](${SITE_URL}/seminars)`,
    `- [Services](${SITE_URL}/services)`,
    `- [Products](${SITE_URL}/products)`,
    `- [Certificate Verification](${SITE_URL}/certificate-verify)`,
    `- [FAQ](${SITE_URL}/faq)`,
    `- [Contact](${SITE_URL}/contact)`,
    `- [Sitemap](${SITE_URL}/sitemap.xml)`,
    `- [Full Knowledge Feed](${SITE_URL}/llms-full.txt)`,
    "",
    ...(nsdaLines.length > 0
      ? [`## Featured NSDA Level Courses (${nsdaLines.length})`, ...nsdaLines, ""]
      : []),
    `## ${nsdaLines.length > 0 ? "Other Active Courses" : "Active Courses"} (${nsdaLines.length > 0 ? otherLines.length : courses.length})`,
    ...(otherLines.length > 0 ? otherLines : [`- Visit ${SITE_URL}/courses for current offerings.`]),
    "",
    `## Languages`,
    `- Bangla (primary) and English.`,
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
