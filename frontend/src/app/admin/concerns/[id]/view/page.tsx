"use client";

import { useParams } from "next/navigation";
import AdminCrudViewPage from "@/components/admin/AdminCrudViewPage";

export default function ViewPage() {
  const params = useParams<{ id: string }>();
  return <AdminCrudViewPage moduleKey="concerns" recordId={params.id} backPath="/admin/concerns" editPath={`/admin/concerns/${params.id}/edit`} />;
}
