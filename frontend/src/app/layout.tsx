import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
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
  type AccreditationSchemaItem,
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
  accreditations?: AccreditationSchemaItem[];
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
    openGraph: {
      title: ogTitle,
      description: ogDesc,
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

function extractGtmId(raw?: string | null): string {
  const m = String(raw || "").trim().match(/GTM-[A-Z0-9]+/i);
  return m ? m[0].toUpperCase() : "";
}

function extractGaId(raw?: string | null): string {
  const m = String(raw || "").trim().match(/\b(?:G|UA|AW|DC)-[A-Z0-9-]+\b/i);
  return m ? m[0].toUpperCase() : "";
}

function extractPixelId(raw?: string | null): string {
  const trimmed = String(raw || "").trim();
  return /^\d{6,20}$/.test(trimmed) ? trimmed : "";
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [cookieStore, headerList, settings, categories] = await Promise.all([
    cookies(),
    headers(),
    loadPublicSettings(),
    loadCourseCategories(),
  ]);
  const rawLocale = cookieStore.get("innova_locale")?.value;
  const initialLocale: Locale = rawLocale === "en" ? "en" : "bn";
  const pathname = headerList.get("x-innova-pathname") || "/";
  const isPrivateRoute = pathname.startsWith("/admin") || pathname.startsWith("/portal");
  const isHomeRoute = pathname === "/";

  // Single firing path from live DB settings — zero hardcoded IDs, skipped on /admin & /portal
  const gtmId = !isPrivateRoute ? extractGtmId(settings.google_tag_manager) : "";
  const gaId = !isPrivateRoute ? extractGaId(settings.google_analytics) : "";
  const pixelId =
    !isPrivateRoute && settings.meta_events_enabled !== "0"
      ? extractPixelId(settings.facebook_pixels)
      : "";

  return (
    <html
      lang={initialLocale}
      className={`${plusJakarta.variable} ${inter.variable} ${hindSiliguri.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Canonical + og:url with exact trailing slash for homepage (matches sitemap & GSC byte-for-byte) */}
        {isHomeRoute && (
          <>
            <link rel="canonical" href={`${SITE_URL}/`} />
            <meta property="og:url" content={`${SITE_URL}/`} />
          </>
        )}
        {/* 1. Google Tag Manager — as high in <head> as possible (duplicate GA4/Pixel tags stay paused inside GTM) */}
        {gtmId && (
          <script
            id="innova-gtm-head"
            dangerouslySetInnerHTML={{
              __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(gtmId)});`,
            }}
          />
        )}
        {/* 2. GA4 (gtag.js) — single site-code firing path */}
        {gaId && (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`} />
            <script
              id="innova-ga4-head"
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(gaId)});`,
              }}
            />
          </>
        )}
        {/* 3. Meta Pixel — single site-code firing path (shared eventID dedup with server CAPI) */}
        {pixelId && (
          <script
            id="innova-meta-pixel-head"
            dangerouslySetInnerHTML={{
              __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(pixelId)});fbq('track','PageView');`,
            }}
          />
        )}
        <link rel="stylesheet" href="/frontend/v2/assets/css/bootstrap.min.css" />
        <link rel="stylesheet" href="/frontend/v2/assets/css/animate.css" />
        <link rel="stylesheet" href="/frontend/v2/assets/css/main.css" />
      </head>
      <body>
        {/* GTM <noscript> immediately after opening <body> tag */}
        {gtmId && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(gtmId)}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
              title="Google Tag Manager"
            />
          </noscript>
        )}
        <JsonLd
          data={[
            organizationJsonLd(
              [
                sText(settings.social_facebook),
                sText(settings.social_instagram),
                sText(settings.social_linkedin),
                sText(settings.social_twitter),
              ],
              settings.seo_knows_about,
              Array.isArray(settings.accreditations) ? settings.accreditations : []
            ),
            websiteJsonLd(),
          ]}
        />
        <PublicAnalyticsScripts
          googleAnalytics={gaId}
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
