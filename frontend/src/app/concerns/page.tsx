import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import { T } from "@/components/T";
import { apiFetch } from "@/lib/api";
import { sanitizeRichHtml } from "@/lib/sanitizeHtml";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/concerns", {
  title: "Our Concerns",
  description:
    "Learn about the sister concerns and initiatives operated by INNOVA Computers BD in Subarnachar, Noakhali."
});
}

interface ConcernItem {
  id: number;
  title?: string | null;
  description?: string | null;
  icon?: string | null;
  type?: string | null;
  website_url?: string | null;
  services?: string | null;
}

export default async function ConcernsPage() {
  let concerns: ConcernItem[] = [];
  try {
    const res = await apiFetch<ConcernItem[]>("/concerns", { revalidate: 0 });
    concerns = Array.isArray(res.data) ? res.data : [];
  } catch {
    concerns = [];
  }

  const companies = concerns.filter((c) => String(c.type || "value") === "company");
  const values = concerns.filter((c) => String(c.type || "value") !== "company");

  return (
    <>
      <PageBanner title="আমাদের উদ্বেগ" titleEn="Our Concerns" breadcrumb="উদ্বেগ" breadcrumbEn="Concerns" />

      {companies.length > 0 && (
        <section className="section py-120 bg-white">
          <div className="container">
            <div className="row justify-content-center mb-5">
              <div className="col-lg-8 text-center">
                <h2 className="mb-16">
                  <T bn="আমাদের সহযোগী প্রতিষ্ঠান" en="Our Sister Companies" />
                </h2>
                <p className="text-neutral-500">
                  <T
                    bn="সমন্বিত প্রযুক্তি, ডিজাইন এবং হার্ডওয়্যার সেবা প্রদানে আমাদের সহযোগী প্রতিষ্ঠানসমূহ নিরলসভাবে কাজ করে যাচ্ছে।"
                    en="We collaborate through our sister organizations to deliver comprehensive design, software, and IT hardware solutions."
                  />
                </p>
              </div>
            </div>
            <div className="row gy-4 justify-content-center">
              {companies.map((company) => {
                const serviceList = String(company.services || "")
                  .split(/\r?\n/)
                  .map((line) => line.trim())
                  .filter(Boolean);
                const websiteUrl = String(company.website_url || "").trim();

                return (
                  <div key={company.id} className="col-lg-5 col-md-6">
                    <div className="product-item bg-white rounded-16 p-32 h-100 box-shadow-md text-center border border-neutral-30 d-flex flex-column justify-content-between">
                      <div>
                        <div className="product-icon mb-24">
                          <span className="w-80 h-80 flex-center d-inline-flex bg-main-two-25 text-main-two-600 text-40 rounded-circle">
                            <i className={String(company.icon || "ph-bold ph-briefcase")}></i>
                          </span>
                        </div>
                        <h3 className="mb-16">{company.title || ""}</h3>
                        <div
                          className="rich-content text-neutral-500 mb-20"
                          dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(company.description) }}
                        />
                        {serviceList.length > 0 && (
                          <ul className="list-unstyled text-start text-neutral-600 mb-24 ps-2">
                            {serviceList.map((svc, idx) => (
                              <li key={idx} className="mb-2 d-flex align-items-start gap-2">
                                <i className="ph-bold ph-check-circle text-main-600 mt-1 flex-shrink-0"></i>
                                <span>{svc}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      {websiteUrl && (
                        <div>
                          <a
                            href={websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-main rounded-pill px-24 py-12 d-inline-flex align-items-center gap-8"
                          >
                            <i className="ph-bold ph-globe"></i>
                            <T bn="ভিজিট সাইট" en="Visit Site" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {values.length > 0 && (
        <section className={`section py-120 ${companies.length > 0 ? "bg-main-25" : "bg-white"}`}>
          <div className="container">
            <div className="row justify-content-center mb-5">
              <div className="col-lg-8 text-center">
                <h2 className="mb-16">
                  <T bn="আমাদের মূল্যবোধ ও অঙ্গীকার" en="Our Core Values & Concerns" />
                </h2>
              </div>
            </div>
            <div className="row gy-4 justify-content-center">
              {values.map((concern) => (
                <div key={concern.id} className="col-lg-4 col-md-6">
                  <div className="product-item bg-white rounded-16 p-32 h-100 box-shadow-md text-center border border-neutral-30">
                    <div className="product-icon mb-24">
                      <span className="w-80 h-80 flex-center d-inline-flex bg-main-two-25 text-main-two-600 text-40 rounded-circle">
                        <i className={String(concern.icon || "ph-bold ph-hand-heart")}></i>
                      </span>
                    </div>
                    <h3 className="mb-16">{concern.title || ""}</h3>
                    <div
                      className="rich-content text-neutral-500 mb-0"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(concern.description) }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {concerns.length === 0 && (
        <section className="section py-120 bg-white">
          <div className="container text-center text-neutral-500">
            <p className="mb-0">
              <T bn="কোনো উদ্বেগ পাওয়া যায়নি।" en="No concerns found." />
            </p>
          </div>
        </section>
      )}
    </>
  );
}
