"use client";

import { useParams } from "next/navigation";
import UserStudentForm from "@/components/admin/UserStudentForm";

export default function EditUserPage() {
  const params = useParams<{ id: string }>();
  return <UserStudentForm mode="edit" userId={params.id} />;
}
