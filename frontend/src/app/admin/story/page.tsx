"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="success-stories" basePath="/admin/story" showView={false} showEdit={true} />;
}
