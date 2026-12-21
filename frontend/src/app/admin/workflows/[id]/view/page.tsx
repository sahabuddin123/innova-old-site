"use client";

import { useParams } from "next/navigation";
import AdminCrudViewPage from "@/components/admin/AdminCrudViewPage";

export default function ViewPage() {
  const params = useParams<{ id: string }>();
  return <AdminCrudViewPage moduleKey="workflows" recordId={params.id} backPath="/admin/workflows" editPath={`/admin/workflows/${params.id}/edit`} />;
}
