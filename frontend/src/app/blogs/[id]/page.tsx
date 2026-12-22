import type { Metadata } from "next";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import PageBanner from "@/components/PageBanner";
import JsonLd from "@/components/JsonLd";
import { apiFetch, assetUrl } from "@/lib/api";
import { resolvePageMetadata, articleJsonLd, breadcrumbJsonLd } from "@/lib/seo";
import { sanitizeRichHtml } from "@/lib/sanitizeHtml";
import { formatDhakaDateParts } from "@/lib/dateFormat";
import { blogPath, buildEntitySlug, parseEntityId } from "@/lib/slug";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const numericId = parseEntityId(id);
  try {
    const res = await apiFetch<{ blog?: Record<string, unknown> } | Record<string, unknown>>(`/blogs/${numericId}`, {
      revalidate: 0,
    });
    const d = res.data;
    const b: Record<string, unknown> | undefined =
      d && typeof d === "object" && "blog" in d
        ? (d.blog as Record<string, unknown> | undefined)
        : (d as Record<string, unknown> | undefined);
    const heading = String(b?.heading || b?.title || "").trim();
    const summary = String(b?.summary || b?.description || b?.details || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const img = b?.image ? assetUrl(String(b.image)) : undefined;
    if (heading) {
      return resolvePageMetadata(blogPath(numericId, heading), {
        title: heading,
        description: summary || `${heading} — IT training tips and insights from INNOVA Computers BD, Subarnachar, Noakhali.`,
        image: img,
        type: "article",
      });
    }
  } catch {
    // ignore
  }
  return resolvePageMetadata(`/blogs/${numericId}`, {
    title: "Blog Article",
    description: "Read IT training, freelancing, and career guidance articles from INNOVA Computers BD, Noakhali.",
    type: "article",
  });
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = parseEntityId(id);
  let blog: Record<string, unknown> | null = null;
  let related: Array<Record<string, unknown>> = [];

  try {
    const [blogRes, listRes] = await Promise.all([
      apiFetch<{ blog?: Record<string, unknown> } | Record<string, unknown>>(`/blogs/${numericId}`),
      apiFetch<{ blogs?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>("/blogs"),
    ]);

    const bData = blogRes.data;
    blog = bData && typeof bData === "object" && "blog" in bData ? (bData.blog as Record<string, unknown>) : bData;

    const lData = listRes.data;
    const allBlogs = Array.isArray(lData) ? lData : Array.isArray(lData?.blogs) ? lData.blogs : [];
    related = allBlogs.filter((b) => String(b.id) !== String(numericId)).slice(0, 4);
  } catch {
    blog = null;
  }

  if (blog) {
    const heading = String(blog.heading || blog.title || "").trim();
    const canonicalSlug = buildEntitySlug(numericId, heading);
    if (heading && decodeURIComponent(id) !== canonicalSlug) {
      permanentRedirect(blogPath(numericId, heading));
    }
  }

  const { day, month } = formatDhakaDateParts(blog?.post_date_dhaka || blog?.postDate || blog?.created_at);

  return (
    <>
      {blog && (
        <JsonLd
          data={[
            articleJsonLd({
              id: numericId,
              headline: String(blog.heading || blog.title || "INNOVA Blog"),
              description: String(blog.summary || blog.details || blog.description || ""),
              image: blog.image ? assetUrl(String(blog.image)) : null,
              datePublished: (blog.post_date_dhaka || blog.postDate || blog.created_at) ? String(blog.post_date_dhaka || blog.postDate || blog.created_at) : null,
              dateModified: blog.updated_at ? String(blog.updated_at) : null,
            }),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Blog", path: "/blogs" },
              { name: String(blog.heading || blog.title || "Article"), path: blogPath(numericId, String(blog.heading || blog.title || "")) },
            ]),
          ]}
        />
      )}
      <PageBanner title="প্রবন্ধ" titleEn="Article Details" breadcrumb="ব্লগ" breadcrumbEn="Blog" asLabel />
      <div className="blog-page-section py-120">
        <div className="container">
          {blog ? (
            <div className="row gy-4">
              <div className="col-lg-8">
                <div className="bg-main-25 rounded-16 p-12 border border-neutral-30">
                  <div className="rounded-12 overflow-hidden position-relative">
                    {Boolean(blog.image) && (
                      <img
                        src={assetUrl(String(blog.image))}
                        alt={String(blog.heading || "")}
                        className="rounded-12 cover-img transition-2 w-100"
                      />
                    )}
                    <div className="position-absolute inset-inline-end-0 inset-block-end-0 me-16 mb-16 py-12 px-24 rounded-8 bg-main-two-600 text-white fw-medium">
                      <h3 className="mb-0 text-white fw-medium">{day}</h3>
                      {month}
                    </div>
                  </div>
                  <div className="pt-32 pb-24 px-16 position-relative">
                    <div className="flex-align gap-14 flex-wrap mb-20">
                      <div className="flex-align gap-8">
                        <span className="text-neutral-500 text-2xl d-flex"><i className="ph ph-user-circle"></i></span>
                        <span className="text-neutral-500 text-lg">{String(blog.writerName || "Admin")}</span>
                      </div>
                      <span className="w-8 h-8 bg-neutral-100 rounded-circle"></span>
                      <div className="flex-align gap-8">
                        <span className="text-neutral-500 text-2xl d-flex"><i className="ph-bold ph-eye"></i></span>
                        <span className="text-neutral-500 text-lg">{String(blog.views || 0)}</span>
                      </div>
                    </div>
                    <h1 className="h2 mb-24">{String(blog.heading || blog.title || "")}</h1>
                    {Boolean(blog.summary) && <p className="text-neutral-500 mb-32">{String(blog.summary)}</p>}
                    <div
                      className="text-neutral-600 rich-content"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(blog.details || blog.description || "") }}
                    />
                  </div>
                </div>
              </div>

              <div className="col-lg-4">
                <div className="border border-neutral-30 rounded-12 bg-main-25 p-32">
                  <h4 className="mb-16">সার্চ করুন</h4>
                  <span className="d-block border border-neutral-30 my-24 border-dashed"></span>
                  <form action="/blogs" method="get" className="position-relative">
                    <input
                      type="text"
                      className="common-input rounded-pill py-18 pe-64"
                      name="q"
                      placeholder="খুজুন..."
                    />
                    <button
                      type="submit"
                      className="flex-center w-44 h-44 rounded-circle bg-main-600 hover-bg-main-700 text-white text-2xl position-absolute inset-inline-end-0 top-50 translate-middle-y me-8"
                    >
                      <i className="ph ph-magnifying-glass"></i>
                    </button>
                  </form>
                </div>

                <div className="border border-neutral-30 rounded-12 bg-main-25 p-32 mt-24">
                  <h4 className="mb-16">আরও সম্পর্কিত ব্লগ</h4>
                  <span className="d-block border border-neutral-30 my-24 border-dashed"></span>
                  {related.map((item) => {
                    const dp = formatDhakaDateParts(item.post_date_dhaka || item.postDate || item.created_at);
                    return (
                      <div key={String(item.id)} className="mb-20">
                        <div className="flex-align gap-16">
                          <Link href={blogPath(String(item.id), String(item.heading || ""))} className="flex-shrink-0">
                            {Boolean(item.image) && (
                              <img
                                src={assetUrl(String(item.image))}
                                alt={String(item.heading || "")}
                                className="w-80 h-80 rounded-8 object-fit-cover"
                              />
                            )}
                          </Link>
                          <div className="flex-grow-1">
                            <h6 className="text-xl mb-10">
                              <Link href={blogPath(String(item.id), String(item.heading || ""))} className="hover-text-main-600 text-line-2">
                                {String(item.heading || "")}
                              </Link>
                            </h6>
                            <span className="text-neutral-500">{dp.short}</span>
                          </div>
                        </div>
                        <span className="d-block border border-neutral-30 my-20 border-dashed"></span>
                      </div>
                    );
                  })}
                  <Link href="/blogs" className="h6 mb-0 text-main-600 fw-semibold hover-text-decoration-underline">
                    সব দেখুন <i className="ph-bold ph-arrow-right"></i>
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-center text-neutral-500">প্রবন্ধটি পাওয়া যায়নি।</p>
          )}
        </div>
      </div>
    </>
  );
}
