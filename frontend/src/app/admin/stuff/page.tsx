"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="staff" basePath="/admin/stuff" showView={true} showEdit={true} />;
}
