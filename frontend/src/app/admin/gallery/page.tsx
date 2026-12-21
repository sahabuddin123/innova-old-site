"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="gallery" basePath="/admin/gallery" showView={false} showEdit={true} />;
}
