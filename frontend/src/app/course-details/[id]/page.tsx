import type { Metadata } from "next";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { apiFetch, assetUrl } from "@/lib/api";
import CourseMediaLightbox from "@/components/CourseMediaLightbox";
import CampaignCountdown from "@/components/CampaignCountdown";
import TrackCourseView from "@/components/TrackCourseView";
import JsonLd from "@/components/JsonLd";
import { resolvePageMetadata, courseJsonLd, breadcrumbJsonLd, faqJsonLd, INSTITUTE_NAP } from "@/lib/seo";
import { hasRichTextContent, sanitizeRichHtml } from "@/lib/sanitizeHtml";
import { COURSE_THUMB_FALLBACK } from "@/lib/dateFormat";
import { buildEntitySlug, coursePath, parseEntityId } from "@/lib/slug";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const numericId = parseEntityId(id);
  try {
    const res = await apiFetch<Record<string, unknown>>(`/course-details/${numericId}`, { revalidate: 0 });
    const d = res.data;
    const course = d && typeof d === "object" && "course" in d ? (d.course as Record<string, unknown>) : d;
    const name = String(course?.name || course?.title || "").trim();
    const img = course?.image ? assetUrl(String(course.image)) : undefined;
    const overview = String(course?.overview || course?.description || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const fee = Number(course?.coursefee || 0);
    if (name) {
      const titleTopic = `${name} Course in Noakhali`;
      const desc = overview
        ? `${overview.slice(0, 120)} — INNOVA Computers BD, Subarnachar, Noakhali.`
        : `Join ${name} at INNOVA Computers BD, Subarnachar, Noakhali.${fee > 0 ? ` Fee: ৳${fee}.` : ""} Practical training with career support.`;
      return resolvePageMetadata(coursePath(numericId, name), {
        title: titleTopic,
        description: desc,
        image: img,
      });
    }
  } catch {
    // ignore
  }
  return resolvePageMetadata(`/course-details/${numericId}`, {
    title: "Course Details in Noakhali",
    description: "Practical IT and computer course details at INNOVA Computers BD, Subarnachar, Noakhali.",
  });
}

function toBanglaDigits(val: unknown): string {
  const map: Record<string, string> = {
    "0": "০", "1": "১", "2": "২", "3": "৩", "4": "৪",
    "5": "৫", "6": "৬", "7": "৭", "8": "৮", "9": "৯",
  };
  return String(val ?? "").replace(/[0-9]/g, (d) => map[d] || d);
}

export default async function CourseDetailsV2Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = parseEntityId(id);
  let course: Record<string, unknown> | null = null;
  let stories: Array<Record<string, unknown>> = [];

  try {
    const res = await apiFetch<Record<string, unknown>>(`/course-details/${numericId}`);
    const d = res.data;
    if (d && typeof d === "object" && "course" in d) {
      course = d.course as Record<string, unknown>;
      const rawStories = (d as Record<string, unknown>).stories ?? (d as Record<string, unknown>).story;
      stories = Array.isArray(rawStories) ? (rawStories as Array<Record<string, unknown>>) : [];
    } else {
      course = d;
    }
  } catch {
    course = null;
  }

  if (!course) {
    return (
      <div className="container py-80 text-center">
        <h3>কোর্সটি খুঁজে পাওয়া যায়নি।</h3>
        <Link href="/courses" className="btn btn-main rounded-pill mt-24">
          সকল কোর্স দেখুন
        </Link>
      </div>
    );
  }

  const courseName = String(course.name || course.title || "").trim();
  const canonicalSlug = buildEntitySlug(numericId, courseName);
  if (courseName && decodeURIComponent(id) !== canonicalSlug) {
    permanentRedirect(coursePath(numericId, courseName));
  }

  const fee = Number(course.coursefee || course.course_fee || 0);
  const onlineFee = fee - (fee * 40) / 100;

  return (
    <>
      <link href="/frontend/assets/css/course.css" rel="stylesheet" />
      <TrackCourseView
        courseId={String(course.id || numericId)}
        courseName={courseName || "IT Course"}
        price={fee > 0 ? fee : null}
      />
      <JsonLd
        data={[
          courseJsonLd({
            id: numericId,
            name: courseName || "IT Course",
            description: String(course.overview || course.description || `${course.name} at INNOVA Computers BD, Subarnachar, Noakhali.`),
            image: course.image ? assetUrl(String(course.image)) : null,
            price: fee > 0 ? fee : null,
            durationMonths: (course.courseduration as string | number | null) ?? null,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Courses", path: "/courses" },
            { name: courseName || "Course Details", path: coursePath(numericId, courseName) },
          ]),
          faqJsonLd([
            {
              question: `How much is the ${String(course.name || "course")} fee at INNOVA Computers BD?`,
              answer: fee > 0
                ? `The regular offline course fee is ৳${fee} BDT. Check the admission page for any active limited-time campaign discount or installment option.`
                : `Please contact INNOVA Computers BD office (${INSTITUTE_NAP.phones[0]}) for the current fee schedule.`,
            },
            {
              question: `How long is the ${String(course.name || "course")}?`,
              answer: course.courseduration
                ? `${String(course.name || "This course")} runs for ${String(course.courseduration)} months with ${String(course.totalmoduls || "multiple")} modules and practical lab projects.`
                : `Duration and batch schedule are confirmed at admission.`,
            },
            {
              question: `Where is ${String(course.name || "this course")} taught?`,
              answer: `Offline classes run at ${INSTITUTE_NAP.headOffice.full} and ${INSTITUTE_NAP.khasherhatBranch.full}. Live online classes are also available via Zoom.`,
            },
            {
              question: `How do I enroll in ${String(course.name || "this course")}?`,
              answer: `Apply online at innovacomputersbd.com/${id}/admission or visit either branch with a passport photo, NID/birth certificate copy, and academic certificate copy.`,
            },
          ]),
        ]}
      />

      {/* Exact v2/layout/courseDetails.blade.php Hero Banner */}
      <section className="section" id="profe_graphic_banner">
        <div className="pink_shape">
          <img className="img-fluid" src={assetUrl("storage/background/Pg_banner_shape2.png")} alt="" />
        </div>
        <div className="white_dots">
          <img className="img-fluid" src={assetUrl("storage/background/Pg_banner_shape4.png")} alt="" />
        </div>
        <div className="yellow_shape">
          <img className="img-fluid" src={assetUrl("storage/background/Pg_banner_shape1.png")} alt="" />
        </div>

        <div className="container">
          <div className="row justify-content-center align-items-center">
            <div className="col-lg-6">
              <div className="pg_banner_text">
                <h4>{String(course.shortTitle || "")}</h4>
                <h1>{String(course.name || course.title || "")}</h1>
                <ul>
                  <li>
                    মেয়াদ<span>{toBanglaDigits(course.courseduration || 0)} মাস</span>
                  </li>
                  <li>
                    লেকচার<span>{toBanglaDigits(course.lacture || 0)}+</span>
                  </li>
                  <li>
                    মডিউল<span>{toBanglaDigits(course.totalmoduls || 0)}</span>
                  </li>
                  <li>
                    প্রজেক্ট<span>{toBanglaDigits(course.totalproject || 0)}+</span>
                  </li>
                </ul>
                <div
                  className="course_desc_article rich-content"
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(course.description) }}
                />
                <div className="pg_banner_btn">
                  <Link href={`/${course.id}/admission`}>ভর্তি</Link>
                  <Link href="/seminars">ফ্রি সেমিনার</Link>
                </div>
              </div>
            </div>

            <div className="col-lg-6 pg_banner_img_col">
              <CourseMediaLightbox
                imageUrl={course.image ? assetUrl(String(course.image)) : COURSE_THUMB_FALLBACK}
                videoUrl={String(course.video || "https://www.youtube.com/watch?v=v-Yi2RRNS3A&t=12s")}
                title={String(course.name || course.title || "")}
              />
              <div className="yellow_dots_right">
                <img src={assetUrl("storage/background/Pg_banner_shape3.png")} alt="" style={{ zIndex: -1 }} />
              </div>
              <div className="yellow_dot_left">
                <img src={assetUrl("storage/background/Pg_banner_shape3.png")} alt="" style={{ zIndex: -1 }} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Course Overview & Right Sidebar */}
      <section id="pg_course_overviwe">
        <div className="container">
          <div className="row">
            <div className="col-lg-7">
              {hasRichTextContent(course.overview) && (
                <div
                  className="course_overviwe_text rich-content"
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(course.overview) }}
                />
              )}
              {hasRichTextContent(course.curriculum) && (
                <div
                  className="pgc_curriculum_wrap rich-content"
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(course.curriculum) }}
                />
              )}
              {hasRichTextContent(course.software) && (
                <div
                  className="pgc_software rich-content"
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(course.software) }}
                />
              )}
              {hasRichTextContent(course.trainee) && (
                <div
                  className="pgc_for_whom rich-content"
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(course.trainee) }}
                />
              )}
              {hasRichTextContent(course.jobPlacement) && (
                <div className="pgc_job_placement rich-content mt-4">
                  {!/<h[1-6]\b/i.test(String(course.jobPlacement || "")) && (
                    <h3 className="mb-12">জব প্লেসমেন্ট</h3>
                  )}
                  <div dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(course.jobPlacement) }} />
                </div>
              )}
              {hasRichTextContent(course.jobPosition) && (
                <div className="pgc_job_position rich-content mt-4">
                  {!/<h[1-6]\b/i.test(String(course.jobPosition || "")) && (
                    <h3 className="mb-12">ক্যারিয়ার ও চাকরির ক্ষেত্র</h3>
                  )}
                  <div dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(course.jobPosition) }} />
                </div>
              )}
            </div>

            <div className="col-lg-5 d-none d-sm-block">
              <div className="pg_succsess_story">
                <div className="heading">
                  <h4>
                    <span>সাফল্যের গল্প</span>{" "}
                    <span>
                      <Link href="/successstory">আরো দেখুন</Link>
                    </span>
                  </h4>
                </div>
                {stories.length > 0 && (
                  <div className="row g-3 mt-2">
                    {stories.slice(0, 3).map((st, idx) => (
                      <div key={String(st.id || idx)} className="col-12">
                        <div className="bg-white rounded-16 p-12 border border-neutral-30 position-relative shadow-sm">
                          {Boolean(st.image) && (
                            <div className="position-relative mb-2">
                              <img
                                src={assetUrl(String(st.image))}
                                alt="Success Story"
                                className="w-100 rounded-12"
                                style={{ maxHeight: 200, objectFit: "cover" }}
                              />
                              {Boolean(st.video) && (
                                <a
                                  href={String(st.video)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label="Watch success story video"
                                  className="position-absolute top-50 start-50 translate-middle w-48 h-48 rounded-circle bg-main-600 text-white d-inline-flex align-items-center justify-content-center shadow"
                                >
                                  <i className="ph-fill ph-play fs-5"></i>
                                </a>
                              )}
                            </div>
                          )}
                          {Boolean(st.msg) && (
                            <div
                              className="small text-neutral-600 rich-content mb-0"
                              dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(st.msg) }}
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pg_wait_wrap pg_wait_sticky">
                <div className="pg_wait">
                  {(() => {
                    const pricing = course.pricing as
                      | {
                          has_campaign?: boolean;
                          base_fee?: number;
                          final_fee?: number;
                          campaign_name?: string | null;
                          campaign_badge?: string | null;
                          ends_at?: string | null;
                          server_now?: string | null;
                        }
                      | undefined;
                    const hasCamp = Boolean(pricing?.has_campaign);
                    const displayFee = hasCamp ? Number(pricing?.final_fee ?? fee) : fee;
                    return (
                      <>
                        {hasCamp && pricing && (
                          <div className="mb-3 p-3 rounded-3 bg-danger-subtle border border-danger-subtle text-center">
                            <div className="d-flex align-items-center justify-content-center gap-2 mb-1">
                              <span className="badge bg-danger rounded-pill px-2">{pricing.campaign_badge}</span>
                              <span className="fw-bold text-danger small">{pricing.campaign_name}</span>
                            </div>
                            {pricing.ends_at && (
                              <div className="d-flex align-items-center justify-content-center gap-2 small mt-1">
                                <span className="text-muted">Ends in:</span>
                                <CampaignCountdown endsAt={pricing.ends_at} serverNow={pricing.server_now} compact />
                              </div>
                            )}
                          </div>
                        )}
                        <h3>ভর্তি চলছে!!</h3>
                        <p>
                          অফলাইন (সরাসরি ইনস্টিটিউট) বা অনলাইন (লাইভ ক্লাস) - আপনি আপনার সুবিধামত এবং এখন যে কোনও ব্যাচে ভর্তি হতে পারেন।
                        </p>
                        <div className="join_offline_main">
                          <div className="join_offline">
                            <h4>Course Fee (Offline)</h4>
                            <p>
                              {hasCamp ? (
                                <>
                                  <del className="text-muted me-1" style={{ fontSize: 13 }}>৳ {pricing?.base_fee}</del>
                                  <strong className="text-danger">৳ {displayFee} BDT</strong>
                                </>
                              ) : (
                                <>৳ {fee} BDT</>
                              )}
                            </p>
                            <Link href={`/${course.id}/admission`}>ভর্তি</Link>
                          </div>
                          <div className="join_offline">
                            <h4>Course Fee (Online)</h4>
                            <p>৳ {onlineFee} BDT</p>
                            <Link href={`/${course.id}/admission?type=1`}>ভর্তি</Link>
                          </div>
                        </div>
                        <div className="wait_btn text-center">
                          <Link href="/seminars">ফ্রি সেমিনার</Link>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
