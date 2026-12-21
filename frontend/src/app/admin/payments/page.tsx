"use client";

import AdminCrudListPage from "@/components/admin/AdminCrudListPage";

export default function PaymentsSummaryPage() {
  return <AdminCrudListPage moduleKey="fees-summary" title="Fees Collection (Student Summary)" basePath="/admin/students" createPath="/admin/payments/0/create" showView={false} showEdit={false} />;
}
