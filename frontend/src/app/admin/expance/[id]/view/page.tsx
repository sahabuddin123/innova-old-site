"use client";

import { useParams } from "next/navigation";
import FinanceViewPage from "@/components/admin/FinanceViewPage";

export default function ViewPage() {
  const params = useParams<{ id: string }>();
  return <FinanceViewPage kind="expense" recordId={params.id} />;
}
