import { apiFetch } from "@/lib/api";
import { INSTITUTE_NAP, SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

interface SeoManifestItem {
  id: number;
  title?: string;
  fee?: number;
  duration?: string | number | null;
}

export async function GET() {
  let courses: SeoManifestItem[] = [];
  try {
    const res = await apiFetch<{ courses?: SeoManifestItem[] }>("/seo-manifest", { revalidate: 0 });
    courses = Array.isArray(res.data?.courses) ? res.data.courses : [];
  } catch {
    courses = [];
  }

  const courseLines = courses.map((c) => {
    const feeTxt = c.fee && c.fee > 0 ? `Fee: ৳${c.fee}` : "Fee: Contact Office";
    const durTxt = c.duration ? `, Duration: ${c.duration} months` : "";
    return `- [${c.title || `Course #${c.id}`}](${SITE_URL}/course-details/${c.id}) (${feeTxt}${durTxt})`;
  });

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
    `## Active Courses (${courses.length})`,
    ...(courseLines.length > 0 ? courseLines : [`- Visit ${SITE_URL}/courses for current offerings.`]),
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
