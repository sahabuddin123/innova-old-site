import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import PageBanner from "@/components/PageBanner";
import JsonLd from "@/components/JsonLd";
import { T } from "@/components/T";
import { apiFetch, assetUrl } from "@/lib/api";
import { breadcrumbJsonLd, resolvePageMetadata } from "@/lib/seo";
import { buildEntitySlug, instructorPath, parseEntityId } from "@/lib/slug";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const numericId = parseEntityId(id);
  try {
    const res = await apiFetch<Record<string, unknown>>(`/instructors/${numericId}`, { revalidate: 0 });
    const d = res.data;
    const t = d && typeof d === "object" && "instructor" in d ? (d.instructor as Record<string, unknown>) : d;
    const name = String(t?.name || "").trim();
    const role = String(t?.designation || t?.subject || "Trainer").trim();
    const img = t?.image ? assetUrl(String(t.image)) : undefined;
    if (name) {
      return resolvePageMetadata(instructorPath(numericId, name), {
        title: `${name} — Instructor`,
        description: `${name} (${role}) at INNOVA Computers BD, Subarnachar, Noakhali. Practical IT, computer & freelancing mentor.`,
        image: img,
        type: "profile",
      });
    }
  } catch {
    // fallback
  }
  return resolvePageMetadata(`/instructors/${numericId}`, {
    title: "Instructor Profile",
    description: "Meet experienced IT and freelancing trainers at INNOVA Computers BD, Subarnachar, Noakhali.",
    type: "profile",
  });
}

export default async function InstructorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = parseEntityId(id);
  let teacher: Record<string, unknown> | null = null;
  try {
    const res = await apiFetch<Record<string, unknown>>(`/instructors/${numericId}`);
    const d = res.data;
    teacher = d && typeof d === "object" && "instructor" in d ? (d.instructor as Record<string, unknown>) : d;
  } catch {
    teacher = null;
  }

  if (teacher) {
    const name = String(teacher.name || "").trim();
    const canonicalSlug = buildEntitySlug(numericId, name);
    if (name && decodeURIComponent(id) !== canonicalSlug) {
      permanentRedirect(instructorPath(numericId, name));
    }
  }

  return (
    <>
      {teacher && (
        <JsonLd
          data={[
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Instructors", path: "/instructors" },
              { name: String(teacher.name || "Instructor"), path: instructorPath(numericId, String(teacher.name || "")) },
            ]),
          ]}
        />
      )}
      <PageBanner title="ইনস্ট্রাকটর" titleEn="Instructor" breadcrumb={String(teacher?.name || "ইনস্ট্রাকটর")} breadcrumbEn={String(teacher?.name || "Instructor")} />
      <section className="instructor-details py-120 position-relative z-1">
        <div className="container">
          {teacher ? (
            <div className="row gy-4">
              <div className="col-lg-4">
                <div className="instructor-details__thumb text-center">
                  {Boolean(teacher.image) && (
                    <img
                      src={assetUrl(String(teacher.image))}
                      alt={String(teacher.name || "")}
                      className="max-h-416 max-w-416 cover-img rounded-circle mx-auto"
                    />
                  )}
                  <ul className="social-list flex-center gap-16 mt-40">
                    <li className="social-list__item">
                      <a href={String(teacher.link1 || "#")} className="text-main-600 text-xl hover-text-white w-40 h-40 rounded-circle border border-main-600 hover-bg-main-600 flex-center">
                        <i className="ph-bold ph-facebook-logo"></i>
                      </a>
                    </li>
                    <li className="social-list__item">
                      <a href={String(teacher.link2 || "#")} className="text-main-600 text-xl hover-text-white w-40 h-40 rounded-circle border border-main-600 hover-bg-main-600 flex-center">
                        <i className="ph-bold ph-instagram-logo"></i>
                      </a>
                    </li>
                    <li className="social-list__item">
                      <a href={String(teacher.link3 || "#")} className="text-main-600 text-xl hover-text-white w-40 h-40 rounded-circle border border-main-600 hover-bg-main-600 flex-center">
                        <i className="ph-bold ph-behance-logo"></i>
                      </a>
                    </li>
                    <li className="social-list__item">
                      <a href={String(teacher.link4 || "#")} className="text-main-600 text-xl hover-text-white w-40 h-40 rounded-circle border border-main-600 hover-bg-main-600 flex-center">
                        <i className="ph-bold ph-twitter-logo"></i>
                      </a>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="col-lg-8 ps-xl-5">
                <div className="ps-lg-5">
                  <h5 className="text-main-600 mb-0"><T bn="ইনস্ট্রাকটর" en="Instructor" /></h5>
                  <h2 className="my-16">{String(teacher.name || "")}</h2>
                  <span className="text-neutral-700">{String(teacher.designation || "")}</span>

                  <div className="d-flex flex-column gap-16 flex-wrap max-w-340 mt-40">
                    <div className="flex-between gap-8">
                      <div className="flex-align gap-8">
                        <span className="text-neutral-700 text-2xl d-flex"><i className="ph-bold ph-lightbulb"></i></span>
                        <span className="text-neutral-700 text-lg fw-medium">{String(teacher.subject || "")}</span>
                      </div>
                      <div className="flex-align gap-8">
                        <span className="text-neutral-700 text-2xl d-flex"><i className="ph-bold ph-watch"></i></span>
                        <span className="text-neutral-700 text-lg fw-medium">{String(teacher.ComCourse || "")}</span>
                      </div>
                    </div>
                    <div className="flex-between gap-8 flex-wrap">
                      <div className="flex-align gap-8">
                        <span className="text-neutral-700 text-2xl d-flex"><i className="ph-bold ph-users"></i></span>
                        <span className="text-neutral-700 text-lg fw-medium">{String(teacher.nStd || 0)} শিক্ষার্থী</span>
                      </div>
                      <div className="flex-align gap-4">
                        <span className="text-2xl fw-medium text-warning-600 d-flex"><i className="ph-fill ph-star"></i></span>
                        <span className="text-lg text-neutral-700 fw-semibold">
                          {String(teacher.rating || "5.0")} <span className="text-neutral-100 fw-normal">({String(teacher.review || 0)})</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="d-block border border-neutral-30 my-40 border-dashed"></span>
                  <h4 className="mb-24">জীবন বৃত্তান্ত</h4>
                  <p className="text-neutral-500">{String(teacher.bio || "")}</p>

                  <span className="d-block border border-neutral-30 my-40 border-dashed"></span>
                  <h4 className="mb-24">যোগাযোগ</h4>
                  <div className="d-flex flex-column gap-24">
                    {Boolean(teacher.phone) && (
                      <div className="flex-align gap-12">
                        <span className="text-2xl w-44 h-44 border border-neutral-30 rounded-4 flex-center text-main-600 bg-main-25">
                          <i className="ph-bold ph-phone-call"></i>
                        </span>
                        <a href={`tel:${String(teacher.phone)}`} className="text-neutral-500 hover-text-main-600">
                          {String(teacher.phone)}
                        </a>
                      </div>
                    )}
                    {Boolean(teacher.email) && (
                      <div className="flex-align gap-12">
                        <span className="text-2xl w-44 h-44 border border-neutral-30 rounded-4 flex-center text-success-600 bg-main-25">
                          <i className="ph-bold ph-envelope-simple"></i>
                        </span>
                        <a href={`mailto:${String(teacher.email)}`} className="text-neutral-500 hover-text-main-600">
                          {String(teacher.email)}
                        </a>
                      </div>
                    )}
                    {Boolean(teacher.address) && (
                      <div className="flex-align gap-12">
                        <span className="text-2xl w-44 h-44 border border-neutral-30 rounded-4 flex-center text-main-two-600 bg-main-25">
                          <i className="ph-bold ph-map-pin-line"></i>
                        </span>
                        <span className="text-neutral-500">{String(teacher.address)}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-center text-neutral-500">ইনস্ট্রাকটর তথ্য পাওয়া যায়নি।</p>
          )}
        </div>
      </section>
    </>
  );
}
