"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FaIcon } from "@/components/admin/FaIcon";
import AdminShell from "@/components/admin/AdminShell";
import { ADMIN_MODULES, AdminModule } from "@/components/admin/adminModules";
import { apiFetch, assetUrl } from "@/lib/api";

interface AdminCrudViewPageProps {
  moduleKey: string;
  recordId: string;
  backPath: string;
  editPath?: string;
}

export default function AdminCrudViewPage({ moduleKey, recordId, backPath, editPath }: AdminCrudViewPageProps) {
  const mod: AdminModule | undefined = useMemo(() => ADMIN_MODULES.find((m) => m.key === moduleKey), [moduleKey]);
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!mod) return;
    apiFetch<Record<string, unknown>>(`${mod.endpoint}/${recordId}`, { authRole: "admin" })
      .then((res) => setData(res.data || null))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load details."));
  }, [mod, recordId]);

  if (!mod) {
    return (
      <AdminShell activeKey={moduleKey}>
        <div className="alert alert-danger">Module &quot;{moduleKey}&quot; not found.</div>
      </AdminShell>
    );
  }

  return (
    <AdminShell activeKey={moduleKey}>
      <div className="d-sm-flex align-items-center justify-content-between mb-4 d-print-none">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name={mod.icon.replace(/^ph-/, "")} className="me-2" />
          {mod.label} #{recordId}
        </h1>
        <div className="d-flex gap-2">
          {editPath && (
            <Link href={editPath} className="btn btn-warning text-dark">
              Edit
            </Link>
          )}
          <button type="button" onClick={() => window.print()} className="btn btn-outline-primary">
            Print
          </button>
          <Link href={backPath} className="btn btn-secondary">
            Back
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tile">
        {!data ? (
          <div className="p-4 text-center text-muted">Loading...</div>
        ) : (
          <div className="table-responsive">
            <table className="table table-bordered align-middle mb-0">
              <tbody>
                {Object.entries(data)
                  .filter(([k]) => k !== "deleted_at" && k !== "remember_token" && k !== "password")
                  .map(([k, v]) => {
                    const isImg =
                      typeof v === "string" &&
                      v.length > 0 &&
                      (k.includes("image") || k.includes("photo") || k.includes("thumb") || k === "logo" || k === "bgimg1" || k === "bgimg2");
                    const label = k.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
                    let displayVal: React.ReactNode = "-";
                    if (isImg) {
                      displayVal = (
                        <img
                          src={assetUrl(String(v))}
                          alt={label}
                          style={{ maxHeight: "120px", borderRadius: 6 }}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      );
                    } else if (v !== null && v !== undefined && String(v) !== "") {
                      if (typeof v === "object") {
                        const obj = Array.isArray(v) ? v[0] : v;
                        if (obj && typeof obj === "object") {
                          const o = obj as Record<string, unknown>;
                          displayVal = String(o.name || o.sname || o.bname || o.categoris || o.batchnum || o.title || JSON.stringify(v));
                        } else {
                          displayVal = "-";
                        }
                      } else {
                        displayVal = String(v);
                      }
                    }
                    return (
                      <tr key={k}>
                        <th className="bg-light text-capitalize" style={{ width: "260px" }}>
                          {label}
                        </th>
                        <td className="text-break">{displayVal}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
