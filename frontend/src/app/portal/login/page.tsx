"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import PageBanner from "@/components/PageBanner";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch, setToken } from "@/lib/api";
import TurnstileWidget from "@/components/TurnstileWidget";

export default function StudentLoginPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileRequired, setTurnstileRequired] = useState(false);
  const [turnstileReset, setTurnstileReset] = useState(0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    if (turnstileRequired && !turnstileToken) {
      setError(
        locale === "en"
          ? "Please complete the security verification first."
          : "অনুগ্রহ করে আগে সিকিউরিটি ভেরিফিকেশন সম্পন্ন করুন।"
      );
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ token: string; must_change_password?: boolean }>("/auth/login", {
        method: "POST",
        body: { email, password, cf_turnstile_response: turnstileToken },
      });
      setToken("user", res.data.token);
      if (res.data.must_change_password) {
        router.push("/portal/profile#change-password");
      } else {
        router.push("/portal");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : locale === "en"
            ? "Invalid credentials."
            : "ইমেইল বা পাসওয়ার্ড সঠিক নয়।"
      );
    } finally {
      setLoading(false);
      setTurnstileReset((n) => n + 1);
    }
  }

  return (
    <>
      <PageBanner
        title="শিক্ষার্থী লগইন"
        titleEn="Student Portal Login"
        breadcrumb="লগইন"
        breadcrumbEn="Login"
      />
      <section className="py-120">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-5 col-md-8">
              <div className="bg-main-25 border border-neutral-30 rounded-16 p-32">
                <h2 className="h4 mb-8">{locale === "en" ? "Welcome Back!" : "স্বাগতম!"}</h2>
                <p className="text-neutral-500 mb-24">
                  {locale === "en"
                    ? "Sign in to access your profile, payments, and BTEB registration."
                    : "আপনার প্রোফাইল, পেমেন্ট হিস্টোরি এবং রেজিস্ট্রেশন দেখতে লগইন করুন।"}
                </p>

                {error && <div className="alert alert-danger">{error}</div>}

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
                  <div className="col-12">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label className="form-label fw-medium mb-0">
                        {locale === "en" ? "Password *" : "পাসওয়ার্ড *"}
                      </label>
                      <Link
                        href="/portal/forgot-password"
                        data-testid="forgot-password-link"
                        className="small text-main-600 fw-semibold text-decoration-none"
                      >
                        {locale === "en" ? "Forgot Password?" : "পাসওয়ার্ড ভুলে গেছেন?"}
                      </Link>
                    </div>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={locale === "en" ? "Enter your password" : "আপনার পাসওয়ার্ড লিখুন"}
                      className="common-input bg-white border border-neutral-30 rounded-pill w-100"
                    />
                  </div>
                  <div className="col-12 mt-16">
                    <TurnstileWidget
                      formKey="portal_login"
                      onToken={setTurnstileToken}
                      onRequiredChange={setTurnstileRequired}
                      resetSignal={turnstileReset}
                    />
                    <button type="submit" disabled={loading} className="btn btn-main rounded-pill w-100">
                      {loading
                        ? locale === "en" ? "Signing in..." : "লগইন হচ্ছে..."
                        : locale === "en" ? "Sign In" : "লগইন করুন"}
                    </button>
                  </div>
                </form>

                <p className="mt-24 mb-0 text-center text-neutral-600">
                  {locale === "en" ? "Don't have an account?" : "একাউন্ট নেই?"}{" "}
                  <Link href="/portal/register" className="text-main-600 fw-semibold">
                    {locale === "en" ? "Register Now" : "রেজিস্ট্রেশন করুন"}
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
