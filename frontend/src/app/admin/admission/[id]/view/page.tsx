"use client";

import { useParams } from "next/navigation";
import AdminCrudViewPage from "@/components/admin/AdminCrudViewPage";

export default function ViewPage() {
  const params = useParams<{ id: string }>();
  return <AdminCrudViewPage moduleKey="admissions" recordId={params.id} backPath="/admin/admission" editPath={`/admin/admission/${params.id}/edit`} />;
}
