"use client";

declare global {
  interface Window {
    __INNOVA_META_EVENTS_ENABLED?: boolean;
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: Array<Record<string, unknown>>;
  }
}

export type TrackEventName = "PageView" | "ViewContent" | "Lead" | "Contact" | "CompleteRegistration";

const GA4_EVENT_MAP: Record<TrackEventName, string> = {
  PageView: "page_view",
  ViewContent: "view_item",
  Lead: "generate_lead",
  Contact: "contact",
  CompleteRegistration: "sign_up",
};

export function trackSiteEvent(
  eventName: TrackEventName,
  params: Record<string, unknown> = {}
): void {
  if (typeof window === "undefined") return;
  const path = window.location.pathname || "";
  if (path.startsWith("/admin") || path.startsWith("/portal")) return;
  if (window.__INNOVA_META_EVENTS_ENABLED === false) return;

  try {
    if (typeof window.fbq === "function") {
      window.fbq("track", eventName, params);
    }
  } catch {
    // ignore pixel errors
  }

  try {
    const gaName = GA4_EVENT_MAP[eventName] || eventName.toLowerCase();
    if (typeof window.gtag === "function") {
      window.gtag("event", gaName, params);
    }
  } catch {
    // ignore gtag errors
  }

  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: eventName,
      ...params,
    });
  } catch {
    // ignore dataLayer errors
  }
}
