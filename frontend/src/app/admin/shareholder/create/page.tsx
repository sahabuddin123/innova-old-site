"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import ShareholderForm from "@/components/admin/ShareholderForm";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

export default function ShareholderCreatePage() {
  const router = useRouter();

  async function handleCreate(fd: FormData) {
    await apiFetch("/admin/shareholders", { method: "POST", body: fd, authRole: "admin" });
    router.push("/admin/shareholder");
  }

  return (
    <AdminShell activeKey="shareholders">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="user-plus" className="me-2" />Create New Shareholder / Investor
        </h1>
        <Link href="/admin/shareholder" className="btn btn-secondary">
          Back to List
        </Link>
      </div>

      <div className="row">
        <div className="col-lg-10 mx-auto">
          <ShareholderForm mode="create" onSubmit={handleCreate} />
        </div>
      </div>
    </AdminShell>
  );
}
