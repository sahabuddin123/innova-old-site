"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface SessionOption {
  id: number;
  sessionName: string;
}

interface StudentInfo {
  id: number;
  sname: string;
}

const EXAM_BOARDS = [
  { value: "1", label: "Barisal" },
  { value: "2", label: "Chittagong" },
  { value: "3", label: "Comilla" },
  { value: "4", label: "Dhaka" },
  { value: "5", label: "Dinajpur" },
  { value: "6", label: "Jessore" },
  { value: "7", label: "Mymensingh" },
  { value: "8", label: "Rajshahi" },
  { value: "9", label: "Sylhet" },
  { value: "10", label: "Madrasah" },
  { value: "11", label: "Technical" },
  { value: "12", label: "DIBS(Dhaka)" },
];

export default function RegistrationCreateForStudentPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [student, setStudent] = useState<StudentInfo | null>(null);
  const [sessions, setSessions] = useState<SessionOption[]>([]);

  const [sessionId, setSessionId] = useState("");
  const [examName, setExamName] = useState("");
  const [examBoard, setExamBoard] = useState("");
  const [examSession, setExamSession] = useState("");
  const [examRoll, setExamRoll] = useState("");
  const [examReg, setExamReg] = useState("");
  const [passYear, setPassYear] = useState("");
  const [result, setResult] = useState("");
  const [balance, setBalance] = useState("");
  const [isActive, setIsActive] = useState("");
  const [regDate, setRegDate] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch<StudentInfo>(`/admin/students/${params.id}`, { authRole: "admin" }),
      apiFetch<SessionOption[]>("/admin/sessions?per_page=100", { authRole: "admin" }),
    ])
      .then(([sRes, sesRes]) => {
        setStudent(sRes.data || null);
        setSessions(Array.isArray(sesRes.data) ? sesRes.data : []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load registration form."))
      .finally(() => setLoading(false));
  }, [params.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiFetch("/admin/registrations", {
        method: "POST",
        authRole: "admin",
        body: {
          student_id: Number(params.id),
          session_id: Number(sessionId),
          ExamName: examName,
          ExamBoard: examBoard,
          ExamSession: examSession,
          ExamRoll: examRoll,
          ExamReg: examReg || null,
          PassYear: passYear,
          Result: result || null,
          balance: balance !== "" ? Number(balance) : 0,
          IsActive: isActive !== "" ? Number(isActive) : 1,
          regDate: regDate || null,
        },
      });
      router.push("/admin/registration");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create registration.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="registrations">
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="identification-badge" />Create New Registration
        </h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-6 mx-auto">
          <div className="tile">
            <h3 className="tile-title">
              Create Registration for <b className="text-success">{student?.sname || `Student #${params.id}`}</b>
            </h3>
            {loading ? (
              <div className="p-4 text-center text-muted">Loading...</div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="tile-body">
                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="session_id">
                      Compter Trade Session <span className="text-danger">*</span>
                    </label>
                    <select className="form-select" id="session_id" value={sessionId} onChange={(e) => setSessionId(e.target.value)} required>
                      <option value="">Select One</option>
                      {sessions.map((ses) => (
                        <option key={ses.id} value={String(ses.id)}>
                          {ses.sessionName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="ExamName">
                      Board Exam Name <span className="text-danger">*</span>
                    </label>
                    <select className="form-select" id="ExamName" value={examName} onChange={(e) => setExamName(e.target.value)} required>
                      <option value="">Select One</option>
                      <option value="1">JSC</option>
                      <option value="2">JDC</option>
                      <option value="3">SSC</option>
                      <option value="4">Dakhil</option>
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="ExamBoard">
                      Exam Board <span className="text-danger">*</span>
                    </label>
                    <select className="form-select" id="ExamBoard" value={examBoard} onChange={(e) => setExamBoard(e.target.value)} required>
                      <option value="">Select One</option>
                      {EXAM_BOARDS.map((b) => (
                        <option key={b.value} value={b.value}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="ExamSession">
                      Board Exam Session <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="ExamSession"
                      value={examSession}
                      onChange={(e) => setExamSession(e.target.value)}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="ExamRoll">
                      Board Exam Roll Number <span className="text-danger">*</span>
                    </label>
                    <input
                      type="number"
                      className="form-control"
                      id="ExamRoll"
                      value={examRoll}
                      onChange={(e) => setExamRoll(e.target.value)}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="ExamReg">
                      Board Exam Registration Number <span className="text-danger">*</span>
                    </label>
                    <input type="number" className="form-control" id="ExamReg" value={examReg} onChange={(e) => setExamReg(e.target.value)} />
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="PassYear">
                      Board Exam Passing Year <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="PassYear"
                      value={passYear}
                      onChange={(e) => setPassYear(e.target.value)}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="Result">
                      Board Exam Result ( GPA ) <span className="text-danger">*</span>
                    </label>
                    <input type="text" className="form-control" id="Result" value={result} onChange={(e) => setResult(e.target.value)} />
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="balance">
                      Registration Fee <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="balance"
                      value={balance}
                      onChange={(e) => setBalance(e.target.value)}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="IsActive">
                      Registration Status <span className="text-danger">*</span>
                    </label>
                    <select className="form-select" id="IsActive" value={isActive} onChange={(e) => setIsActive(e.target.value)} required>
                      <option value="">Select one</option>
                      <option value="1">Complete</option>
                      <option value="2">Waiting For Payment</option>
                      <option value="3">Postponed</option>
                      <option value="4">Restricted</option>
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="regDate">
                      Registration Date <span className="text-danger">*</span>
                    </label>
                    <input
                      type="date"
                      className="form-control"
                      id="regDate"
                      value={regDate}
                      onChange={(e) => setRegDate(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="tile-footer">
                  <button className="btn btn-primary me-3" type="submit" disabled={saving}>
                    {saving ? "Submitting..." : "Make Registration"}
                  </button>
                  <Link className="btn btn-secondary" href="/admin/registration">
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
