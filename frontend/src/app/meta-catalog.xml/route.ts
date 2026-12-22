import { NextResponse } from "next/server";
import { apiFetch, assetUrl } from "@/lib/api";
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { coursePath } from "@/lib/slug";

export const dynamic = "force-dynamic";

interface CatalogCourse {
  id: number;
  name?: string | null;
  shortTitle?: string | null;
  description?: string | null;
  overview?: string | null;
  coursefee?: string | number | null;
  courseduration?: string | number | null;
  image?: string | null;
  pricing?: {
    base_fee?: number;
    final_fee?: number;
    has_campaign?: boolean;
    campaign_discount?: number;
  } | null;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function publicImageUrl(rawPath?: string | null): string {
  if (!rawPath || !rawPath.trim()) return DEFAULT_OG_IMAGE;
  const resolved = assetUrl(rawPath.trim());
  if (/^https?:\/\/localhost/i.test(resolved)) {
    return resolved.replace(/^https?:\/\/localhost(\/innova-old)?/i, SITE_URL);
  }
  return resolved;
}

export async function GET() {
  let courses: CatalogCourse[] = [];
  try {
    const res = await apiFetch<CatalogCourse[]>("/courses?per_page=200", { revalidate: 0 });
    courses = Array.isArray(res.data) ? res.data : [];
  } catch {
    courses = [];
  }

  const itemsXml = courses
    .filter((course) => {
      const baseFee = Number(course.pricing?.base_fee ?? course.coursefee ?? 0);
      return Number.isFinite(baseFee) && baseFee > 0;
    })
    .map((course) => {
      const id = String(course.id);
      const title = (course.name || `IT Course #${id}`).trim();
      const rawDesc =
        stripHtml(String(course.shortTitle || "")) ||
        stripHtml(String(course.description || "")) ||
        stripHtml(String(course.overview || "")) ||
        `${title} — practical computer and IT training course at ${SITE_NAME}, Subarnachar, Noakhali.`;
      const description = rawDesc.length > 5000 ? `${rawDesc.slice(0, 4997)}...` : rawDesc;

      const baseFee = Number(course.pricing?.base_fee ?? course.coursefee ?? 0);
      const finalFee = Number(course.pricing?.final_fee ?? baseFee);
      const hasSale =
        Boolean(course.pricing?.has_campaign) &&
        Number.isFinite(baseFee) &&
        Number.isFinite(finalFee) &&
        finalFee > 0 &&
        finalFee < baseFee;

      const link = `${SITE_URL}${coursePath(id, title)}`;
      const imageLink = publicImageUrl(course.image);
      const priceText = `${(Number.isFinite(baseFee) && baseFee > 0 ? baseFee : 0).toFixed(2)} BDT`;
      const salePriceTag = hasSale
        ? `\n      <g:sale_price>${finalFee.toFixed(2)} BDT</g:sale_price>`
        : "";
      const durationLabel = course.courseduration ? `${course.courseduration} months` : "";

      return `    <item>
      <g:id>ICBD-COURSE-${escapeXml(id)}</g:id>
      <g:title>${escapeXml(title)}</g:title>
      <g:description>${escapeXml(description)}</g:description>
      <g:link>${escapeXml(link)}</g:link>
      <g:image_link>${escapeXml(imageLink)}</g:image_link>
      <g:brand>${escapeXml(SITE_NAME)}</g:brand>
      <g:condition>new</g:condition>
      <g:availability>in stock</g:availability>
      <g:price>${escapeXml(priceText)}</g:price>${salePriceTag}
      <g:google_product_category>Media &gt; Books &gt; Print Books</g:google_product_category>
      <g:product_type>IT &amp; Computer Training Courses</g:product_type>${
        durationLabel
          ? `\n      <g:custom_label_0>${escapeXml(durationLabel)}</g:custom_label_0>`
          : ""
      }
      <g:custom_label_1>Subarnachar, Noakhali</g:custom_label_1>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>${escapeXml(SITE_NAME)} — Course Catalog</title>
    <link>${escapeXml(SITE_URL)}</link>
    <description>Official Meta Commerce Manager &amp; Google Merchant Center product feed for ${escapeXml(SITE_NAME)} IT &amp; computer courses.</description>
${itemsXml}
  </channel>
</rss>
`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=300",
    },
  });
}
