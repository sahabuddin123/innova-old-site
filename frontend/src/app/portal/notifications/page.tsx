"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePortalAuth } from "@/components/PortalShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface NoticeItem {
  id: number;
  title: string;
  body: string;
  priority: string;
  target_type: string;
  published_at?: string | null;
}

interface AlertItem {
  id: string;
  category: string;
  priority: string;
  title: string;
  title_bn: string;
  message: string;
  message_bn: string;
  href: string;
  date?: string;
}

export default function StudentNotificationsPage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authData.student) {
      setLoading(false);
      return;
    }
    apiFetch<{ notices?: NoticeItem[]; alerts?: AlertItem[] }>("/user/notifications", { authRole: "user" })
      .then((res) => {
        setNotices(Array.isArray(res.data?.notices) ? res.data.notices : []);
        setAlerts(Array.isArray(res.data?.alerts) ? res.data.alerts : []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [authData.student]);

  if (loading) {
    return (
      <div className="portal-card p-24">
        <div className="portal-skeleton mb-14" style={{ height: 24, width: "40%" }} />
        <div className="portal-skeleton" style={{ height: 150, width: "100%" }} />
      </div>
    );
  }

  return (
    <div className="d-flex flex-column gap-20">
      <div className="portal-card-lavender p-24">
        <h5 className="fw-bold mb-2 portal-heading">
          {locale === "en" ? "Notifications & Institute Notices" : "নোটিফিকেশন ও ইনস্টিটিউট নোটিশ"}
        </h5>
        <small className="text-muted">
          {locale === "en"
            ? "Account reminders (fees, registration, documents) and official announcements from administration."
            : "একাউন্ট রিমাইন্ডার (ফি, রেজিস্ট্রেশন, ডকুমেন্ট) এবং ইনস্টিটিউটের অফিসিয়াল নোটিশ।"}
        </small>
      </div>

      {/* Live Derived Account Alerts */}
      <div className="portal-card p-24">
        <h6 className="fw-bold mb-14 portal-heading">
          {locale === "en" ? "Account Alerts" : "একাউন্ট অ্যালার্ট"} ({alerts.length})
        </h6>
        {alerts.length === 0 ? (
          <p className="text-muted small mb-0">
            {locale === "en" ? "No pending account alerts. Everything is up to date!" : "কোনো বকেয়া অ্যালার্ট নেই।"}
          </p>
        ) : (
          <div className="d-flex flex-column gap-10">
            {alerts.map((a) => (
              <Link
                key={a.id}
                href={a.href}
                className="portal-card-soft p-14 text-decoration-none d-flex justify-content-between align-items-start gap-12"
              >
                <div className="min-w-0">
                  <div className="d-flex align-items-center gap-8 flex-wrap mb-4">
                    <span
                      className={`badge rounded-pill ${
                        a.priority === "urgent" ? "bg-danger" : a.priority === "important" ? "bg-warning text-dark" : "bg-primary"
                      }`}
                      style={{ fontSize: 10 }}
                    >
                      {a.category.toUpperCase()}
                    </span>
                    <strong className="small portal-heading">{locale === "en" ? a.title : a.title_bn}</strong>
                  </div>
                  <p className="text-muted small mb-0">{locale === "en" ? a.message : a.message_bn}</p>
                </div>
                <FaIcon name="arrow-right" className="portal-accent-text flex-shrink-0 mt-1" />
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Admin Published Student Notices */}
      <div className="portal-card p-24">
        <h6 className="fw-bold mb-14 portal-heading">
          {locale === "en" ? "Official Student Notices" : "অফিসিয়াল নোটিশবোর্ড"} ({notices.length})
        </h6>
        {notices.length === 0 ? (
          <p className="text-muted small mb-0">
            {locale === "en" ? "No active institute notices right now." : "বর্তমানে কোনো নোটিশ নেই।"}
          </p>
        ) : (
          <div className="d-flex flex-column gap-12">
            {notices.map((n) => (
              <div key={n.id} className="portal-card-soft p-16">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-8 mb-6">
                  <div className="d-flex align-items-center gap-8">
                    <span
                      className={`badge rounded-pill ${
                        n.priority === "urgent" ? "bg-danger" : n.priority === "important" ? "bg-warning text-dark" : "bg-primary"
                      }`}
                      style={{ fontSize: 10 }}
                    >
                      {n.priority.toUpperCase()}
                    </span>
                    <strong className="portal-heading">{n.title}</strong>
                  </div>
                  {n.published_at && (
                    <small className="text-muted">{String(n.published_at).slice(0, 10)}</small>
                  )}
                </div>
                <p className="small mb-0" style={{ whiteSpace: "pre-line" }}>{n.body}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
