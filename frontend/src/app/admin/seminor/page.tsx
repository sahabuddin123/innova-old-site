"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="seminars" basePath="/admin/seminor" showView={false} showEdit={true} />;
}
