import type { Metadata } from "next";
import PublicAdmissionForm from "@/components/PublicAdmissionForm";
import type { RawCourse } from "@/components/HomeClient";
import { apiFetch } from "@/lib/api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Online Admission",
};

export default async function CourseAdmissionAliasPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  let courses: RawCourse[] = [];
  try {
    const res = await apiFetch<RawCourse[]>("/courses?per_page=200", { revalidate: 0 });
    courses = Array.isArray(res.data) ? res.data : [];
  } catch {
    courses = [];
  }

  return (
    <PublicAdmissionForm
      initialCourseId={id}
      initialCourseType={sp.type || "0"}
      initialCourses={courses}
    />
  );
}
