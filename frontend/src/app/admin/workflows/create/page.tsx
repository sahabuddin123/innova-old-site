"use client";

import AdminCrudFormPage from "@/components/admin/AdminCrudFormPage";

export default function CreatePage() {
  return <AdminCrudFormPage moduleKey="workflows" mode="create" backPath="/admin/workflows" />;
}
