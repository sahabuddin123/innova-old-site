import type { Metadata } from "next";
import Link from "next/link";
import PageBanner from "@/components/PageBanner";
import { T } from "@/components/T";
import { apiFetch } from "@/lib/api";
import { sanitizeRichHtml } from "@/lib/sanitizeHtml";
import { resolvePageMetadata } from "@/lib/seo";
import { servicePath } from "@/lib/slug";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/services", {
  title: "IT Services",
  description:
    "Explore software, web design, graphic design, and IT support services provided by INNOVA Computers BD in Subarnachar, Noakhali."
});
}

export default async function ServicesPage() {
  let services: Array<Record<string, unknown>> = [];
  try {
    const res = await apiFetch<Array<Record<string, unknown>>>("/services");
    services = Array.isArray(res.data) ? res.data : [];
  } catch {
    services = [];
  }

  return (
    <>
      <PageBanner title="আমাদের সেবা" titleEn="Our Services" />
      <section className="section service py-5 bg-white">
        <div className="container">
          <div className="row justify-content-center gy-4" style={{ padding: "30px 0px" }}>
            {services.map((service, idx) => (
              <div key={String(service.id || idx)} className="col-lg-4 col-md-6">
                <div className="service-item bg-white rounded-16 p-32 h-100 box-shadow-md text-center d-flex flex-column justify-content-between border border-neutral-30">
                  <div>
                    <div className="service-icon mb-24">
                      <span className="w-80 h-80 flex-center d-inline-flex bg-main-25 text-main-600 text-40 rounded-circle">
                        <i className={String(service.icon || "ph ph-gear-six")}></i>
                      </span>
                    </div>
                    <h3 className="mb-16">
                      <Link href={servicePath(String(service.id), String(service.title || ""))} className="link text-neutral-800">
                        {String(service.title || "")}
                      </Link>
                    </h3>
                    <div
                      className="rich-content text-neutral-500 mb-20"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(service.description) }}
                    />
                  </div>
                  <div className="pt-16 border-top border-neutral-50 border-dashed border-0">
                    <Link
                      href={servicePath(String(service.id), String(service.title || ""))}
                      className="flex-center gap-8 text-main-600 hover-text-decoration-underline fw-semibold"
                    >
                      <T bn="বিস্তারিত দেখুন" en="View Details" /> <i className="ph ph-arrow-right"></i>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
            {services.length === 0 && (
              <div className="col-12 text-center py-4 text-neutral-500">
                <p className="mb-0"><T bn="কোনো সেবা পাওয়া যায়নি।" en="No services found." /></p>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
