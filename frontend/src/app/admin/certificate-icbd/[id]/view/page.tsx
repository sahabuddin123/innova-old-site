"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { IcbdCancelModal, IcbdDeleteModal, IcbdDeliverModal } from "@/components/admin/IcbdWorkflowModals";
import { apiFetch, assetUrl } from "@/lib/api";
import {
  ICBD_STATUS_PRINTING_QUEUE,
  ICBD_STATUS_WAITING,
  IcbdCertificateRow,
  IcbdStatusCode,
  computeInitials,
  formatIcbdDate,
  getIcbdStatusMeta,
} from "@/lib/icbdCertificateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

export default function IcbdCertificateViewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [cert, setCert] = useState<IcbdCertificateRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [photoBroken, setPhotoBroken] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [showDeliverModal, setShowDeliverModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const loadCert = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<IcbdCertificateRow>(`/admin/certificates-icbd/${params.id}`, {
        authRole: "admin",
      });
      setCert(res.data || null);
      setPhotoBroken(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ICBD Certificate.");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void loadCert();
  }, [loadCert]);

  async function handleQuickStatus(targetStatus: IcbdStatusCode) {
    if (!cert) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await apiFetch<IcbdCertificateRow>(`/admin/certificates-icbd/${cert.id}/status`, {
        method: "PATCH",
        authRole: "admin",
        body: { is_active: targetStatus },
      });
      if (res.data) setCert(res.data);
      setMessage(res.message || "Certificate status updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setBusy(false);
    }
  }

  const statusMeta = getIcbdStatusMeta(cert?.is_active);
  const studentPhoto = cert?.student?.image && !photoBroken ? assetUrl(cert.student.image) : "";
  const totalHours =
    Number(cert?.theory_hours || 0) +
    Number(cert?.practical_hours || 0) +
    Number(cert?.intern_hours || 0);

  return (
    <AdminShell activeKey="certificates-icbd">
      <div className="d-sm-flex align-items-center justify-content-between mb-4 flex-wrap gap-2">
        <h1 className="h3 mb-0 text-gray-800">
          <FaIcon name="seal-check" className="me-2" />
          ICBD Certificate {cert?.certificate_no ? `— ${cert.certificate_no}` : `#${params.id}`}
        </h1>
        <div className="d-flex flex-wrap gap-2">
          <Link href="/admin/certificate-icbd" className="btn btn-outline-secondary btn-sm">
            ← All Certificates
          </Link>
          {cert && (
            <>
              <Can anyOf={["certificate-icbd-view", "certificate-icbd-list"]}>
                <Link href={`/admin/certificate-icbd/${cert.id}/print`} className="btn btn-success btn-sm">
                  <FaIcon name="printer" className="me-1" />Print Certificate
                </Link>
              </Can>
              <Can perm="certificate-icbd-edit">
                <Link href={`/admin/certificate-icbd/${cert.id}/edit`} className="btn btn-primary btn-sm">
                  <FaIcon name="pencil-simple" className="me-1" />Edit
                </Link>
              </Can>
              <Can perm="certificate-icbd-delete">
                <button type="button" className="btn btn-danger btn-sm" onClick={() => setShowDeleteModal(true)}>
                  <FaIcon name="trash" className="me-1" />Delete
                </button>
              </Can>
            </>
          )}
        </div>
      </div>

      {message && (
        <div className="alert alert-success alert-dismissible fade show py-2" role="alert">
          {message}
          <button type="button" className="btn-close py-2" aria-label="Close" onClick={() => setMessage("")}></button>
        </div>
      )}
      {error && (
        <div className="alert alert-danger alert-dismissible fade show py-2" role="alert">
          {error}
          <button type="button" className="btn-close py-2" aria-label="Close" onClick={() => setError("")}></button>
        </div>
      )}

      {loading ? (
        <div className="tile p-5 text-center text-muted">Loading certificate details...</div>
      ) : !cert ? (
        <div className="tile p-5 text-center text-muted">ICBD Certificate not found.</div>
      ) : (
        <div className="row g-4">
          {/* Left Column: Student & Registration Info */}
          <div className="col-lg-4">
            <div className="card shadow-sm mb-4">
              <div className="card-body text-center">
                {studentPhoto ? (
                  <img
                    src={studentPhoto}
                    alt={cert.student?.sname || "Student"}
                    className="rounded-circle img-thumbnail mb-3"
                    style={{ width: 120, height: 120, objectFit: "cover" }}
                    onError={() => setPhotoBroken(true)}
                  />
                ) : (
                  <div
                    className="rounded-circle bg-primary bg-opacity-10 text-primary fw-bold d-inline-flex align-items-center justify-content-center border mb-3"
                    style={{ width: 120, height: 120, fontSize: 36 }}
                  >
                    {computeInitials(cert.student?.sname)}
                  </div>
                )}
                <h5 className="fw-bold mb-1">{cert.student?.sname || `Student #${cert.student_id}`}</h5>
                <div className="mb-2">
                  <span className="badge bg-info-subtle text-info border border-info-subtle">
                    Student ID: #{cert.student_id}
                  </span>
                </div>
                {cert.student?.phone && <div className="small text-muted mb-2">{cert.student.phone}</div>}
                <Can anyOf={["student-view", "student-list"]}>
                  <Link href={`/admin/students/${cert.student_id}/view`} className="btn btn-sm btn-outline-primary">
                    View Student Profile
                  </Link>
                </Can>
              </div>
            </div>

            <div className="card shadow-sm">
              <div className="card-header bg-primary text-white fw-semibold">
                <FaIcon name="graduation-cap" className="me-1" /> Course &amp; Certificate Info
              </div>
              <ul className="list-group list-group-flush">
                <li className="list-group-item d-flex justify-content-between align-items-center">
                  <span className="text-muted small">Certificate No</span>
                  <span className="fw-bold text-primary">{cert.certificate_no || `#${cert.id}`}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center">
                  <span className="text-muted small">Course</span>
                  <span className="fw-medium text-end">{cert.course?.name || `Course #${cert.course_id}`}</span>
                </li>
                <li className="list-group-item d-flex justify-content-between align-items-center">
                  <span className="text-muted small">Batch</span>
                  <span className="fw-medium">{cert.batch?.batchnum || `Batch #${cert.batch_id}`}</span>
                </li>
                {cert.course?.courseduration && (
                  <li className="list-group-item d-flex justify-content-between align-items-center">
                    <span className="text-muted small">Duration</span>
                    <span>{cert.course.courseduration} Months</span>
                  </li>
                )}
                <li className="list-group-item d-flex justify-content-between align-items-center">
                  <span className="text-muted small">Delivery Status</span>
                  <span className={`badge ${statusMeta.badgeClass}`}>
                    <i className={`ph ${statusMeta.icon} me-1`}></i>
                    {statusMeta.label}
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right Column: Delivery Workflow Bar + Details */}
          <div className="col-lg-8">
            <Can perm="certificate-icbd-edit">
              <div className="card shadow-sm mb-4 border-primary-subtle">
                <div className="card-header bg-light fw-bold d-flex justify-content-between align-items-center">
                  <span>
                    <FaIcon name="arrows-left-right" className="me-1 text-primary" />
                    Delivery Workflow Actions
                  </span>
                  <span className={`badge ${statusMeta.badgeClass}`}>{statusMeta.label}</span>
                </div>
                <div className="card-body">
                  <p className="small text-muted mb-3">
                    Transition this certificate along the workflow:{" "}
                    <strong>Printing Queue → Waiting / Delivered / Cancelled</strong>. Marking as{" "}
                    <strong>Delivered</strong> requires receiver name and delivery date.
                  </p>
                  <div className="d-flex flex-wrap gap-2">
                    {statusMeta.code !== 1 && (
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        disabled={busy}
                        onClick={() => setShowDeliverModal(true)}
                      >
                        <FaIcon name="check-circle" className="me-1" />Mark Delivered
                      </button>
                    )}
                    {statusMeta.code !== 2 && (
                      <button
                        type="button"
                        className="btn btn-info text-dark btn-sm"
                        disabled={busy}
                        onClick={() => void handleQuickStatus(ICBD_STATUS_WAITING)}
                      >
                        <FaIcon name="clock" className="me-1" />Move to Waiting
                      </button>
                    )}
                    {statusMeta.code !== 3 && (
                      <button
                        type="button"
                        className="btn btn-warning text-dark btn-sm"
                        disabled={busy}
                        onClick={() => void handleQuickStatus(ICBD_STATUS_PRINTING_QUEUE)}
                      >
                        <FaIcon name="printer" className="me-1" />Return to Printing Queue
                      </button>
                    )}
                    {statusMeta.code !== 4 && (
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        disabled={busy}
                        onClick={() => setShowCancelModal(true)}
                      >
                        <FaIcon name="x-circle" className="me-1" />Cancel Certificate
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </Can>

            {/* Training & Evaluation Details */}
            <div className="card shadow-sm mb-4">
              <div className="card-header bg-white fw-bold">
                <FaIcon name="file-text" className="me-1 text-primary" />
                Certificate &amp; Training Details
              </div>
              <div className="card-body">
                <div className="row g-3 mb-3">
                  <div className="col-6 col-md-3">
                    <div className="border rounded p-2 text-center bg-light">
                      <div className="small text-muted">Theory Hours</div>
                      <div className="fs-5 fw-bold">{cert.theory_hours ?? 0}</div>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="border rounded p-2 text-center bg-light">
                      <div className="small text-muted">Practical Hours</div>
                      <div className="fs-5 fw-bold">{cert.practical_hours ?? 0}</div>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="border rounded p-2 text-center bg-light">
                      <div className="small text-muted">Intern Hours</div>
                      <div className="fs-5 fw-bold">{cert.intern_hours ?? 0}</div>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="border rounded p-2 text-center bg-primary bg-opacity-10">
                      <div className="small text-primary">Total Hours</div>
                      <div className="fs-5 fw-bold text-primary">{totalHours}</div>
                    </div>
                  </div>
                </div>

                <div className="row py-2 border-top">
                  <div className="col-sm-4 text-muted">Result / Grade</div>
                  <div className="col-sm-8 fw-bold">{cert.result || "-"}</div>
                </div>
                <div className="row py-2 border-top">
                  <div className="col-sm-4 text-muted">Issue Date</div>
                  <div className="col-sm-8">{formatIcbdDate(cert.issue_date)}</div>
                </div>
              </div>
            </div>

            {/* Delivery Details */}
            <div className="card shadow-sm">
              <div className="card-header bg-white fw-bold">
                <FaIcon name="truck" className="me-1 text-success" />
                Delivery Details
              </div>
              <div className="card-body">
                <div className="row py-2">
                  <div className="col-sm-4 text-muted">Current Status</div>
                  <div className="col-sm-8">
                    <span className={`badge ${statusMeta.badgeClass}`}>{statusMeta.label}</span>
                  </div>
                </div>
                <div className="row py-2 border-top">
                  <div className="col-sm-4 text-muted">Certificate Receiver</div>
                  <div className="col-sm-8 fw-semibold">
                    {cert.certificate_receiver || <span className="text-muted fw-normal">Not recorded yet</span>}
                  </div>
                </div>
                <div className="row py-2 border-top">
                  <div className="col-sm-4 text-muted">Delivery Date</div>
                  <div className="col-sm-8">
                    {cert.delivery_date ? (
                      formatIcbdDate(cert.delivery_date)
                    ) : (
                      <span className="text-muted">Not delivered yet</span>
                    )}
                  </div>
                </div>
                <div className="row py-2 border-top">
                  <div className="col-sm-4 text-muted">Last Updated</div>
                  <div className="col-sm-8 small text-muted">{formatIcbdDate(cert.updated_at)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Styled Workflow & Delete Modals */}
      <IcbdDeliverModal
        certificate={showDeliverModal ? cert : null}
        onClose={() => setShowDeliverModal(false)}
        onSuccess={(updated, _counts, msg) => {
          setCert(updated);
          if (msg) setMessage(msg);
        }}
      />

      <IcbdCancelModal
        certificate={showCancelModal ? cert : null}
        onClose={() => setShowCancelModal(false)}
        onSuccess={(updated, _counts, msg) => {
          setCert(updated);
          if (msg) setMessage(msg);
        }}
      />

      <IcbdDeleteModal
        certificate={showDeleteModal ? cert : null}
        onClose={() => setShowDeleteModal(false)}
        onSuccess={() => {
          router.push("/admin/certificate-icbd");
        }}
      />
    </AdminShell>
  );
}
