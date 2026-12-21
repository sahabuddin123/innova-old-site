"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="sliders" basePath="/admin/slider" showView={false} showEdit={true} />;
}
