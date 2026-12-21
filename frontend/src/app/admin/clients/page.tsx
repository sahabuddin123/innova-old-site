"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="clients" basePath="/admin/clients" showView={false} showEdit={true} />;
}
