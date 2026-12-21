"use client";

import { useParams } from "next/navigation";
import IcbdCertificateForm from "@/components/admin/IcbdCertificateForm";

export default function IcbdCertificateEditPage() {
  const params = useParams<{ id: string }>();
  return <IcbdCertificateForm mode="edit" certificateId={params.id} />;
}
