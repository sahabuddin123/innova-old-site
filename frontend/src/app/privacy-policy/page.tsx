import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/privacy-policy", {
  title: "Privacy Policy",
  description:
    "Read how INNOVA Computers BD collects, protects, and uses student, admission, and website inquiry information."
});
}

const DEFAULT_PRIVACY_POLICY =
  "INNOVA Computers BD respects your privacy. We collect only the information needed to process admissions, course enrollment, and support requests (name, phone, email, and course interest). Your information is used to contact you about courses and services and is never sold to third parties. Student records are kept securely and shared only where required for certification or legal compliance. You may request correction or deletion of your personal information by contacting innovacomputersbd@gmail.com. By using this website you agree to this policy.";

export default async function PrivacyPolicyPage() {
  let content = "";
  try {
    const res = await apiFetch<{ content?: string }>("/privacy-policy", { revalidate: 0 });
    content = res.data?.content || "";
  } catch {
    content = "";
  }

  return (
    <>
      <PageBanner
        title="গোপনীয়তা নীতি"
        titleEn="Privacy Policy"
        breadcrumb="গোপনীয়তা নীতি"
        breadcrumbEn="Privacy Policy"
      />
      <section className="py-120">
        <div className="container">
          <div className="bg-main-25 border border-neutral-30 rounded-16 p-32 p-md-48">
            <h2 className="mb-20">Privacy Policy</h2>
            <p className="text-neutral-700 mb-0 lh-lg whitespace-pre-line">
              {content || DEFAULT_PRIVACY_POLICY}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
