import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import { T } from "@/components/T";
import { apiFetch, assetUrl } from "@/lib/api";
import { resolvePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/team", {
  title: "Our Team",
  description:
    "Meet the leadership, trainers, and academic support team behind INNOVA Computers BD, Subarnachar, Noakhali."
});
}

export default async function TeamPage() {
  let teams: Array<Record<string, unknown>> = [];
  try {
    const res = await apiFetch<Array<Record<string, unknown>>>("/team");
    teams = Array.isArray(res.data) ? res.data : [];
  } catch {
    teams = [];
  }

  return (
    <>
      <PageBanner title="আমাদের টিম" titleEn="Our Team" />
      <section
        className="team-section py-5"
        style={{ background: "linear-gradient(135deg, #f8fafc 0%, #e3eefe 100%)", minHeight: "70vh" }}
      >
        <div className="container">
          <div className="row">
            <div className="col-12 text-center mb-5">
              <p className="lead text-secondary">
                <T bn="পেশাদার ও দক্ষ টিমের সাথে পরিচিত হন" en="Meet Our Professional & Skilled Team" />
              </p>
            </div>
          </div>
          <div className="row justify-content-center">
            {teams.map((team, idx) => (
              <div key={String(team.id || idx)} className="col-xl-3 col-lg-4 col-md-6 col-sm-8 mb-4 d-flex align-items-stretch">
                <div className="card shadow-lg border-0 w-100 rounded-16">
                  <div className="card-body text-center p-4">
                    {Boolean(team.photo || team.image) && (
                      <img
                        src={assetUrl(String(team.photo || team.image))}
                        alt={String(team.name || "")}
                        className="rounded-circle mb-3 object-fit-cover"
                        width={130}
                        height={130}
                      />
                    )}
                    <h5 className="card-title fw-bold mt-3 mb-1" style={{ color: "#0d47a1" }}>
                      {String(team.name || "")}
                    </h5>
                    <p className="text-primary mb-2" style={{ fontSize: "1.1rem", fontWeight: 500 }}>
                      {String(team.designation || "")}
                    </p>
                    {Boolean(team.bio_bn) && (
                      <p className="card-text text-muted small mb-0">{String(team.bio_bn)}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {teams.length === 0 && (
              <div className="col-12 text-center">
                <p className="text-muted">কোনো টিম সদস্য পাওয়া যায়নি।</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
