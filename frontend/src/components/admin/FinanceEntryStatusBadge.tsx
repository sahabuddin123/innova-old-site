"use client";

import React, { useState } from "react";
import { assetUrl } from "@/lib/api";
import { FaIcon } from "@/components/admin/FaIcon";

export function FinanceEntryStatusBadge({ value }: { value: unknown }) {
  const num = Number(value ?? 1);
  if (num === 2) {
    return <span className="badge bg-success">Accept</span>;
  }
  if (num === 3) {
    return <span className="badge bg-danger">Restricted</span>;
  }
  return <span className="badge bg-warning text-dark">Pending</span>;
}

export function formatFinanceDate(val: unknown): string {
  if (!val) return "-";
  const raw = String(val).trim();
  const ymd = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const d = ymd
    ? new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]))
    : new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatFinanceAmount(val: unknown): string {
  const num = Number(String(val ?? 0).replace(/,/g, ""));
  if (Number.isNaN(num)) return "0.00";
  return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

interface InvoiceImageWithFallbackProps {
  src?: string | null;
  objectUrl?: string | null;
  alt?: string;
  height?: number;
  className?: string;
}

export function InvoiceImageWithFallback({
  src,
  objectUrl,
  alt = "Invoice Image",
  height = 180,
  className = "",
}: InvoiceImageWithFallbackProps) {
  const resolved = objectUrl || (src ? assetUrl(src) : "");
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(resolved) && failedSrc === resolved;

  if (!resolved || failed) {
    return (
      <div
        className={`border rounded bg-light d-flex flex-column align-items-center justify-content-center text-muted text-center p-3 ${className}`}
        style={{ minHeight: `${height}px`, width: "100%" }}
      >
        <FaIcon name="receipt" className="fs-1 mb-1 opacity-50" size={28} />
        <span className="small fw-medium">No Invoice Image</span>
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      className={`img-fluid rounded border ${className}`}
      style={{ maxHeight: `${height}px`, objectFit: "contain", width: "100%", background: "#f8fafc" }}
      onError={() => setFailedSrc(resolved)}
    />
  );
}
