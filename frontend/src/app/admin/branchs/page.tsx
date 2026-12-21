"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="branches" basePath="/admin/branchs" showView={false} showEdit={true} />;
}
