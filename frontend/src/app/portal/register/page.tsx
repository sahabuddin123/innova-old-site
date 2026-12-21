"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import PageBanner from "@/components/PageBanner";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch, setToken } from "@/lib/api";
import TurnstileWidget from "@/components/TurnstileWidget";

export default function StudentRegisterPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
  });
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
      const res = await apiFetch<{ token: string }>("/auth/register", {
        method: "POST",
        body: { ...form, cf_turnstile_response: turnstileToken },
      });
      if (res.data?.token) {
        setToken("user", res.data.token);
        router.push("/portal");
      } else {
        router.push("/portal/login");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : locale === "en"
            ? "Registration failed."
            : "রেজিস্ট্রেশন সম্পন্ন করা যায়নি।"
      );
    } finally {
      setLoading(false);
      setTurnstileReset((n) => n + 1);
    }
  }

  return (
    <>
      <PageBanner
        title="শিক্ষার্থী রেজিস্ট্রেশন"
        titleEn="Student Registration"
        breadcrumb="রেজিস্ট্রেশন"
        breadcrumbEn="Register"
      />
      <section className="py-120">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-5 col-md-8">
              <div className="bg-main-25 border border-neutral-30 rounded-16 p-32">
                <h3 className="mb-8">{locale === "en" ? "Create Account" : "নতুন একাউন্ট তৈরি করুন"}</h3>
                <p className="text-neutral-500 mb-24">
                  {locale === "en"
                    ? "Register to access the Innova Student Portal."
                    : "ইনোভা শিক্ষার্থী পোর্টালে প্রবেশ করতে রেজিস্ট্রেশন করুন।"}
                </p>

                {error && <div className="alert alert-danger">{error}</div>}

                <form onSubmit={handleSubmit} className="row gy-3">
                  <div className="col-12">
                    <label className="form-label fw-medium">
                      {locale === "en" ? "Full Name *" : "পূর্ণ নাম *"}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder={locale === "en" ? "Full Name" : "আপনার পূর্ণ নাম"}
                      className="common-input bg-white border border-neutral-30 rounded-pill w-100"
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-medium">
                      {locale === "en" ? "Email Address *" : "ইমেইল এড্রেস *"}
                    </label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder={locale === "en" ? "Email Address" : "ইমেইল এড্রেস"}
                      className="common-input bg-white border border-neutral-30 rounded-pill w-100"
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-medium">
                      {locale === "en" ? "Password (min 8 chars) *" : "পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর) *"}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="********"
                      className="common-input bg-white border border-neutral-30 rounded-pill w-100"
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-medium">
                      {locale === "en" ? "Confirm Password *" : "পাসওয়ার্ড নিশ্চিত করুন *"}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={form.password_confirmation}
                      onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })}
                      placeholder="********"
                      className="common-input bg-white border border-neutral-30 rounded-pill w-100"
                    />
                  </div>
                  <div className="col-12 mt-16">
                    <TurnstileWidget
                      formKey="portal_register"
                      onToken={setTurnstileToken}
                      onRequiredChange={setTurnstileRequired}
                      resetSignal={turnstileReset}
                    />
                    <button type="submit" disabled={loading} className="btn btn-main rounded-pill w-100">
                      {loading
                        ? locale === "en" ? "Creating account..." : "তৈরি হচ্ছে..."
                        : locale === "en" ? "Register" : "রেজিস্ট্রেশন করুন"}
                    </button>
                  </div>
                </form>

                <p className="mt-24 mb-0 text-center text-neutral-600">
                  {locale === "en" ? "Already registered?" : "ইতোমধ্যে একাউন্ট আছে?"}{" "}
                  <Link href="/portal/login" className="text-main-600 fw-semibold">
                    {locale === "en" ? "Sign In" : "লগইন করুন"}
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
