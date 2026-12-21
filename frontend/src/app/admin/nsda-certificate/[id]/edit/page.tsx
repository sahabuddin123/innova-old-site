"use client";

import { useParams } from "next/navigation";
import NsdaCertificateForm from "@/components/admin/NsdaCertificateForm";

export default function NsdaCertificateEditPage() {
  const params = useParams<{ id: string }>();
  return <NsdaCertificateForm mode="edit" certId={params.id} />;
}
