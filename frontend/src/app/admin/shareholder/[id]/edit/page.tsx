"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import ShareholderForm, { type ShareholderFormValues } from "@/components/admin/ShareholderForm";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface ShareholderApiRow extends Partial<ShareholderFormValues> {
  id: number;
}

export default function ShareholderEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [initialValues, setInitialValues] = useState<Partial<ShareholderFormValues> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<ShareholderApiRow>(`/admin/shareholders/${params.id}`, { authRole: "admin" })
      .then((res) => {
        const t = res.data;
        setInitialValues({
          name: t.name || "",
          designation: t.designation || "",
          email: t.email || "",
          phone: t.phone || "",
          address: t.address || "",
          dob: t.dob || "",
          gender: t.gender || "",
          shareType: t.shareType != null ? String(t.shareType) : "",
          isActive:
            t.isActive === undefined || t.isActive === null ? "1" : String(t.isActive),
          bank_name: t.bank_name || "",
          bank_account_name: t.bank_account_name || "",
          bank_account_number: t.bank_account_number || "",
          bank_branch: t.bank_branch || "",
          bank_routing_number: t.bank_routing_number || "",
          nominee_name: t.nominee_name || "",
          nominee_relation: t.nominee_relation || "",
          nominee_phone: t.nominee_phone || "",
          image: t.image || null,
          nid: t.nid || null,
          nid_back: t.nid_back || null,
          nominee_photo: t.nominee_photo || null,
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load shareholder."))
      .finally(() => setLoading(false));
  }, [params.id]);

  async function handleUpdate(fd: FormData) {
    await apiFetch(`/admin/shareholders/${params.id}`, { method: "POST", body: fd, authRole: "admin" });
    router.push(`/admin/shareholder/${params.id}/view`);
  }

  return (
    <AdminShell activeKey="shareholders">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="pencil-simple" className="me-2" />Edit Shareholder / Investor
        </h1>
        <div className="d-flex gap-2">
          <Link href={`/admin/shareholder/${params.id}/view`} className="btn btn-info text-white">
            View Profile
          </Link>
          <Link href="/admin/shareholder" className="btn btn-secondary">
            Back to List
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-lg-10 mx-auto">
          {loading ? (
            <div className="tile text-center text-muted p-4">Loading...</div>
          ) : initialValues ? (
            <ShareholderForm mode="edit" initialValues={initialValues} onSubmit={handleUpdate} />
          ) : null}
        </div>
      </div>
    </AdminShell>
  );
}
