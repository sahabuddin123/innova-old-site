"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="income-categories" basePath="/admin/inccategoris" showView={false} showEdit={true} />;
}
