"use client";

import Link from "next/link";
import { useState } from "react";
import PageBanner from "@/components/PageBanner";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch } from "@/lib/api";

export default function StudentForgotPasswordPage() {
  const { locale } = useLanguage();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg("");
    setErr("");
    try {
      const res = await apiFetch("/auth/forgot-password", {
        method: "POST",
        body: { email: email.trim() },
      });
      setMsg(
        res.message ||
          (locale === "en"
            ? "If an account exists for that email address, a password reset link has been sent."
            : "এই ইমেইলে একাউন্ট থাকলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।")
      );
      setEmail("");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Unable to process password reset request.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageBanner
        title="পাসওয়ার্ড পুনরুদ্ধার"
        titleEn="Forgot Password"
        breadcrumb="পাসওয়ার্ড রিসেট"
        breadcrumbEn="Forgot Password"
      />
      <section className="py-120">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-5 col-md-8">
              <div className="bg-main-25 border border-neutral-30 rounded-16 p-32">
                <h3 className="mb-8">{locale === "en" ? "Reset Your Password" : "পাসওয়ার্ড রিসেট করুন"}</h3>
                <p className="text-neutral-500 mb-24">
                  {locale === "en"
                    ? "Enter the email address associated with your student portal account and we will send a password reset link."
                    : "আপনার স্টুডেন্ট পোর্টাল একাউন্টের ইমেইল দিন, আমরা পাসওয়ার্ড রিসেট লিংক পাঠিয়ে দেব।"}
                </p>

                {msg && <div className="alert alert-success">{msg}</div>}
                {err && <div className="alert alert-danger">{err}</div>}

                <form onSubmit={handleSubmit} className="row gy-3">
                  <div className="col-12">
                    <label className="form-label fw-medium">
                      {locale === "en" ? "Email Address *" : "ইমেইল এড্রেস *"}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={locale === "en" ? "Enter your email" : "আপনার ইমেইল লিখুন"}
                      className="common-input bg-white border border-neutral-30 rounded-pill w-100"
                    />
                  </div>
                  <div className="col-12 mt-16">
                    <button type="submit" disabled={loading} className="btn btn-main rounded-pill w-100">
                      {loading
                        ? locale === "en" ? "Sending Link..." : "পাঠানো হচ্ছে..."
                        : locale === "en" ? "Send Reset Link" : "রিসেট লিংক পাঠান"}
                    </button>
                  </div>
                </form>

                <p className="mt-24 mb-0 text-center text-neutral-600">
                  <Link href="/portal/login" className="text-main-600 fw-semibold">
                    ← {locale === "en" ? "Back to Login" : "লগইন পেজে ফিরে যান"}
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
