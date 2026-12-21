"use client";

import { useParams } from "next/navigation";
import AdminCrudFormPage from "@/components/admin/AdminCrudFormPage";

export default function EditPage() {
  const params = useParams<{ id: string }>();
  return <AdminCrudFormPage moduleKey="seminar-registrations" mode="edit" recordId={params.id} backPath="/admin/seminorreg" />;
}
