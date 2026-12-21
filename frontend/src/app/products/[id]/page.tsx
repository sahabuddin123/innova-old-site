import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageBanner from "@/components/PageBanner";
import { T } from "@/components/T";
import { apiFetch, assetUrl } from "@/lib/api";
import { hasRichTextContent, sanitizeRichHtml } from "@/lib/sanitizeHtml";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const res = await apiFetch<{ title?: string | null }>(`/products/${id}`, { revalidate: 0 });
    const title = String(res.data?.title || "").trim();
    if (title) return { title };
  } catch {
    // fallback
  }
  return { title: "Product Details" };
}

interface ProductDetail {
  id: number;
  title?: string | null;
  description?: string | null;
  icon?: string | null;
  price?: number | string | null;
  discount_price?: number | string | null;
  image?: string | null;
  gallery?: string[] | null;
  features?: string | null;
}

function parsePrice(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isNaN(n) ? null : n;
}

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let product: ProductDetail | null = null;
  try {
    const res = await apiFetch<ProductDetail>(`/products/${id}`);
    product = res.data || null;
  } catch {
    product = null;
  }

  if (!product) {
    notFound();
  }

  const price = parsePrice(product.price);
  const discountPrice = parsePrice(product.discount_price);
  const hasDiscount = price !== null && discountPrice !== null && discountPrice < price;
  const gallery = Array.isArray(product.gallery) ? product.gallery.filter(Boolean) : [];
  const featureLines = (product.features || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <>
      <PageBanner title={product.title || "পণ্য বিবরণ"} titleEn={product.title || "Product Detail"} />
      <section className="py-120 bg-white">
        <div className="container">
          <div className="row g-4 align-items-start">
            <div className="col-lg-5">
              <div className="bg-main-25 border border-neutral-30 rounded-16 p-24 text-center">
                {product.image ? (
                  <img
                    src={assetUrl(product.image)}
                    alt={product.title || "Product"}
                    className="img-fluid rounded-12 w-100"
                    style={{ maxHeight: 320, objectFit: "contain" }}
                  />
                ) : (
                  <div className="py-5">
                    <span className="w-80 h-80 flex-center d-inline-flex bg-white text-main-two-600 text-40 rounded-circle box-shadow-sm">
                      <i className={product.icon || "ph ph-package"}></i>
                    </span>
                  </div>
                )}

                {gallery.length > 0 && (
                  <div className="d-flex flex-wrap gap-12 justify-content-center mt-20">
                    {gallery.map((gImg, i) => (
                      <img
                        key={`${gImg}-${i}`}
                        src={assetUrl(gImg)}
                        alt={`${product.title || "Product"} gallery ${i + 1}`}
                        className="rounded-8 border bg-white"
                        style={{ width: 84, height: 84, objectFit: "cover" }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="col-lg-7">
              <div className="bg-white border border-neutral-30 rounded-16 p-32 box-shadow-md">
                <h2 className="mb-16">{product.title}</h2>

                {price !== null && (
                  <div className="mb-24 d-flex align-items-baseline gap-12">
                    {hasDiscount ? (
                      <>
                        <span className="fw-bold text-main-600 display-6">
                          ৳{discountPrice.toLocaleString("en-US")}
                        </span>
                        <span className="text-neutral-500 text-decoration-line-through fs-4">
                          ৳{price.toLocaleString("en-US")}
                        </span>
                        <span className="badge bg-success">
                          {Math.round(((price - discountPrice) / price) * 100)}% OFF
                        </span>
                      </>
                    ) : (
                      <span className="fw-bold text-main-600 display-6">
                        ৳{price.toLocaleString("en-US")}
                      </span>
                    )}
                  </div>
                )}

                {hasRichTextContent(product.description) && (
                  <div
                    className="rich-content text-neutral-700 mb-24"
                    dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(product.description) }}
                  />
                )}

                {featureLines.length > 0 && (
                  <div className="mb-24 bg-main-25 rounded-12 p-20">
                    <h5 className="mb-12"><T bn="মূল বৈশিষ্ট্য" en="Key Features" /></h5>
                    <ul className="list-unstyled mb-0">
                      {featureLines.map((feat, idx) => (
                        <li key={idx} className="d-flex align-items-start gap-8 mb-8 text-neutral-700">
                          <i className="ph-bold ph-check-circle text-main-600 mt-1"></i>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="d-flex flex-wrap gap-16 pt-24 border-top border-neutral-50 border-dashed border-0">
                  <Link href="/contact" className="btn btn-main rounded-pill flex-align gap-8">
                    <T bn="যোগাযোগ করুন" en="Request Demo / Inquire" />
                    <i className="ph-bold ph-arrow-up-right"></i>
                  </Link>
                  <Link href="/products" className="btn btn-outline-main rounded-pill flex-align gap-8">
                    <i className="ph-bold ph-arrow-left"></i>
                    <T bn="সকল পণ্য দেখুন" en="Back to Products" />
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
