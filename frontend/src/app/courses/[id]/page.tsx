import { redirect } from "next/navigation";

export default async function LegacyCourseRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/course-details/${id}`);
}
