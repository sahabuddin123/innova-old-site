import type { Metadata } from "next";
import { buildPublicMetadata } from "@/lib/seo";
import SeminarRegPage from "@/app/seminorsreg/[id]/page";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return buildPublicMetadata({
    title: "Free Seminar Registration",
    description:
      "Register for free IT training and freelancing career seminars at INNOVA Computers BD in Subarnachar, Noakhali.",
    path: `/seminars/${id}/register`,
  });
}

export default SeminarRegPage;
