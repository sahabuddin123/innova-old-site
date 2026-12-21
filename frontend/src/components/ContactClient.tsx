"use client";

import { useEffect, useState } from "react";
import PageBanner from "@/components/PageBanner";
import type { RawCourse } from "@/components/HomeClient";
import { apiFetch } from "@/lib/api";
import { formatCatalogCourseId, trackSiteEvent } from "@/lib/analyticsEvents";
import { useLanguage } from "@/i18n/LanguageProvider";
import TurnstileWidget from "@/components/TurnstileWidget";

export interface ContactBranch {
  id: number;
  bname?: string;
  baddress?: string;
}

export interface ContactSettings {
  default_email_address?: string | null;
  site_phone?: string | null;
  site_address?: string | null;
}

interface ContactClientProps {
  initialCourses: RawCourse[];
  initialBranches: ContactBranch[];
  initialSettings: ContactSettings;
}

export default function ContactClient({
  initialCourses,
  initialBranches,
  initialSettings,
}: ContactClientProps) {
  const { locale } = useLanguage();
  const [courses, setCourses] = useState<RawCourse[]>(initialCourses);
  const [branches, setBranches] = useState<ContactBranch[]>(initialBranches);
  const [settings, setSettings] = useState<ContactSettings>(initialSettings);
  const [form, setForm] = useState({ username: "", phone: "", email: "", courseId: "", msg: "", website: "" });
  const [status, setStatus] = useState<{ ok?: string; err?: string }>({});
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileRequired, setTurnstileRequired] = useState(false);
  const [turnstileReset, setTurnstileReset] = useState(0);

  useEffect(() => {
    if (initialCourses.length === 0 || initialBranches.length === 0) {
      apiFetch<{
        courses?: RawCourse[];
        branches?: ContactBranch[];
      }>("/contact-info")
        .then((res) => {
          if (initialCourses.length === 0 && Array.isArray(res.data?.courses)) {
            setCourses(res.data.courses);
          }
          if (initialBranches.length === 0 && Array.isArray(res.data?.branches)) {
            setBranches(res.data.branches);
          }
        })
        .catch(() => {});
    }

    if (!initialSettings.default_email_address && !initialSettings.site_phone && !initialSettings.site_address) {
      apiFetch<ContactSettings>("/settings")
        .then((res) => setSettings(res.data || {}))
        .catch(() => {});
    }
  }, [initialCourses.length, initialBranches.length, initialSettings]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus({});
    if (turnstileRequired && !turnstileToken) {
      setStatus({
        err:
          locale === "en"
            ? "Please complete the security verification first."
            : "অনুগ্রহ করে আগে সিকিউরিটি ভেরিফিকেশন সম্পন্ন করুন।",
      });
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch("/contact", {
        method: "POST",
        body: { ...form, cf_turnstile_response: turnstileToken },
      });
      trackSiteEvent("Contact", {
        content_name: "Contact Form Submission",
        ...(form.courseId ? { content_ids: [formatCatalogCourseId(form.courseId)] } : {}),
      });
      setStatus({ ok: res.message || "আপনার বার্তা পাঠানো হয়েছে!" });
      setForm({ username: "", phone: "", email: "", courseId: "", msg: "", website: "" });
    } catch (err) {
      setStatus({ err: err instanceof Error ? err.message : "বার্তা পাঠানো যায়নি।" });
    } finally {
      setLoading(false);
      setTurnstileReset((n) => n + 1);
    }
  }

  const phoneNumbers = settings.site_phone
    ? settings.site_phone
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : ["(+880) 1867-033550", "(+880) 1844-463954"];

  const publicBranches = [
    {
      id: "head-office",
      nameBn: "প্রধান অফিস (Head Office)",
      nameEn: "Head Office",
      addressBn: "মাস্টারপাড়া, চরবাটা, সুবর্ণচর, নোয়াখালী-৩৮১৩",
      addressEn: "Masterpara, Charbata, Subarnachar, Noakhali-3813",
      mapUrl: "https://www.google.com/maps/search/?api=1&query=Masterpara+Charbata+Subarnachar+Noakhali+3813",
    },
    {
      id: "khasherhat",
      nameBn: "খাসেরহাট শাখা (Khasherhat Branch)",
      nameEn: "Khasherhat Branch",
      addressBn: "কলেজ রোড, মাওলা স্টোরের ২য় তলা, খাসেরহাট, সুবর্ণচর, নোয়াখালী-৩৮১৩",
      addressEn: "College Road, Mawla Store 2nd floor, Khaserhat, Subarnachar, Noakhali-3813",
      mapUrl: "https://www.google.com/maps/search/?api=1&query=College+Road+Khasherhat+Subarnachar+Noakhali",
    },
  ];
  void branches;

  return (
    <>
      <PageBanner title="যোগাযোগ" titleEn="Contact Us" />
      <section className="contact py-120">
        <div className="container">
          <div className="section-heading text-center">
            <div className="flex-align d-inline-flex gap-8 mb-16">
              <span className="text-main-600 text-2xl d-flex">
                <i className="ph-bold ph-book"></i>
              </span>
              <h5 className="text-main-600 mb-0">
                {locale === "en" ? "Contact With Us" : "আমাদের সাথে যোগাযোগ করুন"}
              </h5>
            </div>
            <h2 className="mb-24">{locale === "en" ? "How Can We Help You?" : "আমরা আপনাকে সাহায্য করতে পারি"}</h2>
            <p>
              {locale === "en"
                ? "Our platform is built on innovation, quality, and inclusivity to deliver practical skill-based IT education."
                : "আমাদের প্ল্যাটফর্মটি উদ্ভাবন, গুণগত মান এবং অন্তর্ভুক্তির নীতিমালায় নির্মিত, যার লক্ষ্য সুদক্ষ শিক্ষাদান প্রদান করা।"}
            </p>
          </div>
          <div className="row gy-4">
            <div className="col-xl-4 col-md-6">
              <div className="contact-item bg-main-25 border border-neutral-30 rounded-12 px-32 py-40 d-flex align-items-start gap-24 hover-bg-main-600 transition-2 hover-border-main-600">
                <span className="contact-item__icon w-60 h-60 text-32 flex-center rounded-circle bg-main-600 text-white flex-shrink-0">
                  <i className="ph ph-map-pin-line"></i>
                </span>
                <div className="flex-grow-1">
                  <h4 className="mb-12">{locale === "en" ? "Branches" : "শাখা সমূহ"}</h4>
                  {publicBranches.map((b) => (
                    <p key={b.id} className="text-neutral-500 mb-8">
                      <b>{locale === "en" ? b.nameEn : b.nameBn}: </b>
                      {locale === "en" ? b.addressEn : b.addressBn}{" "}
                      <a
                        href={b.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-main-600 fw-semibold text-decoration-underline ms-1"
                      >
                        ({locale === "en" ? "Map" : "ম্যাপ"})
                      </a>
                    </p>
                  ))}
                  <a
                    href="#commentForm"
                    className="text-main-600 fw-semibold text-decoration-underline mt-16 d-inline-block"
                  >
                    {locale === "en" ? "Find Location" : "লোকেশন খুঁজুন"}
                  </a>
                </div>
              </div>
            </div>
            <div className="col-xl-4 col-md-6">
              <div className="contact-item bg-main-25 border border-neutral-30 rounded-12 px-32 py-40 d-flex align-items-start gap-24 hover-bg-main-600 transition-2 hover-border-main-600">
                <span className="contact-item__icon w-60 h-60 text-32 flex-center rounded-circle bg-main-600 text-white flex-shrink-0">
                  <i className="ph ph-envelope-open"></i>
                </span>
                <div className="flex-grow-1">
                  <h4 className="mb-12">{locale === "en" ? "Email Address" : "ই-মেইল এড্রেস"}</h4>
                  <p className="text-neutral-500 mb-4">
                    {settings.default_email_address || "innovacomputersbd@gmail.com"}
                  </p>
                  <a
                    href={`mailto:${settings.default_email_address || "innovacomputersbd@gmail.com"}`}
                    className="text-main-600 fw-semibold text-decoration-underline mt-16 d-inline-block"
                  >
                    {locale === "en" ? "Contact Us" : "যোগাযোগ করুন"}
                  </a>
                </div>
              </div>
            </div>
            <div className="col-xl-4 col-md-6">
              <div className="contact-item bg-main-25 border border-neutral-30 rounded-12 px-32 py-40 d-flex align-items-start gap-24 hover-bg-main-600 transition-2 hover-border-main-600">
                <span className="contact-item__icon w-60 h-60 text-32 flex-center rounded-circle bg-main-600 text-white flex-shrink-0">
                  <i className="ph ph-phone-call"></i>
                </span>
                <div className="flex-grow-1">
                  <h4 className="mb-12">{locale === "en" ? "Phone Number" : "ফোন নম্বর"}</h4>
                  {phoneNumbers.map((num, idx) => (
                    <p key={`${num}-${idx}`} className="text-neutral-500 mb-4">
                      <a href={`tel:${num.replace(/[^\d+]/g, "")}`} className="text-neutral-500 text-decoration-none">
                        {num}
                      </a>
                    </p>
                  ))}
                  <a
                    href={`tel:${phoneNumbers[0].replace(/[^\d+]/g, "")}`}
                    className="text-main-600 fw-semibold text-decoration-underline mt-16 d-inline-block"
                  >
                    {locale === "en" ? "Contact us today!" : "আজই আমাদের সাথে যোগাযোগ করুন!"}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="contact-form-section py-240 bg-main-25 position-relative z-1">
        <img
          src="/frontend/v2/assets/images/bg/wave-bg.png"
          alt=""
          className="position-absolute top-0 start-0 w-100 h-100 z-n1 d-lg-block d-none"
        />
        <div className="container">
          <div className="row gy-5 align-items-center">
            <div className="col-xl-7 col-lg-6 pe-lg-5">
              <div className="mb-40">
                <div className="flex-align d-inline-flex gap-8 mb-16">
                  <span className="text-main-600 text-2xl d-flex">
                    <i className="ph-bold ph-book"></i>
                  </span>
                  <h5 className="text-main-600 mb-0">
                    {locale === "en" ? "Get In Touch" : "আমাদের সাথে যোগাযোগ করুন"}
                  </h5>
                </div>
                <h2 className="mb-24">
                  {locale === "en"
                    ? "Have any questions? Feel free to reach out."
                    : "কোনো প্রশ্ন থাকলে, দ্বিধা না করে আমাদের সাথে যোগাযোগ করুন।"}
                </h2>
                <p className="text-neutral-500 text-line-3 max-w-636">
                  {locale === "en"
                    ? "Visit our office directly or call our hotline numbers for any training or admission information."
                    : "যে কোনো প্রয়োজনে যোগাযোগ করতে সরাসরি আমাদের অফিস ভিজিট করতে পারেন। তাছাড়া হটলাইন নম্বরে কল করে জেনে নিতে পারেন ট্রেইনিং সংক্রান্ত যেকোনো তথ্য।"}
                </p>
              </div>
              <div className="flex-align gap-40 flex-wrap">
                <div>
                  <span className="text-neutral-700 fw-medium d-block">
                    {locale === "en"
                      ? "Practical lab-based IT training in Subarnachar, Noakhali — BTEB & NSDA pathways."
                      : "সুবর্ণচর, নোয়াখালীতে হাতে-কলমে প্র্যাকটিক্যাল আইটি প্রশিক্ষণ — BTEB ও NSDA কোর্স।"}
                  </span>
                </div>
              </div>
            </div>

            <div className="col-xl-5 col-lg-6">
              <div className="p-24 bg-white rounded-12 box-shadow-md">
                <div className="border border-neutral-30 rounded-8 bg-main-25 p-24">
                  <form onSubmit={handleSubmit} className="row" id="commentForm">
                    <h4 className="mb-0">{locale === "en" ? "Send a Message" : "যোগাযোগ করুন"}</h4>
                    <span className="d-block border border-neutral-30 my-24 border-dashed"></span>
                    {status.ok && <div className="alert alert-success">{status.ok}</div>}
                    {status.err && <div className="alert alert-danger">{status.err}</div>}
                    <div
                      style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}
                      aria-hidden="true"
                    >
                      <label htmlFor="contact_website">Website</label>
                      <input
                        id="contact_website"
                        type="text"
                        name="website"
                        tabIndex={-1}
                        autoComplete="off"
                        value={form.website}
                        onChange={(e) => setForm({ ...form, website: e.target.value })}
                      />
                    </div>
                    <div className="mb-24">
                      <label className="text-neutral-700 text-lg fw-medium mb-12" htmlFor="contact_username">
                        {locale === "en" ? "Your Full Name" : "আপনার পূর্ণ নাম"} <span className="text-danger">*</span>
                      </label>
                      <input
                        id="contact_username"
                        type="text"
                        required
                        value={form.username}
                        onChange={(e) => setForm({ ...form, username: e.target.value })}
                        className="common-input rounded-pill border-transparent focus-border-main-600"
                        placeholder={locale === "en" ? "Enter your full name" : "এখানে আপনার পুরো নাম লিখুন।"}
                      />
                    </div>
                    <div className="mb-24">
                      <label className="text-neutral-700 text-lg fw-medium mb-12" htmlFor="contact_phone">
                        {locale === "en" ? "Mobile Number" : "মোবাইল নম্বর"} <span className="text-danger">*</span>
                      </label>
                      <input
                        id="contact_phone"
                        type="tel"
                        required
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="common-input rounded-pill border-transparent focus-border-main-600"
                        placeholder={locale === "en" ? "Enter your phone number" : "এখানে আপনার ফোন নম্বর লিখুন।"}
                      />
                    </div>
                    <div className="mb-24">
                      <label className="text-neutral-700 text-lg fw-medium mb-12" htmlFor="contact_email">
                        {locale === "en" ? "Email Address" : "ই-মেইল এড্রেস"}{" "}
                        <span className="text-secondary">(if any)</span>
                      </label>
                      <input
                        id="contact_email"
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="common-input rounded-pill border-transparent focus-border-main-600"
                        placeholder={locale === "en" ? "Enter your email" : "এখানে আপনার ইমেইল লিখুন।"}
                      />
                    </div>
                    <div className="mb-24">
                      <label className="text-neutral-700 text-lg fw-medium mb-12" htmlFor="contact_courseId">
                        {locale === "en"
                          ? "Which course are you interested in?"
                          : "আপনি কি কোনো কোর্স সম্পর্কে জানতে চান?"}{" "}
                        <span className="text-danger">*</span>
                      </label>
                      <select
                        id="contact_courseId"
                        required
                        value={form.courseId}
                        onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                        className="common-input rounded-pill border-transparent focus-border-main-600"
                      >
                        <option value="">
                          {locale === "en" ? "-- Select Course --" : "-- কোর্স নির্বাচন করুন --"}
                        </option>
                        {courses.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="mb-24">
                      <label className="text-neutral-700 text-lg fw-medium mb-12" htmlFor="contact_msg">
                        {locale === "en" ? "Your Message" : "বিস্তারিত তথ্য দিন"} <span className="text-danger">*</span>
                      </label>
                      <textarea
                        id="contact_msg"
                        required
                        value={form.msg}
                        onChange={(e) => setForm({ ...form, msg: e.target.value })}
                        className="common-input rounded-24 border-transparent focus-border-main-600 h-110"
                        placeholder={locale === "en" ? "Write your message" : "আপনার বার্তা"}
                      />
                    </div>
                    <div className="mb-0">
                      <TurnstileWidget
                        formKey="contact"
                        onToken={setTurnstileToken}
                        onRequiredChange={setTurnstileRequired}
                        resetSignal={turnstileReset}
                      />
                      <button
                        type="submit"
                        disabled={loading}
                        className="btn btn-main rounded-pill flex-center gap-8 mt-24"
                      >
                        {loading
                          ? locale === "en"
                            ? "Sending..."
                            : "পাঠানো হচ্ছে..."
                          : locale === "en"
                            ? "Send Message"
                            : "বার্তা প্রেরণ করুন"}
                        <i className="ph-bold ph-arrow-up-right d-flex text-lg"></i>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
