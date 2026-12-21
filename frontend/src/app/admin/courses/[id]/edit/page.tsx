"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import RichTextEditor from "@/components/admin/RichTextEditor";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface CategoryOption {
  id: number;
  CourseCategoris: string;
}

interface CourseDetail {
  id: number;
  category_id?: number;
  shortTitle?: string;
  name: string;
  coursefee?: string | number;
  courseduration?: string | number;
  lacture?: string;
  totalmoduls?: string;
  totalproject?: string;
  description?: string;
  overview?: string;
  curriculum?: string;
  software?: string;
  trainee?: string;
  jobPlacement?: string;
  jobPosition?: string;
  IsActive?: number | string | boolean;
  featured?: number | string | boolean;
  IsCourse?: number | string | boolean;
  image?: string;
  video?: string;
}

export default function CoursesEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [shortTitle, setShortTitle] = useState("");
  const [name, setName] = useState("");
  const [coursefee, setCoursefee] = useState("");
  const [courseduration, setCourseduration] = useState("");
  const [lacture, setLacture] = useState("");
  const [totalmoduls, setTotalmoduls] = useState("");
  const [totalproject, setTotalproject] = useState("");
  const [description, setDescription] = useState("");
  const [overview, setOverview] = useState("");
  const [curriculum, setCurriculum] = useState("");
  const [software, setSoftware] = useState("");
  const [trainee, setTrainee] = useState("");
  const [jobPlacement, setJobPlacement] = useState("");
  const [jobPosition, setJobPosition] = useState("");
  const [isActive, setIsActive] = useState("1");
  const [featured, setFeatured] = useState("0");
  const [isCourse, setIsCourse] = useState("1");
  const [video, setVideo] = useState("");
  const [currentImage, setCurrentImage] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<CourseDetail>(`/admin/courses/${params.id}`, { authRole: "admin" }),
      apiFetch<CategoryOption[]>("/admin/course-categories?per_page=100", { authRole: "admin" }),
    ])
      .then(([cRes, catRes]) => {
        const c = cRes.data;
        setCategoryId(c.category_id ? String(c.category_id) : "");
        setShortTitle(c.shortTitle || "");
        setName(c.name || "");
        setCoursefee(String(c.coursefee ?? ""));
        setCourseduration(String(c.courseduration ?? ""));
        setLacture(c.lacture || "");
        setTotalmoduls(c.totalmoduls || "");
        setTotalproject(c.totalproject || "");
        setDescription(c.description || "");
        setOverview(c.overview || "");
        setCurriculum(c.curriculum || "");
        setSoftware(c.software || "");
        setTrainee(c.trainee || "");
        setJobPlacement(c.jobPlacement || "");
        setJobPosition(c.jobPosition || "");
        setIsActive(c.IsActive === true || String(c.IsActive) === "1" ? "1" : "0");
        setFeatured(c.featured === true || String(c.featured) === "1" ? "1" : "0");
        setIsCourse(c.IsCourse === true || String(c.IsCourse) === "1" ? "1" : "0");
        setVideo(c.video || "");
        setCurrentImage(c.image || "");
        setCategories(Array.isArray(catRes.data) ? catRes.data : []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load course."))
      .finally(() => setLoading(false));
  }, [params.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("_method", "PUT");
      if (categoryId) fd.append("category_id", categoryId);
      fd.append("shortTitle", shortTitle);
      fd.append("name", name);
      fd.append("coursefee", coursefee);
      if (courseduration) fd.append("courseduration", courseduration);
      fd.append("lacture", lacture);
      fd.append("totalmoduls", totalmoduls);
      fd.append("totalproject", totalproject);
      fd.append("description", description);
      fd.append("overview", overview);
      fd.append("curriculum", curriculum);
      fd.append("software", software);
      fd.append("trainee", trainee);
      fd.append("jobPlacement", jobPlacement);
      fd.append("jobPosition", jobPosition);
      fd.append("IsActive", isActive);
      fd.append("featured", featured);
      fd.append("IsCourse", isCourse);
      fd.append("video", video);
      if (imageFile) fd.append("image", imageFile);

      await apiFetch(`/admin/courses/${params.id}`, { method: "POST", body: fd, authRole: "admin" });
      router.push("/admin/courses");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="courses">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="book-bookmark" className="me-2" />Edit Course
        </h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-8 mx-auto">
          <div className="tile">
            <h3 className="tile-title">Edit Course #{params.id}</h3>
            {loading ? (
              <div className="p-4 text-center text-muted">Loading...</div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="tile-body">
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Course Category</label>
                    <select className="form-select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                      <option value="">-- Select Category --</option>
                      {categories.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.CourseCategoris}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Short Title</label>
                    <input type="text" className="form-control" value={shortTitle} onChange={(e) => setShortTitle(e.target.value)} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      Name <span className="text-danger">*</span>
                    </label>
                    <input type="text" className="form-control" value={name} onChange={(e) => setName(e.target.value)} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      Course Fee <span className="text-danger">*</span>
                    </label>
                    <input type="number" className="form-control" value={coursefee} onChange={(e) => setCoursefee(e.target.value)} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Course Durations</label>
                    <select className="form-select" value={courseduration} onChange={(e) => setCourseduration(e.target.value)}>
                      <option value="">-- Select Course Durations --</option>
                      <option value="1">1 Month</option>
                      <option value="2">2 Months</option>
                      <option value="3">3 Months</option>
                      <option value="4">4 Months</option>
                      <option value="6">6 Months</option>
                      <option value="8">8 Months</option>
                      <option value="12">12 Months</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Total Lecture</label>
                    <input type="text" className="form-control" value={lacture} onChange={(e) => setLacture(e.target.value)} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Total Course Modules</label>
                    <input type="text" className="form-control" value={totalmoduls} onChange={(e) => setTotalmoduls(e.target.value)} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Total Number of Projects</label>
                    <input type="text" className="form-control" value={totalproject} onChange={(e) => setTotalproject(e.target.value)} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Short Description</label>
                    <RichTextEditor id="course-description" value={description} onChange={setDescription} minHeight={160} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Course Overview</label>
                    <RichTextEditor id="course-overview" value={overview} onChange={setOverview} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Course Curriculum</label>
                    <RichTextEditor id="course-curriculum" value={curriculum} onChange={setCurriculum} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Course Software</label>
                    <RichTextEditor id="course-software" value={software} onChange={setSoftware} minHeight={160} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Trainee</label>
                    <RichTextEditor id="course-trainee" value={trainee} onChange={setTrainee} minHeight={160} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Job Placement</label>
                    <RichTextEditor id="course-job-placement" value={jobPlacement} onChange={setJobPlacement} minHeight={160} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Job Position</label>
                    <RichTextEditor id="course-job-position" value={jobPosition} onChange={setJobPosition} minHeight={160} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Status</label>
                    <select className="form-select" value={isActive} onChange={(e) => setIsActive(e.target.value)}>
                      <option value="0">Deactive</option>
                      <option value="1">Active</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Is Featured</label>
                    <select className="form-select" value={featured} onChange={(e) => setFeatured(e.target.value)}>
                      <option value="0">No</option>
                      <option value="1">Yes</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Is Course Page</label>
                    <select className="form-select" value={isCourse} onChange={(e) => setIsCourse(e.target.value)}>
                      <option value="0">No</option>
                      <option value="1">Yes</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Featured Image</label>
                    <input type="file" accept="image/*" className="form-control" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
                    {currentImage && (
                      <img
                        src={assetUrl(currentImage)}
                        alt={name}
                        className="mt-2 rounded"
                        style={{ maxWidth: "180px" }}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = "none";
                        }}
                      />
                    )}
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Course Short Video Link</label>
                    <input type="text" className="form-control" value={video} onChange={(e) => setVideo(e.target.value)} />
                  </div>
                </div>
                <div className="tile-footer">
                  <button className="btn btn-success me-3" type="submit" disabled={saving}>
                    {saving ? "Updating..." : "Update Course"}
                  </button>
                  <Link className="btn btn-secondary" href="/admin/courses">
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
