"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

interface PublicAnalyticsScriptsProps {
  googleAnalytics?: string | null;
  metaEventsEnabled?: boolean;
}

/**
 * GTM, GA4, and Meta Pixel base snippets are server-rendered in app/layout.tsx
 * (GTM at top of <head> + <noscript> right after <body> opens) so SSR HTML
 * contains each ID exactly once with zero duplicate firing.
 * This client component handles only SPA route-change PageView / page_view events.
 */
export default function PublicAnalyticsScripts({
  googleAnalytics,
  metaEventsEnabled = true,
}: PublicAnalyticsScriptsProps) {
  const pathname = usePathname();
  const isPrivate = Boolean(pathname?.startsWith("/admin") || pathname?.startsWith("/portal"));
  const initialPathRef = useRef<string | null>(null);

  useEffect(() => {
    window.__INNOVA_META_EVENTS_ENABLED = !isPrivate && metaEventsEnabled;
  }, [isPrivate, metaEventsEnabled]);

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
    const gaId = (googleAnalytics || "").trim();
    if (typeof window.gtag === "function" && /^(G|UA|AW|DC)-[A-Z0-9-]+$/i.test(gaId)) {
      try {
        window.gtag("event", "page_view", {
          page_path: pathname,
          page_location: window.location.href,
          page_title: document.title,
        });
      } catch {
        // ignore
      }
    }
  }, [pathname, isPrivate, metaEventsEnabled, googleAnalytics]);

  return null;
}
