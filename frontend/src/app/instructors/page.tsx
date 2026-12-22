import type { Metadata } from "next";
import Link from "next/link";
import PageBanner from "@/components/PageBanner";
import { T } from "@/components/T";
import { apiFetch, assetUrl } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";
import { instructorPath } from "@/lib/slug";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/instructors", {
  title: "Instructors & Trainers",
  description:
    "Meet experienced computer, graphic design, web development, and freelancing trainers at INNOVA Computers BD, Subarnachar, Noakhali."
});
}

export default async function InstructorsPage() {
  let teacher: Array<Record<string, unknown>> = [];
  try {
    const res = await apiFetch<Array<Record<string, unknown>>>("/instructors");
    teacher = Array.isArray(res.data) ? res.data : [];
  } catch {
    teacher = [];
  }

  return (
    <>
      <PageBanner title="ইনস্ট্রাকটর" titleEn="Instructors" />
      <section className="instructor py-120 position-relative z-1">
        <img src="/frontend/v2/assets/images/shapes/shape2.png" alt="" className="shape one animation-scalation" />
        <img src="/frontend/v2/assets/images/shapes/shape6.png" alt="" className="shape six animation-scalation" />
        <div className="container">
          <div className="section-heading text-center">
            <h2 className="mb-24"><T bn="কোর্স ইনস্ট্রাকটররা" en="Course Instructors" /></h2>
            <p>
              <T
                bn="আমাদের সাথে এই আবিষ্কার, বৃদ্ধি এবং রূপান্তরের যাত্রায় যোগ দিন। একসাথে, চলুন একটি উজ্জ্বল ভবিষ্যৎ গড়ে তুলি।"
                en="Join us on this journey of discovery, growth, and transformation. Together, let's build a brighter future."
              />
            </p>
          </div>
          <div className="row gy-4">
            {teacher.map((item, idx) => (
              <div key={String(item.id || idx)} className="col-lg-4 col-sm-6">
                <div className="instructor-item scale-hover-item bg-white rounded-16 p-12 h-100 border border-neutral-30">
                  <div className="rounded-12 overflow-hidden position-relative bg-dark-yellow">
                    <Link href={instructorPath(String(item.id), String(item.name || ""))} className="w-100 h-100 d-flex align-items-end">
                      {Boolean(item.image) && (
                        <img
                          src={assetUrl(String(item.image))}
                          alt={String(item.name || "")}
                          className="scale-hover-item__img rounded-12 cover-img transition-2"
                        />
                      )}
                    </Link>
                  </div>
                  <div className="p-24 position-relative">
                    <div className="social-infos">
                      <button
                        type="button"
                        className="social-infos__button flex-center w-44 h-44 bg-white text-main-600 rounded-circle text-2xl transition-2"
                      >
                        <i className="ph-bold ph-plus"></i>
                      </button>
                    </div>
                    <div>
                      <h4 className="mb-28 pb-24 border-bottom border-neutral-50 border-dashed border-0">
                        <Link href={instructorPath(String(item.id), String(item.name || ""))} className="link text-line-2">
                          {String(item.name || "")}
                        </Link>
                      </h4>
                      <div className="flex-between gap-8 flex-wrap mb-16">
                        <div className="flex-align gap-8">
                          <span className="text-neutral-700 text-2xl d-flex"><i className="ph-bold ph-lightbulb"></i></span>
                          <span className="text-neutral-700 text-lg fw-medium">{String(item.subject || item.designation || "")}</span>
                        </div>
                        <div className="flex-align gap-8">
                          <span className="text-neutral-700 text-2xl d-flex"><i className="ph-bold ph-watch"></i></span>
                          <span className="text-neutral-700 text-lg fw-medium">{String(item.ComCourse || "")}</span>
                        </div>
                      </div>
                      <div className="flex-between gap-8 flex-wrap">
                        <div className="flex-align gap-8">
                          <span className="text-neutral-700 text-2xl d-flex"><i className="ph-bold ph-users"></i></span>
                          <span className="text-neutral-700 text-lg fw-medium">{String(item.nStd || 0)} শিক্ষার্থী</span>
                        </div>
                        <div className="flex-align gap-4">
                          <span className="text-2xl fw-medium text-warning-600 d-flex"><i className="ph-fill ph-star"></i></span>
                          <span className="text-lg text-neutral-700">
                            {String(item.rating || "5.0")} <span className="text-neutral-100">({String(item.review || 0)})</span>
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="pt-24 border-top border-neutral-50 mt-28 border-dashed border-0">
                      <Link
                        href={instructorPath(String(item.id), String(item.name || ""))}
                        className="flex-align gap-8 text-main-600 hover-text-decoration-underline transition-1 fw-semibold"
                      >
                        প্রোফাইল দেখুন <i className="ph ph-arrow-right"></i>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
