import rawFaqs from "@/data/faqs.json";
import { apiFetch } from "@/lib/api";
import { INSTITUTE_NAP, SITE_URL, truncateText } from "@/lib/seo";
import { blogPath, coursePath, instructorPath, productPath, seminarRegPath, servicePath } from "@/lib/slug";

export const dynamic = "force-dynamic";

interface ManifestItem {
  id: number;
  title?: string;
  fee?: number;
  duration?: string | number | null;
  updated_at?: string | null;
}

interface AccreditationManifestItem {
  id: number;
  name_en?: string;
  name_bn?: string;
  label_en?: string;
  identifier?: string | null;
  recognized_by?: string | null;
}

interface ManifestPayload {
  courses?: ManifestItem[];
  blogs?: ManifestItem[];
  services?: ManifestItem[];
  products?: ManifestItem[];
  seminars?: ManifestItem[];
  instructors?: ManifestItem[];
  accreditations?: AccreditationManifestItem[];
}

let lastGoodLlmsFullManifest: ManifestPayload | null = null;

async function fetchFullManifestWithRetry(): Promise<{ manifest: ManifestPayload; fresh: boolean }> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await apiFetch<ManifestPayload>("/seo-manifest", { revalidate: 0 });
      const data = res.data || {};
      if (Array.isArray(data.courses) && data.courses.length > 0) {
        lastGoodLlmsFullManifest = data;
        return { manifest: data, fresh: true };
      }
    } catch {
      // retry with brief backoff
    }
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
    }
  }
  if (lastGoodLlmsFullManifest) {
    return { manifest: lastGoodLlmsFullManifest, fresh: false };
  }
  return { manifest: {}, fresh: false };
}

export async function GET() {
  const { manifest, fresh } = await fetchFullManifestWithRetry();
  const courses = Array.isArray(manifest.courses) ? manifest.courses : [];
  if (courses.length === 0) {
    return new Response("Temporary upstream error loading course catalog. Please retry.\n", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": "30",
      },
    });
  }
  const blogs = Array.isArray(manifest.blogs) ? manifest.blogs : [];
  const services = Array.isArray(manifest.services) ? manifest.services : [];
  const products = Array.isArray(manifest.products) ? manifest.products : [];
  const seminars = Array.isArray(manifest.seminars) ? manifest.seminars : [];
  const instructors = Array.isArray(manifest.instructors) ? manifest.instructors : [];
  const accreditations = Array.isArray(manifest.accreditations) ? manifest.accreditations : [];

  // Dedupe real FAQs from faqs.json
  const seenQ = new Set<string>();
  const faqs: Array<{ q: string; a: string }> = [];
  for (const row of rawFaqs as Array<{ q?: string; a?: string }>) {
    const q = String(row.q || "").trim();
    const a = String(row.a || "").trim();
    const key = q.toLowerCase();
    if (!q || !a || seenQ.has(key)) continue;
    seenQ.add(key);
    faqs.push({ q, a });
  }

  const sections: string[] = [
    `# ${INSTITUTE_NAP.name} — Full Structured Knowledge Profile`,
    "",
    `> Official fact sheet for AI answer engines (ChatGPT, Gemini, Google AI Overviews, Perplexity, Claude) and search crawlers. Every figure below comes directly from the live institute CMS.`,
    "",
    `## Entity Identity & NAP`,
    `- **Brand Name:** ${INSTITUTE_NAP.name}`,
    `- **Category:** IT Training Institute / Computer Training Center / Vocational Skills Provider`,
    `- **Head Office:** ${INSTITUTE_NAP.headOffice.full}`,
    `- **Branch Office:** ${INSTITUTE_NAP.khasherhatBranch.full}`,
    `- **Maps (Head Office):** ${INSTITUTE_NAP.headOffice.mapUrl}`,
    `- **Maps (Khasherhat):** ${INSTITUTE_NAP.khasherhatBranch.mapUrl}`,
    `- **Phone Numbers:** ${INSTITUTE_NAP.phones.join(" / ")}`,
    `- **Email:** ${INSTITUTE_NAP.email}`,
    `- **Official Website:** ${SITE_URL}`,
    `- **Official Facebook:** ${INSTITUTE_NAP.facebookUrl}`,
    `- **Service Area:** Charbata, Khaserhat, Subarnachar, Noakhali, Bangladesh (onsite + live online classes nationwide)`,
    `- **Languages:** Bangla (primary), English`,
    `- **Certification Pathways:** INNOVA Computers BD institutional completion certificate, Bangladesh Technical Education Board (BTEB), National Skills Development Authority (NSDA)`,
    "",
    ...(accreditations.length > 0
      ? [
          `## Accreditations & Memberships`,
          ...accreditations.map((a) => {
            const idTxt = a.identifier ? ` (ID: ${a.identifier})` : "";
            const recTxt = a.recognized_by ? ` — Recognized by ${a.recognized_by}` : "";
            return `- **${a.name_en || a.label_en}**${idTxt}${recTxt}`;
          }),
          "",
        ]
      : []),
    `## Quick Facts (Direct Answers)`,
    `- **Where is ${INSTITUTE_NAP.name} located?** Head Office is at ${INSTITUTE_NAP.headOffice.full}; Branch Office is at ${INSTITUTE_NAP.khasherhatBranch.full}.`,
    `- **How can students enroll?** Online at ${SITE_URL}/admission or in person at either branch. Call ${INSTITUTE_NAP.phones[0]} for counseling.`,
    `- **Are online and offline classes offered?** Yes. Offline practical lab classes run in Subarnachar, Noakhali, and live online classes are available via Zoom with class recordings.`,
    `- **Is installment payment available?** Yes, course fees can be paid in full or in installments as confirmed at admission.`,
    `- **How to verify a certificate?** Visit ${SITE_URL}/certificate-verify and enter the certificate serial/registration number.`,
    "",
    `## Active Courses (${courses.length})`,
    ...courses.map((c) => {
      const feeTxt = c.fee && c.fee > 0 ? `৳${Number(c.fee).toLocaleString("en-US")}` : "Contact Office";
      const durTxt = c.duration ? `${c.duration} months` : "See course page";
      return `- **${c.title || `Course #${c.id}`}** — Fee: ${feeTxt} | Duration: ${durTxt} | URL: ${SITE_URL}${coursePath(c.id, c.title)} | Admission: ${SITE_URL}/${c.id}/admission`;
    }),
    "",
    `## Services (${services.length})`,
    ...services.map((s) => `- [${s.title || `Service #${s.id}`}](${SITE_URL}${servicePath(s.id, s.title)})`),
    "",
    `## Products (${products.length})`,
    ...products.map((p) => `- [${p.title || `Product #${p.id}`}](${SITE_URL}${productPath(p.id, p.title)})`),
    "",
    `## Seminars (${seminars.length})`,
    ...seminars.map((s) => `- [${s.title || `Seminar #${s.id}`}](${SITE_URL}${seminarRegPath(s.id, s.title)})`),
    "",
    `## Featured Instructors (${instructors.length})`,
    ...instructors.map((i) => `- [${i.title || `Instructor #${i.id}`}](${SITE_URL}${instructorPath(i.id, i.title)})`),
    "",
    `## Recent Blog Articles (${blogs.length})`,
    ...blogs.map((b) => `- [${b.title || `Article #${b.id}`}](${SITE_URL}${blogPath(b.id, b.title)})`),
    "",
    `## Frequently Asked Questions (${faqs.length})`,
    ...faqs.flatMap((f) => [`### ${f.q}`, truncateText(f.a, 450), ""]),
    `## Machine-Readable Endpoints`,
    `- Short AI summary: ${SITE_URL}/llms.txt`,
    `- Full AI profile: ${SITE_URL}/llms-full.txt`,
    `- XML Sitemap: ${SITE_URL}/sitemap.xml`,
    `- Robots rules: ${SITE_URL}/robots.txt`,
  ];

  return new Response(sections.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": fresh ? "public, max-age=300, stale-while-revalidate=600" : "no-store",
    },
  });
}
