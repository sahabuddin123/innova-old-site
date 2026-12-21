"use client";

import AdminCrudFormPage from "@/components/admin/AdminCrudFormPage";

export default function CreatePage() {
  return <AdminCrudFormPage moduleKey="seminar-registrations" mode="create" backPath="/admin/seminorreg" />;
}
