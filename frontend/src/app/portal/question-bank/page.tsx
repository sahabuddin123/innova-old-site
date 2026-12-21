"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePortalAuth } from "@/components/PortalShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface EnrolledCourseStat {
  id: number;
  name?: string;
  mcq_count?: number;
  sq_count?: number;
}

interface QuestionRow {
  id: number;
  course_id: number;
  type: "mcq" | "sq";
  question: string;
  question_bn?: string | null;
  option_a?: string | null;
  option_b?: string | null;
  option_c?: string | null;
  option_d?: string | null;
  option_a_bn?: string | null;
  option_b_bn?: string | null;
  option_c_bn?: string | null;
  option_d_bn?: string | null;
  correct_option?: "A" | "B" | "C" | "D" | null;
  answer_text?: string | null;
  answer_text_bn?: string | null;
  marks?: number;
  difficulty?: "easy" | "medium" | "hard" | null;
  category?: string | null;
}

interface QuestionBankPayload {
  enrolled_courses?: EnrolledCourseStat[];
  questions?: QuestionRow[];
  categories?: string[];
  difficulties?: string[];
  counts?: { total: number; mcq: number; sq: number };
}

export default function StudentQuestionBankPage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [data, setData] = useState<QuestionBankPayload>({});
  const [selectedCourse, setSelectedCourse] = useState<string>("all");
  const [activeType, setActiveType] = useState<"mcq" | "sq">("mcq");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, "A" | "B" | "C" | "D">>({});
  const [showAllMcqAnswers, setShowAllMcqAnswers] = useState(false);
  const [openSqIds, setOpenSqIds] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (typeof window !== "undefined") {
      const cid = new URLSearchParams(window.location.search).get("course_id");
      if (cid) setSelectedCourse(cid);
    }
  }, []);

  useEffect(() => {
    if (!authData.student) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const qs = selectedCourse !== "all" ? `?course_id=${encodeURIComponent(selectedCourse)}` : "";
    apiFetch<QuestionBankPayload>(`/user/question-bank${qs}`, { authRole: "user" })
      .then((res) => res?.data && setData(res.data))
      .catch(() => setData({}))
      .finally(() => setLoading(false));
  }, [authData.student, selectedCourse]);

  if (loading) {
    return (
      <div className="portal-card p-24 text-center text-muted">
        {locale === "en" ? "Loading question bank..." : "প্রশ্নব্যাংক লোড হচ্ছে..."}
      </div>
    );
  }

  if (!authData.student) {
    return (
      <div className="alert alert-info">
        {locale === "en"
          ? "Student profile is required to access the Question Bank."
          : "প্রশ্নব্যাংক ব্যবহারের জন্য শিক্ষার্থীর প্রোফাইল যুক্ত থাকা প্রয়োজন।"}
      </div>
    );
  }

  const enrolledCourses = Array.isArray(data.enrolled_courses) ? data.enrolled_courses : [];
  const allQuestions = Array.isArray(data.questions) ? data.questions : [];
  const qLower = search.trim().toLowerCase();

  const filteredQuestions = allQuestions.filter((q) => {
    if (q.type !== activeType) return false;
    if (difficultyFilter && (q.difficulty || "medium") !== difficultyFilter) return false;
    if (categoryFilter && (q.category || "") !== categoryFilter) return false;
    if (!qLower) return true;
    return (
      q.question.toLowerCase().includes(qLower) ||
      (q.question_bn || "").toLowerCase().includes(qLower) ||
      (q.category || "").toLowerCase().includes(qLower) ||
      (q.answer_text || "").toLowerCase().includes(qLower) ||
      (q.answer_text_bn || "").toLowerCase().includes(qLower)
    );
  });
  const availableCategories = Array.isArray(data.categories) ? data.categories : [];

  const mcqQuestions = allQuestions.filter((q) => q.type === "mcq");
  const sqQuestions = allQuestions.filter((q) => q.type === "sq");

  const answeredCount = mcqQuestions.filter((q) => Boolean(selectedAnswers[q.id])).length;
  const correctCount = mcqQuestions.filter(
    (q) => selectedAnswers[q.id] && selectedAnswers[q.id] === q.correct_option
  ).length;

  return (
    <div className="d-flex flex-column gap-20">
      {/* Header & Enrolled Course Filter */}
      <div className="portal-card-lavender p-24">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-12 mb-16">
          <div>
            <h5 className="fw-bold mb-2">
              {locale === "en" ? "Course-Wise Question Bank (MCQ & SQ)" : "কোর্স ভিত্তিক প্রশ্নব্যাংক (MCQ ও SQ)"}
            </h5>
            <small className="text-muted">
              {locale === "en"
                ? "Questions are unlocked automatically for every course you are enrolled in."
                : "আপনি যে যে কোর্সে এনরোল করেছেন, শুধু সেই কোর্সগুলোর MCQ ও সংক্ষিপ্ত প্রশ্ন এখানে দেখতে পাবেন।"}
            </small>
          </div>
          <Link href="/portal/courses" className="btn btn-sm rounded-pill px-16 fw-semibold portal-btn-light">
            <FaIcon name="plus-circle" className="me-1" />
            {locale === "en" ? "Enroll Another Course" : "নতুন কোর্সে এনরোল"}
          </Link>
        </div>

        {/* Enrolled Courses Pills */}
        <div className="d-flex flex-nowrap flex-md-wrap gap-8 qb-course-scroll" data-testid="qb-course-tabs">
          <button
            type="button"
            onClick={() => setSelectedCourse("all")}
            className={`btn btn-sm rounded-pill px-14 fw-semibold ${
              selectedCourse === "all" ? "portal-btn-primary" : "portal-btn-light"
            }`}
          >
            {locale === "en" ? "All Enrolled" : "সকল এনরোলকৃত কোর্স"} ({enrolledCourses.length})
          </button>
          {enrolledCourses.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCourse(String(c.id))}
              className={`btn btn-sm rounded-pill px-14 fw-semibold ${
                selectedCourse === String(c.id) ? "portal-btn-primary" : "portal-btn-light"
              }`}
            >
              {c.name} ({c.mcq_count ?? 0} MCQ · {c.sq_count ?? 0} SQ)
            </button>
          ))}
        </div>
      </div>

      {/* Controls: MCQ / SQ Tabs + Search + Score */}
      <div className="portal-card p-20">
        <div className="row gy-3 align-items-center">
          <div className="col-md-5 d-flex gap-8">
            <button
              type="button"
              onClick={() => setActiveType("mcq")}
              data-testid="tab-mcq"
              className={`btn btn-sm rounded-pill px-12 px-md-16 fw-semibold flex-fill flex-md-grow-0 ${
                activeType === "mcq" ? "portal-btn-primary" : "portal-btn-light"
              }`}
            >
              MCQ ({mcqQuestions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveType("sq")}
              data-testid="tab-sq"
              className={`btn btn-sm rounded-pill px-12 px-md-16 fw-semibold flex-fill flex-md-grow-0 ${
                activeType === "sq" ? "portal-btn-primary" : "portal-btn-light"
              }`}
            >
              SQ / Short Questions ({sqQuestions.length})
            </button>
          </div>

          <div className="col-md-4 d-flex gap-6 flex-wrap">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale === "en" ? "Search questions..." : "প্রশ্ন খুঁজুন..."}
              className="form-control form-control-sm rounded-pill px-14 flex-grow-1"
              style={{ minWidth: 130 }}
            />
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              data-testid="qb-difficulty-filter"
              className="form-select form-select-sm rounded-pill"
              style={{ width: 115 }}
            >
              <option value="">{locale === "en" ? "Difficulty" : "মান"}</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
            {availableCategories.length > 0 && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                data-testid="qb-category-filter"
                className="form-select form-select-sm rounded-pill"
                style={{ width: 135 }}
              >
                <option value="">{locale === "en" ? "Category" : "টপিক"}</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            )}
          </div>

          <div className="col-md-3 text-md-end">
            {activeType === "mcq" ? (
              <div className="d-flex justify-content-between justify-content-md-end align-items-center gap-8 flex-wrap">
                <span className="badge bg-success rounded-pill px-12 py-6">
                  {locale === "en" ? "Score" : "স্কোর"}: {correctCount}/{answeredCount}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllMcqAnswers((v) => !v)}
                  className="btn btn-sm rounded-pill px-12 fw-semibold portal-btn-light"
                >
                  {showAllMcqAnswers
                    ? locale === "en" ? "Hide Answers" : "উত্তর লুকান"
                    : locale === "en" ? "Show Answers" : "উত্তর দেখুন"}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const anyClosed = filteredQuestions.some((q) => !openSqIds[q.id]);
                  const next: Record<number, boolean> = {};
                  filteredQuestions.forEach((q) => {
                    next[q.id] = anyClosed;
                  });
                  setOpenSqIds(next);
                }}
                className="btn btn-sm rounded-pill px-14 fw-semibold portal-btn-light"
              >
                {locale === "en" ? "Toggle All Answers" : "সব উত্তর দেখুন / লুকান"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Question List */}
      {filteredQuestions.length === 0 ? (
        <div className="portal-card p-32 text-center">
          <FaIcon name="book-open" className="fs-1 text-muted mb-12 d-block" size={28} />
          <h6 className="fw-bold mb-6">
            {locale === "en" ? "No Questions Added Yet" : "এই কোর্সে এখনো কোনো প্রশ্ন যুক্ত করা হয়নি"}
          </h6>
          <p className="text-muted small mb-0">
            {locale === "en"
              ? "Questions for your enrolled courses will appear here as soon as they are uploaded."
              : "আপনার এনরোলকৃত কোর্সের MCQ ও SQ প্রশ্ন যুক্ত করা হলে এখানে স্বয়ংক্রিয়ভাবে দেখাবে।"}
          </p>
        </div>
      ) : (
        <div className="d-flex flex-column gap-16">
          {filteredQuestions.map((q, idx) => {
            const courseName = enrolledCourses.find((c) => c.id === q.course_id)?.name || `Course #${q.course_id}`;
            const displayQuestion = locale === "bn" && q.question_bn ? q.question_bn : q.question;
            const displayAnswerText = locale === "bn" && q.answer_text_bn ? q.answer_text_bn : q.answer_text;

            if (q.type === "mcq") {
              const picked = selectedAnswers[q.id];
              const opts: Array<{ key: "A" | "B" | "C" | "D"; text?: string | null }> = [
                { key: "A", text: locale === "bn" && q.option_a_bn ? q.option_a_bn : q.option_a },
                { key: "B", text: locale === "bn" && q.option_b_bn ? q.option_b_bn : q.option_b },
                { key: "C", text: locale === "bn" && q.option_c_bn ? q.option_c_bn : q.option_c },
                { key: "D", text: locale === "bn" && q.option_d_bn ? q.option_d_bn : q.option_d },
              ];
              return (
                <div key={q.id} className="portal-card p-20">
                  <div className="d-flex justify-content-between align-items-center gap-8 mb-10">
                    <span
                      className="badge rounded-pill px-12 py-4 text-truncate"
                      style={{ background: "#e2dfff", color: "#3730a3", maxWidth: "76%" }}
                    >
                      {courseName} · MCQ #{idx + 1}
                    </span>
                    <small className="text-muted flex-shrink-0">
                      {q.marks || 1} {locale === "en" ? "Mark" : "নম্বর"}
                    </small>
                  </div>
                  <h6 className="fw-bold mb-14" style={{ lineHeight: 1.5 }}>{displayQuestion}</h6>
                  <div className="row gy-2">
                    {opts
                      .filter((o) => o.text)
                      .map((o) => {
                        const isPicked = picked === o.key;
                        const isCorrect = q.correct_option === o.key;
                        const reveal = Boolean(picked) || showAllMcqAnswers;
                        let btnCls = "portal-btn-light";
                        if (reveal && isCorrect) btnCls = "btn-success text-white";
                        else if (isPicked && !isCorrect) btnCls = "btn-danger text-white";

                        return (
                          <div key={o.key} className="col-md-6">
                            <button
                              type="button"
                              onClick={() => setSelectedAnswers((prev) => ({ ...prev, [q.id]: o.key }))}
                              className={`btn btn-sm w-100 d-flex align-items-start gap-10 text-start rounded-14 px-14 py-10 fw-medium ${btnCls}`}
                              style={{ minHeight: 46, whiteSpace: "normal", lineHeight: 1.45 }}
                            >
                              <span
                                className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                                style={{
                                  width: 24,
                                  height: 24,
                                  fontSize: 12,
                                  background: reveal && (isCorrect || isPicked) ? "rgba(255,255,255,0.25)" : "rgba(67,56,202,0.12)",
                                }}
                              >
                                {o.key}
                              </span>
                              <span className="flex-grow-1">{o.text}</span>
                            </button>
                          </div>
                        );
                      })}
                  </div>
                </div>
              );
            }

            const isOpen = Boolean(openSqIds[q.id]);
            return (
              <div key={q.id} className="portal-card p-20">
                <div className="d-flex justify-content-between align-items-center mb-8">
                  <span className="badge rounded-pill px-12 py-4" style={{ background: "#e2dfff", color: "#3730a3" }}>
                    {courseName} · SQ #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenSqIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                    className="btn btn-sm rounded-pill px-12 fw-semibold portal-btn-light"
                  >
                    {isOpen
                      ? locale === "en" ? "Hide Answer" : "উত্তর লুকান"
                      : locale === "en" ? "Show Answer" : "উত্তর দেখুন"}
                  </button>
                </div>
                <h6 className="fw-bold mb-0">{displayQuestion}</h6>
                {isOpen && (
                  <div className="portal-card-soft p-14 mt-12">
                    <strong className="d-block small mb-4 portal-accent-text">
                      {locale === "en" ? "Model Answer:" : "নমুনা উত্তর:"}
                    </strong>
                    <p className="mb-0 small whitespace-pre-line">{displayAnswerText || "N/A"}</p>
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
