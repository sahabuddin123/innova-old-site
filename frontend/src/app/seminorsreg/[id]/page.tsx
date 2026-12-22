import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import SeminarRegClient from "@/components/SeminarRegClient";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";
import { buildEntitySlug, parseEntityId, seminarRegPath } from "@/lib/slug";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const numericId = parseEntityId(id);
  try {
    const res = await apiFetch<Record<string, unknown>>(`/seminars/${numericId}`, { revalidate: 0 });
    const title = String(res.data?.title || "").trim();
    if (title) {
      return resolvePageMetadata(seminarRegPath(numericId, title), {
        title: `${title} — Seminar Registration`,
        description: `Register for "${title}" — free IT training & freelancing seminar at INNOVA Computers BD, Subarnachar, Noakhali.`,
      });
    }
  } catch {
    // fallback
  }
  return resolvePageMetadata(`/seminars/${numericId}/register`, {
    title: "Free Seminar Registration",
    description: "Register for free IT training and freelancing career seminars at INNOVA Computers BD in Subarnachar, Noakhali.",
  });
}

export default async function SeminarRegistrationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = parseEntityId(id);
  let seminar: Record<string, unknown> | null = null;
  try {
    const res = await apiFetch<Record<string, unknown>>(`/seminars/${numericId}`, { revalidate: 0 });
    seminar = res.data || null;
  } catch {
    seminar = null;
  }

  if (seminar) {
    const title = String(seminar.title || "").trim();
    const canonicalSlug = buildEntitySlug(numericId, title);
    if (title && decodeURIComponent(id) !== canonicalSlug) {
      permanentRedirect(seminarRegPath(numericId, title));
    }
  }

  return <SeminarRegClient id={numericId} initialSeminar={seminar} />;
}
