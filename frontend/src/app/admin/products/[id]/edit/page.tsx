"use client";

import { useParams } from "next/navigation";
import ProductFormPage from "@/components/admin/ProductFormPage";

export default function EditPage() {
  const params = useParams<{ id: string }>();
  return <ProductFormPage mode="edit" recordId={params.id} />;
}
