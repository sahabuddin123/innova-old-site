"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import WebcamCaptureModal from "@/components/admin/WebcamCaptureModal";
import { InvoiceImageWithFallback } from "@/components/admin/FinanceEntryStatusBadge";
import { ApiError, apiFetch } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";
import { FormSkeleton } from "@/components/ui/Skeleton";

interface BranchOption {
  id: number;
  bname: string;
}

interface CategoryOption {
  id: number;
  branch_id?: number | null;
  categoris: string;
}

interface FinanceRecord {
  id: number;
  branch_id?: number | null;
  categoris_id?: number | null;
  bookNO?: string | null;
  invoiceID?: string | null;
  invoiceDate?: string | null;
  createDate?: string | null;
  title?: string | null;
  seller?: string | null;
  recever?: string | null;
  description?: string | null;
  amount?: string | number | null;
  IsActive?: number | null;
  image?: string | null;
}

interface FinanceFormPageProps {
  kind: "income" | "expense";
  mode: "create" | "edit";
  recordId?: string;
}

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/pjpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export default function FinanceFormPage({ kind, mode, recordId }: FinanceFormPageProps) {
  const router = useRouter();
  const isIncome = kind === "income";
  const endpoint = isIncome ? "/admin/incomes" : "/admin/expenses";
  const catEndpoint = isIncome ? "/admin/income-categories" : "/admin/expense-categories";
  const backPath = isIncome ? "/admin/income" : "/admin/expance";
  const activeKey = isIncome ? "incomes" : "expenses";
  const label = isIncome ? "Income" : "Expense";

  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loadingCats, setLoadingCats] = useState(false);
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [feeCategoryIds, setFeeCategoryIds] = useState<number[]>([]);
  const [autoIncomeEnabled, setAutoIncomeEnabled] = useState(false);

  const [branchId, setBranchId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [bookNo, setBookNo] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [createDate, setCreateDate] = useState("");
  const [title, setTitle] = useState("");
  const [recever, setRecever] = useState("");
  const [seller, setSeller] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState("1");
  const [description, setDescription] = useState("");
  const [manualOverrideReason, setManualOverrideReason] = useState("");

  const [existingImage, setExistingImage] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    apiFetch<BranchOption[]>("/admin/branches?per_page=500", { authRole: "admin" })
      .then((res) => setBranches(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
    if (isIncome) {
      apiFetch<{ auto_income_enabled: boolean; fee_category_ids: number[] }>("/admin/incomes/fee-category-meta", {
        authRole: "admin",
      })
        .then((res) => {
          setAutoIncomeEnabled(Boolean(res.data?.auto_income_enabled));
          setFeeCategoryIds(Array.isArray(res.data?.fee_category_ids) ? res.data.fee_category_ids : []);
        })
        .catch(() => {});
    }
  }, [isIncome]);

  const isFeeCategoryWarning =
    isIncome && mode === "create" && autoIncomeEnabled && Boolean(categoryId) && feeCategoryIds.includes(Number(categoryId));

  const loadBranchCategories = async (bId: string) => {
    if (!bId) {
      setCategories([]);
      return;
    }
    setLoadingCats(true);
    try {
      const res = await apiFetch<CategoryOption[]>(
        `${catEndpoint}?branch_id=${encodeURIComponent(bId)}&per_page=500`,
        { authRole: "admin" }
      );
      setCategories(Array.isArray(res.data) ? res.data : []);
    } catch {
      setCategories([]);
    } finally {
      setLoadingCats(false);
    }
  };

  useEffect(() => {
    if (mode !== "edit" || !recordId) return;
    let active = true;
    apiFetch<FinanceRecord>(`${endpoint}/${recordId}`, { authRole: "admin" })
      .then(async (res) => {
        if (!active) return;
        const r = res.data;
        if (!r) return;
        const bStr = r.branch_id ? String(r.branch_id) : "";
        setBranchId(bStr);
        if (bStr) {
          await loadBranchCategories(bStr);
        }
        if (!active) return;
        setCategoryId(r.categoris_id ? String(r.categoris_id) : "");
        setBookNo(r.bookNO || "");
        setInvoiceId(r.invoiceID || "");
        setInvoiceDate(r.invoiceDate ? String(r.invoiceDate).slice(0, 10) : "");
        setCreateDate(r.createDate ? String(r.createDate).slice(0, 10) : "");
        setTitle(r.title || "");
        setRecever(r.recever || "");
        setSeller(r.seller || "");
        setAmount(r.amount !== null && r.amount !== undefined ? String(r.amount) : "");
        setStatus(r.IsActive ? String(r.IsActive) : "1");
        setDescription(r.description || "");
        setExistingImage(r.image || null);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load record.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, recordId, endpoint]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleBranchChange(nextBranchId: string) {
    setBranchId(nextBranchId);
    setCategoryId("");
    setFieldErrors((p) => {
      const n = { ...p };
      delete n.branch_id;
      delete n.categoris_id;
      return n;
    });
    loadBranchCategories(nextBranchId);
  }

  function handleSelectImageFile(file: File | null) {
    setFieldErrors((p) => {
      const n = { ...p };
      delete n.image;
      return n;
    });

    if (!file) {
      setImageFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      return;
    }

    const mime = file.type.toLowerCase();
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!ALLOWED_IMAGE_TYPES.includes(mime) || ext === "svg" || mime === "image/svg+xml") {
      setImageFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setFieldErrors((p) => ({
        ...p,
        image: ["Only JPG, PNG, or WebP images are allowed (SVG and scripts are rejected)."],
      }));
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setImageFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setFieldErrors((p) => ({
        ...p,
        image: ["Invoice image must not exceed 5 MB."],
      }));
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function validateClient(): Record<string, string[]> {
    const errs: Record<string, string[]> = {};
    if (!branchId) errs.branch_id = ["Please select a branch."];
    if (!categoryId) errs.categoris_id = ["Please select a category."];
    if (!invoiceDate) errs.invoiceDate = ["Invoice date is required."];
    if (!createDate) errs.createDate = ["Entry date is required."];
    if (!title.trim()) errs.title = ["Title / memo heading is required."];
    if (!description.trim()) errs.description = ["Description is required."];
    const numAmount = Number(amount);
    if (!amount.trim() || Number.isNaN(numAmount) || numAmount <= 0) {
      errs.amount = ["Amount must be greater than 0."];
    }
    if (!["1", "2", "3"].includes(status)) {
      errs.IsActive = ["Please select a valid status."];
    }
    if (isFeeCategoryWarning && manualOverrideReason.trim().length < 5) {
      errs.manual_override_reason = [
        "Fee categories auto-post from fee collection — please provide a reason (min 5 chars).",
      ];
    }
    return errs;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const clientErrs = validateClient();
    if (Object.keys(clientErrs).length > 0) {
      setFieldErrors(clientErrs);
      setError("Please fix the highlighted required fields.");
      return;
    }

    setSaving(true);
    setFieldErrors({});
    try {
      const targetUrl = mode === "edit" && recordId ? `${endpoint}/${recordId}` : endpoint;
      if (imageFile) {
        const fd = new FormData();
        if (mode === "edit") fd.append("_method", "PUT");
        fd.append("branch_id", branchId);
        fd.append("categoris_id", categoryId);
        if (isIncome && bookNo.trim() !== "") fd.append("bookNO", bookNo.trim());
        if (isIncome && manualOverrideReason.trim() !== "") {
          fd.append("manual_override_reason", manualOverrideReason.trim());
        }
        if (invoiceId.trim() !== "") fd.append("invoiceID", invoiceId.trim());
        fd.append("invoiceDate", invoiceDate);
        fd.append("createDate", createDate);
        fd.append("title", title.trim());
        fd.append("recever", recever.trim());
        fd.append("seller", seller.trim());
        fd.append("amount", amount.trim());
        fd.append("IsActive", status);
        fd.append("description", description.trim());
        fd.append("image", imageFile);

        await apiFetch(targetUrl, { method: "POST", body: fd, authRole: "admin" });
      } else {
        const payload: Record<string, unknown> = {
          branch_id: Number(branchId),
          categoris_id: Number(categoryId),
          invoiceID: invoiceId.trim() || null,
          invoiceDate,
          createDate,
          title: title.trim(),
          recever: recever.trim() || null,
          seller: seller.trim() || null,
          amount: Number(amount),
          IsActive: Number(status),
          description: description.trim(),
        };
        if (isIncome) {
          payload.bookNO = bookNo.trim() || null;
          if (manualOverrideReason.trim() !== "") {
            payload.manual_override_reason = manualOverrideReason.trim();
          }
        }

        await apiFetch(targetUrl, {
          method: mode === "edit" ? "PUT" : "POST",
          body: payload,
          authRole: "admin",
        });
      }
      router.push(backPath);
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setFieldErrors(err.errors);
        const firstMsg = Object.values(err.errors).flat()[0];
        setError(firstMsg || err.message);
      } else {
        setError(err instanceof Error ? err.message : "Save failed.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey={activeKey}>
      <div className="d-sm-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name={isIncome ? "arrow-circle-down-left" : "arrow-circle-up-right"} className="me-2" />
          {mode === "edit" ? `Edit ${label} #${recordId}` : isIncome ? "ইনকাম ফর্ম (Create Income)" : "Create Expense"}
        </h1>
        <Link href={backPath} className="btn btn-secondary">
          Back
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-md-11 mx-auto">
          <div className="tile">
            <h3 className="tile-title mb-3">
              {isIncome ? "ইনকাম ফর্ম (Income Details)" : "ব্যয়ের ফর্ম (Expense Details)"}
            </h3>

            {loading ? (
              <FormSkeleton groups={1} fieldsPerGroup={8} />
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                <div className="row g-3">
                  {/* Branch */}
                  <div className="col-md-4">
                    <label htmlFor="branch_id" className="form-label fw-semibold">
                      শাখার নাম (Branch) <span className="text-danger">*</span>
                    </label>
                    <select
                      id="branch_id"
                      className={`form-select ${fieldErrors.branch_id ? "is-invalid" : ""}`}
                      value={branchId}
                      onChange={(e) => handleBranchChange(e.target.value)}
                    >
                      <option value="">শাখা নির্ধারণ করুন (Select Branch)</option>
                      {branches.map((b) => (
                        <option key={b.id} value={String(b.id)}>
                          {b.bname}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.branch_id?.[0] && (
                      <div className="invalid-feedback">{fieldErrors.branch_id[0]}</div>
                    )}
                  </div>

                  {/* Cascading Category */}
                  <div className="col-md-4">
                    <label htmlFor="categoris_id" className="form-label fw-semibold">
                      {isIncome ? "আয়ের খাত (Income Category)" : "ব্যয়ের খাত (Expense Category)"}{" "}
                      <span className="text-danger">*</span>
                    </label>
                    <select
                      id="categoris_id"
                      className={`form-select ${fieldErrors.categoris_id ? "is-invalid" : ""}`}
                      value={categoryId}
                      disabled={!branchId || loadingCats}
                      onChange={(e) => setCategoryId(e.target.value)}
                    >
                      <option value="">
                        {!branchId
                          ? "প্রথমে শাখা নির্ধারণ করুন (Select branch first)"
                          : loadingCats
                          ? "Loading categories..."
                          : "-- Select Category --"}
                      </option>
                      {categories.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.categoris}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.categoris_id?.[0] && (
                      <div className="invalid-feedback">{fieldErrors.categoris_id[0]}</div>
                    )}
                  </div>

                  {/* Book No (Income only) */}
                  {isIncome && (
                    <div className="col-md-4">
                      <label htmlFor="bookNO" className="form-label fw-semibold">
                        বই নং (Book No)
                      </label>
                      <input
                        id="bookNO"
                        type="text"
                        className="form-control"
                        placeholder="e.g. 123"
                        value={bookNo}
                        onChange={(e) => setBookNo(e.target.value)}
                      />
                    </div>
                  )}

                  {/* Invoice ID */}
                  <div className={isIncome ? "col-md-3" : "col-md-4"}>
                    <label htmlFor="invoiceID" className="form-label fw-semibold">
                      মেমো নং (Invoice ID)
                    </label>
                    <input
                      id="invoiceID"
                      type="text"
                      className="form-control"
                      placeholder="e.g. INV-1001"
                      value={invoiceId}
                      onChange={(e) => setInvoiceId(e.target.value)}
                    />
                  </div>

                  {/* Invoice Date */}
                  <div className={isIncome ? "col-md-3" : "col-md-4"}>
                    <label htmlFor="invoiceDate" className="form-label fw-semibold">
                      মেমো তারিখ (Invoice Date) <span className="text-danger">*</span>
                    </label>
                    <input
                      id="invoiceDate"
                      type="date"
                      className={`form-control ${fieldErrors.invoiceDate ? "is-invalid" : ""}`}
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                    />
                    {fieldErrors.invoiceDate?.[0] && (
                      <div className="invalid-feedback">{fieldErrors.invoiceDate[0]}</div>
                    )}
                    {invoiceDate && (() => {
                      const d = new Date(invoiceDate + "T00:00:00");
                      const limit = new Date();
                      limit.setFullYear(limit.getFullYear() + 1);
                      return !Number.isNaN(d.getTime()) && d > limit;
                    })() && (
                      <div className="alert alert-warning py-1 px-2 small mt-2 mb-0" role="alert">
                        Warning: Invoice date is more than 1 year in the future ({invoiceDate}). Please double-check for a year typo before saving.
                      </div>
                    )}
                  </div>

                  {/* Title / Memo */}
                  <div className={isIncome ? "col-md-6" : "col-md-8"}>
                    <label htmlFor="title" className="form-label fw-semibold">
                      মেমো শিরোনাম (Title / Memo) <span className="text-danger">*</span>
                    </label>
                    <input
                      id="title"
                      type="text"
                      className={`form-control ${fieldErrors.title ? "is-invalid" : ""}`}
                      placeholder="Enter invoice title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                    {fieldErrors.title?.[0] && <div className="invalid-feedback">{fieldErrors.title[0]}</div>}
                  </div>

                  {/* Received From / Buyer */}
                  <div className="col-md-6">
                    <label htmlFor="recever" className="form-label fw-semibold">
                      {isIncome
                        ? "ক্রেতার নাম (Received From / Buyer)"
                        : "ক্রেতার নাম (Buyer / Paid To)"}
                    </label>
                    <input
                      id="recever"
                      type="text"
                      className="form-control"
                      placeholder="Name"
                      value={recever}
                      onChange={(e) => setRecever(e.target.value)}
                    />
                  </div>

                  {/* Seller / Accounts */}
                  <div className="col-md-6">
                    <label htmlFor="seller" className="form-label fw-semibold">
                      বিক্রেতার নাম (Seller / Accounts)
                    </label>
                    <input
                      id="seller"
                      type="text"
                      className="form-control"
                      placeholder="Seller or accounts name"
                      value={seller}
                      onChange={(e) => setSeller(e.target.value)}
                    />
                  </div>

                  {/* Amount */}
                  <div className="col-md-4">
                    <label htmlFor="amount" className="form-label fw-semibold">
                      টাকার পরিমাণ (Amount) <span className="text-danger">*</span>
                    </label>
                    <input
                      id="amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      className={`form-control ${fieldErrors.amount ? "is-invalid" : ""}`}
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                    {fieldErrors.amount?.[0] && <div className="invalid-feedback">{fieldErrors.amount[0]}</div>}
                  </div>

                  {/* Entry Date */}
                  <div className="col-md-4">
                    <label htmlFor="createDate" className="form-label fw-semibold">
                      এন্ট্রি তারিখ (Entry Date) <span className="text-danger">*</span>
                    </label>
                    <input
                      id="createDate"
                      type="date"
                      className={`form-control ${fieldErrors.createDate ? "is-invalid" : ""}`}
                      value={createDate}
                      onChange={(e) => setCreateDate(e.target.value)}
                    />
                    {fieldErrors.createDate?.[0] && (
                      <div className="invalid-feedback">{fieldErrors.createDate[0]}</div>
                    )}
                  </div>

                  {/* Status */}
                  <div className="col-md-4">
                    <label htmlFor="IsActive" className="form-label fw-semibold">
                      স্ট্যাটাস (Status) <span className="text-danger">*</span>
                    </label>
                    <select
                      id="IsActive"
                      className={`form-select ${fieldErrors.IsActive ? "is-invalid" : ""}`}
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      <option value="1">Pending</option>
                      <option value="2">Accept</option>
                      <option value="3">Restricted</option>
                    </select>
                    {fieldErrors.IsActive?.[0] && (
                      <div className="invalid-feedback">{fieldErrors.IsActive[0]}</div>
                    )}
                  </div>

                  {/* Description */}
                  <div className="col-12">
                    <label htmlFor="description" className="form-label fw-semibold">
                      বিস্তারিত বর্ণনা (Description) <span className="text-danger">*</span>
                    </label>
                    <textarea
                      id="description"
                      rows={3}
                      className={`form-control ${fieldErrors.description ? "is-invalid" : ""}`}
                      placeholder="Enter description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                    {fieldErrors.description?.[0] && (
                      <div className="invalid-feedback">{fieldErrors.description[0]}</div>
                    )}
                  </div>

                  {/* P12 Double-count Warning for Manual Fee-Category Income */}
                  {isFeeCategoryWarning && (
                    <div className="col-12">
                      <div className="alert alert-warning border-warning mb-0">
                        <div className="fw-bold mb-1">
                          <FaIcon name="warning" className="me-1" />
                          Auto-posted fee category — manual entry may double-count.
                        </div>
                        <p className="small mb-2">
                          Course, BTEB Registration, and NSDA Registration fees automatically post to Income when
                          approved. Only create a manual entry here if it is an exception (e.g. historical adjustment
                          or non-student receipt), and record the reason below.
                        </p>
                        <label htmlFor="manual_override_reason" className="form-label fw-semibold small mb-1">
                          Manual Override Reason <span className="text-danger">*</span>
                        </label>
                        <textarea
                          id="manual_override_reason"
                          rows={2}
                          className={`form-control form-control-sm ${
                            fieldErrors.manual_override_reason ? "is-invalid" : ""
                          }`}
                          placeholder="Explain why this manual fee income entry is needed (min 5 characters)..."
                          value={manualOverrideReason}
                          onChange={(e) => setManualOverrideReason(e.target.value)}
                        />
                        {fieldErrors.manual_override_reason?.[0] && (
                          <div className="invalid-feedback">{fieldErrors.manual_override_reason[0]}</div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Invoice Image + Webcam Capture */}
                  <div className="col-md-8">
                    <label htmlFor="image" className="form-label fw-semibold">
                      Invoice Image <span className="text-muted fw-normal">(Optional)</span>
                    </label>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <input
                        id="image"
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        className={`form-control ${fieldErrors.image ? "is-invalid" : ""}`}
                        style={{ maxWidth: "420px" }}
                        onChange={(e) => handleSelectImageFile(e.target.files?.[0] || null)}
                      />
                      <WebcamCaptureModal onCapture={handleSelectImageFile} />
                      {imageFile && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => handleSelectImageFile(null)}
                        >
                          Clear New File
                        </button>
                      )}
                    </div>
                    <div className="form-text">
                      Accepted: JPG, PNG, WebP (max 5 MB). SVG and script files are blocked.
                      {mode === "edit" && " Leave blank to keep the existing invoice image."}
                    </div>
                    {fieldErrors.image?.[0] && (
                      <div className="text-danger small mt-1">{fieldErrors.image[0]}</div>
                    )}
                  </div>

                  <div className="col-md-4">
                    <label className="form-label fw-semibold d-block">Preview</label>
                    <InvoiceImageWithFallback
                      src={existingImage}
                      objectUrl={previewUrl}
                      alt="Invoice Preview"
                      height={140}
                    />
                  </div>
                </div>

                <div className="mt-4 d-flex gap-2">
                  <button type="submit" disabled={saving} className="btn btn-primary">
                    {saving
                      ? "Saving..."
                      : mode === "edit"
                      ? `Update ${label}`
                      : isIncome
                      ? "আয় যোগ করুন (Add Income)"
                      : "Add Expense"}
                  </button>
                  <Link href={backPath} className="btn btn-danger">
                    বাতিল (Cancel)
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
