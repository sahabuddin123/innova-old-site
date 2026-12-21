import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import { T } from "@/components/T";
import { apiFetch } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/workflow", {
  title: "Our Learning Workflow",
  description:
    "See how INNOVA Computers BD guides students from admission and practical lab training to assessments, certification, and career support."
});
}

export default async function WorkflowPage() {
  let workflows: Array<Record<string, unknown>> = [];
  try {
    const res = await apiFetch<Array<Record<string, unknown>>>("/workflow");
    workflows = Array.isArray(res.data) ? res.data : [];
  } catch {
    workflows = [];
  }

  return (
    <>
      <PageBanner title="আমাদের ওয়ার্কফ্লো" titleEn="Our Workflow" />
      <section className="workflow-section py-120 bg-main-25 position-relative z-1">
        <div className="container">
          <div className="row gy-4 justify-content-center">
            {workflows.map((w, idx) => (
              <div key={String(w.id || idx)} className="col-lg-3 col-md-6">
                <div className="workflow-item bg-white rounded-16 p-32 h-100 box-shadow-md text-center position-relative">
                  <div className="step-badge position-absolute top-0 start-50 translate-middle">
                    <span className="w-40 h-40 flex-center d-inline-flex bg-main-600 text-white text-lg rounded-circle">
                      {String(w.step || idx + 1)}
                    </span>
                  </div>
                  <div className="workflow-icon mb-24 mt-16">
                    <span className="w-64 h-64 flex-center d-inline-flex bg-main-25 text-main-600 text-30 rounded-circle">
                      <i className={String(w.icon || "ph ph-flow-arrow")}></i>
                    </span>
                  </div>
                  <h4 className="mb-12">{String(w.title || "")}</h4>
                  <p className="text-neutral-500 text-sm mb-0">{String(w.description || "")}</p>
                </div>
              </div>
            ))}
            {workflows.length === 0 && (
              <div className="col-12 text-center py-4 text-neutral-500">
                <p className="mb-0"><T bn="কোনো ওয়ার্কফ্লো ধাপ পাওয়া যায়নি।" en="No workflow steps found." /></p>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
