"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function Page() {
  return <AdminCrudListPage moduleKey="blog-categories" basePath="/admin/blogcatg" showView={false} showEdit={true} />;
}
