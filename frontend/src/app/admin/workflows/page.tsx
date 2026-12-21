"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="workflows" basePath="/admin/workflows" showView={true} showEdit={true} />;
}
