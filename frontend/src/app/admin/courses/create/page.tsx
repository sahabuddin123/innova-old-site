"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import RichTextEditor from "@/components/admin/RichTextEditor";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface CategoryOption {
  id: number;
  CourseCategoris: string;
}

export default function CoursesCreatePage() {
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
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<CategoryOption[]>("/admin/course-categories?per_page=100", { authRole: "admin" })
      .then((res) => setCategories(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      if (categoryId) fd.append("category_id", categoryId);
      if (shortTitle) fd.append("shortTitle", shortTitle);
      fd.append("name", name);
      fd.append("coursefee", coursefee);
      if (courseduration) fd.append("courseduration", courseduration);
      if (lacture) fd.append("lacture", lacture);
      if (totalmoduls) fd.append("totalmoduls", totalmoduls);
      if (totalproject) fd.append("totalproject", totalproject);
      if (description) fd.append("description", description);
      if (overview) fd.append("overview", overview);
      if (curriculum) fd.append("curriculum", curriculum);
      if (software) fd.append("software", software);
      if (trainee) fd.append("trainee", trainee);
      if (jobPlacement) fd.append("jobPlacement", jobPlacement);
      if (jobPosition) fd.append("jobPosition", jobPosition);
      fd.append("IsActive", isActive);
      fd.append("featured", featured);
      fd.append("IsCourse", isCourse);
      if (video) fd.append("video", video);
      if (imageFile) fd.append("image", imageFile);

      await apiFetch("/admin/courses", { method: "POST", body: fd, authRole: "admin" });
      router.push("/admin/courses");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save course.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="courses">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="book-bookmark" className="me-2" />Create New Course
        </h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-8 mx-auto">
          <div className="tile">
            <h3 className="tile-title">Create Course</h3>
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
                  <label className="form-label fw-semibold">
                    Short Title <span className="text-danger">*</span>
                  </label>
                  <input type="text" className="form-control" value={shortTitle} onChange={(e) => setShortTitle(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Course Name <span className="text-danger">*</span>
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
                  <label className="form-label fw-semibold">
                    Course Durations <span className="text-danger">*</span>
                  </label>
                  <select className="form-select" value={courseduration} onChange={(e) => setCourseduration(e.target.value)} required>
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
                  <label className="form-label fw-semibold">
                    Total Lecture <span className="text-danger">*</span>
                  </label>
                  <input type="text" className="form-control" value={lacture} onChange={(e) => setLacture(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Total Course Modules <span className="text-danger">*</span>
                  </label>
                  <input type="text" className="form-control" value={totalmoduls} onChange={(e) => setTotalmoduls(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Total Number of Projects <span className="text-danger">*</span>
                  </label>
                  <input type="text" className="form-control" value={totalproject} onChange={(e) => setTotalproject(e.target.value)} required />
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
                  <label className="form-label fw-semibold">
                    Status <span className="text-danger">*</span>
                  </label>
                  <select className="form-select" value={isActive} onChange={(e) => setIsActive(e.target.value)} required>
                    <option value="">--Select--</option>
                    <option value="0">Deactive</option>
                    <option value="1">Active</option>
                  </select>
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Is Featured <span className="text-danger">*</span>
                  </label>
                  <select className="form-select" value={featured} onChange={(e) => setFeatured(e.target.value)} required>
                    <option value="">--Select--</option>
                    <option value="0">No</option>
                    <option value="1">Yes</option>
                  </select>
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Is Course Page <span className="text-danger">*</span>
                  </label>
                  <select className="form-select" value={isCourse} onChange={(e) => setIsCourse(e.target.value)} required>
                    <option value="">--Select--</option>
                    <option value="0">No</option>
                    <option value="1">Yes</option>
                  </select>
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Featured Image</label>
                  <input type="file" accept="image/*" className="form-control" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Course Short Video Link</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="https://www.youtube.com/watch?v=42SPCQ_FcmE"
                    value={video}
                    onChange={(e) => setVideo(e.target.value)}
                  />
                </div>
              </div>
              <div className="tile-footer">
                <button className="btn btn-primary me-3" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Course"}
                </button>
                <Link className="btn btn-secondary" href="/admin/courses">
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
