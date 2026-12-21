import type { Metadata } from "next";
import BlogsClient from "@/components/BlogsClient";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/blogs", {
  title: "Blog — IT & Career Guides",
  description:
    "Read Bangla and English guides on web design, graphic design, digital marketing, freelancing, and IT career skills from INNOVA Computers BD, Noakhali."
});
}

export default async function BlogsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q || "").trim();
  let blogs: Array<Record<string, unknown>> = [];

  try {
    if (q) {
      const res = await apiFetch<Array<Record<string, unknown>>>("/blogs/search", {
        method: "POST",
        body: { id: q },
        revalidate: 0,
      });
      blogs = Array.isArray(res.data) ? res.data : [];
    } else {
      const res = await apiFetch<
        { blogs?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>
      >("/blogs?sort_by=newest", { revalidate: 0 });
      blogs = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.blogs)
        ? res.data.blogs
        : [];
    }
  } catch {
    blogs = [];
  }

  return <BlogsClient initialBlogs={blogs} initialQuery={q} />;
}
