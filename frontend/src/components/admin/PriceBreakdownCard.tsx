"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/feeHelpers";
import { FaIcon } from "@/components/admin/FaIcon";

export interface PricingQuoteData {
  course_id: number;
  course_name?: string | null;
  base_fee: number;
  campaign_discount: number;
  coupon_discount: number;
  applied_discount: number;
  final_fee: number;
  campaign_id?: number | null;
  campaign_name?: string | null;
  campaign_badge?: string | null;
  campaign_ends_at?: string | null;
  coupon_id?: number | null;
  coupon_code?: string | null;
  coupon_valid: boolean;
  discount_source: "none" | "campaign" | "coupon" | "manual_override";
  discount_label?: string | null;
  price_locked: boolean;
  price_locked_until?: string | null;
  lead_notice?: string | null;
  server_now: string;
  breakdown: Array<{ key: string; label: string; amount: number; type: string }>;
  messages: string[];
  errors: Record<string, string>;
}

interface PriceBreakdownCardProps {
  courseId: number | string | null;
  batchId?: number | string | null;
  branchId?: number | string | null;
  phone?: string;
  leadId?: number | string | null;
  couponCode: string;
  onCouponChange: (code: string) => void;
  onQuoteLoaded?: (quote: PricingQuoteData | null) => void;
  mode?: "admin" | "public";
  compact?: boolean;
}

export default function PriceBreakdownCard({
  courseId,
  batchId,
  branchId,
  phone,
  leadId,
  couponCode,
  onCouponChange,
  onQuoteLoaded,
  mode = "admin",
  compact = false,
}: PriceBreakdownCardProps) {
  const [inputCode, setInputCode] = useState(couponCode);
  const [quote, setQuote] = useState<PricingQuoteData | null>(null);
  const [loading, setLoading] = useState(false);
  const [couponError, setCouponError] = useState("");

  useEffect(() => {
    setInputCode(couponCode);
  }, [couponCode]);

  const fetchQuote = useCallback(
    async (codeToApply: string) => {
      const cid = Number(courseId || 0);
      if (!cid) {
        setQuote(null);
        onQuoteLoaded?.(null);
        return;
      }
      setLoading(true);
      setCouponError("");
      try {
        const endpoint = mode === "admin" ? "/admin/pricing/quote" : "/pricing/quote";
        const body: Record<string, unknown> = { course_id: cid };
        if (batchId) body.batch_id = Number(batchId);
        if (branchId) body.branch_id = Number(branchId);
        if (phone?.trim()) body.phone = phone.trim();
        if (codeToApply.trim()) body.coupon_code = codeToApply.trim().toUpperCase();
        if (mode === "admin" && leadId) body.lead_id = Number(leadId);

        const res = await apiFetch<PricingQuoteData>(endpoint, {
          method: "POST",
          body,
          authRole: mode === "admin" ? "admin" : undefined,
        });
        const data = res.data;
        setQuote(data);
        onQuoteLoaded?.(data);
        if (codeToApply.trim() && data?.errors?.coupon) {
          setCouponError(data.errors.coupon);
        }
      } catch (err) {
        setCouponError(err instanceof Error ? err.message : "Could not calculate price.");
      } finally {
        setLoading(false);
      }
    },
    [courseId, batchId, branchId, phone, leadId, mode, onQuoteLoaded]
  );

  useEffect(() => {
    fetchQuote(couponCode);
  }, [courseId, batchId, branchId, leadId, couponCode, fetchQuote]);

  if (!courseId || (!quote && !loading)) return null;

  const hasDiscount = quote && quote.applied_discount > 0;
  const isLightPublic = mode === "public";

  return (
    <div
      className={`rounded-3 border p-${compact ? "2" : "3"} ${isLightPublic ? "bg-white border-neutral-30" : ""}`}
      style={
        !isLightPublic
          ? {
              background: "var(--p13-surface-subtle, rgba(255,255,255,0.72))",
              borderColor: "var(--p13-border-subtle, rgba(31,45,90,0.12))",
              color: "var(--p13-text, inherit)",
            }
          : undefined
      }
      data-testid="price-breakdown-card"
    >
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
        <div className="d-flex align-items-center gap-2 fw-semibold small">
          <FaIcon name="receipt" size={14} className="text-primary" />
          <span>Fee Breakdown (Course Fee Only)</span>
          {quote?.price_locked && (
            <span className="badge bg-info text-dark d-inline-flex align-items-center gap-1" style={{ fontSize: 11 }}>
              <FaIcon name="shield-check" size={11} /> 72h Price Lock Active
            </span>
          )}
        </div>
        {quote?.campaign_badge && quote.discount_source === "campaign" && (
          <span className="badge bg-danger rounded-pill px-2">{quote.campaign_badge}</span>
        )}
      </div>

      {quote?.lead_notice && (
        <div className="alert alert-warning py-1 px-2 small mb-2 d-flex align-items-center gap-2">
          <FaIcon name="warning" size={14} className="flex-shrink-0" />
          <span>{quote.lead_notice}</span>
        </div>
      )}

      {loading && !quote ? (
        <div className="small text-muted py-1">Calculating course fee…</div>
      ) : quote ? (
        <>
          <div className="d-flex flex-column gap-1 small mb-2">
            {quote.breakdown.map((line) => (
              <div
                key={line.key}
                className={`d-flex justify-content-between align-items-center ${
                  line.type === "total" ? "pt-2 mt-1 border-top fw-bold fs-6" : ""
                } ${line.type === "discount" ? "text-success fw-semibold" : ""}`}
              >
                <span>{line.label}</span>
                <span className="text-nowrap">
                  {line.amount < 0 ? `−৳${formatMoney(Math.abs(line.amount))}` : `৳${formatMoney(line.amount)}`}
                </span>
              </div>
            ))}
          </div>

          {quote.messages && quote.messages.length > 0 && (
            <div className="small text-muted mb-2">
              {quote.messages
                .filter((m) => m !== quote.lead_notice && m !== quote.errors?.coupon)
                .map((m, idx) => (
                  <div key={idx} className="d-flex align-items-start gap-1">
                    <FaIcon name="check" size={11} className="text-success mt-1 flex-shrink-0" />
                    <span>{m}</span>
                  </div>
                ))}
            </div>
          )}

          <div className="pt-2 border-top">
            <label className="form-label small fw-semibold mb-1">Coupon Code (Optional)</label>
            <div className="d-flex gap-2">
              <input
                type="text"
                className={`form-control form-control-sm text-uppercase ${couponError ? "is-invalid" : ""}`}
                placeholder="e.g. SAVE15"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                data-testid="coupon-code-input"
              />
              {couponCode ? (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1 text-nowrap"
                  onClick={() => {
                    setInputCode("");
                    setCouponError("");
                    onCouponChange("");
                  }}
                >
                  <FaIcon name="x" size={12} /> Remove
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-sm btn-primary text-nowrap"
                  disabled={!inputCode.trim() || loading}
                  onClick={() => onCouponChange(inputCode.trim().toUpperCase())}
                  data-testid="coupon-apply-btn"
                >
                  Apply
                </button>
              )}
            </div>
            {couponError && <div className="text-danger small mt-1">{couponError}</div>}
            {!couponError && couponCode && quote.coupon_valid && (
              <div className="text-success small mt-1">
                Coupon <strong>{quote.coupon_code}</strong> validated
                {quote.discount_source !== "coupon" && hasDiscount ? " (lower than active campaign; best discount applied)." : "."}
              </div>
            )}
            <div className="text-muted mt-1" style={{ fontSize: 11 }}>
              Applies to course fee only. BTEB/NSDA registration fees excluded. No stacking — best single discount wins.
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
