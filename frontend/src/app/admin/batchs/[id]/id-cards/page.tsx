"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell, { Can } from "@/components/admin/AdminShell";
import StudentIdCardPair, { type IdCardPayload, type IdCardSetting } from "@/components/admin/StudentIdCardPair";
import { apiFetch } from "@/lib/api";
import { formatTemplateOptionLabel, type TemplateOption } from "@/lib/templateHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

interface BatchIdCardsResponse {
  batch: {
    id: number;
    batchnum: string;
    startdate?: string | null;
    enddate?: string | null;
    course_name?: string | null;
  };
  setting: IdCardSetting;
  template?: {
    id: number;
    name: string;
    is_default: boolean;
    accent_color?: string;
    secondary_color?: string;
  } | null;
  available_templates?: TemplateOption[];
  total: number;
  cards: IdCardPayload[];
}

export default function BatchIdCardsPrintPage() {
  const params = useParams<{ id: string }>();
  const [payload, setPayload] = useState<BatchIdCardsResponse | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("template_id") || "";
    }
    return "";
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const initializedSelectionRef = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const qs = selectedTemplateId ? `?template_id=${encodeURIComponent(selectedTemplateId)}` : "";
    apiFetch<BatchIdCardsResponse>(`/admin/batches/${params.id}/id-cards${qs}`, { authRole: "admin" })
      .then((res) => {
        if (!active) return;
        const d = res.data;
        setPayload(d);
        if (!initializedSelectionRef.current) {
          setSelectedIds((d?.cards || []).map((c) => c.student.id));
          initializedSelectionRef.current = true;
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load batch ID cards.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id, selectedTemplateId]);

  const cards = payload?.cards || [];
  const selectedCards = cards.filter((c) => selectedIds.includes(c.student.id));
  const allSelected = cards.length > 0 && selectedIds.length === cards.length;
  const availableTemplates = payload?.available_templates || [];
  const activeTemplateId = selectedTemplateId || (payload?.template?.id ? String(payload.template.id) : "");

  function toggleStudent(id: number) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(cards.map((c) => c.student.id));
    }
  }

  return (
    <AdminShell activeKey="batches">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body {
            background: #ffffff !important;
          }
          .batch-id-grid {
            display: block !important;
          }
          .batch-id-sheet-item {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            margin-bottom: 14mm !important;
            border: none !important;
            padding: 0 !important;
            box-shadow: none !important;
          }
          .batch-id-sheet-item:nth-child(2n) {
            break-after: page;
            page-break-after: always;
          }
        }
      `}</style>

      <div className="d-sm-flex align-items-center justify-content-between mb-4 d-print-none flex-wrap gap-2">
        <div>
          <h1 className="h3 mb-0 text-gray-800">
            <FaIcon name="identification-card" className="me-2" />
            Batch ID Cards{payload?.batch?.batchnum ? ` • ${payload.batch.batchnum}` : ""}
          </h1>
          {payload?.batch && (
            <div className="small text-muted mt-1">
              {payload.batch.course_name || "Batch"} • {cards.length} student{cards.length === 1 ? "" : "s"} •{" "}
              <strong>{selectedCards.length} selected for print</strong> (2 Front+Back pairs per A4 page)
            </div>
          )}
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          {availableTemplates.length > 0 && (
            <div className="d-flex align-items-center gap-2 bg-white border rounded px-2 py-1">
              <label htmlFor="batch-id-template-select" className="small fw-semibold text-muted mb-0 text-nowrap">
                Template:
              </label>
              <select
                id="batch-id-template-select"
                aria-label="Select Student ID Card template"
                className="form-select form-select-sm border-0 py-0"
                style={{ minWidth: 190 }}
                value={activeTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
              >
                {availableTemplates.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {formatTemplateOptionLabel(t)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Can perm="template-list">
            <Link href="/admin/templates" className="btn btn-outline-secondary btn-sm">
              Templates
            </Link>
          </Can>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={selectedCards.length === 0}
            className="btn btn-primary btn-sm"
          >
            <FaIcon name="printer" className="me-1" />Print Selected ({selectedCards.length})
          </button>
          <Link href={`/admin/batchs/${params.id}/view`} className="btn btn-secondary btn-sm">
            Back to Batch
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger d-print-none">{error}</div>}

      {loading && !payload ? (
        <div className="tile p-4 text-center text-muted">Loading batch ID cards...</div>
      ) : cards.length === 0 ? (
        <div className="tile p-4 text-center text-muted">No active students found in this batch.</div>
      ) : (
        <>
          {/* Student Selection Panel (hidden when printing) */}
          <div className="card mb-4 d-print-none">
            <div className="card-header bg-light d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div className="fw-semibold">Select Students to Print</div>
              <div className="d-flex gap-2">
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={toggleAll}>
                  {allSelected ? "Deselect All" : "Select All"}
                </button>
              </div>
            </div>
            <div className="card-body py-2">
              <div className="row g-2">
                {cards.map((c) => {
                  const checked = selectedIds.includes(c.student.id);
                  return (
                    <div key={c.student.id} className="col-sm-6 col-md-4 col-lg-3">
                      <label className="d-flex align-items-center gap-2 border rounded px-2 py-1 bg-white cursor-pointer small mb-0">
                        <input
                          type="checkbox"
                          className="form-check-input mt-0"
                          checked={checked}
                          onChange={() => toggleStudent(c.student.id)}
                        />
                        <span className="text-truncate">
                          <strong>#{c.student.id}</strong> {c.student.sname}
                        </span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Printable A4 Card Pairs */}
          {selectedCards.length === 0 ? (
            <div className="alert alert-info d-print-none">Select at least one student above to preview and print ID cards.</div>
          ) : (
            <div className="batch-id-grid d-flex flex-column gap-4">
              {selectedCards.map((card) => (
                <div
                  key={card.student.id}
                  className="batch-id-sheet-item tile border"
                  style={{ breakInside: "avoid", pageBreakInside: "avoid" }}
                >
                  <div className="d-flex justify-content-between align-items-center mb-2 pb-2 border-bottom d-print-none">
                    <div className="small fw-semibold">
                      #{card.student.id} — {card.student.sname}
                    </div>
                    <Link
                      href={`/admin/card/${card.student.id}/view${activeTemplateId ? `?template_id=${activeTemplateId}` : ""}`}
                      className="btn btn-sm btn-outline-secondary"
                    >
                      Single Card / PDF
                    </Link>
                  </div>
                  <StudentIdCardPair data={card} />
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}
