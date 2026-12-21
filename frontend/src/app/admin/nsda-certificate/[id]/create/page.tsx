"use client";

import { useParams } from "next/navigation";
import NsdaCertificateForm from "@/components/admin/NsdaCertificateForm";

export default function NsdaCertificateCreateFromRegPage() {
  const params = useParams<{ id: string }>();
  return <NsdaCertificateForm mode="create" prefillRegId={params.id} />;
}
