"use client";

import { useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import {
  ICBD_STATUS_CANCELLED,
  ICBD_STATUS_DELIVERED,
  IcbdCertificateRow,
  IcbdStatusCounts,
  todayIsoDate,
  toDateInputValue,
} from "@/lib/icbdCertificateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface DeliverModalProps {
  certificate: IcbdCertificateRow | null;
  onClose: () => void;
  onSuccess: (updated: IcbdCertificateRow, counts?: IcbdStatusCounts, message?: string) => void;
}

export function IcbdDeliverModal({ certificate, onClose, onSuccess }: DeliverModalProps) {
  const [receiver, setReceiver] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!certificate) return;
    setReceiver(certificate.certificate_receiver?.trim() || certificate.student?.sname || "");
    setDeliveryDate(toDateInputValue(certificate.delivery_date) || todayIsoDate());
    setError("");
    setFieldErrors({});
  }, [certificate]);

  if (!certificate) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!certificate) return;

    const trimmedReceiver = receiver.trim();
    const trimmedDate = deliveryDate.trim();
    const localErrors: Record<string, string[]> = {};
    if (!trimmedReceiver) {
      localErrors.certificate_receiver = ["Receiver name is required to mark as Delivered."];
    }
    if (!trimmedDate) {
      localErrors.delivery_date = ["Delivery date is required to mark as Delivered."];
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setError("Please fill in the required delivery details.");
      return;
    }

    setSaving(true);
    setError("");
    setFieldErrors({});

    try {
      const res = await apiFetch<IcbdCertificateRow>(`/admin/certificates-icbd/${certificate.id}/status`, {
        method: "PATCH",
        authRole: "admin",
        body: {
          is_active: ICBD_STATUS_DELIVERED,
          certificate_receiver: trimmedReceiver,
          delivery_date: trimmedDate,
        },
      });
      const counts = (res.meta as { status_counts?: IcbdStatusCounts } | undefined)?.status_counts;
      onSuccess(
        res.data || { ...certificate, is_active: ICBD_STATUS_DELIVERED, certificate_receiver: trimmedReceiver, delivery_date: trimmedDate },
        counts,
        res.message || `Certificate ${certificate.certificate_no || `#${certificate.id}`} marked as Delivered.`
      );
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setFieldErrors(err.errors);
      }
      setError(err instanceof Error ? err.message : "Failed to mark certificate as Delivered.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="innova-admin-modal-backdrop" onClick={() => !saving && onClose()}>
      <div className="innova-admin-modal" style={{ maxWidth: "480px" }} onClick={(e) => e.stopPropagation()}>
        <div className="innova-admin-modal-header">
          <h2 className="h6 fw-bold mb-0 text-success">
            <FaIcon name="check-circle" className="me-1" />
            Mark Certificate Delivered
          </h2>
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={saving} onClick={onClose}>
            Close
          </button>
        </div>
        <div className="innova-admin-modal-body">
          <div className="bg-light border rounded p-2 px-3 mb-3 small">
            <div>
              <strong>Certificate:</strong> {certificate.certificate_no || `#${certificate.id}`}
            </div>
            <div>
              <strong>Student:</strong> {certificate.student?.sname || `Student #${certificate.student_id}`}
              {certificate.course?.name ? ` — ${certificate.course.name}` : ""}
            </div>
          </div>

          {error && <div className="alert alert-danger py-2 small">{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label className="form-label fw-semibold" htmlFor="icbd-deliver-receiver">
                Certificate Receiver Name <span className="text-danger">*</span>
              </label>
              <input
                id="icbd-deliver-receiver"
                type="text"
                className={`form-control ${fieldErrors.certificate_receiver ? "is-invalid" : ""}`}
                placeholder="Full name of person receiving the certificate"
                value={receiver}
                onChange={(e) => {
                  setReceiver(e.target.value);
                  if (fieldErrors.certificate_receiver) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.certificate_receiver;
                      return next;
                    });
                  }
                }}
              />
              {fieldErrors.certificate_receiver && (
                <div className="invalid-feedback">{fieldErrors.certificate_receiver[0]}</div>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label fw-semibold" htmlFor="icbd-deliver-date">
                Delivery Date <span className="text-danger">*</span>
              </label>
              <input
                id="icbd-deliver-date"
                type="date"
                className={`form-control ${fieldErrors.delivery_date ? "is-invalid" : ""}`}
                value={deliveryDate}
                onChange={(e) => {
                  setDeliveryDate(e.target.value);
                  if (fieldErrors.delivery_date) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.delivery_date;
                      return next;
                    });
                  }
                }}
              />
              {fieldErrors.delivery_date && (
                <div className="invalid-feedback">{fieldErrors.delivery_date[0]}</div>
              )}
            </div>

            <div className="d-flex justify-content-end gap-2">
              <button type="button" className="btn btn-sm btn-secondary" disabled={saving} onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-sm btn-success" disabled={saving}>
                {saving ? "Saving..." : "Confirm Delivery"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

interface CancelModalProps {
  certificate: IcbdCertificateRow | null;
  onClose: () => void;
  onSuccess: (updated: IcbdCertificateRow, counts?: IcbdStatusCounts, message?: string) => void;
}

export function IcbdCancelModal({ certificate, onClose, onSuccess }: CancelModalProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
  }, [certificate]);

  if (!certificate) return null;

  async function handleConfirm() {
    if (!certificate) return;
    setSaving(true);
    setError("");
    try {
      const res = await apiFetch<IcbdCertificateRow>(`/admin/certificates-icbd/${certificate.id}/status`, {
        method: "PATCH",
        authRole: "admin",
        body: { is_active: ICBD_STATUS_CANCELLED },
      });
      const counts = (res.meta as { status_counts?: IcbdStatusCounts } | undefined)?.status_counts;
      onSuccess(
        res.data || { ...certificate, is_active: ICBD_STATUS_CANCELLED },
        counts,
        res.message || `Certificate ${certificate.certificate_no || `#${certificate.id}`} marked as Cancelled.`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel certificate.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="innova-admin-modal-backdrop" onClick={() => !saving && onClose()}>
      <div className="innova-admin-modal" style={{ maxWidth: "430px" }} onClick={(e) => e.stopPropagation()}>
        <div className="innova-admin-modal-header">
          <h2 className="h6 fw-bold mb-0 text-danger">
            <FaIcon name="x-circle" className="me-1" />
            Confirm Cancel Certificate
          </h2>
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={saving} onClick={onClose}>
            Close
          </button>
        </div>
        <div className="innova-admin-modal-body">
          {error && <div className="alert alert-danger py-2 small">{error}</div>}
          <p className="mb-3">
            Are you sure you want to mark ICBD Certificate{" "}
            <strong>{certificate.certificate_no || `#${certificate.id}`}</strong> for{" "}
            <strong>{certificate.student?.sname || `Student #${certificate.student_id}`}</strong> as{" "}
            <span className="badge bg-danger">Cancelled</span>? You can return it to Printing Queue later if needed.
          </p>
          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-sm btn-secondary" disabled={saving} onClick={onClose}>
              Keep Status
            </button>
            <button type="button" className="btn btn-sm btn-danger" disabled={saving} onClick={handleConfirm}>
              {saving ? "Updating..." : "Yes, Mark Cancelled"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface DeleteModalProps {
  certificate: IcbdCertificateRow | null;
  onClose: () => void;
  onSuccess: (deletedId: number, counts?: IcbdStatusCounts, message?: string) => void;
}

export function IcbdDeleteModal({ certificate, onClose, onSuccess }: DeleteModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
  }, [certificate]);

  if (!certificate) return null;

  async function handleConfirm() {
    if (!certificate) return;
    setDeleting(true);
    setError("");
    try {
      const res = await apiFetch(`/admin/certificates-icbd/${certificate.id}`, {
        method: "DELETE",
        authRole: "admin",
      });
      const counts = (res.meta as { status_counts?: IcbdStatusCounts } | undefined)?.status_counts;
      onSuccess(
        certificate.id,
        counts,
        res.message || `ICBD Certificate ${certificate.certificate_no || `#${certificate.id}`} deleted successfully.`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete certificate.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="innova-admin-modal-backdrop" onClick={() => !deleting && onClose()}>
      <div className="innova-admin-modal" style={{ maxWidth: "430px" }} onClick={(e) => e.stopPropagation()}>
        <div className="innova-admin-modal-header">
          <h2 className="h6 fw-bold mb-0 text-danger">Confirm Delete Certificate</h2>
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={deleting} onClick={onClose}>
            Close
          </button>
        </div>
        <div className="innova-admin-modal-body">
          {error && <div className="alert alert-danger py-2 small">{error}</div>}
          <p className="mb-3">
            Are you sure you want to delete ICBD Certificate{" "}
            <strong>{certificate.certificate_no || `#${certificate.id}`}</strong> for{" "}
            <strong>{certificate.student?.sname || `Student #${certificate.student_id}`}</strong>?
          </p>
          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-sm btn-secondary" disabled={deleting} onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn btn-sm btn-danger" disabled={deleting} onClick={handleConfirm}>
              {deleting ? "Deleting..." : "Delete Certificate"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
