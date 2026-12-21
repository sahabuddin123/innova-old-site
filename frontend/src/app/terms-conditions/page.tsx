import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/terms-conditions", {
  title: "Terms & Conditions",
  description:
    "Review course enrollment, fee installment, attendance, and certification terms at INNOVA Computers BD, Subarnachar, Noakhali."
});
}

const DEFAULT_TERMS =
  "By enrolling in a course at INNOVA Computers BD, you agree to attend classes as scheduled and follow institute rules. Course fees, installment schedules, and refund terms are confirmed at admission and apply as stated on your admission receipt. Certificates are issued after successful completion of course requirements and examinations. The institute may update course schedules or content when necessary and will inform enrolled students. For questions, contact innovacomputersbd@gmail.com or (+880) 1867-033550.";

export default async function TermsConditionsPage() {
  let content = "";
  try {
    const res = await apiFetch<{ content?: string }>("/terms-conditions", { revalidate: 0 });
    content = res.data?.content || "";
  } catch {
    content = "";
  }

  return (
    <>
      <PageBanner
        title="শর্তাবলী"
        titleEn="Terms & Conditions"
        breadcrumb="শর্তাবলী"
        breadcrumbEn="Terms & Conditions"
      />
      <section className="py-120">
        <div className="container">
          <div className="bg-main-25 border border-neutral-30 rounded-16 p-32 p-md-48">
            <h2 className="mb-20">Terms &amp; Conditions</h2>
            <p className="text-neutral-700 mb-0 lh-lg whitespace-pre-line">
              {content || DEFAULT_TERMS}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
