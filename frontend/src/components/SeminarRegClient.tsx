"use client";

import { useState } from "react";
import PageBanner from "@/components/PageBanner";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";
import TurnstileWidget from "@/components/TurnstileWidget";

interface SeminarRegClientProps {
  id: string;
  initialSeminar: Record<string, unknown> | null;
}

export default function SeminarRegClient({ id, initialSeminar }: SeminarRegClientProps) {
  const { locale } = useLanguage();
  const [form, setForm] = useState({
    username: "",
    email: "",
    phone: "",
    profession: "",
    address: "",
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileRequired, setTurnstileRequired] = useState(false);
  const [turnstileReset, setTurnstileReset] = useState(0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage("");
    setError("");
    if (turnstileRequired && !turnstileToken) {
      setError(
        locale === "en"
          ? "Please complete the security verification first."
          : "অনুগ্রহ করে আগে সিকিউরিটি ভেরিফিকেশন সম্পন্ন করুন।"
      );
      setSubmitting(false);
      return;
    }
    try {
      const res = await apiFetch("/seminars/register", {
        method: "POST",
        body: { seminor_id: Number(id), ...form, cf_turnstile_response: turnstileToken },
      });
      setMessage(res.message || "সেমিনার রেজিস্ট্রেশন সম্পন্ন হয়েছে!");
      setForm({ username: "", email: "", phone: "", profession: "", address: "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "রেজিস্ট্রেশন ব্যর্থ হয়েছে।");
    } finally {
      setSubmitting(false);
      setTurnstileReset((n) => n + 1);
    }
  }

  return (
    <>
      <PageBanner
        title="সেমিনার রেজিস্ট্রেশন"
        titleEn="Seminar Registration"
        breadcrumb="সেমিনার"
        breadcrumbEn="Seminar"
      />
      <section className="py-120">
        <div className="container">
          <div className="border border-neutral-30 rounded-12 bg-main-25 p-24">
            <h3 className="mb-8 text-center">
              {locale === "en" ? "Apply for Seminar Registration" : "রেজিস্ট্রেশনের জন্য আবেদন করুন"}
            </h3>
            {Boolean(initialSeminar?.title) && (
              <p className="text-center text-main-600 fw-semibold mb-24">{String(initialSeminar?.title)}</p>
            )}
            {message && <div className="alert alert-success">{message}</div>}
            {error && <div className="alert alert-danger">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="border border-neutral-30 rounded-12 bg-white p-24">
                <h5 className="mb-0">{locale === "en" ? "Participant Information" : "শিক্ষার্থীর তথ্য"}</h5>
                <span className="d-block border border-main-25 my-24 border-dashed"></span>
                <div className="row gy-4">
                  <div className="col-sm-6">
                    <label className="text-neutral-700 text-lg fw-medium mb-12">
                      {locale === "en" ? "Full Name" : "শিক্ষার্থীর নাম"} <span className="text-danger-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.username}
                      onChange={(e) => setForm({ ...form, username: e.target.value })}
                      placeholder={locale === "en" ? "Enter your name..." : "আপনার নাম লিখুন..."}
                      className="common-input bg-main-25 rounded-pill border-transparent focus-border-main-600"
                    />
                  </div>
                  <div className="col-sm-6">
                    <label className="text-neutral-700 text-lg fw-medium mb-12">
                      {locale === "en" ? "Email Address" : "ইমেইল এড্রেস"} <span className="text-danger-600">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder={locale === "en" ? "Enter your email..." : "আপনার ইমেইল এড্রেস দিন..."}
                      className="common-input bg-main-25 rounded-pill border-transparent focus-border-main-600"
                    />
                  </div>
                  <div className="col-sm-6">
                    <label className="text-neutral-700 text-lg fw-medium mb-12">
                      {locale === "en" ? "Mobile Number" : "মোবাইল নাম্বার"} <span className="text-danger-600">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder={locale === "en" ? "Enter your mobile number..." : "আপনার মোবাইল নাম্বার দিন..."}
                      className="common-input bg-main-25 rounded-pill border-transparent focus-border-main-600"
                    />
                  </div>
                  <div className="col-sm-6">
                    <label className="text-neutral-700 text-lg fw-medium mb-12">
                      {locale === "en" ? "Profession" : "শিক্ষার্থীর পেশা"} <span className="text-danger-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.profession}
                      onChange={(e) => setForm({ ...form, profession: e.target.value })}
                      placeholder={locale === "en" ? "Your profession..." : "আপনার পেশা কি..."}
                      className="common-input bg-main-25 rounded-pill border-transparent focus-border-main-600"
                    />
                  </div>
                  <div className="col-sm-12">
                    <label className="text-neutral-700 text-lg fw-medium mb-12">
                      {locale === "en" ? "Address *" : "ঠিকানা *"}
                    </label>
                    <textarea
                      required
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder={locale === "en" ? "Your address..." : "আপনার ঠিকানা..."}
                      className="common-input bg-main-25 rounded-24 border-transparent focus-border-main-600"
                    />
                  </div>
                  <div className="col-12">
                    <TurnstileWidget
                      formKey="seminar"
                      onToken={setTurnstileToken}
                      onRequiredChange={setTurnstileRequired}
                      resetSignal={turnstileReset}
                    />
                    <button type="submit" disabled={submitting} className="btn btn-main rounded-pill px-40">
                      {submitting
                        ? locale === "en"
                          ? "Submitting..."
                          : "জমা হচ্ছে..."
                        : locale === "en"
                        ? "Complete Registration"
                        : "রেজিস্ট্রেশন সম্পন্ন করুন"}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
