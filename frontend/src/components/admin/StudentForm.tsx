"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ApiError, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";
import PriceBreakdownCard from "@/components/admin/PriceBreakdownCard";

export interface StudentCourseOption {
  id: number;
  name: string;
  courseduration?: string;
  coursefee?: number | string;
}

export interface StudentBatchOption {
  id: number;
  batchnum: string;
  IsActive?: number | string;
}

export interface StudentFormValues {
  course_id: string;
  branch_id: string;
  batch_id: string;
  sname: string;
  gender: string;
  dob: string;
  bloodgroup: string;
  religion: string;
  height: string;
  weight: string;
  phone: string;
  nid: string;
  last_school: string;
  f_name: string;
  f_phone: string;
  m_name: string;
  m_phone: string;
  g_name: string;
  g_phone: string;
  rel_g: string;
  discount: string;
  course_fee: string;
  ref: string;
  admission_date: string;
  IsActive: string;
  existingImage?: string | null;
}

interface StudentFormProps {
  mode: "create" | "edit";
  initialValues: StudentFormValues;
  courses: StudentCourseOption[];
  batches: StudentBatchOption[];
  leadId?: string;
  onSubmit: (formData: FormData) => Promise<void>;
}

const SECTIONS = [
  { id: "sec-student", num: 1, label: "Student Info", icon: "ph-user" },
  { id: "sec-academic", num: 2, label: "Academic", icon: "ph-graduation-cap" },
  { id: "sec-course", num: 3, label: "Course & Admission", icon: "ph-books" },
  { id: "sec-guardian", num: 4, label: "Guardian", icon: "ph-users" },
  { id: "sec-photo", num: 5, label: "Photo & Webcam", icon: "ph-camera" },
] as const;

export default function StudentForm({
  mode,
  initialValues,
  courses,
  batches,
  leadId,
  onSubmit,
}: StudentFormProps) {
  const [values, setValues] = useState<StudentFormValues>(initialValues);
  const [couponCode, setCouponCode] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [activeSection, setActiveSection] = useState<string>("sec-student");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [existingBroken, setExistingBroken] = useState(false);

  const [webcamMode, setWebcamMode] = useState(false);
  const [capturedImage, setCapturedImage] = useState("");
  const [webcamError, setWebcamError] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    setValues(initialValues);
    setExistingBroken(false);
  }, [initialValues]);

  useEffect(() => {
    if (!imageFile) {
      setLocalPreview(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setLocalPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  useEffect(() => {
    return () => stopWebcam();
  }, []);

  function stopWebcam() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  async function startWebcam() {
    setWebcamError("");
    setWebcamMode(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setWebcamError("Unable to access webcam. Please check camera permissions or upload a photo file instead.");
    }
  }

  function takeSnapshot() {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 300;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, 300, 300);
    setCapturedImage(canvas.toDataURL("image/jpeg", 0.92));
  }

  function setField<K extends keyof StudentFormValues>(key: K, val: StudentFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: val }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function handleCourseChange(val: string) {
    const found = courses.find((c) => String(c.id) === val);
    setValues((prev) => ({
      ...prev,
      course_id: val,
      course_fee: found?.coursefee !== undefined ? String(found.coursefee) : mode === "create" ? "" : prev.course_fee,
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.course_id;
      delete next.course_fee;
      return next;
    });
  }

  function firstErr(field: string): string | undefined {
    return fieldErrors[field]?.[0];
  }

  function jumpToSection(secId: string) {
    setActiveSection(secId);
    const el = document.getElementById(secId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const feeNum = Number(values.course_fee) || 0;
  const discNum = Number(values.discount) || 0;
  const computedBalance = Math.max(0, feeNum - feeNum * (discNum / 100));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFieldErrors({});

    try {
      const fd = new FormData();
      if (mode === "edit") {
        fd.append("_method", "PUT");
      }
      fd.append("course_id", values.course_id);
      fd.append("branch_id", values.branch_id);
      fd.append("batch_id", values.batch_id);
      fd.append("sname", values.sname.trim());
      fd.append("gender", values.gender);
      fd.append("dob", values.dob);
      fd.append("bloodgroup", values.bloodgroup);
      fd.append("religion", values.religion);
      fd.append("height", values.height.trim());
      fd.append("weight", values.weight.trim());
      fd.append("phone", values.phone.trim());
      fd.append("nid", values.nid.trim());
      fd.append("last_school", values.last_school.trim());
      fd.append("f_name", values.f_name.trim());
      fd.append("f_phone", values.f_phone.trim());
      fd.append("m_name", values.m_name.trim());
      fd.append("m_phone", values.m_phone.trim());
      fd.append("g_name", values.g_name.trim());
      fd.append("g_phone", values.g_phone.trim());
      fd.append("rel_g", values.rel_g.trim());
      fd.append("discount", String(discNum));
      fd.append("course_fee", values.course_fee !== "" ? String(feeNum) : "");
      if (mode === "create") {
        if (couponCode.trim()) fd.append("coupon_code", couponCode.trim().toUpperCase());
        if (leadId) fd.append("lead_id", leadId);
        if (overrideReason.trim()) fd.append("fee_override_reason", overrideReason.trim());
      }
      fd.append("balance", String(computedBalance));
      fd.append("ref", values.ref.trim());
      fd.append("admission_date", values.admission_date);
      fd.append("IsActive", values.IsActive);

      if (capturedImage) {
        fd.append("image2", capturedImage);
      } else if (imageFile) {
        fd.append("image", imageFile);
      }

      await onSubmit(fd);
      stopWebcam();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message || "Please correct the highlighted fields.");
        if (err.errors) {
          setFieldErrors(err.errors);
        }
      } else {
        setError(err instanceof Error ? err.message : "Failed to save student.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {/* 5-Section Jump Navigation Bar */}
      <div className="card mb-4 sticky-top shadow-sm" style={{ top: 10, zIndex: 20 }}>
        <div className="card-body py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex flex-wrap gap-1">
            {SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpToSection(sec.id)}
                className={`btn btn-sm ${activeSection === sec.id ? "btn-primary" : "btn-outline-secondary"}`}
              >
                <FaIcon name={sec.icon.replace(/^ph-/, "")} className="me-1" />
                {sec.num}. {sec.label}
              </button>
            ))}
          </div>
          <button className="btn btn-sm btn-success px-3" type="submit" disabled={saving}>
            {saving ? (mode === "create" ? "Saving..." : "Updating...") : mode === "create" ? "Add Student" : "Update Student"}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Section 1: Student Information */}
      <div id="sec-student" className="card mb-4" style={{ scrollMarginTop: 76 }}>
        <div className="card-header bg-primary text-white">
          <h5 className="mb-0 fs-6">
            <FaIcon name="user" className="me-2" />1. Student Information
          </h5>
        </div>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-8">
              <label className="form-label fw-semibold" htmlFor="sname">
                Student Name <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className={`form-control ${firstErr("sname") ? "is-invalid" : ""}`}
                id="sname"
                value={values.sname}
                onChange={(e) => setField("sname", e.target.value)}
                required
              />
              {firstErr("sname") && <div className="invalid-feedback">{firstErr("sname")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold" htmlFor="phone">
                Student Phone Number <span className="text-danger">*</span>
              </label>
              <input
                type="tel"
                className={`form-control ${firstErr("phone") ? "is-invalid" : ""}`}
                id="phone"
                placeholder="+880"
                value={values.phone}
                onChange={(e) => setField("phone", e.target.value)}
                required
              />
              {firstErr("phone") && <div className="invalid-feedback">{firstErr("phone")}</div>}
            </div>

            <div className="col-md-3">
              <label className="form-label fw-semibold" htmlFor="gender">
                Gender <span className="text-danger">*</span>
              </label>
              <select
                className={`form-select ${firstErr("gender") ? "is-invalid" : ""}`}
                id="gender"
                value={values.gender}
                onChange={(e) => setField("gender", e.target.value)}
                required
              >
                <option value="">--Select--</option>
                <option value="1">Male</option>
                <option value="2">Female</option>
                <option value="3">Other</option>
              </select>
              {firstErr("gender") && <div className="invalid-feedback">{firstErr("gender")}</div>}
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold" htmlFor="dob">
                Date of Birth
              </label>
              <input
                type="date"
                className={`form-control ${firstErr("dob") ? "is-invalid" : ""}`}
                id="dob"
                value={values.dob}
                onChange={(e) => setField("dob", e.target.value)}
              />
              {firstErr("dob") && <div className="invalid-feedback">{firstErr("dob")}</div>}
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold" htmlFor="bloodgroup">
                Blood Group
              </label>
              <select
                className={`form-select ${firstErr("bloodgroup") ? "is-invalid" : ""}`}
                id="bloodgroup"
                value={values.bloodgroup}
                onChange={(e) => setField("bloodgroup", e.target.value)}
              >
                <option value="">--Select--</option>
                <option value="1">A(+ve)</option>
                <option value="2">O(+ve)</option>
                <option value="3">B(+ve)</option>
                <option value="4">AB(+ve)</option>
                <option value="5">A(-ve)</option>
                <option value="6">O(-ve)</option>
                <option value="7">B(-ve)</option>
                <option value="8">AB(-ve)</option>
              </select>
              {firstErr("bloodgroup") && <div className="invalid-feedback">{firstErr("bloodgroup")}</div>}
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold" htmlFor="religion">
                Religion <span className="text-danger">*</span>
              </label>
              <select
                className={`form-select ${firstErr("religion") ? "is-invalid" : ""}`}
                id="religion"
                value={values.religion}
                onChange={(e) => setField("religion", e.target.value)}
                required
              >
                <option value="">--Select--</option>
                <option value="1">Islam</option>
                <option value="2">Hindu</option>
                <option value="3">Buddhist</option>
                <option value="4">Christian</option>
              </select>
              {firstErr("religion") && <div className="invalid-feedback">{firstErr("religion")}</div>}
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="nid">
                NID or Birth Certificate Number
              </label>
              <input
                type="text"
                className={`form-control ${firstErr("nid") ? "is-invalid" : ""}`}
                id="nid"
                placeholder="123456789"
                value={values.nid}
                onChange={(e) => setField("nid", e.target.value)}
              />
              {firstErr("nid") && <div className="invalid-feedback">{firstErr("nid")}</div>}
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold" htmlFor="height">
                Height
              </label>
              <input
                type="text"
                className="form-control"
                id="height"
                placeholder="Inches"
                value={values.height}
                onChange={(e) => setField("height", e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold" htmlFor="weight">
                Weight
              </label>
              <input
                type="text"
                className="form-control"
                id="weight"
                placeholder="Kilograms"
                value={values.weight}
                onChange={(e) => setField("weight", e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Academic Information */}
      <div id="sec-academic" className="card mb-4" style={{ scrollMarginTop: 76 }}>
        <div className="card-header bg-info text-white">
          <h5 className="mb-0 fs-6">
            <FaIcon name="graduation-cap" className="me-2" />2. Academic Information
          </h5>
        </div>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-12">
              <label className="form-label fw-semibold" htmlFor="last_school">
                Previous School or College
              </label>
              <input
                type="text"
                className={`form-control ${firstErr("last_school") ? "is-invalid" : ""}`}
                id="last_school"
                placeholder="School or College Name"
                value={values.last_school}
                onChange={(e) => setField("last_school", e.target.value)}
              />
              {firstErr("last_school") && <div className="invalid-feedback">{firstErr("last_school")}</div>}
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Course & Admission Information */}
      <div id="sec-course" className="card mb-4" style={{ scrollMarginTop: 76 }}>
        <div className="card-header bg-success text-white">
          <h5 className="mb-0 fs-6">
            <FaIcon name="books" className="me-2" />3. Course &amp; Admission Information
          </h5>
        </div>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label fw-semibold" htmlFor="course_id">
                Course <span className="text-danger">*</span>
              </label>
              <select
                className={`form-select ${firstErr("course_id") ? "is-invalid" : ""}`}
                id="course_id"
                value={values.course_id}
                onChange={(e) => handleCourseChange(e.target.value)}
                required
              >
                <option value="">--Select--</option>
                {courses.map((course) => (
                  <option key={course.id} value={String(course.id)}>
                    {course.name} - {course.courseduration || 0} Months
                  </option>
                ))}
              </select>
              {firstErr("course_id") && <div className="invalid-feedback">{firstErr("course_id")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold" htmlFor="branch_id">
                Branch <span className="text-danger">*</span>
              </label>
              <select
                className={`form-select ${firstErr("branch_id") ? "is-invalid" : ""}`}
                id="branch_id"
                value={values.branch_id}
                onChange={(e) => setField("branch_id", e.target.value)}
                required
              >
                <option value="">--Select--</option>
                <option value="1">Main Branch</option>
                <option value="2">Khaserhat Branch</option>
              </select>
              {firstErr("branch_id") && <div className="invalid-feedback">{firstErr("branch_id")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold" htmlFor="batch_id">
                Batch <span className="text-danger">*</span>
              </label>
              <select
                className={`form-select ${firstErr("batch_id") ? "is-invalid" : ""}`}
                id="batch_id"
                value={values.batch_id}
                onChange={(e) => setField("batch_id", e.target.value)}
                required
              >
                <option value="">--Select--</option>
                {batches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.batchnum}
                  </option>
                ))}
              </select>
              {firstErr("batch_id") && <div className="invalid-feedback">{firstErr("batch_id")}</div>}
            </div>

            <div className="col-md-3">
              <label className="form-label fw-semibold" htmlFor="course_fee">
                Course Fee <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className={`form-control bg-light ${firstErr("course_fee") ? "is-invalid" : ""}`}
                id="course_fee"
                placeholder="Auto-filled from course"
                value={values.course_fee}
                readOnly
                required
              />
              {firstErr("course_fee") && <div className="invalid-feedback">{firstErr("course_fee")}</div>}
              {feeNum > 0 && (
                <div className="small text-primary mt-1">
                  Net Payable: <strong>{computedBalance.toLocaleString("en-US", { minimumFractionDigits: 2 })} BDT</strong>
                </div>
              )}
            </div>
            <div className="col-md-2">
              <label className="form-label fw-semibold" htmlFor="discount">
                Discount (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                className={`form-control ${firstErr("discount") ? "is-invalid" : ""}`}
                id="discount"
                placeholder="0"
                value={values.discount}
                onChange={(e) => setField("discount", e.target.value)}
              />
              {firstErr("discount") && <div className="invalid-feedback">{firstErr("discount")}</div>}
            </div>
            {mode === "create" && values.course_id && (
              <div className="col-12 mt-2">
                <PriceBreakdownCard
                  courseId={values.course_id}
                  batchId={values.batch_id || null}
                  branchId={values.branch_id || null}
                  phone={values.phone}
                  leadId={leadId || null}
                  couponCode={couponCode}
                  onCouponChange={setCouponCode}
                  mode="admin"
                />
                {discNum > 0 && (
                  <div className="mt-2">
                    <label className="form-label small fw-semibold text-warning mb-1">
                      Manual Override Reason (wins over campaign/coupon; min 5 chars)
                    </label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. Executive Director approved scholarship"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                    />
                  </div>
                )}
              </div>
            )}
            <div className="col-md-3">
              <label className="form-label fw-semibold" htmlFor="admission_date">
                Admission Date <span className="text-danger">*</span>
              </label>
              <input
                type="date"
                className={`form-control ${firstErr("admission_date") ? "is-invalid" : ""}`}
                id="admission_date"
                value={values.admission_date}
                onChange={(e) => setField("admission_date", e.target.value)}
                required
              />
              {firstErr("admission_date") && <div className="invalid-feedback">{firstErr("admission_date")}</div>}
            </div>
            <div className="col-md-2">
              <label className="form-label fw-semibold" htmlFor="ref">
                Reference
              </label>
              <input
                type="text"
                className="form-control"
                id="ref"
                placeholder="e.g. SELF"
                value={values.ref}
                onChange={(e) => setField("ref", e.target.value)}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-semibold" htmlFor="IsActive">
                Student Status <span className="text-danger">*</span>
              </label>
              <select
                className={`form-select ${firstErr("IsActive") ? "is-invalid" : ""}`}
                id="IsActive"
                value={values.IsActive}
                onChange={(e) => setField("IsActive", e.target.value)}
                required
              >
                <option value="">--Select--</option>
                <option value="1">Regular</option>
                <option value="2">Irregular</option>
                <option value="3">Complete</option>
                <option value="4">Restricted</option>
                <option value="5">Postponed</option>
              </select>
              {firstErr("IsActive") && <div className="invalid-feedback">{firstErr("IsActive")}</div>}
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: Guardian Information */}
      <div id="sec-guardian" className="card mb-4" style={{ scrollMarginTop: 76 }}>
        <div className="card-header bg-warning text-dark">
          <h5 className="mb-0 fs-6">
            <FaIcon name="users" className="me-2" />4. Guardian Information
          </h5>
        </div>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="f_name">
                Father&apos;s Name
              </label>
              <input
                type="text"
                className="form-control"
                id="f_name"
                placeholder="Mr."
                value={values.f_name}
                onChange={(e) => setField("f_name", e.target.value)}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="f_phone">
                Father&apos;s Phone Number
              </label>
              <input
                type="tel"
                className="form-control"
                id="f_phone"
                placeholder="+880"
                value={values.f_phone}
                onChange={(e) => setField("f_phone", e.target.value)}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="m_name">
                Mother&apos;s Name
              </label>
              <input
                type="text"
                className="form-control"
                id="m_name"
                placeholder="Mrs."
                value={values.m_name}
                onChange={(e) => setField("m_name", e.target.value)}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold" htmlFor="m_phone">
                Mother&apos;s Phone Number
              </label>
              <input
                type="tel"
                className="form-control"
                id="m_phone"
                placeholder="+880"
                value={values.m_phone}
                onChange={(e) => setField("m_phone", e.target.value)}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold" htmlFor="g_name">
                Guardian&apos;s Name <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className={`form-control ${firstErr("g_name") ? "is-invalid" : ""}`}
                id="g_name"
                placeholder="Mr./Mrs."
                value={values.g_name}
                onChange={(e) => setField("g_name", e.target.value)}
                required
              />
              {firstErr("g_name") && <div className="invalid-feedback">{firstErr("g_name")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold" htmlFor="g_phone">
                Guardian&apos;s Phone Number <span className="text-danger">*</span>
              </label>
              <input
                type="tel"
                className={`form-control ${firstErr("g_phone") ? "is-invalid" : ""}`}
                id="g_phone"
                placeholder="+880"
                value={values.g_phone}
                onChange={(e) => setField("g_phone", e.target.value)}
                required
              />
              {firstErr("g_phone") && <div className="invalid-feedback">{firstErr("g_phone")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold" htmlFor="rel_g">
                Relation with Guardian <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className={`form-control ${firstErr("rel_g") ? "is-invalid" : ""}`}
                id="rel_g"
                placeholder="e.g. Father, Mother, Brother"
                value={values.rel_g}
                onChange={(e) => setField("rel_g", e.target.value)}
                required
              />
              {firstErr("rel_g") && <div className="invalid-feedback">{firstErr("rel_g")}</div>}
            </div>
          </div>
        </div>
      </div>

      {/* Section 5: Photo & Webcam */}
      <div id="sec-photo" className="card mb-4" style={{ scrollMarginTop: 76 }}>
        <div className="card-header bg-secondary text-white">
          <h5 className="mb-0 fs-6">
            <FaIcon name="camera" className="me-2" />5. Photo &amp; Webcam
          </h5>
        </div>
        <div className="card-body">
          <div className="row g-3 align-items-end">
            {!webcamMode && (
              <div className="col-md-8">
                <label className="form-label fw-semibold" htmlFor="image-tag">
                  Student Photo
                </label>
                <input
                  type="file"
                  className={`form-control ${firstErr("image") ? "is-invalid" : ""}`}
                  id="image-tag"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                />
                <div className="form-text">JPG, PNG, WebP, or GIF (max 5 MB). Leave blank on edit to preserve existing photo.</div>
                {firstErr("image") && <div className="invalid-feedback d-block">{firstErr("image")}</div>}
              </div>
            )}
            <div className={webcamMode ? "col-md-4" : "col-md-4"}>
              {!webcamMode ? (
                <button type="button" id="take-photo" className="btn btn-warning w-100" onClick={startWebcam}>
                  <FaIcon name="camera" className="me-1" />Take Photo via Webcam
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-outline-secondary w-100"
                  onClick={() => {
                    stopWebcam();
                    setWebcamMode(false);
                    setCapturedImage("");
                  }}
                >
                  Switch to File Upload
                </button>
              )}
            </div>
          </div>

          {firstErr("image2") && <div className="alert alert-danger mt-3 mb-0">{firstErr("image2")}</div>}

          {!webcamMode && (localPreview || (values.existingImage && !existingBroken)) && (
            <div className="mt-3 d-flex align-items-center gap-3">
              <img
                src={localPreview || assetUrl(values.existingImage)}
                alt={values.sname || "Student"}
                className="img-thumbnail"
                style={{ height: 140, width: 140, objectFit: "cover" }}
                onError={() => {
                  if (!localPreview) setExistingBroken(true);
                }}
              />
              {imageFile && (
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setImageFile(null)}>
                  Clear Selected Photo
                </button>
              )}
            </div>
          )}

          {webcamMode && (
            <div className="row g-3 mt-2 border rounded p-3 bg-light">
              {webcamError && <div className="col-12 alert alert-warning mb-2">{webcamError}</div>}
              <div className="col-md-6">
                <video ref={videoRef} autoPlay playsInline className="w-100 rounded border bg-dark" style={{ maxHeight: 240 }} />
                <button type="button" className="btn btn-success btn-sm mt-2" onClick={takeSnapshot}>
                  Take Picture
                </button>
              </div>
              <div className="col-md-6">
                <div className="p-2 border rounded bg-white text-center d-flex align-items-center justify-content-center" style={{ minHeight: 240 }}>
                  {capturedImage ? (
                    <img src={capturedImage} alt="Captured" className="img-fluid rounded" style={{ maxHeight: 220 }} />
                  ) : (
                    <span className="text-muted small">Your captured photo will appear here...</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="d-flex align-items-center gap-2 mb-4">
        <button className="btn btn-primary px-4" type="submit" disabled={saving}>
          {saving ? (mode === "create" ? "Saving..." : "Updating...") : mode === "create" ? "Add Student" : "Update Student Info"}
        </button>
        <Link className="btn btn-secondary" href="/admin/students">
          Cancel
        </Link>
      </div>
    </form>
  );
}
