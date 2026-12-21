"use client";

import { useEffect, useRef } from "react";
import { formatCatalogCourseId, trackSiteEvent } from "@/lib/analyticsEvents";

interface TrackCourseViewProps {
  courseId: string | number;
  courseName: string;
  price?: number | null;
  category?: string | null;
}

export default function TrackCourseView({
  courseId,
  courseName,
  price,
  category,
}: TrackCourseViewProps) {
  const firedForRef = useRef<string | null>(null);

  useEffect(() => {
    const key = String(courseId);
    if (!key || firedForRef.current === key) return;
    firedForRef.current = key;

    const catalogId = formatCatalogCourseId(key);
    const timer = window.setTimeout(() => {
      trackSiteEvent("ViewContent", {
        content_ids: catalogId ? [catalogId] : [],
        content_name: courseName,
        content_type: "product",
        content_category: category || "IT Course",
        currency: "BDT",
        ...(typeof price === "number" && price > 0 ? { value: price } : {}),
      });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [courseId, courseName, price, category]);

  return null;
}
