import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import Script from "next/script";
import { Plus_Jakarta_Sans, Inter, Hind_Siliguri } from "next/font/google";
import "./globals.css";
import "@/styles/p17-skeleton.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind",
  display: "swap",
});
import Navbar, { type NavCourseCategory } from "@/components/Navbar";
import Footer, { type PublicFooterSettings } from "@/components/Footer";
import MotionObserver from "@/components/MotionObserver";
import WhatsAppChatWidget from "@/components/WhatsAppChatWidget";
import PublicAnalyticsScripts from "@/components/PublicAnalyticsScripts";
import JsonLd from "@/components/JsonLd";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import type { Locale } from "@/i18n/dictionaries";
import { apiFetch, assetUrl } from "@/lib/api";
import {
  SITE_URL,
  SITE_NAME,
  organizationJsonLd,
  websiteJsonLd,
  parseKeywords,
  parseRobots,
  normalizePublicImageUrl,
} from "@/lib/seo";

interface LayoutPublicSettings extends PublicFooterSettings {
  site_title?: string | null;
  site_favicon?: string | null;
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
  google_analytics?: string | null;
  google_tag_manager?: string | null;
  google_site_verification?: string | null;
  bing_site_verification?: string | null;
  yandex_site_verification?: string | null;
  facebook_pixels?: string | null;
  meta_domain_verification?: string | null;
  meta_events_enabled?: string | null;
  meta_catalog_id?: string | null;
  google_merchant_id?: string | null;
}

const DEFAULT_TITLE = "ইনোভা কম্পিউটার্স বিডি | Innova Computers BD";
const DEFAULT_DESC =
  "ইনোভা একটি দক্ষতা উন্নয়ন প্রতিষ্ঠান, যেখানে আধুনিক আইটি কোর্সের মাধ্যমে শিক্ষার্থীদের কর্মসংস্থানের সুযোগ তৈরি করা হয়।";

async function loadPublicSettings(): Promise<LayoutPublicSettings> {
  try {
    const res = await apiFetch<LayoutPublicSettings>("/settings", { revalidate: 0 });
    return res.data || {};
  } catch {
    return {};
  }
}

async function loadCourseCategories(): Promise<NavCourseCategory[]> {
  try {
    const res = await apiFetch<NavCourseCategory[]>("/course-categories", { revalidate: 0 });
    return Array.isArray(res.data) ? res.data : [];
  } catch {
    return [];
  }
}

export async function generateViewport(): Promise<Viewport> {
  const s = await loadPublicSettings();
  const rawColor = (s.seo_theme_color || "").trim();
  const themeColor = /^#[0-9a-f]{3,8}$/i.test(rawColor) ? rawColor : "#2E7CF6";
  return { themeColor };
}

export async function generateMetadata(): Promise<Metadata> {
  const s = await loadPublicSettings();
  const siteName = (s.site_name || "").trim() || SITE_NAME;
  const title = (s.seo_meta_title || siteName).trim() || DEFAULT_TITLE;
  const description = (s.seo_meta_description || "").trim() || DEFAULT_DESC;
  const faviconUrl = s.site_favicon ? assetUrl(s.site_favicon) : "";
  const ogImageUrl = normalizePublicImageUrl(s.seo_og_image);
  const ogTitle = (s.seo_og_title || "").trim() || `${title} | Subarnachar, Noakhali`;
  const ogDesc = (s.seo_og_description || "").trim() || description;
  const keywords = parseKeywords(s.seo_meta_keywords);
  const twitterHandle = (s.seo_twitter_handle || "").trim();
  const gscVerification = (s.google_site_verification || "").trim();
  const bingVerification = (s.bing_site_verification || "").trim();
  const yandexVerification = (s.yandex_site_verification || "").trim();
  const metaDomainVerification = (s.meta_domain_verification || "").trim();

  const verificationOther: Record<string, string> = {};
  if (bingVerification) verificationOther["msvalidate.01"] = bingVerification;
  if (metaDomainVerification) verificationOther["facebook-domain-verification"] = metaDomainVerification;

  const hasVerification = Boolean(
    gscVerification || yandexVerification || Object.keys(verificationOther).length > 0
  );

  const geoOther: Record<string, string> = {};
  if (s.seo_geo_region?.trim()) geoOther["geo.region"] = s.seo_geo_region.trim();
  if (s.seo_geo_placename?.trim()) geoOther["geo.placename"] = s.seo_geo_placename.trim();
  if (s.seo_geo_position?.trim()) {
    geoOther["geo.position"] = s.seo_geo_position.trim();
    geoOther["ICBM"] = s.seo_geo_position.trim().replace(";", ", ");
  }

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${title} | Subarnachar, Noakhali`,
      template: `%s | ${siteName}`,
    },
    description,
    ...(keywords.length > 0 ? { keywords } : {}),
    ...(s.seo_author?.trim() ? { authors: [{ name: s.seo_author.trim() }] } : {}),
    robots: parseRobots(s.seo_robots),
    alternates: { canonical: `${SITE_URL}/` },
    openGraph: {
      title: ogTitle,
      description: ogDesc,
      url: `${SITE_URL}/`,
      siteName,
      type: "website",
      locale: "bn_BD",
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: siteName }],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDesc,
      images: [ogImageUrl],
      ...(twitterHandle
        ? {
            site: twitterHandle.startsWith("@") ? twitterHandle : `@${twitterHandle}`,
            creator: twitterHandle.startsWith("@") ? twitterHandle : `@${twitterHandle}`,
          }
        : {}),
    },
    ...(hasVerification
      ? {
          verification: {
            ...(gscVerification ? { google: gscVerification } : {}),
            ...(yandexVerification ? { yandex: yandexVerification } : {}),
            ...(Object.keys(verificationOther).length > 0 ? { other: verificationOther } : {}),
          },
        }
      : {}),
    ...(Object.keys(geoOther).length > 0 ? { other: geoOther } : {}),
    icons: faviconUrl
      ? { icon: faviconUrl, shortcut: faviconUrl, apple: faviconUrl }
      : undefined,
  };
}

function sText(v?: string | null): string {
  return typeof v === "string" ? v.trim() : "";
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [cookieStore, settings, categories] = await Promise.all([
    cookies(),
    loadPublicSettings(),
    loadCourseCategories(),
  ]);
  const rawLocale = cookieStore.get("innova_locale")?.value;
  const initialLocale: Locale = rawLocale === "en" ? "en" : "bn";

  return (
    <html
      lang={initialLocale}
      className={`${plusJakarta.variable} ${inter.variable} ${hindSiliguri.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="stylesheet" href="/frontend/v2/assets/css/bootstrap.min.css" />
        <link rel="stylesheet" href="/frontend/v2/assets/css/animate.css" />
        <link rel="stylesheet" href="/frontend/v2/assets/css/main.css" />
      </head>
      <body>
        <JsonLd
          data={[
            organizationJsonLd(
              [
                sText(settings.social_facebook),
                sText(settings.social_instagram),
                sText(settings.social_linkedin),
                sText(settings.social_twitter),
              ],
              settings.seo_knows_about
            ),
            websiteJsonLd(),
          ]}
        />
        <PublicAnalyticsScripts
          googleAnalytics={settings.google_analytics}
          googleTagManager={settings.google_tag_manager}
          facebookPixels={settings.facebook_pixels}
          metaEventsEnabled={settings.meta_events_enabled !== "0"}
        />
        <LanguageProvider initialLocale={initialLocale}>
          <MotionObserver />
          <Navbar initialSettings={settings} initialCategories={categories} />
          <main>{children}</main>
          <Footer initialSettings={settings} />
          <WhatsAppChatWidget />
        </LanguageProvider>
        <Script src="/frontend/v2/assets/js/phosphor-icon.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
