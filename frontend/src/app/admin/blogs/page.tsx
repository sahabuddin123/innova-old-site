"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="blogs" basePath="/admin/blogs" showView={true} showEdit={true} />;
}
