import type { Metadata } from "next";
import PublicAdmissionForm from "@/components/PublicAdmissionForm";
import type { RawCourse } from "@/components/HomeClient";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/admission", {
  title: "Online Admission — Subarnachar",
  description:
    "Apply online for computer courses, freelancing, HSC ICT, and BTEB/NSDA programs at INNOVA Computers BD, Subarnachar, Noakhali."
});
}

export default async function AdmissionPage({
  searchParams,
}: {
  searchParams: Promise<{ course_id?: string; type?: string }>;
}) {
  const sp = await searchParams;
  let courses: RawCourse[] = [];
  try {
    const res = await apiFetch<RawCourse[]>("/courses?per_page=200", { revalidate: 0 });
    courses = Array.isArray(res.data) ? res.data : [];
  } catch {
    courses = [];
  }

  return (
    <PublicAdmissionForm
      initialCourseId={sp.course_id || ""}
      initialCourseType={sp.type || "0"}
      initialCourses={courses}
    />
  );
}
