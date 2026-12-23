import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import HomeClient, { type RawHomePayload } from "@/components/HomeClient";
import JsonLd from "@/components/JsonLd";
import { AccreditationsAboutSection } from "@/components/AccreditationsSection";
import { apiFetch } from "@/lib/api";
import { aboutPageJsonLd, resolvePageMetadata, resolvePageSchemaJson } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/about", {
    title: "About Us",
    description:
      "Meet INNOVA Computers BD — practical IT training, computer education, and career skills institute serving Subarnachar, Charbata, and Noakhali.",
  });
}

export default async function AboutPage() {
  let home: RawHomePayload = {};
  const [homeRes, overrideSchema] = await Promise.allSettled([
    apiFetch<RawHomePayload>("/home"),
    resolvePageSchemaJson("/about", ["AboutPage"]),
  ]);
  if (homeRes.status === "fulfilled") {
    home = homeRes.value?.data || {};
  }
  const aboutSchema =
    overrideSchema.status === "fulfilled" && overrideSchema.value
      ? {
          "@context": "https://schema.org",
          ...overrideSchema.value,
          isPartOf: { "@id": "https://innovacomputersbd.com/#website" },
          about: { "@id": "https://innovacomputersbd.com/#organization" },
        }
      : aboutPageJsonLd();

  const aboutOnlyPayload: RawHomePayload = {
    cmsAbout: home.cmsAbout,
    teacher: home.teacher,
    Review: home.Review,
  };

  return (
    <>
      <JsonLd data={aboutSchema} />
      <PageBanner title="আমাদের সম্পর্কে" titleEn="About Us" />
      <AccreditationsAboutSection items={home.accreditations} />
      <HomeClient data={aboutOnlyPayload} />
    </>
  );
}
