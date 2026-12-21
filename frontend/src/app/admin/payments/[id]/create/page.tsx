"use client";

import { useParams } from "next/navigation";
import FeeTransactionForm from "@/components/admin/FeeTransactionForm";

export default function PaymentCreatePage() {
  const params = useParams<{ id: string }>();
  return <FeeTransactionForm mode="create" paramId={params.id} />;
}
