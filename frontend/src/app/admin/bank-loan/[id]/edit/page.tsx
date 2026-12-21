"use client";

import { useParams } from "next/navigation";
import BankLoanForm from "@/components/admin/BankLoanForm";

export default function EditBankLoanPage() {
  const params = useParams<{ id: string }>();
  return <BankLoanForm mode="edit" loanId={params.id} />;
}
