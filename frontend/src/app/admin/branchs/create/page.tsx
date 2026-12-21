"use client";

import AdminCrudFormPage from "@/components/admin/AdminCrudFormPage";

export default function CreatePage() {
  return <AdminCrudFormPage moduleKey="branches" mode="create" backPath="/admin/branchs" />;
}
