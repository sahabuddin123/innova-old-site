"use client";

import { useCallback, useEffect, useState } from "react";
import { usePortalAuth } from "@/components/PortalShell";
import { useLanguage } from "@/i18n/LanguageProvider";
import { apiFetch, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

interface ProfilePayload {
  user?: {
    id: number;
    name: string;
    email: string;
    must_change_password?: boolean;
  };
  student?: Record<string, unknown>;
  course?: { id: number; name?: string; courseduration?: string | number } | null;
  batch?: { id: number; batchnum?: string; startdate?: string; enddate?: string } | null;
  instructor?: { id: number; name?: string; designation?: string } | null;
  financial?: {
    course_payable: number;
    course_paid: number;
    course_due: number;
    reg_due: number;
    total_due: number;
  };
}

const BLOOD_MAP: Record<number, string> = {
  1: "A(+ve)", 2: "O(+ve)", 3: "B(+ve)", 4: "AB(+ve)",
  5: "A(-ve)", 6: "O(-ve)", 7: "B(-ve)", 8: "AB(-ve)",
};
const RELIGION_MAP: Record<number, string> = { 1: "Islam", 2: "Hindu", 3: "Buddhist", 4: "Christian" };
const GENDER_MAP: Record<number, string> = { 1: "Male", 2: "Female", 3: "Other" };

export default function StudentProfilePage() {
  const authData = usePortalAuth();
  const { locale } = useLanguage();
  const [data, setData] = useState<ProfilePayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [avatarBroken, setAvatarBroken] = useState(false);

  // Edit profile form
  const [phone, setPhone] = useState("");
  const [gPhone, setGPhone] = useState("");
  const [address, setAddress] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  // Password change form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");

  const loadProfile = useCallback(() => {
    setLoading(true);
    apiFetch<ProfilePayload>("/user/profile", { authRole: "user" })
      .then((res) => {
        const d = res.data;
        setData(d);
        setAvatarBroken(false);
        if (d?.student) {
          setPhone(String(d.student.phone || ""));
          setGPhone(String(d.student.g_phone || ""));
          setAddress(String(d.student.address || ""));
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load profile."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!authData.student) {
      setLoading(false);
      return;
    }
    loadProfile();
  }, [authData.student, loadProfile]);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");

    if (photoFile) {
      const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
      if (!allowed.includes(photoFile.type)) {
        setProfileErr("Photo must be a JPG, PNG, WebP, or GIF image.");
        return;
      }
      if (photoFile.size > 5 * 1024 * 1024) {
        setProfileErr("Photo must not exceed 5 MB.");
        return;
      }
    }

    setSavingProfile(true);
    try {
      const fd = new FormData();
      fd.append("phone", phone.trim());
      fd.append("address", address.trim());
      if (gPhone.trim()) fd.append("g_phone", gPhone.trim());
      if (photoFile) fd.append("photo", photoFile);

      const res = await apiFetch("/user/profile", {
        method: "POST",
        authRole: "user",
        body: fd,
      });
      setProfileMsg(res.message || "Profile updated successfully.");
      setPhotoFile(null);
      loadProfile();
      await authData.refreshAuth();
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg("");
    setPwErr("");
    if (newPassword !== confirmPassword) {
      setPwErr(locale === "en" ? "New password and confirmation do not match." : "নতুন পাসওয়ার্ড ও কনফার্ম পাসওয়ার্ড মেলেনি।");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await apiFetch("/auth/change-password", {
        method: "POST",
        authRole: "user",
        body: {
          current_password: currentPassword,
          password: newPassword,
          password_confirmation: confirmPassword,
        },
      });
      setPwMsg(res.message || "Password changed successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await authData.refreshAuth();
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : "Failed to change password.");
    } finally {
      setSavingPassword(false);
    }
  }

  if (loading) {
    return (
      <div className="d-flex flex-column gap-16">
        <div className="portal-card p-24" style={{ minHeight: 140 }}>
          <div className="portal-skeleton mb-12" style={{ height: 24, width: "40%" }} />
          <div className="portal-skeleton" style={{ height: 60, width: "100%" }} />
        </div>
        <div className="portal-card p-24" style={{ minHeight: 220 }}>
          <div className="portal-skeleton mb-12" style={{ height: 20, width: "35%" }} />
          <div className="portal-skeleton" style={{ height: 140, width: "100%" }} />
        </div>
      </div>
    );
  }

  if (!authData.student || !data?.student) {
    return (
      <div className="alert alert-info rounded-16">
        {error || (locale === "en" ? "No linked student profile found." : "কোনো সংযুক্ত শিক্ষার্থীর প্রোফাইল পাওয়া যায়নি।")}
      </div>
    );
  }

  const s = data.student;
  const displayPhoto = photoPreview || (s.image && !avatarBroken ? assetUrl(String(s.image)) : "");

  return (
    <div className="d-flex flex-column gap-16 gap-md-20">
      {/* Profile Hero Card */}
      <div className="portal-app-hero p-20">
        <div className="d-flex flex-column flex-sm-row align-items-center text-center text-sm-start gap-16">
          {displayPhoto ? (
            <img
              src={displayPhoto}
              alt={String(s.sname || "")}
              onError={() => setAvatarBroken(true)}
              className="rounded-circle object-fit-cover border border-3 border-white flex-shrink-0"
              style={{ width: 88, height: 88 }}
            />
          ) : (
            <span
              className="rounded-circle fw-bold d-inline-flex align-items-center justify-content-center flex-shrink-0"
              style={{ width: 88, height: 88, fontSize: 34, background: "rgba(255,255,255,0.22)", color: "#fff" }}
            >
              {String(s.sname || "S").trim().charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-grow-1">
            <h5 className="fw-bold text-white mb-4">{String(s.sname || "-")}</h5>
            <div className="small opacity-85 mb-8">
              {data.course?.name || "N/A"} · {data.user?.email || authData.user.email}
            </div>
            <div className="d-flex flex-wrap justify-content-center justify-content-sm-start gap-6" style={{ fontSize: 12 }}>
              <span className="badge rounded-pill" style={{ background: "rgba(255,255,255,0.2)" }}>
                ID #{String(s.id)}
              </span>
              <span className="badge rounded-pill" style={{ background: "rgba(255,255,255,0.2)" }}>
                {locale === "en" ? "Batch" : "ব্যাচ"}: {data.batch?.batchnum || "N/A"}
              </span>
              <span className="badge rounded-pill" style={{ background: "rgba(255,255,255,0.2)" }}>
                {locale === "en" ? "Total Due" : "মোট বকেয়া"}: ৳{Number(data.financial?.total_due ?? 0).toLocaleString("en-US")}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Academic & Personal Details */}
      <div className="row gy-4">
        <div className="col-lg-6">
          <div className="portal-card p-24 h-100">
            <h6 className="fw-bold mb-14 d-flex align-items-center gap-8 portal-heading">
              <FaIcon name="graduation-cap" className="portal-accent-text" />
              <span>{locale === "en" ? "Academic Information" : "একাডেমিক তথ্য"}</span>
            </h6>
            <div className="row gy-2 small">
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Course:" : "কোর্স:"}</span>{" "}
                <strong>{data.course?.name || "N/A"}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Batch:" : "ব্যাচ:"}</span>{" "}
                <strong>{data.batch?.batchnum || "N/A"}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Duration:" : "সময়কাল:"}</span>{" "}
                <strong>
                  {data.course?.courseduration ? `${data.course.courseduration} ${locale === "en" ? "Months" : "মাস"}` : "N/A"}
                </strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Instructor:" : "প্রশিক্ষক:"}</span>{" "}
                <strong>{data.instructor?.name || "N/A"}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Admission Date:" : "ভর্তির তারিখ:"}</span>{" "}
                <strong>{String(s.admission_date || "N/A")}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Batch Dates:" : "ব্যাচ সময়সীমা:"}</span>{" "}
                <strong>
                  {data.batch?.startdate ? `${data.batch.startdate} → ${data.batch.enddate || "-"}` : "N/A"}
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="portal-card p-24 h-100">
            <h6 className="fw-bold mb-14 d-flex align-items-center gap-8 portal-heading">
              <FaIcon name="user-circle" className="portal-accent-text" />
              <span>{locale === "en" ? "Personal & Guardian Details" : "ব্যক্তিগত ও অভিভাবকের তথ্য"}</span>
            </h6>
            <div className="row gy-2 small">
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Email:" : "ইমেইল:"}</span>{" "}
                <strong>{data.user?.email || authData.user.email}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Phone:" : "মোবাইল:"}</span>{" "}
                <strong>{String(s.phone || "-")}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Gender:" : "লিঙ্গ:"}</span>{" "}
                <strong>{GENDER_MAP[Number(s.gender)] || "-"}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Blood Group:" : "রক্তের গ্রুপ:"}</span>{" "}
                <strong>{BLOOD_MAP[Number(s.bloodgroup)] || "-"}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Religion:" : "ধর্ম:"}</span>{" "}
                <strong>{RELIGION_MAP[Number(s.religion)] || "-"}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Date of Birth:" : "জন্ম তারিখ:"}</span>{" "}
                <strong>{String(s.dob || "-")}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Father's Name:" : "পিতার নাম:"}</span>{" "}
                <strong>{String(s.f_name || "-")}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Mother's Name:" : "মাতার নাম:"}</span>{" "}
                <strong>{String(s.m_name || "-")}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Guardian:" : "অভিভাবক:"}</span>{" "}
                <strong>{String(s.g_name || "-")}</strong>
              </div>
              <div className="col-sm-6">
                <span className="text-muted">{locale === "en" ? "Guardian Phone:" : "অভিভাবকের মোবাইল:"}</span>{" "}
                <strong>{String(s.g_phone || s.f_phone || "-")}</strong>
              </div>
              <div className="col-12">
                <span className="text-muted">{locale === "en" ? "Address:" : "ঠিকানা:"}</span>{" "}
                <strong>{String(s.address || "-")}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Profile & Change Password Forms */}
      <div className="row gy-4">
        <div className="col-lg-6">
          <div className="portal-card p-24 h-100">
            <h6 className="fw-bold mb-14 d-flex align-items-center gap-8 portal-heading">
              <FaIcon name="pencil-simple" className="portal-accent-text" />
              <span>{locale === "en" ? "Edit Contact & Photo" : "তথ্য ও ছবি পরিবর্তন"}</span>
            </h6>

            {profileMsg && <div className="alert alert-success py-8 small">{profileMsg}</div>}
            {profileErr && <div className="alert alert-danger py-8 small">{profileErr}</div>}

            <form onSubmit={handleProfileSave} className="d-flex flex-column gap-12" data-testid="profile-edit-form">
              <div>
                <label className="form-label small fw-semibold">
                  {locale === "en" ? "Mobile Number *" : "মোবাইল নম্বর *"}
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="form-control rounded-12"
                />
              </div>
              <div>
                <label className="form-label small fw-semibold">
                  {locale === "en" ? "Guardian Phone" : "অভিভাবকের মোবাইল"}
                </label>
                <input
                  type="tel"
                  value={gPhone}
                  onChange={(e) => setGPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="form-control rounded-12"
                />
              </div>
              <div>
                <label className="form-label small fw-semibold">
                  {locale === "en" ? "Address" : "ঠিকানা"}
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="form-control rounded-12"
                />
              </div>
              <div>
                <label className="form-label small fw-semibold">
                  {locale === "en" ? "Profile Photo (JPG/PNG/WebP/GIF, max 5 MB)" : "প্রোফাইল ছবি (JPG/PNG/WebP/GIF, সর্বোচ্চ ৫ মেগাবাইট)"}
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                  className="form-control rounded-12"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="btn rounded-12 py-10 fw-semibold portal-btn-primary"
              >
                {savingProfile
                  ? locale === "en" ? "Saving..." : "সংরক্ষণ হচ্ছে..."
                  : locale === "en" ? "Save Profile Changes" : "পরিবর্তন সংরক্ষণ করুন"}
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-6" id="change-password">
          <div className={`portal-card p-24 h-100 ${authData.mustChangePassword ? "border border-2 border-warning" : ""}`}>
            <h6 className="fw-bold mb-14 d-flex align-items-center gap-8 portal-heading">
              <FaIcon name="lock-key" className="portal-accent-text" />
              <span>{locale === "en" ? "Change Password" : "পাসওয়ার্ড পরিবর্তন"}</span>
            </h6>

            {pwMsg && <div className="alert alert-success py-8 small">{pwMsg}</div>}
            {pwErr && <div className="alert alert-danger py-8 small">{pwErr}</div>}

            <form onSubmit={handlePasswordChange} className="d-flex flex-column gap-12" data-testid="profile-password-form">
              <div>
                <label className="form-label small fw-semibold">
                  {locale === "en" ? "Current Password *" : "বর্তমান পাসওয়ার্ড *"}
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="form-control rounded-12"
                />
              </div>
              <div>
                <label className="form-label small fw-semibold">
                  {locale === "en" ? "New Password * (min 8 chars)" : "নতুন পাসওয়ার্ড * (কমপক্ষে ৮ অক্ষর)"}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="form-control rounded-12"
                />
              </div>
              <div>
                <label className="form-label small fw-semibold">
                  {locale === "en" ? "Confirm New Password *" : "নতুন পাসওয়ার্ড নিশ্চিত করুন *"}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="form-control rounded-12"
                />
              </div>
              <button
                type="submit"
                disabled={savingPassword}
                className="btn rounded-12 py-10 fw-semibold portal-btn-primary"
              >
                {savingPassword
                  ? locale === "en" ? "Updating Password..." : "আপডেট হচ্ছে..."
                  : locale === "en" ? "Update Password" : "পাসওয়ার্ড আপডেট করুন"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
