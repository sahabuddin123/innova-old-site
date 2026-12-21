import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageBanner from "@/components/PageBanner";
import { T } from "@/components/T";
import { apiFetch } from "@/lib/api";
import { sanitizeRichHtml } from "@/lib/sanitizeHtml";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const res = await apiFetch<{ title?: string | null }>(`/services/${id}`, { revalidate: 0 });
    const title = String(res.data?.title || "").trim();
    if (title) return { title };
  } catch {
    // fallback
  }
  return { title: "Service Details" };
}

interface ServiceDetail {
  id: number;
  title?: string | null;
  description?: string | null;
  icon?: string | null;
}

export default async function ServiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let service: ServiceDetail | null = null;
  try {
    const res = await apiFetch<ServiceDetail>(`/services/${id}`);
    service = res.data || null;
  } catch {
    service = null;
  }

  if (!service) {
    notFound();
  }

  return (
    <>
      <PageBanner title={service.title || "সেবা বিবরণ"} titleEn={service.title || "Service Detail"} />
      <section className="py-120 bg-white">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-9">
              <div className="bg-main-25 border border-neutral-30 rounded-16 p-32 p-md-48 box-shadow-md">
                <div className="d-flex align-items-center gap-20 mb-24">
                  <span className="w-80 h-80 flex-center d-inline-flex bg-white text-main-600 text-40 rounded-circle box-shadow-sm flex-shrink-0">
                    <i className={service.icon || "ph ph-gear-six"}></i>
                  </span>
                  <div>
                    <h2 className="mb-8">{service.title}</h2>
                  </div>
                </div>

                <div
                  className="rich-content text-neutral-700 mb-32"
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(service.description) }}
                />

                <div className="d-flex flex-wrap gap-16 pt-24 border-top border-neutral-50 border-dashed border-0">
                  <Link href="/contact" className="btn btn-main rounded-pill flex-align gap-8">
                    <T bn="যোগাযোগ করুন" en="Contact Us" />
                    <i className="ph-bold ph-arrow-up-right"></i>
                  </Link>
                  <Link href="/services" className="btn btn-outline-main rounded-pill flex-align gap-8">
                    <i className="ph-bold ph-arrow-left"></i>
                    <T bn="সকল সেবা দেখুন" en="Back to Services" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
