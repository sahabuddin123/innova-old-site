import type { Metadata } from "next";
import SeminarRegClient from "@/components/SeminarRegClient";
import { apiFetch } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const res = await apiFetch<Record<string, unknown>>(`/seminars/${id}`, { revalidate: 0 });
    const title = String(res.data?.title || "").trim();
    if (title) return { title: `${title} - Seminar Registration` };
  } catch {
    // fallback
  }
  return { title: "Seminar Registration" };
}

export default async function SeminarRegistrationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let seminar: Record<string, unknown> | null = null;
  try {
    const res = await apiFetch<Record<string, unknown>>(`/seminars/${id}`, { revalidate: 0 });
    seminar = res.data || null;
  } catch {
    seminar = null;
  }

  return <SeminarRegClient id={id} initialSeminar={seminar} />;
}
