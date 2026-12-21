"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

interface PublicAnalyticsScriptsProps {
  googleAnalytics?: string | null;
  googleTagManager?: string | null;
  facebookPixels?: string | null;
  metaEventsEnabled?: boolean;
}

function extractGtmId(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^GTM-[A-Z0-9]+$/i.test(trimmed)) return trimmed.toUpperCase();
  const match = trimmed.match(/GTM-[A-Z0-9]+/i);
  return match ? match[0].toUpperCase() : null;
}

function injectSnippet(tag: "ga" | "gtm" | "pixel", raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return;

  if (tag === "ga" && /^(G|UA|AW|DC)-[A-Z0-9-]+$/i.test(trimmed)) {
    const ext = document.createElement("script");
    ext.async = true;
    ext.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(trimmed)}`;
    ext.setAttribute("data-innova-analytics", tag);
    document.head.appendChild(ext);

    const inline = document.createElement("script");
    inline.setAttribute("data-innova-analytics", tag);
    inline.text = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(trimmed)});`;
    document.head.appendChild(inline);
    return;
  }

  if (tag === "gtm" && /^GTM-[A-Z0-9]+$/i.test(trimmed)) {
    const gtmId = trimmed.toUpperCase();
    const inline = document.createElement("script");
    inline.setAttribute("data-innova-analytics", tag);
    inline.text = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(gtmId)});`;
    document.head.appendChild(inline);
    return;
  }

  if (tag === "pixel" && /^\d{6,20}$/.test(trimmed)) {
    const inline = document.createElement("script");
    inline.setAttribute("data-innova-analytics", tag);
    inline.text = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(trimmed)});fbq('track','PageView');`;
    document.head.appendChild(inline);
    return;
  }

  // Fallback for pasted official <script> snippets
  const doc = new DOMParser().parseFromString(trimmed, "text/html");
  doc.querySelectorAll("script").forEach((orig) => {
    const s = document.createElement("script");
    s.setAttribute("data-innova-analytics", tag);
    if (orig.src) {
      s.src = orig.src;
      if (orig.async) s.async = true;
      if (orig.defer) s.defer = true;
    } else if (orig.textContent) {
      s.text = orig.textContent;
    }
    document.head.appendChild(s);
  });
}

export default function PublicAnalyticsScripts({
  googleAnalytics,
  googleTagManager,
  facebookPixels,
  metaEventsEnabled = true,
}: PublicAnalyticsScriptsProps) {
  const pathname = usePathname();
  const isPrivate = Boolean(pathname?.startsWith("/admin") || pathname?.startsWith("/portal"));
  const initialPathRef = useRef<string | null>(null);

  // Expose Event Manager toggle globally for analyticsEvents.ts
  useEffect(() => {
    window.__INNOVA_META_EVENTS_ENABLED = !isPrivate && metaEventsEnabled;
  }, [isPrivate, metaEventsEnabled]);

  useEffect(() => {
    document
      .querySelectorAll("script[data-innova-analytics]")
      .forEach((el) => el.remove());

    if (isPrivate) return;

    if (googleTagManager && googleTagManager.trim()) {
      injectSnippet("gtm", googleTagManager);
    }
    if (googleAnalytics && googleAnalytics.trim()) {
      injectSnippet("ga", googleAnalytics);
    }
    if (facebookPixels && facebookPixels.trim()) {
      injectSnippet("pixel", facebookPixels);
    }

    return () => {
      document
        .querySelectorAll("script[data-innova-analytics]")
        .forEach((el) => el.remove());
    };
  }, [googleAnalytics, googleTagManager, facebookPixels, isPrivate]);

  // Track SPA route transitions for Meta Pixel & GTM dataLayer
  useEffect(() => {
    if (isPrivate || !pathname) return;
    if (initialPathRef.current === null) {
      initialPathRef.current = pathname;
      return;
    }
    if (initialPathRef.current === pathname) return;
    initialPathRef.current = pathname;

    if (metaEventsEnabled && typeof window.fbq === "function") {
      try {
        window.fbq("track", "PageView");
      } catch {
        // ignore
      }
    }
    if (typeof window.gtag === "function" && googleAnalytics && /^(G|UA|AW|DC)-[A-Z0-9-]+$/i.test(googleAnalytics.trim())) {
      try {
        window.gtag("config", googleAnalytics.trim(), { page_path: pathname });
      } catch {
        // ignore
      }
    }
  }, [pathname, isPrivate, metaEventsEnabled, googleAnalytics]);

  const gtmId = !isPrivate && googleTagManager ? extractGtmId(googleTagManager) : null;

  if (!gtmId) return null;

  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(gtmId)}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
