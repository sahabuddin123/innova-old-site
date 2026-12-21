"use client";

import { useParams } from "next/navigation";
import AdminCrudViewPage from "@/components/admin/AdminCrudViewPage";

export default function ViewPage() {
  const params = useParams<{ id: string }>();
  return <AdminCrudViewPage moduleKey="services" recordId={params.id} backPath="/admin/services" editPath={`/admin/services/${params.id}/edit`} />;
}
