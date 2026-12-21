import type { Metadata } from "next";
import ContactClient, { type ContactBranch, type ContactSettings } from "@/components/ContactClient";
import type { RawCourse } from "@/components/HomeClient";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/contact", {
    title: "Contact Us — Subarnachar, Noakhali",
    description:
      "Contact INNOVA Computers BD at Head Office Masterpara Charbata or Khaserhat College Road, Subarnachar, Noakhali. Call (+880) 1867-033550.",
  });
}

export default async function ContactPage() {
  let courses: RawCourse[] = [];
  let branches: ContactBranch[] = [];
  let settings: ContactSettings = {};

  const [infoRes, settingsRes] = await Promise.allSettled([
    apiFetch<{ courses?: RawCourse[]; branches?: ContactBranch[] }>("/contact-info", { revalidate: 0 }),
    apiFetch<ContactSettings>("/settings", { revalidate: 0 }),
  ]);

  if (infoRes.status === "fulfilled" && infoRes.value?.data) {
    courses = Array.isArray(infoRes.value.data.courses) ? infoRes.value.data.courses : [];
    branches = Array.isArray(infoRes.value.data.branches) ? infoRes.value.data.branches : [];
  }
  if (settingsRes.status === "fulfilled" && settingsRes.value?.data) {
    settings = settingsRes.value.data;
  }

  return (
    <ContactClient
      initialCourses={courses}
      initialBranches={branches}
      initialSettings={settings}
    />
  );
}
