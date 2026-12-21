"use client";

import AdminCrudFormPage from "@/components/admin/AdminCrudFormPage";

export default function CreatePage() {
  return <AdminCrudFormPage moduleKey="success-stories" mode="create" backPath="/admin/story" />;
}
