"use client";

import { useParams } from "next/navigation";
import EmiInstallmentForm from "@/components/admin/EmiInstallmentForm";

export default function EditEmiInstallmentPage() {
  const params = useParams<{ id: string }>();
  return <EmiInstallmentForm mode="edit" emiId={params.id} />;
}
