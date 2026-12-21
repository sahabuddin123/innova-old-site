"use client";

import { useParams } from "next/navigation";
import FinanceFormPage from "@/components/admin/FinanceFormPage";

export default function EditPage() {
  const params = useParams<{ id: string }>();
  return <FinanceFormPage kind="expense" mode="edit" recordId={params.id} />;
}
