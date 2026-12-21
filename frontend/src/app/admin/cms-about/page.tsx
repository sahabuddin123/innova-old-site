"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="cms-about" basePath="/admin/cms-about" showView={false} showEdit={true} />;
}
