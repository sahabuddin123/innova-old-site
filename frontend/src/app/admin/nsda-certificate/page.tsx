"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import { FaIcon } from "@/components/admin/FaIcon";
import { apiFetch } from "@/lib/api";

interface CertRow {
  id: number;
  nsda_registration_id: number;
  student_id: number;
  certificate_no?: string | null;
  issue_date?: string | null;
  result?: string | null;
  assessor_name?: string | null;
  certificate_receiver?: string | null;
  delivery_date?: string | null;
  certificate_image_url?: string | null;
  is_active: number;
  status_label: string;
  level?: string | null;
  student?: { id: number; sname: string; phone?: string | null } | null;
  course?: { id: number; name: string } | null;
  batch?: { id: number; batchnum: string } | null;
}

interface Counts {
  all: number;
  printing_queue: number;
  waiting: number;
  delivered: number;
  cancelled: number;
}

export default function NsdaCertificateListPage() {
  const [rows, setRows] = useState<CertRow[]>([]);
  const [counts, setCounts] = useState<Counts>({ all: 0, printing_queue: 0, waiting: 0, delivered: 0, cancelled: 0 });
  const [tab, setTab] = useState<"all" | "printing_queue" | "waiting" | "delivered" | "cancelled">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Deliver modal
  const [deliverRow, setDeliverRow] = useState<CertRow | null>(null);
  const [certNo, setCertNo] = useState("");
  const [receiver, setReceiver] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().slice(0, 10));
  const [modalErr, setModalErr] = useState("");
  const [saving, setSaving] = useState(false);

  // Delete modal
  const [deleteRow, setDeleteRow] = useState<CertRow | null>(null);

  const loadData = useCallback(() => {
    setLoading(true);
    setErr("");
    const qs = new URLSearchParams({ per_page: "25", page: String(page) });
    if (tab !== "all") qs.set("status", tab);
    if (search.trim()) qs.set("search", search.trim());

    apiFetch<CertRow[]>(`/admin/nsda-certificates?${qs.toString()}`, { authRole: "admin" })
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
        const m = (res.meta || {}) as Record<string, unknown>;
        if (m.status_counts) setCounts(m.status_counts as Counts);
        setMeta({
          current_page: Number(m.current_page ?? 1),
          last_page: Number(m.last_page ?? 1),
          total: Number(m.total ?? 0),
        });
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load NSDA certificates."))
      .finally(() => setLoading(false));
  }, [page, tab, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function quickStatus(id: number, is_active: number) {
    setErr("");
    setMsg("");
    try {
      await apiFetch(`/admin/nsda-certificates/${id}/status`, {
        method: "PATCH",
        authRole: "admin",
        body: { is_active },
      });
      setMsg("Status updated.");
      loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Status update failed.");
    }
  }

  async function submitDeliver() {
    if (!deliverRow) return;
    setModalErr("");
    setSaving(true);
    try {
      await apiFetch(`/admin/nsda-certificates/${deliverRow.id}/status`, {
        method: "PATCH",
        authRole: "admin",
        body: {
          is_active: 1,
          certificate_no: certNo.trim(),
          certificate_receiver: receiver.trim(),
          delivery_date: deliveryDate,
        },
      });
      setMsg(`Certificate #${deliverRow.id} marked Delivered.`);
      setDeliverRow(null);
      loadData();
    } catch (e) {
      setModalErr(e instanceof Error ? e.message : "Delivery update failed.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteRow) return;
    setSaving(true);
    try {
      await apiFetch(`/admin/nsda-certificates/${deleteRow.id}`, { method: "DELETE", authRole: "admin" });
      setMsg(`Certificate #${deleteRow.id} deleted.`);
      setDeleteRow(null);
      loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell activeKey="nsda-certificates">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="p14-page-title">
            <FaIcon name="certificate" />
            <span>NSDA Certificates</span>
          </h1>
          <p className="p14-template-subtitle mb-0">Printing Queue → Waiting → Delivered / Cancelled</p>
        </div>
        <div className="d-flex gap-2">
          <Link href="/admin/nsda-registration" className="btn btn-outline-secondary">NSDA Registrations</Link>
          <Can perm="nsda-certificate-create">
            <Link href="/admin/nsda-certificate/create" className="btn btn-primary">+ Make Certificate</Link>
          </Can>
        </div>
      </div>

      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div className="btn-group btn-group-sm flex-wrap">
              {([
                ["all", `All (${counts.all})`],
                ["printing_queue", `Printing Queue (${counts.printing_queue})`],
                ["waiting", `Waiting (${counts.waiting})`],
                ["delivered", `Delivered (${counts.delivered})`],
                ["cancelled", `Cancelled (${counts.cancelled})`],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => { setTab(key); setPage(1); }}
                  className={`btn ${tab === key ? "btn-primary" : "btn-outline-secondary"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="form-control form-control-sm"
              style={{ maxWidth: 280 }}
              placeholder="Search cert no, student, course, batch..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>

          <div className="table-responsive">
            <table className="table table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>#</th>
                  <th>Cert No</th>
                  <th>Student</th>
                  <th>Course / Level</th>
                  <th>Result / Assessor</th>
                  <th>Delivery Date / Receiver</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">Loading...</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">No NSDA certificates found.</td></tr>
                ) : rows.map((r, idx) => (
                  <tr key={r.id}>
                    <td>{(meta.current_page - 1) * 25 + idx + 1}</td>
                    <td className="font-monospace fw-semibold">{r.certificate_no || <span className="text-muted">Not assigned</span>}</td>
                    <td>
                      <div className="fw-semibold">{r.student?.sname || `#${r.student_id}`}</div>
                      <div className="text-muted">{r.batch?.batchnum || "-"}</div>
                    </td>
                    <td>
                      <div>{r.course?.name || "-"}</div>
                      {r.level && <span className="badge bg-info text-dark">{r.level}</span>}
                    </td>
                    <td>
                      <span className="badge bg-primary">{r.result || "Competent"}</span>
                      <div className="text-muted">{r.assessor_name || "-"}</div>
                    </td>
                    <td>
                      <div>{r.delivery_date || "-"}</div>
                      <div className="text-muted">{r.certificate_receiver || "-"}</div>
                    </td>
                    <td>
                      <span className={`badge ${r.is_active === 1 ? "bg-success" : r.is_active === 2 ? "bg-info text-dark" : r.is_active === 4 ? "bg-danger" : "bg-warning text-dark"}`}>
                        {r.status_label}
                      </span>
                    </td>
                    <td className="text-end text-nowrap">
                      <div className="btn-group btn-group-sm">
                        <Link href={`/admin/nsda-certificate/${r.id}/view`} className="btn btn-outline-primary">View</Link>
                        <Can perm="nsda-certificate-deliver">
                          {r.is_active !== 1 && (
                            <button
                              type="button"
                              className="btn btn-outline-success"
                              onClick={() => {
                                setModalErr("");
                                setDeliverRow(r);
                                setCertNo(r.certificate_no || "");
                                setReceiver(r.certificate_receiver || r.student?.sname || "");
                                setDeliveryDate(r.delivery_date || new Date().toISOString().slice(0, 10));
                              }}
                            >
                              Deliver
                            </button>
                          )}
                          {r.is_active === 3 && (
                            <button type="button" className="btn btn-outline-info" onClick={() => quickStatus(r.id, 2)}>Waiting</button>
                          )}
                        </Can>
                        <Can perm="nsda-certificate-edit">
                          <Link href={`/admin/nsda-certificate/${r.id}/edit`} className="btn btn-outline-secondary">Edit</Link>
                        </Can>
                        <Can perm="nsda-certificate-delete">
                          <button type="button" className="btn btn-outline-danger" onClick={() => setDeleteRow(r)}>Delete</button>
                        </Can>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {deliverRow && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header"><h5 className="modal-title fs-6 fw-semibold">Mark Delivered — #{deliverRow.id}</h5><button type="button" className="btn-close" onClick={() => setDeliverRow(null)} /></div>
              <div className="modal-body small d-flex flex-column gap-2">
                <div>
                  <label className="form-label fw-semibold">NSDA Official Certificate No *</label>
                  <input className="form-control form-control-sm" value={certNo} onChange={(e) => setCertNo(e.target.value)} placeholder="e.g. NSDA-2026-001234" />
                </div>
                <div>
                  <label className="form-label fw-semibold">Receiver Name *</label>
                  <input className="form-control form-control-sm" value={receiver} onChange={(e) => setReceiver(e.target.value)} />
                </div>
                <div>
                  <label className="form-label fw-semibold">Delivery Date *</label>
                  <input type="date" className="form-control form-control-sm" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
                </div>
                {modalErr && <div className="alert alert-danger py-2 mb-0">{modalErr}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setDeliverRow(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-success" disabled={saving} onClick={submitDeliver}>
                  {saving ? "Saving..." : "Confirm Delivered"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteRow && (
        <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(15,23,42,.5)" }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header"><h5 className="modal-title fs-6 fw-semibold">Delete Certificate</h5><button type="button" className="btn-close" onClick={() => setDeleteRow(null)} /></div>
              <div className="modal-body small">Delete NSDA certificate <strong>{deleteRow.certificate_no || `#${deleteRow.id}`}</strong>?</div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setDeleteRow(null)}>Cancel</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={confirmDelete}>Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
