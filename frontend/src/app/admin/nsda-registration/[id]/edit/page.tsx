"use client";

import { useParams } from "next/navigation";
import NsdaRegistrationForm from "@/components/admin/NsdaRegistrationForm";

export default function NsdaRegistrationEditPage() {
  const params = useParams<{ id: string }>();
  return <NsdaRegistrationForm mode="edit" recordId={params.id} />;
}
