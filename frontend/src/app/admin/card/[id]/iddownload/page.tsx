"use client";

import { useParams } from "next/navigation";
import StudentIdCardRenderer from "@/components/admin/StudentIdCardRenderer";

export default function CardDownloadPage() {
  const params = useParams<{ id: string }>();
  return <StudentIdCardRenderer studentId={params.id} mode="download" />;
}
