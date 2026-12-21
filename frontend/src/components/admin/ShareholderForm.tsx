"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ApiError, assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

export interface ShareholderFormValues {
  name: string;
  designation: string;
  email: string;
  phone: string;
  address: string;
  dob: string;
  gender: string;
  shareType: string;
  isActive: string;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_branch: string;
  bank_routing_number: string;
  nominee_name: string;
  nominee_relation: string;
  nominee_phone: string;
  image?: string | null;
  nid?: string | null;
  nid_back?: string | null;
  nominee_photo?: string | null;
}

interface ShareholderFormProps {
  mode: "create" | "edit";
  initialValues?: Partial<ShareholderFormValues>;
  onSubmit: (formData: FormData) => Promise<void>;
}

const DEFAULT_VALUES: ShareholderFormValues = {
  name: "",
  designation: "",
  email: "",
  phone: "",
  address: "",
  dob: "",
  gender: "",
  shareType: "",
  isActive: "1",
  bank_name: "",
  bank_account_name: "",
  bank_account_number: "",
  bank_branch: "",
  bank_routing_number: "",
  nominee_name: "",
  nominee_relation: "",
  nominee_phone: "",
  image: null,
  nid: null,
  nid_back: null,
  nominee_photo: null,
};

interface ImageUploadFieldProps {
  id: string;
  label: string;
  existingPath?: string | null;
  selectedFile: File | null;
  onChange: (file: File | null) => void;
  fieldError?: string;
}

function ImageUploadField({
  id,
  label,
  existingPath,
  selectedFile,
  onChange,
  fieldError,
}: ImageUploadFieldProps) {
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [brokenExisting, setBrokenExisting] = useState(false);

  useEffect(() => {
    setBrokenExisting(false);
  }, [existingPath]);

  useEffect(() => {
    if (!selectedFile) {
      setLocalPreview(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setLocalPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const previewUrl = localPreview || (existingPath && !brokenExisting ? assetUrl(existingPath) : null);

  return (
    <div className="mb-3">
      <label htmlFor={id} className="form-label fw-semibold">
        {label}
      </label>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className={`form-control ${fieldError ? "is-invalid" : ""}`}
        onChange={(e) => onChange(e.target.files?.[0] || null)}
      />
      <div className="form-text">JPG, PNG, WebP, or GIF (max 5 MB). Leave empty on edit to keep existing file.</div>
      {fieldError && <div className="invalid-feedback d-block">{fieldError}</div>}

      {previewUrl ? (
        <div className="mt-2 d-flex align-items-center gap-2">
          <img
            src={previewUrl}
            alt={label}
            style={{ maxHeight: 110, maxWidth: 180, objectFit: "cover" }}
            className="rounded border bg-light"
            onError={() => {
              if (!localPreview) setBrokenExisting(true);
            }}
          />
          {selectedFile && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => onChange(null)}
            >
              Clear
            </button>
          )}
        </div>
      ) : existingPath && brokenExisting ? (
        <div className="mt-2 small text-muted border rounded px-2 py-1 d-inline-block bg-light">
          Stored file not found on disk ({existingPath}) — upload a new image to replace.
        </div>
      ) : null}
    </div>
  );
}

export default function ShareholderForm({ mode, initialValues, onSubmit }: ShareholderFormProps) {
  const [values, setValues] = useState<ShareholderFormValues>({
    ...DEFAULT_VALUES,
    ...initialValues,
    shareType: initialValues?.shareType != null ? String(initialValues.shareType) : DEFAULT_VALUES.shareType,
    isActive:
      initialValues?.isActive !== undefined && initialValues?.isActive !== null
        ? String(initialValues.isActive)
        : DEFAULT_VALUES.isActive,
    dob: initialValues?.dob ? String(initialValues.dob).slice(0, 10) : "",
    gender: initialValues?.gender ? String(initialValues.gender).toLowerCase() : "",
  });

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [nomineePhotoFile, setNomineePhotoFile] = useState<File | null>(null);
  const [nidFrontFile, setNidFrontFile] = useState<File | null>(null);
  const [nidBackFile, setNidBackFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function setField<K extends keyof ShareholderFormValues>(key: K, val: ShareholderFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: val }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function firstErr(field: string): string | undefined {
    return fieldErrors[field]?.[0];
  }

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

      // Personal
      fd.append("name", values.name.trim());
      fd.append("designation", values.designation.trim());
      fd.append("email", values.email.trim());
      fd.append("phone", values.phone.trim());
      fd.append("address", values.address.trim());
      fd.append("dob", values.dob);
      fd.append("gender", values.gender);
      fd.append("shareType", values.shareType);
      fd.append("isActive", values.isActive);

      // Bank
      fd.append("bank_name", values.bank_name.trim());
      fd.append("bank_account_name", values.bank_account_name.trim());
      fd.append("bank_account_number", values.bank_account_number.trim());
      fd.append("bank_branch", values.bank_branch.trim());
      fd.append("bank_routing_number", values.bank_routing_number.trim());

      // Nominee
      fd.append("nominee_name", values.nominee_name.trim());
      fd.append("nominee_relation", values.nominee_relation.trim());
      fd.append("nominee_phone", values.nominee_phone.trim());

      // Files — only append when newly selected so edit preserves stored paths
      if (photoFile) fd.append("image", photoFile);
      if (nomineePhotoFile) fd.append("nominee_photo", nomineePhotoFile);
      if (nidFrontFile) fd.append("nid", nidFrontFile);
      if (nidBackFile) fd.append("nid_back", nidBackFile);

      await onSubmit(fd);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message || "Validation failed.");
        if (err.errors) {
          setFieldErrors(err.errors);
        }
      } else {
        setError(err instanceof Error ? err.message : "Failed to save shareholder.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && <div className="alert alert-danger">{error}</div>}

      {/* Section 1: Personal Information */}
      <div className="card mb-4">
        <div className="card-header bg-primary text-white">
          <h5 className="mb-0 fs-6">
            <FaIcon name="user" className="me-2" />1. Personal Information
          </h5>
        </div>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold">
                Full Name <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                name="name"
                className={`form-control ${firstErr("name") ? "is-invalid" : ""}`}
                value={values.name}
                onChange={(e) => setField("name", e.target.value)}
                required
              />
              {firstErr("name") && <div className="invalid-feedback">{firstErr("name")}</div>}
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">
                Designation <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                name="designation"
                className={`form-control ${firstErr("designation") ? "is-invalid" : ""}`}
                value={values.designation}
                onChange={(e) => setField("designation", e.target.value)}
                required
              />
              {firstErr("designation") && <div className="invalid-feedback">{firstErr("designation")}</div>}
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">
                Phone Number <span className="text-danger">*</span>
              </label>
              <input
                type="tel"
                name="phone"
                placeholder="+880"
                className={`form-control ${firstErr("phone") ? "is-invalid" : ""}`}
                value={values.phone}
                onChange={(e) => setField("phone", e.target.value)}
                required
              />
              {firstErr("phone") && <div className="invalid-feedback">{firstErr("phone")}</div>}
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">
                Email <span className="text-secondary fw-normal">(if any)</span>
              </label>
              <input
                type="email"
                name="email"
                className={`form-control ${firstErr("email") ? "is-invalid" : ""}`}
                value={values.email}
                onChange={(e) => setField("email", e.target.value)}
              />
              {firstErr("email") && <div className="invalid-feedback">{firstErr("email")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">Date of Birth</label>
              <input
                type="date"
                name="dob"
                className={`form-control ${firstErr("dob") ? "is-invalid" : ""}`}
                value={values.dob}
                onChange={(e) => setField("dob", e.target.value)}
              />
              {firstErr("dob") && <div className="invalid-feedback">{firstErr("dob")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">Gender</label>
              <select
                name="gender"
                className={`form-select ${firstErr("gender") ? "is-invalid" : ""}`}
                value={values.gender}
                onChange={(e) => setField("gender", e.target.value)}
              >
                <option value="">--Select--</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
              {firstErr("gender") && <div className="invalid-feedback">{firstErr("gender")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">
                Investment Type <span className="text-danger">*</span>
              </label>
              <select
                name="shareType"
                className={`form-select ${firstErr("shareType") ? "is-invalid" : ""}`}
                value={values.shareType}
                onChange={(e) => setField("shareType", e.target.value)}
                required
              >
                <option value="">--Select--</option>
                <option value="1">Shareholder</option>
                <option value="2">Investor</option>
                <option value="3">Owner</option>
              </select>
              {firstErr("shareType") && <div className="invalid-feedback">{firstErr("shareType")}</div>}
            </div>
            <div className="col-md-8">
              <label className="form-label fw-semibold">
                Address <span className="text-danger">*</span>
              </label>
              <textarea
                name="address"
                rows={2}
                className={`form-control ${firstErr("address") ? "is-invalid" : ""}`}
                value={values.address}
                onChange={(e) => setField("address", e.target.value)}
                required
              />
              {firstErr("address") && <div className="invalid-feedback">{firstErr("address")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">
                Status <span className="text-danger">*</span>
              </label>
              <select
                name="isActive"
                className={`form-select ${firstErr("isActive") ? "is-invalid" : ""}`}
                value={values.isActive}
                onChange={(e) => setField("isActive", e.target.value)}
                required
              >
                <option value="">--Select--</option>
                <option value="1">Active</option>
                <option value="2">Pending</option>
                <option value="0">Inactive</option>
                <option value="3">Postponed</option>
              </select>
              {firstErr("isActive") && <div className="invalid-feedback">{firstErr("isActive")}</div>}
            </div>
            <div className="col-md-12">
              <ImageUploadField
                id="shareholder-photo"
                label="Investor Photo"
                existingPath={values.image}
                selectedFile={photoFile}
                onChange={setPhotoFile}
                fieldError={firstErr("image")}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Bank Information */}
      <div className="card mb-4">
        <div className="card-header bg-success text-white">
          <h5 className="mb-0 fs-6">
            <FaIcon name="bank" className="me-2" />2. Bank Information
          </h5>
        </div>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold">Bank Name</label>
              <input
                type="text"
                name="bank_name"
                className={`form-control ${firstErr("bank_name") ? "is-invalid" : ""}`}
                value={values.bank_name}
                onChange={(e) => setField("bank_name", e.target.value)}
                placeholder="e.g. Islami Bank Bangladesh PLC"
              />
              {firstErr("bank_name") && <div className="invalid-feedback">{firstErr("bank_name")}</div>}
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">Account Name</label>
              <input
                type="text"
                name="bank_account_name"
                className={`form-control ${firstErr("bank_account_name") ? "is-invalid" : ""}`}
                value={values.bank_account_name}
                onChange={(e) => setField("bank_account_name", e.target.value)}
              />
              {firstErr("bank_account_name") && <div className="invalid-feedback">{firstErr("bank_account_name")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">Account Number</label>
              <input
                type="text"
                name="bank_account_number"
                className={`form-control ${firstErr("bank_account_number") ? "is-invalid" : ""}`}
                value={values.bank_account_number}
                onChange={(e) => setField("bank_account_number", e.target.value)}
              />
              {firstErr("bank_account_number") && <div className="invalid-feedback">{firstErr("bank_account_number")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">Branch</label>
              <input
                type="text"
                name="bank_branch"
                className={`form-control ${firstErr("bank_branch") ? "is-invalid" : ""}`}
                value={values.bank_branch}
                onChange={(e) => setField("bank_branch", e.target.value)}
              />
              {firstErr("bank_branch") && <div className="invalid-feedback">{firstErr("bank_branch")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">Routing Number</label>
              <input
                type="text"
                name="bank_routing_number"
                className={`form-control ${firstErr("bank_routing_number") ? "is-invalid" : ""}`}
                value={values.bank_routing_number}
                onChange={(e) => setField("bank_routing_number", e.target.value)}
              />
              {firstErr("bank_routing_number") && <div className="invalid-feedback">{firstErr("bank_routing_number")}</div>}
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Nominee Information */}
      <div className="card mb-4">
        <div className="card-header bg-info text-white">
          <h5 className="mb-0 fs-6">
            <FaIcon name="users-three" className="me-2" />3. Nominee Information
          </h5>
        </div>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label fw-semibold">Nominee Name</label>
              <input
                type="text"
                name="nominee_name"
                className={`form-control ${firstErr("nominee_name") ? "is-invalid" : ""}`}
                value={values.nominee_name}
                onChange={(e) => setField("nominee_name", e.target.value)}
              />
              {firstErr("nominee_name") && <div className="invalid-feedback">{firstErr("nominee_name")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">Relation</label>
              <input
                type="text"
                name="nominee_relation"
                placeholder="e.g. Spouse, Father, Brother"
                className={`form-control ${firstErr("nominee_relation") ? "is-invalid" : ""}`}
                value={values.nominee_relation}
                onChange={(e) => setField("nominee_relation", e.target.value)}
              />
              {firstErr("nominee_relation") && <div className="invalid-feedback">{firstErr("nominee_relation")}</div>}
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold">Nominee Phone</label>
              <input
                type="tel"
                name="nominee_phone"
                placeholder="+880"
                className={`form-control ${firstErr("nominee_phone") ? "is-invalid" : ""}`}
                value={values.nominee_phone}
                onChange={(e) => setField("nominee_phone", e.target.value)}
              />
              {firstErr("nominee_phone") && <div className="invalid-feedback">{firstErr("nominee_phone")}</div>}
            </div>
            <div className="col-md-12">
              <ImageUploadField
                id="nominee-photo"
                label="Nominee Photo"
                existingPath={values.nominee_photo}
                selectedFile={nomineePhotoFile}
                onChange={setNomineePhotoFile}
                fieldError={firstErr("nominee_photo")}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: Documents (NID Front & Back) */}
      <div className="card mb-4">
        <div className="card-header bg-secondary text-white">
          <h5 className="mb-0 fs-6">
            <FaIcon name="identification-card" className="me-2" />4. Documents (NID / Passport)
          </h5>
        </div>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-6">
              <ImageUploadField
                id="nid-front"
                label="NID Front / Passport"
                existingPath={values.nid}
                selectedFile={nidFrontFile}
                onChange={setNidFrontFile}
                fieldError={firstErr("nid")}
              />
            </div>
            <div className="col-md-6">
              <ImageUploadField
                id="nid-back"
                label="NID Back"
                existingPath={values.nid_back}
                selectedFile={nidBackFile}
                onChange={setNidBackFile}
                fieldError={firstErr("nid_back")}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="d-flex align-items-center gap-2 mb-4">
        <button className="btn btn-primary px-4" type="submit" disabled={saving}>
          {saving ? (mode === "create" ? "Saving..." : "Updating...") : mode === "create" ? "Save Investor" : "Update Info"}
        </button>
        <Link className="btn btn-secondary" href="/admin/shareholder">
          Cancel
        </Link>
      </div>
    </form>
  );
}
