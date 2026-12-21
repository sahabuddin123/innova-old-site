"use client";

import { useCallback, useEffect, useState } from "react";
import { usePortalAuth } from "@/components/PortalShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface StudentThread {
  id: number;
  subject: string;
  body: string;
  target_type: string;
  sender_name: string;
  replies_count: number;
  unread_count: number;
  created_at?: string;
}

interface StudentThreadDetail {
  id: number;
  subject: string;
  body: string;
  sender_type: string;
  sender_name: string;
  target_type: string;
  created_at?: string;
  replies: Array<{
    id: number;
    sender_type: "admin" | "student";
    sender_name: string;
    body: string;
    created_at?: string;
  }>;
}

export default function StudentMessagesPage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [threads, setThreads] = useState<StudentThread[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<StudentThreadDetail | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const loadThreads = useCallback(() => {
    if (!authData.student) {
      setLoading(false);
      return;
    }
    apiFetch<{ threads: StudentThread[]; unread_count: number }>("/user/messages", { authRole: "user" })
      .then((res) => {
        setThreads(Array.isArray(res.data?.threads) ? res.data.threads : []);
        setUnreadCount(Number(res.data?.unread_count ?? 0));
      })
      .catch(() => setThreads([]))
      .finally(() => setLoading(false));
  }, [authData.student]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  async function openThread(id: number) {
    setErr("");
    setMsg("");
    try {
      const res = await apiFetch<StudentThreadDetail>(`/user/messages/${id}`, { authRole: "user" });
      setActive(res.data || null);
      loadThreads();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load message thread.");
    }
  }

  async function submitReply(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !replyText.trim()) return;
    setSending(true);
    setErr("");
    setMsg("");
    try {
      await apiFetch(`/user/messages/${active.id}/reply`, {
        method: "POST",
        authRole: "user",
        body: { body: replyText.trim() },
      });
      setReplyText("");
      setMsg(locale === "en" ? "Reply sent to institute office." : "অফিসে আপনার উত্তর পাঠানো হয়েছে।");
      await openThread(active.id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to send reply.");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="portal-card p-24">
        <div className="portal-skeleton mb-14" style={{ height: 24, width: "40%" }} />
        <div className="portal-skeleton" style={{ height: 180, width: "100%" }} />
      </div>
    );
  }

  return (
    <div className="d-flex flex-column gap-20" data-testid="portal-messages-page">
      <div className="portal-card-lavender p-24 d-flex flex-wrap justify-content-between align-items-center gap-12">
        <div>
          <h5 className="fw-bold mb-2 portal-heading">
            {locale === "en" ? "Messages & Office Inbox" : "মেসেজ ও অফিস ইনবক্স"}
          </h5>
          <small className="text-muted">
            {locale === "en"
              ? "Official messages from INNOVA Computers BD administration for you, your batch, or your course."
              : "আপনার ব্যক্তিগত, ব্যাচ অথবা কোর্স সংক্রান্ত ইনোভা অফিসের অফিসিয়াল বার্তা।"}
          </small>
        </div>
        {unreadCount > 0 && (
          <span className="badge bg-danger rounded-pill px-14 py-8">
            {unreadCount} {locale === "en" ? "Unread" : "অপঠিত"}
          </span>
        )}
      </div>

      {msg && <div className="alert alert-success mb-0 rounded-16">{msg}</div>}
      {err && <div className="alert alert-danger mb-0 rounded-16">{err}</div>}

      <div className="row g-3">
        <div className="col-lg-5">
          <div className="portal-card p-16 d-flex flex-column gap-10">
            <h6 className="fw-bold mb-4 portal-heading">
              {locale === "en" ? "Inbox Threads" : "বার্তাসমূহ"} ({threads.length})
            </h6>
            {threads.length === 0 ? (
              <p className="text-muted small mb-0">
                {locale === "en" ? "No messages received yet." : "এখনো কোনো বার্তা পাওয়া যায়নি।"}
              </p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => openThread(t.id)}
                  className={`text-start p-14 rounded-14 border w-100 ${
                    active?.id === t.id ? "portal-card-lavender border-primary" : "portal-card-soft border-secondary border-opacity-10"
                  }`}
                >
                  <div className="d-flex justify-content-between align-items-start gap-8">
                    <strong className="small portal-heading">{t.subject}</strong>
                    {t.unread_count > 0 && (
                      <span className="badge bg-danger rounded-pill" style={{ fontSize: 10 }}>
                        {t.unread_count} {locale === "en" ? "new" : "নতুন"}
                      </span>
                    )}
                  </div>
                  <div className="text-muted small text-truncate mt-4">{t.body}</div>
                  <div className="d-flex justify-content-between text-muted mt-6" style={{ fontSize: 11 }}>
                    <span>{t.sender_name} · {t.target_type}</span>
                    <span>{t.replies_count} {locale === "en" ? "replies" : "উত্তর"}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="col-lg-7">
          <div className="portal-card p-20 h-100 d-flex flex-column gap-14">
            {!active ? (
              <div className="text-center text-muted my-auto py-40 small">
                <FaIcon name="chat-circle-dots" className="fs-1 d-block mb-8 opacity-50" size={28} />
                {locale === "en" ? "Select a message thread to read and reply." : "বিস্তারিত পড়তে এবং উত্তর দিতে বাম পাশ থেকে একটি বার্তা নির্বাচন করুন।"}
              </div>
            ) : (
              <>
                <div className="border-bottom pb-10">
                  <h6 className="fw-bold mb-2 portal-heading">{active.subject}</h6>
                  <small className="text-muted">
                    {active.sender_name} · {active.created_at ? active.created_at.slice(0, 16).replace("T", " ") : ""}
                  </small>
                </div>

                <div className="d-flex flex-column gap-10 flex-grow-1" style={{ maxHeight: 380, overflowY: "auto" }}>
                  <div className="portal-card-soft p-14">
                    <div className="d-flex justify-content-between small text-muted mb-4">
                      <strong>{active.sender_name}</strong>
                      <span>{active.created_at ? active.created_at.slice(0, 16).replace("T", " ") : ""}</span>
                    </div>
                    <div className="small" style={{ whiteSpace: "pre-wrap" }}>{active.body}</div>
                  </div>

                  {active.replies.map((r) => (
                    <div
                      key={r.id}
                      className={`p-14 rounded-14 border ${
                        r.sender_type === "student" ? "portal-card-lavender border-primary border-opacity-50 ms-4" : "portal-card-soft me-4"
                      }`}
                    >
                      <div className="d-flex justify-content-between small text-muted mb-4">
                        <strong>{r.sender_name}</strong>
                        <span>{r.created_at ? r.created_at.slice(0, 16).replace("T", " ") : ""}</span>
                      </div>
                      <div className="small" style={{ whiteSpace: "pre-wrap" }}>{r.body}</div>
                    </div>
                  ))}
                </div>

                <form onSubmit={submitReply} className="d-flex gap-8 pt-10 border-top">
                  <input
                    type="text"
                    required
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={locale === "en" ? "Write a reply to the office..." : "অফিসে আপনার উত্তর লিখুন..."}
                    className="form-control form-control-sm rounded-12"
                  />
                  <button type="submit" disabled={sending} className="btn btn-sm rounded-12 px-16 fw-semibold portal-btn-primary text-nowrap">
                    {sending ? "..." : locale === "en" ? "Reply" : "পাঠান"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
