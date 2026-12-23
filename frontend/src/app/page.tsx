import type { Metadata } from "next";
import HomeClient, { type RawHomePayload } from "@/components/HomeClient";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/", {
    title: "NSDA Computer Training in Noakhali | INNOVA Computers BD",
    description:
      "Admission open at INNOVA Computers BD, Subarnachar & Khaserhat, Noakhali. NSDA Graphic Design, Digital Marketing, Web & MS Office courses. Call 01844-463954.",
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
