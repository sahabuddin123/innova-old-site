"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="services" basePath="/admin/services" showView={true} showEdit={true} />;
}
