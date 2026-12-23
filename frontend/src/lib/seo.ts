import type { Metadata } from "next";
import { apiFetch, assetUrl } from "@/lib/api";
import { blogPath, coursePath } from "@/lib/slug";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://innovacomputersbd.com").replace(/\/+$/, "");
export const SITE_NAME = "INNOVA Computers BD";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/innova-logo.png`;

export const INSTITUTE_NAP = {
  name: "INNOVA Computers BD",
  legalName: "INNOVA Computers BD",
  url: SITE_URL,
  email: "innovacomputersbd@gmail.com",
  phones: ["(+880) 1867-033550", "(+880) 1844-463954"],
  telephonePrimary: "+8801867033550",
  headOffice: {
    name: "Head Office — Charbata",
    streetAddress: "Masterpara, Charbata",
    addressLocality: "Subarnachar",
    addressRegion: "Noakhali",
    postalCode: "3813",
    addressCountry: "BD",
    full: "Masterpara, Charbata, Subarnachar, Noakhali-3813",
    mapUrl: "https://www.google.com/maps/search/?api=1&query=Masterpara+Charbata+Subarnachar+Noakhali+3813",
  },
  khasherhatBranch: {
    name: "Khasherhat Branch",
    streetAddress: "College Road, Khaserhat",
    addressLocality: "Subarnachar",
    addressRegion: "Noakhali",
    postalCode: "3813",
    addressCountry: "BD",
    full: "College Road, Khaserhat, Subarnachar, Noakhali-3813",
    mapUrl: "https://www.google.com/maps/search/?api=1&query=College+Road+Khasherhat+Subarnachar+Noakhali",
  },
  facebookUrl: "https://facebook.com/innovacomputersbd",
};

export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}

export function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim() + "…";
}

export function formatSeoTitle(topic: string, includeBrand = true): string {
  const clean = topic.replace(/\s+/g, " ").trim();
  if (!includeBrand) return truncateText(clean, 60);
  const suffix = ` | ${SITE_NAME}`;
  if ((clean + suffix).length <= 60) return clean + suffix;
  const maxTopic = Math.max(12, 60 - suffix.length);

  // Preserve NSDA/competency level suffixes like "(Level-3)" or "(Level-4)" instead of truncating them away
  const levelMatch = clean.match(/(\(Level-\d+\))/i);
  if (levelMatch && levelMatch.index !== undefined) {
    const levelTag = ` ${levelMatch[1]}`;
    const base = clean
      .slice(0, levelMatch.index)
      .trim()
      .replace(/\bWeb Design (?:and|&) Development for Freelancers?\b/i, "Web Design & Dev")
      .replace(/\bGraphic Design for Freelancing\b/i, "Graphic Design")
      .replace(/\bDigital Marketing for Freelancing\b/i, "Digital Marketing")
      .replace(/\bCCTV Camera Installation and Maintenance\b/i, "CCTV Installation")
      .replace(/\bfor Freelancers?\b|\bfor Freelancing\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    const candidate = `${base}${levelTag}`;
    if (candidate.length <= maxTopic) {
      return `${candidate}${suffix}`;
    }
    const maxBase = Math.max(8, maxTopic - levelTag.length);
    return `${truncateText(base, maxBase)}${levelTag}${suffix}`;
  }

  return truncateText(clean, maxTopic) + suffix;
}

export const NOINDEX_METADATA: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export interface SeoGlobalConfig {
  site_name?: string | null;
  seo_meta_title?: string | null;
  seo_meta_description?: string | null;
  seo_meta_keywords?: string | null;
  seo_og_image?: string | null;
  seo_og_title?: string | null;
  seo_og_description?: string | null;
  seo_twitter_handle?: string | null;
  seo_author?: string | null;
  seo_robots?: string | null;
  seo_theme_color?: string | null;
  seo_geo_region?: string | null;
  seo_geo_placename?: string | null;
  seo_geo_position?: string | null;
  seo_knows_about?: string | null;
}

export interface SeoPageOverride {
  id: number;
  path: string;
  page_label?: string | null;
  focus_keyword?: string | null;
  meta_title?: string | null;
  meta_description?: string | null;
  meta_keywords?: string | null;
  canonical_url?: string | null;
  robots?: string | null;
  og_title?: string | null;
  og_description?: string | null;
  og_image?: string | null;
  og_image_url?: string | null;
  og_type?: "website" | "article" | "profile" | string | null;
  twitter_card?: "summary_large_image" | "summary" | string | null;
  schema_json?: string | null;
  is_active?: boolean;
}

export function parseKeywords(raw?: string | null): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean)
    )
  ).slice(0, 30);
}

export function parseRobots(raw?: string | null): { index: boolean; follow: boolean } {
  const s = (raw || "index, follow").toLowerCase();
  return {
    index: !s.includes("noindex"),
    follow: !s.includes("nofollow"),
  };
}

export function normalizePublicImageUrl(raw?: string | null): string {
  if (!raw || !raw.trim()) return DEFAULT_OG_IMAGE;
  const val = raw.trim();
  if (/^https?:\/\/localhost/i.test(val)) {
    return val.replace(/^https?:\/\/localhost(\/innova-old)?/i, SITE_URL);
  }
  if (/^https?:\/\//i.test(val)) return val;
  return absoluteUrl(val);
}

export function buildPublicMetadata({
  title,
  description,
  path,
  image,
  type = "website",
  rawTitle = false,
  keywords,
  ogTitle,
  ogDescription,
  canonicalOverride,
  robots,
  twitterCard = "summary_large_image",
  twitterHandle,
  author,
  geo,
}: {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  type?: "website" | "article" | "profile";
  rawTitle?: boolean;
  keywords?: string[] | string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  canonicalOverride?: string | null;
  robots?: string | null;
  twitterCard?: "summary_large_image" | "summary" | string | null;
  twitterHandle?: string | null;
  author?: string | null;
  geo?: { region?: string | null; placename?: string | null; position?: string | null };
}): Metadata {
  const finalTitle = rawTitle ? truncateText(title, 60) : formatSeoTitle(title, true);
  const finalDesc = truncateText(description, 160);
  const canonical =
    canonicalOverride && /^https?:\/\//i.test(canonicalOverride.trim())
      ? canonicalOverride.trim()
      : absoluteUrl(path);
  const ogImg = normalizePublicImageUrl(image);
  const finalOgTitle = (ogTitle || "").trim() || finalTitle;
  const finalOgDesc = (ogDescription || "").trim() ? truncateText(String(ogDescription), 160) : finalDesc;
  const kwList = Array.isArray(keywords) ? keywords : parseKeywords(keywords);
  const robotsObj = parseRobots(robots);
  const card = twitterCard === "summary" ? "summary" : "summary_large_image";
  const handle = (twitterHandle || "").trim();

  const otherMeta: Record<string, string> = {};
  if (geo?.region?.trim()) otherMeta["geo.region"] = geo.region.trim();
  if (geo?.placename?.trim()) otherMeta["geo.placename"] = geo.placename.trim();
  if (geo?.position?.trim()) {
    otherMeta["geo.position"] = geo.position.trim();
    otherMeta["ICBM"] = geo.position.trim().replace(";", ", ");
  }

  const isHomeCanonical = canonical === `${SITE_URL}/`;

  return {
    title: { absolute: finalTitle },
    description: finalDesc,
    ...(kwList.length > 0 ? { keywords: kwList } : {}),
    ...(author?.trim() ? { authors: [{ name: author.trim() }] } : {}),
    // Homepage canonical/og:url with trailing slash are emitted directly in app/layout.tsx
    // because Next.js 16 Metadata API strips the trailing slash via URL.origin.
    ...(!isHomeCanonical ? { alternates: { canonical } } : {}),
    robots: robotsObj,
    openGraph: {
      title: finalOgTitle,
      description: finalOgDesc,
      ...(!isHomeCanonical ? { url: canonical } : {}),
      siteName: SITE_NAME,
      type,
      locale: "bn_BD",
      images: [{ url: ogImg, width: 1200, height: 630, alt: finalOgTitle }],
    },
    twitter: {
      card,
      title: finalOgTitle,
      description: finalOgDesc,
      images: [ogImg],
      ...(handle ? { site: handle.startsWith("@") ? handle : `@${handle}`, creator: handle.startsWith("@") ? handle : `@${handle}` } : {}),
    },
    ...(Object.keys(otherMeta).length > 0 ? { other: otherMeta } : {}),
  };
}

export async function resolvePageMetadata(
  path: string,
  fallback: {
    title: string;
    description: string;
    image?: string | null;
    type?: "website" | "article" | "profile";
    rawTitle?: boolean;
  }
): Promise<Metadata> {
  let globalCfg: SeoGlobalConfig = {};
  let pageCfg: SeoPageOverride | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await apiFetch<{ global?: SeoGlobalConfig; page?: SeoPageOverride | null }>(
        `/seo-resolve?path=${encodeURIComponent(path)}`,
        { revalidate: 0 }
      );
      globalCfg = res.data?.global || {};
      pageCfg = res.data?.page || null;
      break;
    } catch {
      if (attempt === 1) {
        globalCfg = {};
        pageCfg = null;
      }
    }
  }

  const globalTitle = (globalCfg.seo_meta_title || "").trim();
  const bareBrand = (globalCfg.site_name || SITE_NAME).trim().toLowerCase();
  const globalIsBareBrand = globalTitle !== "" && globalTitle.toLowerCase() === bareBrand;
  const chosenTitle =
    (pageCfg?.meta_title || "").trim() ||
    (path === "/" && globalTitle && !globalIsBareBrand ? globalTitle : "") ||
    fallback.title;
  const chosenDesc =
    (pageCfg?.meta_description || "").trim() ||
    (path === "/" ? (globalCfg.seo_meta_description || "").trim() : "") ||
    fallback.description;
  const rawImg =
    pageCfg?.og_image_url ||
    (pageCfg?.og_image ? assetUrl(pageCfg.og_image) : null) ||
    fallback.image ||
    globalCfg.seo_og_image ||
    null;
  const mergedKeywords = Array.from(
    new Set([
      ...parseKeywords(pageCfg?.meta_keywords),
      ...parseKeywords(pageCfg?.focus_keyword),
      ...parseKeywords(globalCfg.seo_meta_keywords),
    ])
  );
  const chosenOgType: "website" | "article" | "profile" =
    pageCfg?.og_type === "article" || pageCfg?.og_type === "profile" || pageCfg?.og_type === "website"
      ? pageCfg.og_type
      : fallback.type || "website";

  const hasCustomTitle = Boolean((pageCfg?.meta_title || "").trim());

  return buildPublicMetadata({
    title: chosenTitle,
    description: chosenDesc,
    path,
    image: rawImg,
    type: chosenOgType,
    rawTitle: hasCustomTitle || fallback.rawTitle,
    keywords: mergedKeywords,
    ogTitle: pageCfg?.og_title || (path === "/" ? globalCfg.seo_og_title : null),
    ogDescription: pageCfg?.og_description || (path === "/" ? globalCfg.seo_og_description : null),
    canonicalOverride: pageCfg?.canonical_url || null,
    robots: pageCfg?.robots || globalCfg.seo_robots || "index, follow",
    twitterCard: pageCfg?.twitter_card || "summary_large_image",
    twitterHandle: globalCfg.seo_twitter_handle || null,
    author: globalCfg.seo_author || null,
    geo: {
      region: globalCfg.seo_geo_region,
      placename: globalCfg.seo_geo_placename,
      position: globalCfg.seo_geo_position,
    },
  });
}

export interface AccreditationSchemaItem {
  name_en: string;
  label_en?: string | null;
  identifier?: string | null;
  credential_type?: string | null;
  recognized_by?: string | null;
}

export function organizationJsonLd(
  socialUrls: string[] = [],
  customKnowsAbout?: string | null,
  accreditations: AccreditationSchemaItem[] = []
) {
  const customTopics = parseKeywords(customKnowsAbout);
  const defaultTopics = [
    "Computer Training",
    "Microsoft Office Management",
    "Graphic Design",
    "Web Design and Development",
    "Digital Marketing",
    "Freelancing",
    "HSC ICT",
    "BTEB Certification",
    "NSDA Skills Training",
    "IT Support Service",
  ];
  const sameAs = Array.from(
    new Set(
      [INSTITUTE_NAP.facebookUrl, ...socialUrls]
        .map((u) => (u || "").trim())
        .filter((u) => /^https?:\/\//i.test(u))
    )
  );

  const memberOf = accreditations
    .filter((a) => a.credential_type === "membership" && a.name_en)
    .map((a) => ({
      "@type": "Organization",
      name: a.name_en.trim(),
    }));

  const hasCredential = accreditations
    .filter((a) => a.credential_type !== "membership" && a.name_en)
    .map((a) => ({
      "@type": "EducationalOccupationalCredential",
      name: a.name_en.trim(),
      ...(a.identifier && a.identifier.trim() ? { identifier: a.identifier.trim() } : {}),
      ...(a.recognized_by && a.recognized_by.trim()
        ? { recognizedBy: { "@type": "Organization", name: a.recognized_by.trim() } }
        : {}),
    }));

  return {
    "@context": "https://schema.org",
    "@type": ["EducationalOrganization", "LocalBusiness"],
    "@id": `${SITE_URL}/#organization`,
    name: INSTITUTE_NAP.name,
    url: SITE_URL,
    logo: `${SITE_URL}/innova-logo.png`,
    image: `${SITE_URL}/innova-logo.png`,
    email: INSTITUTE_NAP.email,
    telephone: INSTITUTE_NAP.telephonePrimary,
    contactPoint: INSTITUTE_NAP.phones.map((p) => ({
      "@type": "ContactPoint",
      telephone: p.replace(/[^+0-9]/g, ""),
      contactType: "admissions",
      areaServed: "BD",
      availableLanguage: ["Bengali", "English"],
    })),
    address: {
      "@type": "PostalAddress",
      streetAddress: INSTITUTE_NAP.headOffice.streetAddress,
      addressLocality: INSTITUTE_NAP.headOffice.addressLocality,
      addressRegion: INSTITUTE_NAP.headOffice.addressRegion,
      postalCode: INSTITUTE_NAP.headOffice.postalCode,
      addressCountry: "BD",
    },
    department: [
      {
        "@type": "LocalBusiness",
        name: `${SITE_NAME} — ${INSTITUTE_NAP.khasherhatBranch.name}`,
        telephone: INSTITUTE_NAP.telephonePrimary,
        address: {
          "@type": "PostalAddress",
          streetAddress: INSTITUTE_NAP.khasherhatBranch.streetAddress,
          addressLocality: INSTITUTE_NAP.khasherhatBranch.addressLocality,
          addressRegion: INSTITUTE_NAP.khasherhatBranch.addressRegion,
          postalCode: INSTITUTE_NAP.khasherhatBranch.postalCode,
          addressCountry: "BD",
        },
      },
    ],
    areaServed: ["Subarnachar", "Noakhali", "Charbata", "Khasherhat", "Bangladesh"],
    knowsAbout: customTopics.length > 0 ? customTopics : defaultTopics,
    ...(memberOf.length > 0 ? { memberOf } : {}),
    ...(hasCredential.length > 0 ? { hasCredential } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name: SITE_NAME,
    inLanguage: ["bn", "en"],
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/courses?search={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function courseJsonLd({
  id,
  name,
  description,
  image,
  price,
  durationMonths,
}: {
  id: number | string;
  name: string;
  description: string;
  image?: string | null;
  price?: number | null;
  durationMonths?: string | number | null;
}) {
  const realPrice = price !== undefined && price !== null && Number(price) > 0 ? Number(price) : null;
  const durNum = durationMonths ? Number(durationMonths) : 0;
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name,
    description: truncateText(description, 300),
    url: absoluteUrl(coursePath(id, name)),
    ...(image ? { image: /^https?:\/\//i.test(image) ? image : absoluteUrl(image) } : {}),
    provider: {
      "@type": "EducationalOrganization",
      name: SITE_NAME,
      sameAs: SITE_URL,
    },
    ...(durNum > 0 ? { hasCourseInstance: { "@type": "CourseInstance", courseMode: ["onsite", "online"], courseWorkload: `P${durNum}M` } } : {}),
    ...(realPrice !== null
      ? {
          offers: {
            "@type": "Offer",
            price: realPrice,
            priceCurrency: "BDT",
            availability: "https://schema.org/InStock",
            url: absoluteUrl(`/${id}/admission`),
          },
        }
      : {}),
  };
}

export function faqJsonLd(faqs: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", "h2", ".accordion-button", ".accordion-body"],
    },
    mainEntity: faqs.slice(0, 40).map((f) => ({
      "@type": "Question",
      name: f.question.trim(),
      acceptedAnswer: {
        "@type": "Answer",
        text: truncateText(f.answer, 600),
      },
    })),
  };
}

export function articleJsonLd({
  id,
  headline,
  description,
  image,
  datePublished,
  dateModified,
}: {
  id: number | string;
  headline: string;
  description: string;
  image?: string | null;
  datePublished?: string | null;
  dateModified?: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline,
    description: truncateText(description, 260),
    mainEntityOfPage: absoluteUrl(blogPath(id, headline)),
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", "h2", ".rich-content p:first-of-type"],
    },
    ...(image ? { image: /^https?:\/\//i.test(image) ? image : absoluteUrl(image) } : {}),
    author: { "@type": "Organization", name: SITE_NAME },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/innova-logo.png` },
    },
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified } : {}),
  };
}

export function aboutPageJsonLd({
  name = `About ${SITE_NAME}`,
  description = "NSDA approved Skills Training Provider (STP) & Assessment Center, BASIS & BACCO member providing practical IT and computer courses in Subarnachar, Noakhali.",
}: {
  name?: string;
  description?: string;
} = {}) {
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name,
    url: absoluteUrl("/about"),
    description: truncateText(description, 260),
    inLanguage: ["bn", "en"],
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": `${SITE_URL}/#organization` },
  };
}

export function courseItemListJsonLd(
  courses: Array<{ id: number | string; name?: string | null; title?: string | null }>,
  listName = "Computer Courses in Noakhali"
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: listName,
    url: absoluteUrl("/courses"),
    numberOfItems: courses.length,
    itemListElement: courses.map((c, idx) => {
      const courseName = String(c.name || c.title || `Course #${c.id}`).trim();
      return {
        "@type": "ListItem",
        position: idx + 1,
        name: courseName,
        url: absoluteUrl(coursePath(c.id, courseName)),
      };
    }),
  };
}

/**
 * Loads the active page_seos.schema_json override for a path (if valid JSON).
 * Filters out duplicate bare EducationalOrganization nodes inside @graph so
 * layout.tsx's complete organization JSON-LD remains the single authoritative entity.
 */
export async function resolvePageSchemaJson(
  path: string,
  preferredTypes?: string[]
): Promise<Record<string, unknown> | null> {
  try {
    const res = await apiFetch<{ page?: SeoPageOverride | null }>(
      `/seo-resolve?path=${encodeURIComponent(path)}`,
      { revalidate: 0 }
    );
    const raw = res.data?.page?.schema_json;
    if (!raw || !raw.trim()) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return null;

    if (Array.isArray(parsed["@graph"])) {
      const nodes = (parsed["@graph"] as Array<Record<string, unknown>>).filter((node) => {
        if (!node || typeof node !== "object") return false;
        const t = node["@type"];
        const isOrg =
          t === "EducationalOrganization" ||
          t === "Organization" ||
          (Array.isArray(t) && (t.includes("EducationalOrganization") || t.includes("Organization")));
        if (isOrg) return false;
        if (preferredTypes && preferredTypes.length > 0) {
          if (typeof t === "string") return preferredTypes.includes(t);
          if (Array.isArray(t)) return t.some((x) => preferredTypes.includes(String(x)));
          return false;
        }
        return true;
      });
      if (nodes.length === 0) return null;
      if (nodes.length === 1) {
        return { "@context": "https://schema.org", ...nodes[0] };
      }
      return { "@context": "https://schema.org", "@graph": nodes };
    }

    if (preferredTypes && preferredTypes.length > 0) {
      const t = parsed["@type"];
      const matches =
        typeof t === "string"
          ? preferredTypes.includes(t)
          : Array.isArray(t) && t.some((x) => preferredTypes.includes(String(x)));
      if (!matches) return null;
    }

    return parsed;
  } catch {
    return null;
  }
}
