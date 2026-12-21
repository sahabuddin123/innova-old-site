"use client";

import { useParams } from "next/navigation";
import AdminCrudFormPage from "@/components/admin/AdminCrudFormPage";

export default function EditPage() {
  const params = useParams<{ id: string }>();
  return <AdminCrudFormPage moduleKey="expense-categories" mode="edit" recordId={params.id} backPath="/admin/expcategoris" />;
}
