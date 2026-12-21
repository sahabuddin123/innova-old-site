"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePortalAuth } from "@/components/PortalShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface RoutineSlotItem {
  id?: number;
  time?: string | null;
  subject?: string | null;
  instructor_name?: string | null;
  room?: string | null;
}

interface RoutineDay {
  day_num: number;
  day_en: string;
  day_bn: string;
  day_short: string;
  has_class: boolean;
  time?: string | null;
  slots?: RoutineSlotItem[];
}

interface BatchRoutine {
  batch_id: number;
  batchnum: string;
  startdate?: string | null;
  enddate?: string | null;
  IsActive: number;
  course_name: string;
  course_id?: number | null;
  instructor?: { name?: string; designation?: string; phone?: string } | null;
  days: RoutineDay[];
  has_any_schedule: boolean;
  total_classes: number;
  completed_classes: number;
}

export default function StudentRoutinePage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [routines, setRoutines] = useState<BatchRoutine[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authData.student) {
      setLoading(false);
      return;
    }
    apiFetch<{ routines?: BatchRoutine[] }>("/user/routine", { authRole: "user" })
      .then((res) => setRoutines(Array.isArray(res.data?.routines) ? res.data.routines : []))
      .catch(() => setRoutines([]))
      .finally(() => setLoading(false));
  }, [authData.student]);

  if (loading) {
    return (
      <div className="portal-card p-24">
        <div className="portal-skeleton mb-14" style={{ height: 24, width: "40%" }} />
        <div className="portal-skeleton" style={{ height: 180, width: "100%" }} />
      </div>
    );
  }

  return (
    <div className="d-flex flex-column gap-20">
      <div className="portal-card-lavender p-24">
        <h5 className="fw-bold mb-2 portal-heading">
          {locale === "en" ? "Classes & Weekly Routine" : "ক্লাস ও সাপ্তাহিক রুটিন"}
        </h5>
        <small className="text-muted">
          {locale === "en"
            ? "Your assigned batch schedule, instructor details, and training class progress."
            : "আপনার নির্ধারিত ব্যাচের ক্লাসের সময়সূচী, প্রশিক্ষকের তথ্য এবং ক্লাস অগ্রগতি।"}
        </small>
      </div>

      {routines.length === 0 ? (
        <div className="portal-card p-24 text-center text-muted">
          {locale === "en" ? "No batch routine assigned yet." : "এখনো কোনো ব্যাচ রুটিন নির্ধারিত হয়নি।"}
        </div>
      ) : (
        routines.map((rt) => (
          <div key={rt.batch_id} className="portal-card p-24 d-flex flex-column gap-16">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-12">
              <div>
                <span className="badge bg-primary rounded-pill mb-6">
                  {locale === "en" ? "Batch" : "ব্যাচ"} {rt.batchnum}
                </span>
                <h5 className="fw-bold mb-4 portal-heading">{rt.course_name}</h5>
                <div className="small text-muted d-flex flex-wrap gap-12">
                  <span>
                    <FaIcon name="calendar" className="me-1" />
                    {rt.startdate || "-"} → {rt.enddate || "-"}
                  </span>
                  {rt.instructor?.name && (
                    <span>
                      <FaIcon name="chalkboard-teacher" className="me-1" />
                      {rt.instructor.name}
                      {rt.instructor.designation ? ` (${rt.instructor.designation})` : ""}
                    </span>
                  )}
                </div>
              </div>
              {rt.course_id && (
                <Link
                  href={`/portal/training-materials?course_id=${rt.course_id}`}
                  className="btn btn-sm rounded-pill px-16 fw-semibold portal-btn-primary"
                >
                  {locale === "en" ? "View Lesson Plan" : "ক্লাস সিলেবাস দেখুন"} ({rt.completed_classes}/{rt.total_classes})
                </Link>
              )}
            </div>

            {!rt.has_any_schedule ? (
              <div className="portal-card-soft p-16 text-muted small">
                <FaIcon name="clock" className="me-1" />
                {locale === "en"
                  ? "Weekly class timings have not been posted for this batch yet. Please check with the institute office."
                  : "এই ব্যাচের সাপ্তাহিক সময়সূচী এখনো আপডেট করা হয়নি। অনুগ্রহ করে অফিসের সাথে যোগাযোগ করুন।"}
              </div>
            ) : (
              <div className="row g-2">
                {rt.days.map((d) => (
                  <div key={d.day_num} className="col-6 col-sm-4 col-lg">
                    <div
                      className={`p-12 rounded-14 text-center h-100 border d-flex flex-column gap-6 ${
                        d.has_class ? "portal-card-soft border-primary border-opacity-50" : "portal-card opacity-50"
                      }`}
                    >
                      <div className="fw-bold small portal-heading">{locale === "en" ? d.day_en : d.day_bn}</div>
                      {d.has_class ? (
                        d.slots && d.slots.length > 0 ? (
                          <div className="d-flex flex-column gap-6">
                            {d.slots.map((sl, idx) => (
                              <div key={sl.id ?? idx} className="p-6 rounded-10 bg-white bg-opacity-50 border border-secondary border-opacity-10">
                                <div className="small fw-semibold portal-accent-text">{sl.time}</div>
                                {sl.subject && <div className="fw-semibold" style={{ fontSize: 11 }}>{sl.subject}</div>}
                                {sl.instructor_name && <div className="text-muted" style={{ fontSize: 10 }}>{sl.instructor_name}</div>}
                                {sl.room && <div className="text-muted" style={{ fontSize: 10 }}>{sl.room}</div>}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="small fw-semibold portal-accent-text">{d.time}</div>
                        )
                      ) : (
                        <div className="small text-muted">{locale === "en" ? "Off Day" : "বন্ধ"}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
