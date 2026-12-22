import { permanentRedirect } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { coursePath, parseEntityId } from "@/lib/slug";

export default async function LegacyCourseRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = parseEntityId(id);
  let name: string | null = null;
  try {
    const res = await apiFetch<Record<string, unknown>>(`/course-details/${numericId}`, { revalidate: 60 });
    const d = res.data;
    const course = d && typeof d === "object" && "course" in d ? (d.course as Record<string, unknown>) : d;
    name = String(course?.name || course?.title || "").trim() || null;
  } catch {
    name = null;
  }
  permanentRedirect(coursePath(numericId, name));
}
