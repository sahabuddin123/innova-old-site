"use client";

import { useCallback, useEffect, useState } from "react";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface QuestionRow {
  id: number;
  course_id: number;
  course_name?: string;
  type: "mcq" | "sq";
  question: string;
  question_bn?: string | null;
  option_a?: string | null;
  option_b?: string | null;
  option_c?: string | null;
  option_d?: string | null;
  correct_option?: "A" | "B" | "C" | "D" | null;
  answer_text?: string | null;
  marks?: number;
  difficulty?: "easy" | "medium" | "hard" | null;
  category?: string | null;
  is_active: number;
}

function QuestionBankAdminInner() {
  const [courses, setCourses] = useState<Array<{ id: number; name: string }>>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [rows, setRows] = useState<QuestionRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });
  const [page, setPage] = useState(1);
  const [courseFilter, setCourseFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    course_id: "",
    type: "mcq" as "mcq" | "sq",
    question: "",
    question_bn: "",
    option_a: "",
    option_b: "",
    option_c: "",
    option_d: "",
    correct_option: "A" as "A" | "B" | "C" | "D",
    answer_text: "",
    marks: "1",
    difficulty: "medium" as "easy" | "medium" | "hard",
    category: "",
    is_active: true,
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<QuestionRow | null>(null);

  const loadQuestions = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ per_page: "25", page: String(page) });
    if (courseFilter) params.set("course_id", courseFilter);
    if (typeFilter) params.set("type", typeFilter);
    if (difficultyFilter) params.set("difficulty", difficultyFilter);
    if (categoryFilter) params.set("category", categoryFilter);
    if (search.trim()) params.set("search", search.trim());
    apiFetch<QuestionRow[]>(`/admin/question-bank?${params.toString()}`, { authRole: "admin" })
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
        const m = (res.meta as Record<string, unknown> | undefined) || {};
        setMeta({
          current_page: Number(m.current_page ?? 1),
          last_page: Number(m.last_page ?? 1),
          per_page: Number(m.per_page ?? 25),
          total: Number(m.total ?? 0),
        });
        if (Array.isArray(m.categories)) setCategories(m.categories as string[]);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load questions."))
      .finally(() => setLoading(false));
  }, [page, courseFilter, typeFilter, difficultyFilter, categoryFilter, search]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  useEffect(() => {
    apiFetch<Array<{ id: number; name: string }>>("/admin/courses?per_page=100", { authRole: "admin" })
      .then((r) => setCourses(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const payload = {
        ...form,
        course_id: Number(form.course_id),
        marks: Number(form.marks || 1),
        category: form.category.trim() || null,
      };
      if (editingId) {
        await apiFetch(`/admin/question-bank/${editingId}`, { method: "PUT", authRole: "admin", body: payload });
        setMsg("Question updated.");
      } else {
        await apiFetch("/admin/question-bank", { method: "POST", authRole: "admin", body: payload });
        setMsg("Question added.");
      }
      setEditingId(null);
      setForm({ ...form, question: "", question_bn: "", option_a: "", option_b: "", option_c: "", option_d: "", answer_text: "" });
      loadQuestions();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save question.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/admin/question-bank/${deleteTarget.id}`, { method: "DELETE", authRole: "admin" });
      setMsg("Question deleted.");
      setDeleteTarget(null);
      loadQuestions();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to delete question.");
    }
  }

  function startEdit(q: QuestionRow) {
    setEditingId(q.id);
    setForm({
      course_id: String(q.course_id),
      type: q.type,
      question: q.question || "",
      question_bn: q.question_bn || "",
      option_a: q.option_a || "",
      option_b: q.option_b || "",
      option_c: q.option_c || "",
      option_d: q.option_d || "",
      correct_option: q.correct_option || "A",
      answer_text: q.answer_text || "",
      marks: String(q.marks || 1),
      difficulty: (q.difficulty || "medium") as "easy" | "medium" | "hard",
      category: q.category || "",
      is_active: Boolean(q.is_active),
    });
  }

  return (
    <>
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="exam" className="me-2" />Question Bank CMS ({meta.total})
        </h1>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      <div className="row g-4">
        <div className="col-lg-4">
          <Can anyOf={editingId ? ["question-edit"] : ["question-create"]}>
            <div className="card shadow-sm">
              <div className="card-header fw-bold">{editingId ? `Edit Question #${editingId}` : "Add New Question"}</div>
              <div className="card-body">
                <form onSubmit={handleSave} className="d-flex flex-column gap-2 small">
                  <div>
                    <label className="form-label fw-semibold">Course *</label>
                    <select required value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })} className="form-select form-select-sm">
                      <option value="">-- Select Course --</option>
                      {courses.map((c) => <option key={c.id} value={c.id}>#{c.id} {c.name}</option>)}
                    </select>
                  </div>
                  <div className="row g-2">
                    <div className="col-4">
                      <label className="form-label fw-semibold">Type *</label>
                      <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as "mcq" | "sq" })} className="form-select form-select-sm">
                        <option value="mcq">MCQ</option>
                        <option value="sq">SQ</option>
                      </select>
                    </div>
                    <div className="col-4">
                      <label className="form-label fw-semibold">Difficulty</label>
                      <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as "easy" | "medium" | "hard" })} className="form-select form-select-sm">
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                    </div>
                    <div className="col-4">
                      <label className="form-label fw-semibold">Marks</label>
                      <input type="number" min={1} value={form.marks} onChange={(e) => setForm({ ...form, marks: e.target.value })} className="form-control form-control-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Category / Topic</label>
                    <input type="text" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. MS Word, Networking, Hardware" className="form-control form-control-sm" />
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Question (English) *</label>
                    <textarea rows={2} required value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} className="form-control form-control-sm" />
                  </div>
                  <div>
                    <label className="form-label fw-semibold">Question (Bangla)</label>
                    <textarea rows={2} value={form.question_bn} onChange={(e) => setForm({ ...form, question_bn: e.target.value })} className="form-control form-control-sm" />
                  </div>
                  {form.type === "mcq" ? (
                    <>
                      <div className="row g-2">
                        <div className="col-6"><input type="text" required placeholder="Option A *" value={form.option_a} onChange={(e) => setForm({ ...form, option_a: e.target.value })} className="form-control form-control-sm" /></div>
                        <div className="col-6"><input type="text" required placeholder="Option B *" value={form.option_b} onChange={(e) => setForm({ ...form, option_b: e.target.value })} className="form-control form-control-sm" /></div>
                        <div className="col-6"><input type="text" placeholder="Option C" value={form.option_c} onChange={(e) => setForm({ ...form, option_c: e.target.value })} className="form-control form-control-sm" /></div>
                        <div className="col-6"><input type="text" placeholder="Option D" value={form.option_d} onChange={(e) => setForm({ ...form, option_d: e.target.value })} className="form-control form-control-sm" /></div>
                      </div>
                      <div>
                        <label className="form-label fw-semibold">Correct Answer *</label>
                        <select value={form.correct_option} onChange={(e) => setForm({ ...form, correct_option: e.target.value as "A" | "B" | "C" | "D" })} className="form-select form-select-sm">
                          <option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option>
                        </select>
                      </div>
                    </>
                  ) : (
                    <div>
                      <label className="form-label fw-semibold">Model Answer *</label>
                      <textarea rows={3} required value={form.answer_text} onChange={(e) => setForm({ ...form, answer_text: e.target.value })} className="form-control form-control-sm" />
                    </div>
                  )}
                  <div className="d-flex gap-2 mt-1">
                    <button type="submit" disabled={saving} className="btn btn-sm btn-primary flex-fill">
                      {saving ? "Saving..." : editingId ? "Update Question" : "Add Question"}
                    </button>
                    {editingId && (
                      <button type="button" className="btn btn-sm btn-secondary" onClick={() => setEditingId(null)}>Cancel</button>
                    )}
                  </div>
                </form>
              </div>
            </div>
          </Can>
        </div>

        <div className="col-lg-8">
          <div className="card shadow-sm">
            <div className="card-header d-flex flex-wrap gap-2 justify-content-between align-items-center">
              <span className="fw-bold">Questions List</span>
              <div className="d-flex flex-wrap gap-2">
                <select value={courseFilter} onChange={(e) => { setCourseFilter(e.target.value); setPage(1); }} className="form-select form-select-sm" style={{ width: 150 }}>
                  <option value="">All Courses</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="form-select form-select-sm" style={{ width: 95 }}>
                  <option value="">All Types</option>
                  <option value="mcq">MCQ</option>
                  <option value="sq">SQ</option>
                </select>
                <select value={difficultyFilter} onChange={(e) => { setDifficultyFilter(e.target.value); setPage(1); }} className="form-select form-select-sm" style={{ width: 115 }}>
                  <option value="">Difficulty</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
                {categories.length > 0 && (
                  <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }} className="form-select form-select-sm" style={{ width: 130 }}>
                    <option value="">All Categories</option>
                    {categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                )}
                <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search..." className="form-control form-control-sm" style={{ width: 150 }} />
              </div>
            </div>
            <div className="table-responsive">
              <table className="table table-bordered table-hover align-middle small mb-0">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Question</th>
                    <th>Course &amp; Meta</th>
                    <th className="text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={4} className="text-center py-4 text-muted">Loading...</td></tr>
                  ) : rows.length === 0 ? (
                    <tr><td colSpan={4} className="text-center py-4 text-muted">No questions found.</td></tr>
                  ) : (
                    rows.map((q) => (
                      <tr key={q.id}>
                        <td>{q.id}</td>
                        <td>
                          <div className="fw-semibold">{q.question}</div>
                          {q.type === "mcq" && <div className="text-success" style={{ fontSize: 11 }}>Ans: {q.correct_option}</div>}
                        </td>
                        <td>
                          <div>{q.course_name || `#${q.course_id}`}</div>
                          <div className="d-flex flex-wrap gap-1 mt-1">
                            <span className="badge bg-info text-dark text-uppercase">{q.type}</span>
                            <span className={`badge ${q.difficulty === "hard" ? "bg-danger" : q.difficulty === "easy" ? "bg-success" : "bg-warning text-dark"}`}>
                              {q.difficulty || "medium"}
                            </span>
                            {q.category && <span className="badge bg-secondary">{q.category}</span>}
                          </div>
                        </td>
                        <td className="text-center text-nowrap">
                          <div className="btn-group btn-group-sm">
                            <Can perm="question-edit">
                              <button type="button" className="btn btn-primary" onClick={() => startEdit(q)}>Edit</button>
                            </Can>
                            <Can perm="question-delete">
                              <button type="button" className="btn btn-danger" onClick={() => setDeleteTarget(q)}>Delete</button>
                            </Can>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {meta.last_page > 1 && (
              <div className="card-footer d-flex justify-content-between align-items-center small">
                <span className="text-muted">Page {meta.current_page} of {meta.last_page} ({meta.total} total)</span>
                <div className="btn-group btn-group-sm">
                  <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
                  <button type="button" className="btn btn-outline-secondary" disabled={meta.current_page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>Next</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {deleteTarget && (
        <div className="modal d-block" style={{ background: "rgba(15,23,42,0.5)" }} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">Confirm Delete Question</h5>
                <button type="button" className="btn-close" onClick={() => setDeleteTarget(null)} />
              </div>
              <div className="modal-body small">Delete question <strong>#{deleteTarget.id}</strong>?</div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={confirmDelete}>Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function AdminQuestionBankPage() {
  return (
    <AdminShell activeKey="question-bank">
      <QuestionBankAdminInner />
    </AdminShell>
  );
}
