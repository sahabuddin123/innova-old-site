import type { Metadata } from "next";
import HomeClient, { type RawHomePayload } from "@/components/HomeClient";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/", {
    title: "INNOVA Computers BD | IT Training in Noakhali",
    description:
      "Learn computer courses, freelancing, graphic design, web development, HSC ICT & BTEB/NSDA training at INNOVA Computers BD, Subarnachar, Noakhali.",
    rawTitle: true,
  });
}

export default async function HomePage() {
  let data: RawHomePayload = {};
  try {
    const res = await apiFetch<RawHomePayload>("/home");
    data = res.data || {};
  } catch {
    data = {};
  }

  return <HomeClient data={data} />;
}
