"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="seminar-registrations" basePath="/admin/seminorreg" showView={false} showEdit={true} />;
}
