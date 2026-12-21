"use client";

import { useParams } from "next/navigation";
import AdminCrudViewPage from "@/components/admin/AdminCrudViewPage";

export default function ViewPage() {
  const params = useParams<{ id: string }>();
  return <AdminCrudViewPage moduleKey="course-categories" recordId={params.id} backPath="/admin/coursecatg" editPath={`/admin/coursecatg/${params.id}/edit`} />;
}
