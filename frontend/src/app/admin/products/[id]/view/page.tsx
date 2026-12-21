"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { sanitizeRichHtml } from "@/lib/sanitizeHtml";
import { FaIcon } from "@/components/admin/FaIcon";

interface ProductDetail {
  id: number;
  title?: string | null;
  description?: string | null;
  icon?: string | null;
  price?: number | string | null;
  discount_price?: number | string | null;
  image?: string | null;
  gallery?: string[] | null;
  features?: string | null;
  status?: number | boolean | null;
}

export default function AdminProductViewPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [item, setItem] = useState<ProductDetail | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<ProductDetail>(`/admin/products/${id}`, { authRole: "admin" })
      .then((res) => {
        if (active) setItem(res.data || null);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load product.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const gallery = Array.isArray(item?.gallery) ? item.gallery.filter(Boolean) : [];
  const price = item?.price !== null && item?.price !== undefined && item?.price !== "" ? Number(item.price) : null;
  const discount =
    item?.discount_price !== null && item?.discount_price !== undefined && item?.discount_price !== ""
      ? Number(item.discount_price)
      : null;

  return (
    <AdminShell activeKey="products">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="shopping-bag" className="me-2" />Product #{id}
        </h1>
        <div className="d-flex gap-2">
          <Link href={`/admin/products/${id}/edit`} className="btn btn-warning text-dark">
            Edit
          </Link>
          <Link href="/admin/products" className="btn btn-secondary">
            Back
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="tile p-4 text-center text-muted">Loading...</div>
      ) : !item ? (
        <div className="tile p-4 text-center text-muted">Product not found.</div>
      ) : (
        <div className="row g-4">
          <div className="col-md-4">
            <div className="tile h-100">
              <h5 className="tile-title mb-3">Media</h5>
              {item.image ? (
                <img
                  src={assetUrl(item.image)}
                  alt={item.title || "Product"}
                  className="img-fluid rounded border mb-3"
                  style={{ maxHeight: 220, objectFit: "contain", width: "100%" }}
                />
              ) : (
                <div className="p-4 border rounded bg-light text-center text-muted mb-3">
                  <FaIcon name={(item.icon || "package").replace(/^ph(-bold|-fill)?\s+/, "").replace(/^ph-/, "")} size={28} className="d-block mb-1 mx-auto" />
                  <span className="small">{item.icon || "No primary image"}</span>
                </div>
              )}

              {gallery.length > 0 && (
                <div>
                  <div className="small fw-semibold mb-2">Gallery ({gallery.length})</div>
                  <div className="d-flex flex-wrap gap-2">
                    {gallery.map((g, i) => (
                      <img
                        key={`${g}-${i}`}
                        src={assetUrl(g)}
                        alt={`Gallery ${i + 1}`}
                        className="rounded border"
                        style={{ width: 72, height: 72, objectFit: "cover" }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="col-md-8">
            <div className="tile">
              <table className="table table-bordered align-middle mb-0">
                <tbody>
                  <tr>
                    <th className="bg-light" style={{ width: "200px" }}>Title</th>
                    <td className="fw-semibold">{item.title || "-"}</td>
                  </tr>
                  <tr>
                    <th className="bg-light">Price</th>
                    <td>{price !== null ? `৳${price.toLocaleString("en-US")}` : "-"}</td>
                  </tr>
                  <tr>
                    <th className="bg-light">Discount Price</th>
                    <td>{discount !== null ? `৳${discount.toLocaleString("en-US")}` : "-"}</td>
                  </tr>
                  <tr>
                    <th className="bg-light">Status</th>
                    <td>
                      {item.status === 0 || item.status === false ? (
                        <span className="badge bg-danger">Inactive</span>
                      ) : (
                        <span className="badge bg-success">Active</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th className="bg-light">Description</th>
                    <td>
                      <div
                        className="rich-content mb-0"
                        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(item.description) }}
                      />
                    </td>
                  </tr>
                  <tr>
                    <th className="bg-light">Features</th>
                    <td style={{ whiteSpace: "pre-line" }}>{item.features || "-"}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
