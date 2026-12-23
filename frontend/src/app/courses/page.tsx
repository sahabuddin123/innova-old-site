import type { Metadata } from "next";
import CoursesClient from "@/components/CoursesClient";
import JsonLd from "@/components/JsonLd";
import type { RawCategory, RawCourse } from "@/components/HomeClient";
import { apiFetch } from "@/lib/api";
import { courseItemListJsonLd, resolvePageMetadata, resolvePageSchemaJson } from "@/lib/seo";
import { coursePath } from "@/lib/slug";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/courses", {
    title: "IT & Computer Courses in Noakhali",
    description:
      "Explore practical computer courses, freelancing training, HSC ICT, and BTEB/NSDA Level 2–4 programs at INNOVA Computers BD in Subarnachar, Noakhali.",
  });
}

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const sp = await searchParams;
  const parsedCat = sp.category && /^\d+$/.test(sp.category) ? Number(sp.category) : null;

  let categories: RawCategory[] = [];
  let courses: RawCourse[] = [];

  const [catRes, courseRes, overrideSchema] = await Promise.allSettled([
    apiFetch<RawCategory[]>("/course-categories", { revalidate: 0 }),
    apiFetch<RawCourse[]>("/courses?per_page=200", { revalidate: 0 }),
    resolvePageSchemaJson("/courses", ["ItemList"]),
  ]);

  if (catRes.status === "fulfilled" && Array.isArray(catRes.value?.data)) {
    categories = catRes.value.data;
  }
  if (courseRes.status === "fulfilled" && Array.isArray(courseRes.value?.data)) {
    courses = courseRes.value.data;
  }

  let itemListSchema: Record<string, unknown> = courseItemListJsonLd(courses);
  if (overrideSchema.status === "fulfilled" && overrideSchema.value) {
    const rawEls = Array.isArray(overrideSchema.value.itemListElement)
      ? (overrideSchema.value.itemListElement as Array<{ position?: number; name?: string; url?: string }>)
      : [];
    if (rawEls.length > 0) {
      // Rewrite any legacy bare /course-details/{id} URLs inside the override to canonical slug URLs
      const normalizedEls = rawEls.map((el, idx) => {
        const m = String(el.url || "").match(/\/course-details\/(\d+)\/?$/);
        const courseId = m ? m[1] : null;
        const cleanUrl = courseId ? `${SITE_URL}${coursePath(courseId, el.name)}` : el.url;
        return {
          "@type": "ListItem",
          position: el.position ?? idx + 1,
          name: el.name,
          url: cleanUrl,
        };
      });
      itemListSchema = {
        ...overrideSchema.value,
        url: `${SITE_URL}/courses`,
        numberOfItems: normalizedEls.length,
        itemListElement: normalizedEls,
      };
    }
  }

  return (
    <>
      <JsonLd data={itemListSchema} />
      <CoursesClient
        initialCourses={courses}
        initialCategories={categories}
        initialCategoryId={parsedCat}
      />
    </>
  );
}
