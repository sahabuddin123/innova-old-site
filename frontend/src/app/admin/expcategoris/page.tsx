"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="expense-categories" basePath="/admin/expcategoris" showView={false} showEdit={true} />;
}
