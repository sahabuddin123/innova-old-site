"use client";

import { useParams } from "next/navigation";
import IcbdCertificateForm from "@/components/admin/IcbdCertificateForm";

export default function CertificateIcbdCreateForStudentPage() {
  const params = useParams<{ id: string }>();
  return <IcbdCertificateForm mode="create" presetStudentId={params.id} />;
}
