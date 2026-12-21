import type { Metadata } from "next";
import SuccessStoryClient from "@/components/SuccessStoryClient";
import type { RawCategory, RawCourse } from "@/components/HomeClient";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/successstory", {
  title: "Student Success Stories",
  description:
    "Real student success stories and career journeys from graduates of INNOVA Computers BD in Subarnachar, Noakhali."
});
}

export default async function SuccessStoryPage() {
  let categories: RawCategory[] = [];
  let courses: RawCourse[] = [];
  let stories: Array<Record<string, unknown>> = [];

  const [catRes, courseRes, storyRes] = await Promise.allSettled([
    apiFetch<RawCategory[]>("/course-categories", { revalidate: 0 }),
    apiFetch<RawCourse[]>("/courses?per_page=200", { revalidate: 0 }),
    apiFetch<
      Array<Record<string, unknown>> | { stories?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>> }
    >("/success-stories", { revalidate: 0 }),
  ]);

  if (catRes.status === "fulfilled" && Array.isArray(catRes.value?.data)) {
    categories = catRes.value.data;
  }
  if (courseRes.status === "fulfilled" && Array.isArray(courseRes.value?.data)) {
    courses = courseRes.value.data;
  }
  if (storyRes.status === "fulfilled" && storyRes.value?.data) {
    const raw = storyRes.value.data;
    if (Array.isArray(raw)) {
      stories = raw;
    } else if (Array.isArray(raw.stories)) {
      stories = raw.stories;
    } else if (Array.isArray(raw.data)) {
      stories = raw.data;
    }
  }

  return (
    <SuccessStoryClient
      initialCategories={categories}
      initialCourses={courses}
      initialStories={stories}
    />
  );
}
