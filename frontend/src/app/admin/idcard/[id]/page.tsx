"use client";

import { useParams } from "next/navigation";
import StudentIdCardRenderer from "@/components/admin/StudentIdCardRenderer";

export default function LegacyIdCardAliasPage() {
  const params = useParams<{ id: string }>();
  return <StudentIdCardRenderer studentId={params.id} mode="view" />;
}
