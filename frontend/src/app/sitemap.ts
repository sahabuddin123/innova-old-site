import type { MetadataRoute } from "next";
import { apiFetch } from "@/lib/api";
import { SITE_URL } from "@/lib/seo";
import { blogPath, coursePath, instructorPath, productPath, seminarRegPath, servicePath } from "@/lib/slug";

export const dynamic = "force-dynamic";

interface SeoEntry {
  id: number;
  title?: string;
  updated_at?: string | null;
}

interface SeoManifest {
  courses?: SeoEntry[];
  blogs?: SeoEntry[];
  services?: SeoEntry[];
  products?: SeoEntry[];
  seminars?: SeoEntry[];
  instructors?: SeoEntry[];
  stories?: SeoEntry[];
}

function validDate(iso?: string | null): Date | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function maxDate(entries: SeoEntry[] = []): Date | undefined {
  let latest: Date | undefined;
  for (const e of entries) {
    const d = validDate(e.updated_at);
    if (d && (!latest || d > latest)) latest = d;
  }
  return latest;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let manifest: SeoManifest = {};
  try {
    const res = await apiFetch<SeoManifest>("/seo-manifest", { revalidate: 0 });
    manifest = res.data || {};
  } catch {
    manifest = {};
  }

  const coursesLatest = maxDate(manifest.courses);
  const blogsLatest = maxDate(manifest.blogs);
  const servicesLatest = maxDate(manifest.services);
  const productsLatest = maxDate(manifest.products);
  const seminarsLatest = maxDate(manifest.seminars);
  const instructorsLatest = maxDate(manifest.instructors);
  const storiesLatest = maxDate(manifest.stories);

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: coursesLatest || blogsLatest, changeFrequency: "daily", priority: 1.0 },
    { url: `${SITE_URL}/courses`, lastModified: coursesLatest, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/admission`, lastModified: coursesLatest, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/contact`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/freelancing`, lastModified: coursesLatest, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/blogs`, lastModified: blogsLatest, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/services`, lastModified: servicesLatest, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/products`, lastModified: productsLatest, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/seminars`, lastModified: seminarsLatest, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/instructors`, lastModified: instructorsLatest, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/successstory`, lastModified: storiesLatest, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/concerns`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/workflow`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/gallery`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/team`, lastModified: instructorsLatest, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/faq`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/certificate-verify`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/privacy-policy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms-conditions`, changeFrequency: "yearly", priority: 0.3 },
  ];

  const dynamicEntries: MetadataRoute.Sitemap = [];

  for (const c of manifest.courses || []) {
    dynamicEntries.push({
      url: `${SITE_URL}${coursePath(c.id, c.title)}`,
      lastModified: validDate(c.updated_at),
      changeFrequency: "weekly",
      priority: 0.85,
    });
  }
  for (const b of manifest.blogs || []) {
    dynamicEntries.push({
      url: `${SITE_URL}${blogPath(b.id, b.title)}`,
      lastModified: validDate(b.updated_at),
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }
  for (const s of manifest.services || []) {
    dynamicEntries.push({
      url: `${SITE_URL}${servicePath(s.id, s.title)}`,
      lastModified: validDate(s.updated_at),
      changeFrequency: "monthly",
      priority: 0.65,
    });
  }
  for (const p of manifest.products || []) {
    dynamicEntries.push({
      url: `${SITE_URL}${productPath(p.id, p.title)}`,
      lastModified: validDate(p.updated_at),
      changeFrequency: "monthly",
      priority: 0.65,
    });
  }
  for (const sem of manifest.seminars || []) {
    dynamicEntries.push({
      url: `${SITE_URL}${seminarRegPath(sem.id, sem.title)}`,
      lastModified: validDate(sem.updated_at),
      changeFrequency: "weekly",
      priority: 0.6,
    });
  }
  for (const inst of manifest.instructors || []) {
    dynamicEntries.push({
      url: `${SITE_URL}${instructorPath(inst.id, inst.title)}`,
      lastModified: validDate(inst.updated_at),
      changeFrequency: "monthly",
      priority: 0.55,
    });
  }

  return [...staticPages, ...dynamicEntries];
}
