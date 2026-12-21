"use client";

import { useParams } from "next/navigation";
import TemplateForm from "@/components/admin/TemplateForm";

export default function EditTemplatePage() {
  const params = useParams<{ id: string }>();
  return <TemplateForm mode="edit" templateId={params.id} />;
}
