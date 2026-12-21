"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface CourseCatgData {
  id: number;
  CourseCategoris: string;
  icon?: string;
  fontawesome?: string;
  isFeature?: number | string | boolean;
  IsActive?: number | string | boolean;
}

export default function CourseCatgEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [name, setName] = useState("");
  const [fontawesome, setFontawesome] = useState("");
  const [isFeature, setIsFeature] = useState("1");
  const [isActive, setIsActive] = useState("1");
  const [currentIcon, setCurrentIcon] = useState("");
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<CourseCatgData>(`/admin/course-categories/${params.id}`, { authRole: "admin" })
      .then((res) => {
        const d = res.data;
        setName(d.CourseCategoris || "");
        setFontawesome(d.fontawesome || "");
        setIsFeature(d.isFeature === true || String(d.isFeature) === "1" ? "1" : "0");
        setIsActive(d.IsActive === true || String(d.IsActive) === "1" ? "1" : "0");
        setCurrentIcon(d.icon || "");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load category."))
      .finally(() => setLoading(false));
  }, [params.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("_method", "PUT");
      fd.append("CourseCategoris", name);
      if (fontawesome) fd.append("fontawesome", fontawesome);
      fd.append("isFeature", isFeature);
      fd.append("IsActive", isActive);
      if (iconFile) fd.append("icon", iconFile);

      await apiFetch(`/admin/course-categories/${params.id}`, { method: "POST", body: fd, authRole: "admin" });
      router.push("/admin/coursecatg");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="course-categories">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="book-open" className="me-2" />Edit Course Category
        </h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-8 mx-auto">
          <div className="tile">
            <h3 className="tile-title">Update Course Category</h3>
            {loading ? (
              <div className="p-4 text-center text-muted">Loading...</div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="tile-body">
                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      Course Categoris <span className="text-danger">*</span>
                    </label>
                    <input type="text" className="form-control" value={name} onChange={(e) => setName(e.target.value)} required />
                  </div>
                  <div className="mb-3 row align-items-center">
                    {currentIcon && (
                      <div className="col-auto">
                        <img
                          src={assetUrl(currentIcon)}
                          alt={name}
                          style={{ width: 64, height: 64, objectFit: "contain", borderRadius: 6 }}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      </div>
                    )}
                    <div className="col">
                      <label className="form-label fw-semibold">Icon</label>
                      <input type="file" accept="image/*" className="form-control" onChange={(e) => setIconFile(e.target.files?.[0] || null)} />
                    </div>
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Fontawesome</label>
                    <input type="text" className="form-control" value={fontawesome} onChange={(e) => setFontawesome(e.target.value)} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Is Feature</label>
                    <select className="form-select" value={isFeature} onChange={(e) => setIsFeature(e.target.value)}>
                      <option value="1">Yes</option>
                      <option value="0">No</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Status</label>
                    <select className="form-select" value={isActive} onChange={(e) => setIsActive(e.target.value)}>
                      <option value="1">Active</option>
                      <option value="0">Deactive</option>
                    </select>
                  </div>
                </div>
                <div className="tile-footer">
                  <button className="btn btn-success me-3" type="submit" disabled={saving}>
                    {saving ? "Updating..." : "Update Course Categoris"}
                  </button>
                  <Link className="btn btn-danger" href="/admin/coursecatg">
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
