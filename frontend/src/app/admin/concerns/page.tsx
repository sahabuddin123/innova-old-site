"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="concerns" basePath="/admin/concerns" showView={true} showEdit={true} />;
}
