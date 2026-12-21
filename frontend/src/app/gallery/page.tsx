import type { Metadata } from "next";
import GalleryClient from "@/components/GalleryClient";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/gallery", {
  title: "Campus & Lab Gallery",
  description:
    "View photos from computer labs, classes, seminars, and student events at INNOVA Computers BD in Subarnachar, Noakhali."
});
}

export default async function GalleryPage() {
  let items: Array<Record<string, unknown>> = [];
  try {
    const res = await apiFetch<Array<Record<string, unknown>>>("/gallery", { revalidate: 0 });
    items = Array.isArray(res.data) ? res.data : [];
  } catch {
    items = [];
  }

  return <GalleryClient initialItems={items} />;
}
