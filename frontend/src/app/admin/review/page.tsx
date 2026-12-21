"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="reviews" basePath="/admin/review" showView={false} showEdit={true} />;
}
