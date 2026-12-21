"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="sessions" basePath="/admin/session" showView={true} showEdit={true} />;
}
