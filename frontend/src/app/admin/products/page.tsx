"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="products" basePath="/admin/products" showView={true} showEdit={true} />;
}
