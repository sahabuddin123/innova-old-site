"use client";

import AdminCrudFormPage from "@/components/admin/AdminCrudFormPage";

export default function CreatePage() {
  return <AdminCrudFormPage moduleKey="expense-categories" mode="create" backPath="/admin/expcategoris" />;
}
