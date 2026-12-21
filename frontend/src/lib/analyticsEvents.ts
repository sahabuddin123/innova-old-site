"use client";

declare global {
  interface Window {
    __INNOVA_META_EVENTS_ENABLED?: boolean;
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: Array<Record<string, unknown>>;
  }
}

export type TrackEventName =
  | "PageView"
  | "ViewContent"
  | "Lead"
  | "Contact"
  | "CompleteRegistration"
  | "FormStart";

const GA4_EVENT_MAP: Record<TrackEventName, string> = {
  PageView: "page_view",
  ViewContent: "view_item",
  Lead: "generate_lead",
  Contact: "contact",
  CompleteRegistration: "sign_up",
  FormStart: "form_start",
};

/**
 * Format course ID to match Meta Catalog / Merchant Center retailer ID: ICBD-COURSE-{id}.
 */
export function formatCatalogCourseId(courseId?: string | number | null): string {
  const clean = String(courseId ?? "").trim();
  if (!clean) return "";
  return clean.toUpperCase().startsWith("ICBD-COURSE-")
    ? clean.toUpperCase()
    : `ICBD-COURSE-${clean}`;
}

/**
 * Generate a UUID v4 for browser Pixel <-> server CAPI event_id deduplication.
 */
export function generateEventId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function trackSiteEvent(
  eventName: TrackEventName,
  params: Record<string, unknown> = {},
  eventId?: string
): void {
  if (typeof window === "undefined") return;
  const path = window.location.pathname || "";
  if (path.startsWith("/admin") || path.startsWith("/portal")) return;
  if (window.__INNOVA_META_EVENTS_ENABLED === false) return;

  // Send Meta Pixel event (skip FormStart — GA4 only)
  if (eventName !== "FormStart") {
    try {
      if (typeof window.fbq === "function") {
        if (eventId) {
          window.fbq("track", eventName, params, { eventID: eventId });
        } else {
          window.fbq("track", eventName, params);
        }
      }
    } catch {
      // ignore pixel errors
    }
  }

  // Send GA4 event
  try {
    const gaName = GA4_EVENT_MAP[eventName] || eventName.toLowerCase();
    if (typeof window.gtag === "function") {
      window.gtag("event", gaName, eventId ? { ...params, event_id: eventId } : params);
    }
  } catch {
    // ignore gtag errors
  }

  // Push to GTM dataLayer (GTM duplicate tags stay paused unless switched)
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: eventName,
      ...(eventId ? { event_id: eventId } : {}),
      ...params,
    });
  } catch {
    // ignore dataLayer errors
  }
}
