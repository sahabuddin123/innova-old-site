"use client";

import { useParams } from "next/navigation";
import AdminCrudViewPage from "@/components/admin/AdminCrudViewPage";

export default function ViewPage() {
  const params = useParams<{ id: string }>();
  return <AdminCrudViewPage moduleKey="certificates" recordId={params.id} backPath="/admin/certificate" editPath={`/admin/certificate/${params.id}/edit`} />;
}
