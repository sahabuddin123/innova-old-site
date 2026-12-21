import type { Metadata } from "next";
import SeminarsClient from "@/components/SeminarsClient";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/seminars", {
  title: "Free IT & Freelancing Seminars",
  description:
    "Join free IT training, NSDA career awareness, and freelancing seminars at INNOVA Computers BD in Charbata and Khaserhat, Subarnachar, Noakhali."
});
}

export default async function SeminarsPage() {
  let seminars: Array<Record<string, unknown>> = [];
  try {
    const res = await apiFetch<Array<Record<string, unknown>>>("/seminars", { revalidate: 0 });
    seminars = Array.isArray(res.data) ? res.data : [];
  } catch {
    seminars = [];
  }

  return <SeminarsClient initialSeminars={seminars} />;
}
