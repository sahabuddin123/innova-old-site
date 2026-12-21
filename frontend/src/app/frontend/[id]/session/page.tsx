import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import SessionTableClient from "@/components/SessionTableClient";
import { T } from "@/components/T";
import { apiFetch } from "@/lib/api";
import { NOINDEX_METADATA } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...NOINDEX_METADATA,
  title: "BTEB Registration",
};

export default async function FrontendSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let items: Array<Record<string, unknown>> = [];
  let sessionName = "";

  try {
    const res = await apiFetch<
      { session?: { sessionName?: string }; registrations?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>
    >(`/sessions/${id}`);
    if (Array.isArray(res.data)) {
      items = res.data;
    } else if (res.data) {
      sessionName = res.data.session?.sessionName || "";
      items = res.data.registrations || [];
    }
  } catch {
    items = [];
  }

  return (
    <>
      <PageBanner title="বাকাশিবো রেজিস্ট্রেশন" titleEn="BTEB Registration" breadcrumb="রেজিস্ট্রেশন" breadcrumbEn="Registration" />
      <div className="blog-page-section py-120">
        <div className="container">
          <div className="row gy-4 bg-main-25 rounded-16 p-12">
            <div className="col-lg-12">
              <div className="p-40">
                <div className="text-center">
                  <h3 className="mb-24">
                    <T bn="৩৬০ ঘন্টা মেয়াদি কোর্সের রেজিস্ট্রেশন" en="360-Hour Course Registration" />
                  </h3>
                  <p className="pb-20">
                    বাংলাদেশ কারিগরি শিক্ষাবোর্ডের অধীনে ৩৬০ ঘণ্টা বা ৬ মাস মেয়াদি
                    <br />
                    কম্পিউটার বেসিক কোর্সের ({sessionName || `Session #${id}`}) সেশনের পরিক্ষার্থীর তালিকা
                  </p>
                </div>

                <SessionTableClient items={items} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
