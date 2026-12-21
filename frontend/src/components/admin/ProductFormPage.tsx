"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import RichTextEditor from "@/components/admin/RichTextEditor";
import { ApiError, apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface ProductRecord {
  id: number;
  title?: string | null;
  description?: string | null;
  icon?: string | null;
  price?: string | number | null;
  discount_price?: string | number | null;
  image?: string | null;
  gallery?: string[] | null;
  features?: string | null;
  status?: number | boolean | null;
}

interface ProductFormPageProps {
  mode: "create" | "edit";
  recordId?: string;
}

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/pjpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function ProductFormPage({ mode, recordId }: ProductFormPageProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [discountPrice, setDiscountPrice] = useState("");
  const [icon, setIcon] = useState("");
  const [status, setStatus] = useState("1");
  const [description, setDescription] = useState("");
  const [features, setFeatures] = useState("");

  const [existingImage, setExistingImage] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);

  const [keptGallery, setKeptGallery] = useState<string[]>([]);
  const [newGalleryFiles, setNewGalleryFiles] = useState<File[]>([]);

  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (mode !== "edit" || !recordId) return;
    let active = true;
    apiFetch<ProductRecord>(`/admin/products/${recordId}`, { authRole: "admin" })
      .then((res) => {
        if (!active) return;
        const p = res.data;
        if (!p) return;
        setTitle(p.title || "");
        setPrice(p.price !== null && p.price !== undefined ? String(p.price) : "");
        setDiscountPrice(p.discount_price !== null && p.discount_price !== undefined ? String(p.discount_price) : "");
        setIcon(p.icon || "");
        setStatus(p.status === 0 || p.status === false ? "0" : "1");
        setDescription(p.description || "");
        setFeatures(p.features || "");
        setExistingImage(p.image || null);
        setKeptGallery(Array.isArray(p.gallery) ? p.gallery : []);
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
  }, [mode, recordId]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

  function isValidRaster(file: File): string | null {
    const mime = file.type.toLowerCase();
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!ALLOWED_IMAGE_TYPES.includes(mime) || ext === "svg" || mime === "image/svg+xml") {
      return "Only JPG, PNG, WebP, or GIF images are allowed.";
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return "Image must not exceed 5 MB.";
    }
    return null;
  }

  function handlePrimaryFile(file: File | null) {
    setFieldErrors((p) => {
      const n = { ...p };
      delete n.image;
      return n;
    });
    if (!file) {
      setImageFile(null);
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
      setImagePreviewUrl(null);
      return;
    }
    const errMsg = isValidRaster(file);
    if (errMsg) {
      setImageFile(null);
      setFieldErrors((p) => ({ ...p, image: [errMsg] }));
      return;
    }
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setRemoveExistingImage(false);
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  }

  function handleGalleryFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setFieldErrors((p) => {
      const n = { ...p };
      delete n.gallery_files;
      return n;
    });
    const accepted: File[] = [];
    for (const file of Array.from(fileList)) {
      const errMsg = isValidRaster(file);
      if (errMsg) {
        setFieldErrors((p) => ({ ...p, gallery_files: [errMsg] }));
        return;
      }
      accepted.push(file);
    }
    setNewGalleryFiles((prev) => [...prev, ...accepted]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const errs: Record<string, string[]> = {};
    if (!title.trim()) errs.title = ["Title is required."];
    const pNum = price.trim() === "" ? null : Number(price);
    const dNum = discountPrice.trim() === "" ? null : Number(discountPrice);
    if (pNum !== null && (Number.isNaN(pNum) || pNum < 0)) {
      errs.price = ["Price must be a valid non-negative number."];
    }
    if (dNum !== null) {
      if (Number.isNaN(dNum) || dNum < 0) {
        errs.discount_price = ["Discount price must be a valid non-negative number."];
      } else if (pNum === null) {
        errs.discount_price = ["Regular price is required when setting a discount price."];
      } else if (dNum >= pNum) {
        errs.discount_price = ["Discount price must be lower than regular price."];
      }
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError(Object.values(errs).flat()[0]);
      return;
    }

    setSaving(true);
    setFieldErrors({});
    try {
      const fd = new FormData();
      if (mode === "edit") fd.append("_method", "PUT");
      fd.append("title", title.trim());
      fd.append("description", description);
      fd.append("icon", icon.trim());
      fd.append("price", price.trim());
      fd.append("discount_price", discountPrice.trim());
      fd.append("features", features);
      fd.append("status", status);
      fd.append("keep_gallery", JSON.stringify(keptGallery));
      if (removeExistingImage) fd.append("remove_image", "1");
      if (imageFile) fd.append("image", imageFile);
      newGalleryFiles.forEach((gf) => fd.append("gallery_files[]", gf));

      const target = mode === "edit" && recordId ? `/admin/products/${recordId}` : "/admin/products";
      await apiFetch(target, { method: "POST", body: fd, authRole: "admin" });
      router.push("/admin/products");
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setFieldErrors(err.errors);
        setError(Object.values(err.errors).flat()[0] || err.message);
      } else {
        setError(err instanceof Error ? err.message : "Save failed.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="products">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="shopping-bag" className="me-2" />
          {mode === "edit" ? `Edit Product #${recordId}` : "Create Product"}
        </h1>
        <Link href="/admin/products" className="btn btn-secondary">
          Back
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-11 mx-auto">
          <div className="tile">
            <h3 className="tile-title mb-3">{mode === "edit" ? "Update Product" : "New Product"}</h3>
            {loading ? (
              <div className="p-4 text-center text-muted">Loading...</div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label htmlFor="product_title" className="form-label fw-semibold">
                      Title <span className="text-danger">*</span>
                    </label>
                    <input
                      id="product_title"
                      type="text"
                      className={`form-control ${fieldErrors.title ? "is-invalid" : ""}`}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                    {fieldErrors.title?.[0] && <div className="invalid-feedback">{fieldErrors.title[0]}</div>}
                  </div>

                  <div className="col-md-3">
                    <label htmlFor="product_price" className="form-label fw-semibold">
                      Price (BDT)
                    </label>
                    <input
                      id="product_price"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Optional"
                      className={`form-control ${fieldErrors.price ? "is-invalid" : ""}`}
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                    />
                    {fieldErrors.price?.[0] && <div className="invalid-feedback">{fieldErrors.price[0]}</div>}
                  </div>

                  <div className="col-md-3">
                    <label htmlFor="product_discount_price" className="form-label fw-semibold">
                      Discount Price (BDT)
                    </label>
                    <input
                      id="product_discount_price"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Optional"
                      className={`form-control ${fieldErrors.discount_price ? "is-invalid" : ""}`}
                      value={discountPrice}
                      onChange={(e) => setDiscountPrice(e.target.value)}
                    />
                    {fieldErrors.discount_price?.[0] && (
                      <div className="invalid-feedback">{fieldErrors.discount_price[0]}</div>
                    )}
                  </div>

                  <div className="col-md-6">
                    <label htmlFor="product_icon" className="form-label fw-semibold">
                      Icon Class
                    </label>
                    <input
                      id="product_icon"
                      type="text"
                      className="form-control"
                      placeholder="e.g. ph ph-package"
                      value={icon}
                      onChange={(e) => setIcon(e.target.value)}
                    />
                  </div>

                  <div className="col-md-6">
                    <label htmlFor="product_status" className="form-label fw-semibold">
                      Status
                    </label>
                    <select
                      id="product_status"
                      className="form-select"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      <option value="1">Active (1)</option>
                      <option value="0">Inactive (0)</option>
                    </select>
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold">Description</label>
                    <RichTextEditor
                      id="product-description"
                      value={description}
                      onChange={setDescription}
                      placeholder="Write product description..."
                    />
                  </div>

                  <div className="col-12">
                    <label htmlFor="product_features" className="form-label fw-semibold">
                      Features (one per line or rich summary)
                    </label>
                    <textarea
                      id="product_features"
                      rows={4}
                      className="form-control"
                      placeholder={"Feature 1\nFeature 2\nFeature 3"}
                      value={features}
                      onChange={(e) => setFeatures(e.target.value)}
                    />
                  </div>

                  {/* Primary Image */}
                  <div className="col-md-6">
                    <label htmlFor="product_image" className="form-label fw-semibold">
                      Product Image
                    </label>
                    <input
                      id="product_image"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.gif,image/*"
                      className={`form-control ${fieldErrors.image ? "is-invalid" : ""}`}
                      onChange={(e) => handlePrimaryFile(e.target.files?.[0] || null)}
                    />
                    <div className="form-text">Accepted: JPG, PNG, WebP, GIF (max 5 MB).</div>
                    {fieldErrors.image?.[0] && <div className="text-danger small mt-1">{fieldErrors.image[0]}</div>}

                    {(imagePreviewUrl || (existingImage && !removeExistingImage)) && (
                      <div className="mt-2 d-flex align-items-center gap-3">
                        <img
                          src={imagePreviewUrl || assetUrl(existingImage)}
                          alt="Product"
                          style={{ maxHeight: 100, borderRadius: 8, border: "1px solid #dee2e6" }}
                        />
                        {existingImage && !imageFile && !removeExistingImage && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => setRemoveExistingImage(true)}
                          >
                            Remove Image
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Gallery Images */}
                  <div className="col-md-6">
                    <label htmlFor="product_gallery" className="form-label fw-semibold">
                      Product Gallery Images
                    </label>
                    <input
                      id="product_gallery"
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png,.webp,.gif,image/*"
                      className="form-control"
                      onChange={(e) => handleGalleryFiles(e.target.files)}
                    />
                    <div className="form-text">Select one or more additional product photos (max 5 MB each).</div>
                    {fieldErrors.gallery_files?.[0] && (
                      <div className="text-danger small mt-1">{fieldErrors.gallery_files[0]}</div>
                    )}

                    {(keptGallery.length > 0 || newGalleryFiles.length > 0) && (
                      <div className="d-flex flex-wrap gap-2 mt-2">
                        {keptGallery.map((gp) => (
                          <div key={gp} className="position-relative border rounded p-1 bg-light">
                            <img src={assetUrl(gp)} alt="Gallery" style={{ height: 64, borderRadius: 4 }} />
                            <button
                              type="button"
                              className="btn btn-danger btn-sm position-absolute top-0 end-0 py-0 px-1"
                              style={{ fontSize: "10px" }}
                              onClick={() => setKeptGallery((prev) => prev.filter((x) => x !== gp))}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        {newGalleryFiles.map((f, i) => (
                          <div key={`${f.name}-${i}`} className="badge bg-info text-dark d-inline-flex align-items-center gap-1 p-2">
                            <span>{f.name}</span>
                            <button
                              type="button"
                              className="btn-close btn-close-white"
                              style={{ fontSize: "8px" }}
                              onClick={() => setNewGalleryFiles((prev) => prev.filter((_, idx) => idx !== i))}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 d-flex gap-2">
                  <button type="submit" disabled={saving} className="btn btn-primary">
                    {saving ? "Saving..." : mode === "edit" ? "Update Product" : "Create Product"}
                  </button>
                  <Link href="/admin/products" className="btn btn-secondary">
                    Cancel
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
