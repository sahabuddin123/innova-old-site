import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import HomeClient, { type RawHomePayload } from "@/components/HomeClient";
import { AccreditationsAboutSection } from "@/components/AccreditationsSection";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/about", {
  title: "About Us",
  description:
    "Meet INNOVA Computers BD — practical IT training, computer education, and career skills institute serving Subarnachar, Charbata, and Noakhali."
});
}

export default async function AboutPage() {
  let home: RawHomePayload = {};
  try {
    const res = await apiFetch<RawHomePayload>("/home");
    home = res.data || {};
  } catch {
    home = {};
  }

  const aboutOnlyPayload: RawHomePayload = {
    cmsAbout: home.cmsAbout,
    teacher: home.teacher,
    Review: home.Review,
  };

  return (
    <>
      <PageBanner title="আমাদের সম্পর্কে" titleEn="About Us" />
      <AccreditationsAboutSection items={home.accreditations} />
      <HomeClient data={aboutOnlyPayload} />
    </>
  );
}
