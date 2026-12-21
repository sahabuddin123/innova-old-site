"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="certificates" basePath="/admin/certificate" showView={true} showEdit={true} />;
}
