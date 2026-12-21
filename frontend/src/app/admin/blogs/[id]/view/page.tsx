"use client";

import { useParams } from "next/navigation";
import AdminCrudViewPage from "@/components/admin/AdminCrudViewPage";

export default function ViewPage() {
  const params = useParams<{ id: string }>();
  return <AdminCrudViewPage moduleKey="blogs" recordId={params.id} backPath="/admin/blogs" editPath={`/admin/blogs/${params.id}/edit`} />;
}
