"use client";

import AdminCrudFormPage from "@/components/admin/AdminCrudFormPage";

export default function CreatePage() {
  return <AdminCrudFormPage moduleKey="blog-categories" mode="create" backPath="/admin/blogcatg" />;
}
