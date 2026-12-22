"use client";

import { useEffect, useRef, useState } from "react";
import PageBanner from "@/components/PageBanner";
import type { RawCourse } from "@/components/HomeClient";
import { ApiError, apiFetch } from "@/lib/api";
import { formatCatalogCourseId, generateEventId, trackSiteEvent } from "@/lib/analyticsEvents";
import { useLanguage } from "@/i18n/LanguageProvider";
import PriceBreakdownCard from "@/components/admin/PriceBreakdownCard";
import TurnstileWidget from "@/components/TurnstileWidget";
import { AccreditationTrustStrip, ADMISSION_TRUST_LINE } from "@/components/AccreditationsSection";

interface PublicAdmissionFormProps {
  initialCourseId?: string;
  initialCourseType?: string;
  initialCourses?: RawCourse[];
}

export default function PublicAdmissionForm({
  initialCourseId,
  initialCourseType,
  initialCourses = [],
}: PublicAdmissionFormProps) {
  const { locale } = useLanguage();
  const [courses, setCourses] = useState<RawCourse[]>(initialCourses);
  const [form, setForm] = useState({
    username: "",
    phone: "",
    email: "",
    courseId: initialCourseId || "",
    courseType: initialCourseType === "1" ? "1" : "0",
    message: "",
    website: "",
    coupon_code: "",
    utm_source: "",
    utm_medium: "",
    utm_campaign: "",
    fbclid: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileRequired, setTurnstileRequired] = useState(false);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const formStartedRef = useRef(false);
  const [testEventCode, setTestEventCode] = useState("");

  function readCookie(name: string): string {
    if (typeof document === "undefined") return "";
    const match = document.cookie.match(new RegExp("(?:^|; )" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "=([^;]*)"));
    return match ? decodeURIComponent(match[1]) : "";
  }

  function handleFormFirstFocus() {
    if (formStartedRef.current) return;
    formStartedRef.current = true;
    const selectedCourse = courses.find((c) => String(c.id) === String(form.courseId));
    const catalogId = formatCatalogCourseId(form.courseId);
    trackSiteEvent("FormStart", {
      form_id: "public_admission_form",
      content_name: selectedCourse?.name || "Online Admission",
      ...(catalogId ? { content_ids: [catalogId] } : {}),
    });
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cid = initialCourseId || params.get("course_id") || "";
    const typeParam = params.get("type");
    const utmSource = params.get("utm_source") || "";
    const utmMedium = params.get("utm_medium") || "";
    const utmCampaign = params.get("utm_campaign") || "";
    const fbclid = params.get("fbclid") || "";
    const tec = params.get("test_event_code") || "";
    if (tec) setTestEventCode(tec.trim());
    if (cid || typeParam || utmSource || utmMedium || utmCampaign || fbclid) {
      setForm((prev) => ({
        ...prev,
        courseId: cid || prev.courseId,
        courseType: typeParam === "1" ? "1" : prev.courseType,
        utm_source: utmSource || prev.utm_source,
        utm_medium: utmMedium || prev.utm_medium,
        utm_campaign: utmCampaign || prev.utm_campaign,
        fbclid: fbclid || prev.fbclid,
      }));
    }

    if (initialCourses.length === 0) {
      apiFetch<RawCourse[]>("/courses?per_page=200")
        .then((res) => setCourses(Array.isArray(res.data) ? res.data : []))
        .catch(() => {});
    }
  }, [initialCourseId, initialCourses.length]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg("");
    setErrorMsg("");
    setFieldErrors({});
    if (turnstileRequired && !turnstileToken) {
      setErrorMsg(
        locale === "en"
          ? "Please complete the security verification first."
          : "অনুগ্রহ করে আগে সিকিউরিটি ভেরিফিকেশন সম্পন্ন করুন।"
      );
      setSubmitting(false);
      return;
    }
    try {
      const eventId = generateEventId();
      const fbp = readCookie("_fbp");
      const fbc = readCookie("_fbc");
      const res = await apiFetch<{ event_id?: string }>("/admissions", {
        method: "POST",
        body: {
          ...form,
          cf_turnstile_response: turnstileToken,
          event_id: eventId,
          event_source_url: typeof window !== "undefined" ? window.location.href : "",
          ...(fbp ? { fbp } : {}),
          ...(fbc ? { fbc } : {}),
          ...(testEventCode ? { test_event_code: testEventCode } : {}),
        },
      });
      const sharedEventId = String(res.data?.event_id || eventId);
      const selectedCourse = courses.find((c) => String(c.id) === String(form.courseId));
      const catalogId = formatCatalogCourseId(form.courseId);
      const leadValue = Number(selectedCourse?.coursefee || 0);
      trackSiteEvent(
        "Lead",
        {
          content_name: selectedCourse?.name || "Online Admission",
          content_ids: catalogId ? [catalogId] : [],
          content_type: "product",
          currency: "BDT",
          ...(leadValue > 0 ? { value: leadValue } : {}),
        },
        sharedEventId
      );
      setSuccessMsg(res.message || "ভর্তি আবেদন সফলভাবে জমা হয়েছে!");
      setForm({
        username: "",
        phone: "",
        email: "",
        courseId: initialCourseId || "",
        courseType: initialCourseType === "1" ? "1" : "0",
        message: "",
        website: "",
        coupon_code: "",
        utm_source: "",
        utm_medium: "",
        utm_campaign: "",
        fbclid: "",
      });
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setFieldErrors(err.errors);
      }
      setErrorMsg(err instanceof Error ? err.message : "আবেদন জমা দেওয়া যায়নি।");
    } finally {
      setSubmitting(false);
      setTurnstileReset((n) => n + 1);
    }
  }

  return (
    <>
      <PageBanner title="অনলাইন ভর্তি ফরম" titleEn="Online Admission Form" breadcrumb="ভর্তি" breadcrumbEn="Admission" />
      <section className="py-120">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <AccreditationTrustStrip text={ADMISSION_TRUST_LINE} />
              <div className="bg-main-25 border border-neutral-30 rounded-16 p-32">
                {successMsg && <div className="alert alert-success">{successMsg}</div>}
                {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}
                <form onSubmit={handleSubmit} onFocus={handleFormFirstFocus} className="row gy-3">
                  {/* Honeypot field hidden from human visitors */}
                  <div style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }} aria-hidden="true">
                    <label htmlFor="adm_pub_website">Website</label>
                    <input
                      id="adm_pub_website"
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-medium" htmlFor="pub_username">
                      {locale === "en" ? "Full Name *" : "পূর্ণ নাম *"}
                    </label>
                    <input
                      id="pub_username"
                      type="text"
                      required
                      value={form.username}
                      onChange={(e) => setForm({ ...form, username: e.target.value })}
                      className={`common-input bg-white border rounded-pill w-100 ${
                        fieldErrors.username ? "border-danger is-invalid" : "border-neutral-30"
                      }`}
                    />
                    {fieldErrors.username && <div className="text-danger small mt-1">{fieldErrors.username[0]}</div>}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-medium" htmlFor="pub_phone">
                      {locale === "en" ? "Mobile Number (11 digits, 01...) *" : "মোবাইল নম্বর (১১ সংখ্যা, 01...) *"}
                    </label>
                    <input
                      id="pub_phone"
                      type="text"
                      required
                      placeholder="01712345678"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className={`common-input bg-white border rounded-pill w-100 ${
                        fieldErrors.phone ? "border-danger is-invalid" : "border-neutral-30"
                      }`}
                    />
                    {fieldErrors.phone && <div className="text-danger small mt-1">{fieldErrors.phone[0]}</div>}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-medium" htmlFor="pub_email">
                      {locale === "en" ? "Email" : "ই-মেইল"}
                    </label>
                    <input
                      id="pub_email"
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className={`common-input bg-white border rounded-pill w-100 ${
                        fieldErrors.email ? "border-danger is-invalid" : "border-neutral-30"
                      }`}
                    />
                    {fieldErrors.email && <div className="text-danger small mt-1">{fieldErrors.email[0]}</div>}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-medium" htmlFor="pub_courseId">
                      {locale === "en" ? "Select Course *" : "কোর্স নির্বাচন করুন *"}
                    </label>
                    <select
                      id="pub_courseId"
                      required
                      value={form.courseId}
                      onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                      className={`common-input bg-white border rounded-pill w-100 ${
                        fieldErrors.courseId ? "border-danger is-invalid" : "border-neutral-30"
                      }`}
                    >
                      <option value="">{locale === "en" ? "-- Select Course --" : "-- কোর্স নির্বাচন করুন --"}</option>
                      {courses.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.courseId && <div className="text-danger small mt-1">{fieldErrors.courseId[0]}</div>}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-medium" htmlFor="pub_courseType">
                      {locale === "en" ? "Class Type *" : "কোর্সের ধরন *"}
                    </label>
                    <select
                      id="pub_courseType"
                      required
                      value={form.courseType}
                      onChange={(e) => setForm({ ...form, courseType: e.target.value })}
                      className="common-input bg-white border border-neutral-30 rounded-pill w-100"
                    >
                      <option value="0">{locale === "en" ? "Offline" : "অফলাইন (Offline)"}</option>
                      <option value="1">{locale === "en" ? "Online" : "অনলাইন (Online)"}</option>
                    </select>
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-medium" htmlFor="pub_message">
                      {locale === "en" ? "Message / Note (Optional)" : "মতামত / বার্তা (ঐচ্ছিক)"}
                    </label>
                    <textarea
                      id="pub_message"
                      rows={3}
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      className="common-input bg-white border border-neutral-30 rounded-16 w-100"
                    />
                  </div>
                  {form.courseId && (
                    <div className="col-12">
                      <PriceBreakdownCard
                        courseId={form.courseId}
                        phone={form.phone}
                        couponCode={form.coupon_code}
                        onCouponChange={(code) => setForm((prev) => ({ ...prev, coupon_code: code }))}
                        mode="public"
                      />
                    </div>
                  )}
                  <div className="col-12">
                    <TurnstileWidget
                      formKey="admission"
                      onToken={setTurnstileToken}
                      onRequiredChange={setTurnstileRequired}
                      resetSignal={turnstileReset}
                    />
                    <button type="submit" disabled={submitting} className="btn btn-main rounded-pill w-100">
                      {submitting
                        ? locale === "en"
                          ? "Submitting..."
                          : "জমা হচ্ছে..."
                        : locale === "en"
                          ? "Submit Admission Application"
                          : "ভর্তি আবেদন জমা দিন"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
