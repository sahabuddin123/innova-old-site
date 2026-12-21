"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePortalAuth } from "@/components/PortalShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { API_BASE_URL, apiFetch, getToken } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface CourseItem {
  id: number;
  name?: string;
  class_count?: number;
}

interface TrainingClassItem {
  id: number;
  course_id: number;
  class_number: number;
  module_name: string;
  module_name_en?: string | null;
  title: string;
  title_en?: string | null;
  class_type?: string | null;
  class_date?: string | null;
  learning_outcomes?: string | null;
  theory_topics?: string | null;
  practical_tasks?: string | null;
  oral_questions?: string | null;
  checklist?: string | null;
  drive_file_url?: string | null;
  has_file?: boolean;
  file_name?: string | null;
  file_size?: number | null;
  is_completed: boolean;
  completed_date?: string | null;
  remarks?: string | null;
}

interface TrainingPayload {
  enrolled_courses: CourseItem[];
  selected_course_id: number;
  selected_batch_id: number;
  selected_batch?: { id: number; batchnum?: string } | null;
  classes: TrainingClassItem[];
  summary: {
    total: number;
    completed: number;
    remaining: number;
    pct: number;
  };
}

export default function TrainingMaterialsPage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [data, setData] = useState<TrainingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [courseId, setCourseId] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<"all" | "completed" | "pending">("all");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  async function downloadMaterialFile(cls: TrainingClassItem) {
    setDownloadingId(cls.id);
    try {
      const token = getToken("user");
      const res = await fetch(`${API_BASE_URL}/user/training-materials/${cls.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = cls.file_name || `material-${cls.id}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      // handled silently
    } finally {
      setDownloadingId(null);
    }
  }

  const loadMaterials = useCallback(
    (targetCourseId?: number) => {
      if (!authData.student) {
        setLoading(false);
        return;
      }
      setLoading(true);
      const qs = targetCourseId ? `?course_id=${targetCourseId}` : "";
      apiFetch<TrainingPayload>(`/user/training-materials${qs}`, { authRole: "user" })
        .then((res) => {
          setData(res.data);
          if (res.data?.selected_course_id) {
            setCourseId(res.data.selected_course_id);
          }
          if (res.data?.classes?.length && expandedId === null) {
            setExpandedId(res.data.classes[0].id);
          }
        })
        .catch(() => setData(null))
        .finally(() => setLoading(false));
    },
    [authData.student, expandedId]
  );

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  const filteredClasses = useMemo(() => {
    const list = data?.classes || [];
    const q = search.trim().toLowerCase();
    return list.filter((c) => {
      if (statusFilter === "completed" && !c.is_completed) return false;
      if (statusFilter === "pending" && c.is_completed) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.title_en || "").toLowerCase().includes(q) ||
        c.module_name.toLowerCase().includes(q) ||
        (c.theory_topics || "").toLowerCase().includes(q) ||
        (c.practical_tasks || "").toLowerCase().includes(q) ||
        String(c.class_number).includes(q)
      );
    });
  }, [data?.classes, statusFilter, search]);

  if (loading && !data) {
    return (
      <div className="portal-card p-24 text-center text-muted">
        {locale === "en" ? "Loading training materials..." : "ট্রেনিং ম্যাটেরিয়ালস লোড হচ্ছে..."}
      </div>
    );
  }

  if (!authData.student || !data) {
    return (
      <div className="alert alert-info">
        {locale === "en"
          ? "Student profile is required to view training materials."
          : "ট্রেনিং ম্যাটেরিয়ালস দেখতে শিক্ষার্থীর প্রোফাইল যুক্ত থাকা প্রয়োজন।"}
      </div>
    );
  }

  const summary = data.summary || { total: 0, completed: 0, remaining: 0, pct: 0 };

  return (
    <div className="d-flex flex-column gap-16 gap-md-20">
      {/* Batch Progress Hero */}
      <div className="portal-app-hero p-16 p-md-20" data-testid="training-batch-hero">
        <div className="d-flex justify-content-between align-items-start gap-10 mb-10">
          <div>
            <div className="small opacity-75">
              {locale === "en" ? "Batch-Wise Class Progress" : "ব্যাচভিত্তিক ক্লাস অগ্রগতি"}
            </div>
            <h5 className="fw-bold text-white mb-0">
              {data.selected_batch?.batchnum
                ? `${locale === "en" ? "Batch" : "ব্যাচ"}: ${data.selected_batch.batchnum}`
                : locale === "en" ? "Your Assigned Batch" : "আপনার নির্ধারিত ব্যাচ"}
            </h5>
          </div>
          <span className="badge rounded-pill px-12 py-6 fw-bold" style={{ background: "rgba(255,255,255,0.22)" }}>
            {summary.pct}% {locale === "en" ? "Done" : "সম্পন্ন"}
          </span>
        </div>

        <div className="progress mb-12" style={{ height: 8, background: "rgba(255,255,255,0.2)", borderRadius: 999 }}>
          <div className="progress-bar bg-white" style={{ width: `${summary.pct}%`, borderRadius: 999 }} />
        </div>

        <div
          className="d-grid gap-8 rounded-14 p-10 text-center"
          style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))", background: "rgba(255,255,255,0.14)" }}
        >
          <div>
            <div style={{ fontSize: 10, opacity: 0.85 }}>{locale === "en" ? "Total Classes" : "মোট ক্লাস"}</div>
            <div className="fw-bold" style={{ fontSize: 16 }}>{summary.total}</div>
          </div>
          <div>
            <div style={{ fontSize: 10, opacity: 0.85 }}>{locale === "en" ? "Completed" : "সম্পন্ন"}</div>
            <div className="fw-bold text-warning" style={{ fontSize: 16 }}>{summary.completed}</div>
          </div>
          <div>
            <div style={{ fontSize: 10, opacity: 0.85 }}>{locale === "en" ? "Remaining" : "বাকি আছে"}</div>
            <div className="fw-bold" style={{ fontSize: 16 }}>{summary.remaining}</div>
          </div>
        </div>
      </div>

      {/* Course Selector + Filters */}
      <div className="portal-card p-16 p-md-20 d-flex flex-column gap-12">
        <div className="d-flex flex-nowrap flex-md-wrap gap-8 qb-course-scroll" data-testid="tm-course-tabs">
          {data.enrolled_courses.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCourseId(c.id);
                setExpandedId(null);
                loadMaterials(c.id);
              }}
              className={`btn btn-sm rounded-pill px-14 fw-semibold ${
                courseId === c.id ? "portal-btn-primary" : "portal-btn-light"
              }`}
            >
              {c.name} ({c.class_count ?? 0})
            </button>
          ))}
        </div>

        <div className="row gy-2 align-items-center">
          <div className="col-md-6">
            <div className="d-flex portal-segmented-bar rounded-12 p-1 w-100">
              {(["all", "completed", "pending"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  data-testid={`tm-filter-${f}`}
                  className={`portal-pill-tab flex-fill ${statusFilter === f ? "active" : ""}`}
                >
                  {f === "all"
                    ? `${locale === "en" ? "All" : "সব"} (${summary.total})`
                    : f === "completed"
                      ? `${locale === "en" ? "Done" : "সম্পন্ন"} (${summary.completed})`
                      : `${locale === "en" ? "Pending" : "বাকি"} (${summary.remaining})`}
                </button>
              ))}
            </div>
          </div>
          <div className="col-md-6">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale === "en" ? "Search class, topic, practical..." : "ক্লাস, বিষয় বা প্র্যাকটিক্যাল খুঁজুন..."}
              className="form-control form-control-sm rounded-pill px-16"
              style={{ minHeight: 38 }}
            />
          </div>
        </div>
      </div>

      {/* Class List */}
      {filteredClasses.length === 0 ? (
        <div className="portal-card p-24 text-center text-muted">
          {locale === "en"
            ? "No training classes found for this course yet."
            : "এই কোর্সের জন্য এখনো কোনো ক্লাস মডিউল যুক্ত করা হয়নি।"}
        </div>
      ) : (
        <div className="d-flex flex-column gap-12" data-testid="tm-class-list">
          {filteredClasses.map((cls) => {
            const isOpen = expandedId === cls.id;
            const titleText = locale === "en" && cls.title_en ? cls.title_en : cls.title;
            const moduleText = locale === "en" && cls.module_name_en ? cls.module_name_en : cls.module_name;
            return (
              <div key={cls.id} className="portal-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : cls.id)}
                  className="btn w-100 text-start p-16 d-flex align-items-center justify-content-between gap-10 border-0 bg-transparent"
                  data-testid={`tm-class-toggle-${cls.class_number}`}
                >
                  <div className="d-flex align-items-center gap-12 min-w-0">
                    <span
                      className="rounded-12 d-inline-flex align-items-center justify-content-center fw-bold flex-shrink-0 text-white"
                      style={{
                        width: 44,
                        height: 44,
                        fontSize: 13,
                        background: cls.is_completed
                          ? "linear-gradient(135deg, #059669, #10b981)"
                          : "linear-gradient(135deg, #4338ca, #6366f1)",
                      }}
                    >
                      {String(cls.class_number).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <div className="text-muted text-truncate" style={{ fontSize: 11 }}>
                        {moduleText}
                      </div>
                      <div className="fw-bold" style={{ fontSize: 14, lineHeight: 1.35 }}>
                        {titleText}
                      </div>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-8 flex-shrink-0">
                    <span
                      className={`badge rounded-pill px-10 py-4 ${
                        cls.is_completed ? "bg-success" : "bg-warning text-dark"
                      }`}
                      style={{ fontSize: 11 }}
                    >
                      {cls.is_completed
                        ? locale === "en" ? "Done" : "সম্পন্ন"
                        : locale === "en" ? "Pending" : "বাকি"}
                    </span>
                    <FaIcon name={isOpen ? "caret-up" : "caret-down"} className="text-muted" />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-16 pb-16 pt-8 border-top border-secondary border-opacity-10 d-flex flex-column gap-12">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-8 small text-muted">
                      <span>
                        <FaIcon name="chalkboard-teacher" className="me-1" />
                        {cls.class_type || "তাত্ত্বিক + ব্যবহারিক"}
                        {cls.class_date ? ` · ${cls.class_date}` : ""}
                      </span>
                      {cls.is_completed && cls.completed_date && (
                        <span className="text-success fw-semibold">
                          <FaIcon name="check-circle" className="me-1" />
                          {locale === "en" ? "Completed on" : "সম্পন্নের তারিখ"}: {cls.completed_date}
                        </span>
                      )}
                    </div>

                    {cls.learning_outcomes && (
                      <div className="portal-card-soft p-12">
                        <div className="fw-bold small mb-4 text-primary">
                          <FaIcon name="target" className="me-1" />
                          {locale === "en" ? "What You Will Learn" : "কী কী শিখবেন (Learning Outcomes)"}
                        </div>
                        <div className="small" style={{ whiteSpace: "pre-line", lineHeight: 1.55 }}>
                          {cls.learning_outcomes}
                        </div>
                      </div>
                    )}

                    {cls.theory_topics && (
                      <div className="portal-card-soft p-12">
                        <div className="fw-bold small mb-4 portal-accent-text">
                          <FaIcon name="book-open" className="me-1" />
                          {locale === "en" ? "Theory & Discussion" : "তাত্ত্বিক ও আলোচনার বিষয়"}
                        </div>
                        <div className="small" style={{ whiteSpace: "pre-line", lineHeight: 1.55 }}>
                          {cls.theory_topics}
                        </div>
                      </div>
                    )}

                    {cls.practical_tasks && (
                      <div className="portal-card-soft p-12">
                        <div className="fw-bold small mb-4 text-success">
                          <FaIcon name="desktop" className="me-1" />
                          {locale === "en" ? "Practical Lab Tasks" : "ব্যবহারিক কাজ (Practical)"}
                        </div>
                        <div className="small" style={{ whiteSpace: "pre-line", lineHeight: 1.55 }}>
                          {cls.practical_tasks}
                        </div>
                      </div>
                    )}

                    {cls.oral_questions && (
                      <div className="portal-card-soft p-12">
                        <div className="fw-bold small mb-4 text-danger">
                          <FaIcon name="chat-circle-text" className="me-1" />
                          {locale === "en" ? "Oral / Viva & Short Questions" : "মৌখিক / ভাইভা ও সংক্ষিপ্ত প্রশ্ন"}
                        </div>
                        <div className="small" style={{ whiteSpace: "pre-line", lineHeight: 1.55 }}>
                          {cls.oral_questions}
                        </div>
                      </div>
                    )}

                    {cls.checklist && (
                      <div className="portal-card-soft p-12">
                        <div className="fw-bold small mb-4">
                          <FaIcon name="list-checks" className="me-1" />
                          {locale === "en" ? "Evaluation Checklist" : "মূল্যায়ন চেকলিস্ট"}
                        </div>
                        <div className="small" style={{ whiteSpace: "pre-line", lineHeight: 1.55 }}>
                          {cls.checklist}
                        </div>
                      </div>
                    )}

                    <div className="d-flex flex-wrap gap-8">
                      {cls.has_file && (
                        <button
                          type="button"
                          disabled={downloadingId === cls.id}
                          onClick={() => downloadMaterialFile(cls)}
                          data-testid={`download-material-${cls.id}`}
                          className="btn btn-sm btn-success rounded-12 py-8 px-16 fw-semibold d-inline-flex align-items-center gap-6"
                        >
                          <FaIcon name="download-simple" />
                          <span>
                            {downloadingId === cls.id
                              ? locale === "en" ? "Downloading..." : "ডাউনলোড হচ্ছে..."
                              : `${locale === "en" ? "Download File" : "ফাইল ডাউনলোড"} (${cls.file_name || "Attachment"})`}
                          </span>
                        </button>
                      )}

                      {cls.drive_file_url && (
                        <a
                          href={cls.drive_file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm rounded-12 py-8 px-16 fw-semibold portal-btn-primary d-inline-flex align-items-center justify-content-center gap-6"
                        >
                          <FaIcon name="google-drive-logo" />
                          <span>
                            {locale === "en" ? "Open External Material" : "সম্পূর্ণ লেসন শিট দেখুন"}
                          </span>
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
