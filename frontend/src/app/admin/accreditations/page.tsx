"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="accreditations" basePath="/admin/accreditations" showView={false} showEdit={true} />;
}
