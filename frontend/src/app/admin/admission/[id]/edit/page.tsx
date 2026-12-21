"use client";

import { useParams } from "next/navigation";
import AdmissionForm from "@/components/admin/AdmissionForm";

export default function AdmissionEditPage() {
  const params = useParams<{ id: string }>();
  return <AdmissionForm mode="edit" recordId={params.id} />;
}
