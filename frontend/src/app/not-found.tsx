import Link from "next/link";
import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import { T } from "@/components/T";
import { NOINDEX_METADATA } from "@/lib/seo";

export const metadata: Metadata = {
  ...NOINDEX_METADATA,
  title: { absolute: "Page Not Found | INNOVA Computers BD" },
};

export default function NotFound() {
  return (
    <>
      <PageBanner title="404" breadcrumb="404" />
      <section className="faq-page py-120">
        <div className="container">
          <div className="section-heading text-center mx-auto" style={{ maxWidth: 620 }}>
            <div className="flex-align d-inline-flex gap-8 mb-16">
              <span className="text-main-600 text-2xl d-flex">
                <i className="ph-bold ph-warning-circle"></i>
              </span>
              <h5 className="text-main-600 mb-0">404</h5>
            </div>
            <h1 className="mb-16">
              <T bn="পেইজটি খুঁজে পাওয়া যায়নি" en="Page Not Found" />
            </h1>
            <p className="text-neutral-500 mb-32">
              <T
                bn="আপনি যে লিংকটি খুঁজছেন তা হয়তো সরানো হয়েছে বা আর নেই। নিচের লিংকগুলো থেকে প্রয়োজনীয় পেইজে যান।"
                en="The page you requested may have moved or no longer exists. Use the links below to continue exploring INNOVA Computers BD."
              />
            </p>
            <div className="d-flex flex-wrap justify-content-center gap-12">
              <Link href="/" className="btn btn-main rounded-pill px-24">
                <T bn="হোম পেইজ" en="Home" />
              </Link>
              <Link href="/courses" className="btn btn-outline-main rounded-pill px-24">
                <T bn="সকল কোর্স" en="Courses" />
              </Link>
              <Link href="/contact" className="btn btn-outline-main rounded-pill px-24">
                <T bn="যোগাযোগ করুন" en="Contact" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
