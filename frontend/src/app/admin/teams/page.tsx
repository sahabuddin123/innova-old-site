"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="teams" basePath="/admin/teams" showView={false} showEdit={true} />;
}
