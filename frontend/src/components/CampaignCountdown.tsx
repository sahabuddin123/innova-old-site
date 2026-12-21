"use client";

import { useEffect, useMemo, useState } from "react";

interface CampaignCountdownProps {
  endsAt: string | null | undefined;
  serverNow?: string | null;
  compact?: boolean;
  onExpire?: () => void;
  className?: string;
}

function formatParts(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  return { days, hours, minutes, seconds };
}

/**
 * Server-time synchronized countdown timer (never resets on client reload or clock skew).
 */
export default function CampaignCountdown({
  endsAt,
  serverNow,
  compact = false,
  onExpire,
  className = "",
}: CampaignCountdownProps) {
  const endMs = useMemo(() => (endsAt ? new Date(endsAt).getTime() : 0), [endsAt]);
  const initialRemaining = useMemo(() => {
    if (!endMs || Number.isNaN(endMs)) return 0;
    const baseMs = serverNow ? new Date(serverNow).getTime() : Date.now();
    return Math.max(0, Math.floor((endMs - baseMs) / 1000));
  }, [endMs, serverNow]);

  const [clockOffsetMs] = useState<number>(() => {
    if (!serverNow) return 0;
    const srv = new Date(serverNow).getTime();
    return Number.isNaN(srv) ? 0 : srv - Date.now();
  });

  const [remaining, setRemaining] = useState<number>(initialRemaining);

  useEffect(() => {
    if (!endMs || Number.isNaN(endMs)) {
      setRemaining(0);
      return;
    }
    const tick = () => {
      const nowMs = Date.now() + clockOffsetMs;
      const diff = Math.max(0, Math.floor((endMs - nowMs) / 1000));
      setRemaining(diff);
      if (diff === 0 && onExpire) {
        onExpire();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [endMs, clockOffsetMs, onExpire]);

  if (!endsAt || remaining <= 0) return null;

  const { days, hours, minutes, seconds } = formatParts(remaining);
  const pad = (n: number) => String(n).padStart(2, "0");

  if (compact) {
    return (
      <span className={`font-monospace ${className}`} data-testid="campaign-countdown">
        {days > 0 ? `${days}d ` : ""}
        {pad(hours)}:{pad(minutes)}:{pad(seconds)}
      </span>
    );
  }

  return (
    <span className={`d-inline-flex align-items-center gap-1 ${className}`} data-testid="campaign-countdown">
      {days > 0 && (
        <span className="badge bg-dark text-white px-2 py-1 rounded-2 fw-semibold">{days}d</span>
      )}
      <span className="badge bg-dark text-white px-2 py-1 rounded-2 fw-semibold">{pad(hours)}h</span>
      <span className="badge bg-dark text-white px-2 py-1 rounded-2 fw-semibold">{pad(minutes)}m</span>
      <span className="badge bg-dark text-white px-2 py-1 rounded-2 fw-semibold">{pad(seconds)}s</span>
    </span>
  );
}
