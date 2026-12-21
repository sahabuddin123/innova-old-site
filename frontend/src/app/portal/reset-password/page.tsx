"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PageBanner from "@/components/PageBanner";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch } from "@/lib/api";

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [token, setToken] = useState(searchParams.get("token") || "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    if (password !== confirm) {
      setErr(locale === "en" ? "Passwords do not match." : "পাসওয়ার্ড মেলেনি।");
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch("/auth/reset-password", {
        method: "POST",
        body: {
          email: email.trim(),
          token: token.trim(),
          password,
          password_confirmation: confirm,
        },
      });
      setMsg(res.message || "Password reset successfully!");
      setTimeout(() => router.push("/portal/login"), 1800);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to reset password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageBanner
        title="নতুন পাসওয়ার্ড সেট করুন"
        titleEn="Set New Password"
        breadcrumb="পাসওয়ার্ড রিসেট"
        breadcrumbEn="Reset Password"
      />
      <section className="py-120">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-5 col-md-8">
              <div className="bg-main-25 border border-neutral-30 rounded-16 p-32">
                <h3 className="mb-8">{locale === "en" ? "Create a New Password" : "নতুন পাসওয়ার্ড তৈরি করুন"}</h3>
                <p className="text-neutral-500 mb-24">
                  {locale === "en"
                    ? "Enter your email, reset token, and new password (at least 8 characters)."
                    : "আপনার ইমেইল, রিসেট টোকেন এবং কমপক্ষে ৮ অক্ষরের নতুন পাসওয়ার্ড দিন।"}
                </p>

                {msg && <div className="alert alert-success">{msg}</div>}
                {err && <div className="alert alert-danger">{err}</div>}

                <form onSubmit={handleSubmit} className="row gy-3">
                  <div className="col-12">
                    <label className="form-label fw-medium">Email *</label>
                    <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="common-input bg-white border border-neutral-30 rounded-pill w-100" />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-medium">Reset Token *</label>
                    <input type="text" required value={token} onChange={(e) => setToken(e.target.value)} className="common-input bg-white border border-neutral-30 rounded-pill w-100" />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-medium">New Password *</label>
                    <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="common-input bg-white border border-neutral-30 rounded-pill w-100" />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-medium">Confirm Password *</label>
                    <input type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} className="common-input bg-white border border-neutral-30 rounded-pill w-100" />
                  </div>
                  <div className="col-12 mt-16">
                    <button type="submit" disabled={loading} className="btn btn-main rounded-pill w-100">
                      {loading ? "Resetting..." : "Reset Password"}
                    </button>
                  </div>
                </form>

                <p className="mt-24 mb-0 text-center text-neutral-600">
                  <Link href="/portal/login" className="text-main-600 fw-semibold">
                    ← Back to Login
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

export default function StudentResetPasswordPage() {
  return (
    <Suspense fallback={<div className="container py-120 text-center">Loading...</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
