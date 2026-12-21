"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="technologies" basePath="/admin/technologies" showView={false} showEdit={true} />;
}
