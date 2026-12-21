"use client";

import AdminCrudFormPage from "@/components/admin/AdminCrudFormPage";

export default function CreatePage() {
  return <AdminCrudFormPage moduleKey="blogs" mode="create" backPath="/admin/blogs" />;
}
