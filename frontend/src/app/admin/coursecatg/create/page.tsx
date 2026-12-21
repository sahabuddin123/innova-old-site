"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

export default function CourseCatgCreatePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [fontawesome, setFontawesome] = useState("");
  const [isFeature, setIsFeature] = useState("1");
  const [isActive, setIsActive] = useState("1");
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("CourseCategoris", name);
      if (fontawesome) fd.append("fontawesome", fontawesome);
      fd.append("isFeature", isFeature);
      fd.append("IsActive", isActive);
      if (iconFile) fd.append("icon", iconFile);

      await apiFetch("/admin/course-categories", { method: "POST", body: fd, authRole: "admin" });
      router.push("/admin/coursecatg");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save course category.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="course-categories">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="book-open" className="me-2" />Create Course Category
        </h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-8 mx-auto">
          <div className="tile">
            <h3 className="tile-title">Add New Course Category</h3>
            <form onSubmit={handleSubmit}>
              <div className="tile-body">
                <div className="mb-3">
                  <label className="form-label fw-semibold" htmlFor="CourseCategoris">
                    Course Category Name <span className="text-danger">*</span>
                  </label>
                  <input
                    id="CourseCategoris"
                    type="text"
                    className="form-control"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold" htmlFor="icon">
                    Course Category ICON
                  </label>
                  <input
                    id="icon"
                    type="file"
                    accept="image/*"
                    className="form-control"
                    onChange={(e) => setIconFile(e.target.files?.[0] || null)}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold" htmlFor="fontawesome">
                    Fontawesome Icon
                  </label>
                  <input
                    id="fontawesome"
                    type="text"
                    className="form-control"
                    placeholder="e.g. fas fa-laptop-code"
                    value={fontawesome}
                    onChange={(e) => setFontawesome(e.target.value)}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold" htmlFor="isFeature">
                    Is Feature
                  </label>
                  <select id="isFeature" className="form-select" value={isFeature} onChange={(e) => setIsFeature(e.target.value)}>
                    <option value="1">Yes</option>
                    <option value="0">No</option>
                  </select>
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold" htmlFor="IsActive">
                    Is Active
                  </label>
                  <select id="IsActive" className="form-select" value={isActive} onChange={(e) => setIsActive(e.target.value)}>
                    <option value="1">Active</option>
                    <option value="0">Deactive</option>
                  </select>
                </div>
              </div>
              <div className="tile-footer">
                <button className="btn btn-primary me-3" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Course Category"}
                </button>
                <Link className="btn btn-secondary" href="/admin/coursecatg">
                  Cancel
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
