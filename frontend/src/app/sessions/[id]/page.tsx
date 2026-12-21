import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import { T } from "@/components/T";
import { apiFetch } from "@/lib/api";
import { NOINDEX_METADATA } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...NOINDEX_METADATA,
  title: "BTEB Session",
};

export default async function SessionRegistrationsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let items: Array<Record<string, unknown>> = [];
  let sessionName = "বাকাশিবো রেজিস্ট্রেশন";

  try {
    const res = await apiFetch<{ session?: { sessionName?: string }; registrations?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>(`/sessions/${id}`);
    if (Array.isArray(res.data)) {
      items = res.data;
    } else if (res.data) {
      sessionName = res.data.session?.sessionName || sessionName;
      items = res.data.registrations || [];
    }
  } catch {
    items = [];
  }

  return (
    <>
      <PageBanner title={sessionName} breadcrumb="বাকাশিবো রেজিঃ" breadcrumbEn="BTEB Reg." />
      <section className="py-120">
        <div className="container">
          <div className="table-responsive bg-white rounded-16 p-24 border border-neutral-30">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th><T bn="নাম" en="Name" /></th>
                  <th><T bn="রোল / রেজিঃ" en="Roll / Reg." /></th>
                  <th><T bn="স্ট্যাটাস" en="Status" /></th>
                </tr>
              </thead>
              <tbody>
                {items.map((r, idx) => (
                  <tr key={String(r.id || idx)}>
                    <td>{idx + 1}</td>
                    <td>{String(r.name || r.student_name || "-")}</td>
                    <td>{String(r.reg_no || r.roll_no || r.id || "-")}</td>
                    <td>{String(r.status || "সক্রিয়")}</td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-neutral-500">
                      এই সেশনে কোনো তথ্য পাওয়া যায়নি।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
