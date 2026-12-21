import type { Metadata } from "next";
import { resolvePageMetadata } from "@/lib/seo";
import FrelanchingPage from "@/app/frelanching/page";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/freelancing", {
  title: "Freelancing Courses in Noakhali",
  description:
    "Learn practical freelancing skills in Graphic Design, Web Development, and Digital Marketing with hands-on mentoring at INNOVA Computers BD, Noakhali."
});
}

export default FrelanchingPage;
