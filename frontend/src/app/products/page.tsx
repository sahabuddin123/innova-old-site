import type { Metadata } from "next";
import Link from "next/link";
import PageBanner from "@/components/PageBanner";
import { T } from "@/components/T";
import { apiFetch, assetUrl } from "@/lib/api";
import { sanitizeRichHtml } from "@/lib/sanitizeHtml";
import { resolvePageMetadata } from "@/lib/seo";
import { productPath } from "@/lib/slug";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/products", {
  title: "Digital Products",
  description:
    "Browse software solutions and digital products from INNOVA Computers BD, Subarnachar, Noakhali."
});
}

function parsePrice(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isNaN(n) ? null : n;
}

export default async function ProductsPage() {
  let products: Array<Record<string, unknown>> = [];
  try {
    const res = await apiFetch<Array<Record<string, unknown>>>("/products");
    products = Array.isArray(res.data) ? res.data : [];
  } catch {
    products = [];
  }

  return (
    <>
      <PageBanner title="আমাদের পণ্য" titleEn="Our Products" />
      <section className="section product py-5 bg-white">
        <div className="container">
          <div className="row gy-4" style={{ paddingTop: 40, paddingBottom: 40 }}>
            {products.map((product, idx) => {
              const price = parsePrice(product.price);
              const discountPrice = parsePrice(product.discount_price);
              const hasDiscount = price !== null && discountPrice !== null && discountPrice < price;

              return (
                <div key={String(product.id || idx)} className="col-lg-4 col-md-6">
                  <div className="product-item bg-white rounded-16 p-32 h-100 box-shadow-md text-center border border-neutral-30 d-flex flex-column justify-content-between">
                    <div>
                      <div className="product-icon mb-24">
                        {product.image ? (
                          <img
                            src={assetUrl(String(product.image))}
                            alt={String(product.title || "")}
                            className="rounded-12 img-fluid mx-auto"
                            style={{ maxHeight: 140, objectFit: "contain" }}
                          />
                        ) : (
                          <span className="w-80 h-80 flex-center d-inline-flex bg-main-two-25 text-main-two-600 text-40 rounded-circle">
                            <i className={String(product.icon || "ph ph-package")}></i>
                          </span>
                        )}
                      </div>
                      <h3 className="mb-12">
                        <Link href={productPath(String(product.id), String(product.title || ""))} className="link text-neutral-800">
                          {String(product.title || "")}
                        </Link>
                      </h3>
                      {price !== null && (
                        <div className="mb-16 d-flex justify-content-center align-items-baseline gap-8">
                          {hasDiscount ? (
                            <>
                              <span className="fw-bold text-main-600 fs-4">
                                ৳{discountPrice.toLocaleString("en-US")}
                              </span>
                              <span className="text-muted text-decoration-line-through">
                                ৳{price.toLocaleString("en-US")}
                              </span>
                            </>
                          ) : (
                            <span className="fw-bold text-main-600 fs-4">
                              ৳{price.toLocaleString("en-US")}
                            </span>
                          )}
                        </div>
                      )}
                      <div
                        className="rich-content text-neutral-500 mb-20"
                        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(product.description) }}
                      />
                    </div>
                    <div className="pt-16 border-top border-neutral-50 border-dashed border-0">
                      <Link
                        href={productPath(String(product.id), String(product.title || ""))}
                        className="flex-center gap-8 text-main-600 hover-text-decoration-underline fw-semibold"
                      >
                        <T bn="বিস্তারিত দেখুন" en="View Details" /> <i className="ph ph-arrow-right"></i>
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
            {products.length === 0 && (
              <div className="col-12 text-center py-4 text-neutral-500">
                <p className="mb-0"><T bn="কোনো পণ্য পাওয়া যায়নি।" en="No products found." /></p>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
