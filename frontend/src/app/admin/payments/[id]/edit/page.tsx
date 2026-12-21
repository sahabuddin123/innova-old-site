"use client";

import { useParams } from "next/navigation";
import FeeTransactionForm from "@/components/admin/FeeTransactionForm";

export default function PaymentEditPage() {
  const params = useParams<{ id: string }>();
  return <FeeTransactionForm mode="edit" paramId={params.id} />;
}
