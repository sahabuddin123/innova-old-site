import type { Metadata } from "next";
import FaqClient from "@/components/FaqClient";
import JsonLd from "@/components/JsonLd";
import rawFaqs from "@/data/faqs.json";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata, faqJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/faq", {
  title: "FAQ — Admission & Courses",
  description:
    "Answers to common questions about courses, installments, BTEB/NSDA certificates, freelancing, and online/offline classes at INNOVA Computers BD."
});
}

export default async function FaqPage() {
  let reviews: Array<Record<string, unknown>> = [];
  try {
    const res = await apiFetch<{ reviews?: Array<Record<string, unknown>> }>("/faq", { revalidate: 0 });
    if (Array.isArray(res.data?.reviews)) {
      reviews = res.data.reviews;
    }
  } catch {
    reviews = [];
  }

  // Dedupe FAQs by normalized question text for clean FAQPage schema
  const seen = new Set<string>();
  const uniqueFaqs: Array<{ question: string; answer: string }> = [];
  for (const row of rawFaqs as Array<{ q?: string; a?: string }>) {
    const q = String(row.q || "").trim();
    const a = String(row.a || "").trim();
    const key = q.toLowerCase();
    if (!q || !a || seen.has(key)) continue;
    seen.add(key);
    uniqueFaqs.push({ question: q, answer: a });
  }

  return (
    <>
      <JsonLd data={faqJsonLd(uniqueFaqs)} />
      <FaqClient initialReviews={reviews} />
    </>
  );
}
