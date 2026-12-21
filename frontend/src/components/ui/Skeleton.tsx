"use client";

import React, { useEffect, useState } from "react";

/**
 * Delay skeleton display by ~120ms so cached/instant responses never flash.
 * Once visible, stays visible until `loading` becomes false.
 */
export function useDelayedLoading(loading: boolean, delayMs = 120): boolean {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!loading) {
      setShow(false);
      return;
    }
    const timer = window.setTimeout(() => setShow(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [loading, delayMs]);

  return loading && show;
}

export function SkeletonBlock({
  width = "100%",
  height = 14,
  radius = 8,
  className = "",
  style,
}: {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      className={`p17-skel ${className}`}
      style={{
        width,
        height,
        borderRadius: radius,
        ...style,
      }}
    />
  );
}

export function KpiSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="p13-card h-100 d-flex flex-column justify-content-between"
      style={compact ? { padding: "14px 14px" } : undefined}
      aria-hidden="true"
    >
      <div className="d-flex align-items-center justify-content-between mb-2">
        <SkeletonBlock width={compact ? "72%" : "58%"} height={12} />
        {!compact && <SkeletonBlock width={14} height={14} radius={4} />}
      </div>
      {compact ? (
        <SkeletonBlock width="45%" height={24} radius={6} />
      ) : (
        <div className="d-flex align-items-end justify-content-between gap-2 min-w-0">
          <div className="d-flex flex-column gap-2 flex-grow-1 min-w-0">
            <SkeletonBlock width="68%" height={26} radius={8} />
            <div className="d-flex gap-1 flex-wrap">
              <SkeletonBlock width={52} height={20} radius={999} />
              <SkeletonBlock width={52} height={20} radius={999} />
            </div>
          </div>
          <SkeletonBlock width={64} height={36} radius={10} style={{ flexShrink: 0 }} />
        </div>
      )}
    </div>
  );
}

export function ChartSkeleton({ height = 265 }: { height?: number }) {
  return (
    <div className="p13-card h-100" aria-hidden="true">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex align-items-center gap-3">
          <SkeletonBlock width={150} height={18} />
          <SkeletonBlock width={160} height={30} radius={10} />
        </div>
        <SkeletonBlock width={104} height={32} radius={10} />
      </div>
      <div className="d-flex align-items-center gap-4 mb-3">
        <SkeletonBlock width={88} height={12} />
        <SkeletonBlock width={88} height={12} />
      </div>
      <SkeletonBlock width="100%" height={height} radius={14} />
    </div>
  );
}

export function DonutSkeleton({ height = 195 }: { height?: number }) {
  return (
    <div className="p13-card h-100 d-flex flex-column" aria-hidden="true">
      <div className="d-flex align-items-center justify-content-between mb-3">
        <SkeletonBlock width={132} height={18} />
        <SkeletonBlock width={44} height={12} />
      </div>
      <div
        className="d-flex align-items-center justify-content-center"
        style={{ height }}
      >
        <div className="p17-donut-ring" />
      </div>
      <div className="d-flex flex-column gap-2 mt-auto pt-2">
        <div className="d-flex justify-content-between">
          <SkeletonBlock width="42%" height={12} />
          <SkeletonBlock width="30%" height={12} />
        </div>
        <div className="d-flex justify-content-between">
          <SkeletonBlock width="38%" height={12} />
          <SkeletonBlock width="30%" height={12} />
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({
  rows = 7,
  columns = 7,
  withAvatar = false,
}: {
  rows?: number;
  columns?: number;
  withAvatar?: boolean;
}) {
  return (
    <div className="table-responsive" aria-busy="true" aria-label="Loading table data">
      <table className="table align-middle mb-0" aria-hidden="true">
        <thead>
          <tr>
            {Array.from({ length: columns }).map((_, idx) => (
              <th key={idx}>
                <SkeletonBlock width={idx === 0 ? 24 : idx === columns - 1 ? 64 : "70%"} height={12} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, rIdx) => (
            <tr key={rIdx}>
              {Array.from({ length: columns }).map((__, cIdx) => {
                if (withAvatar && cIdx === 1) {
                  return (
                    <td key={cIdx}>
                      <SkeletonBlock width={34} height={34} radius="50%" />
                    </td>
                  );
                }
                if (cIdx === columns - 1) {
                  return (
                    <td key={cIdx} className="text-center">
                      <div className="d-inline-flex gap-1">
                        <SkeletonBlock width={30} height={30} radius={8} />
                        <SkeletonBlock width={30} height={30} radius={8} />
                        <SkeletonBlock width={30} height={30} radius={8} />
                      </div>
                    </td>
                  );
                }
                return (
                  <td key={cIdx}>
                    <SkeletonBlock
                      width={cIdx === 0 ? 26 : cIdx === 2 ? "82%" : "64%"}
                      height={14}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="p13-card h-100 d-flex flex-column gap-3" aria-hidden="true">
      <div className="d-flex justify-content-between align-items-center">
        <SkeletonBlock width="45%" height={16} />
        <SkeletonBlock width={52} height={14} />
      </div>
      <div className="d-flex flex-column gap-2">
        {Array.from({ length: lines }).map((_, idx) => (
          <SkeletonBlock key={idx} width={idx === lines - 1 ? "68%" : "100%"} height={14} />
        ))}
      </div>
    </div>
  );
}

export function ListSkeleton({ items = 5, withAvatar = true }: { items?: number; withAvatar?: boolean }) {
  return (
    <div className="d-flex flex-column gap-2" aria-hidden="true">
      {Array.from({ length: items }).map((_, idx) => (
        <div
          key={idx}
          className="d-flex align-items-center justify-content-between gap-2 px-3 py-2 rounded-3"
          style={{
            background: "var(--p13-surface-subtle, rgba(244,247,254,0.7))",
            border: "1px solid var(--p17-skel-border)",
          }}
        >
          <div className="d-flex align-items-center gap-2 flex-grow-1 min-w-0">
            {withAvatar && <SkeletonBlock width={32} height={32} radius="50%" style={{ flexShrink: 0 }} />}
            <div className="d-flex flex-column gap-1 flex-grow-1">
              <SkeletonBlock width="68%" height={13} />
              <SkeletonBlock width="45%" height={10} />
            </div>
          </div>
          <SkeletonBlock width={56} height={20} radius={999} style={{ flexShrink: 0 }} />
        </div>
      ))}
    </div>
  );
}

export function FormSkeleton({ groups = 2, fieldsPerGroup = 4 }: { groups?: number; fieldsPerGroup?: number }) {
  return (
    <div className="d-flex flex-column gap-3" aria-busy="true" aria-label="Loading form">
      {Array.from({ length: groups }).map((_, gIdx) => (
        <div key={gIdx} className="p13-card" aria-hidden="true">
          <SkeletonBlock width={180} height={16} className="mb-3" />
          <div className="row g-3">
            {Array.from({ length: fieldsPerGroup }).map((__, fIdx) => (
              <div key={fIdx} className="col-12 col-md-6">
                <SkeletonBlock width="38%" height={12} className="mb-2" />
                <SkeletonBlock width="100%" height={38} radius={12} />
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="d-flex justify-content-end gap-2" aria-hidden="true">
        <SkeletonBlock width={90} height={38} radius={12} />
        <SkeletonBlock width={132} height={38} radius={12} />
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="row g-3" aria-busy="true" aria-label="Loading details">
      <div className="col-lg-4">
        <div className="p13-card mb-3 d-flex flex-column align-items-center gap-3" aria-hidden="true">
          <SkeletonBlock width={140} height={140} radius="50%" />
          <SkeletonBlock width="60%" height={18} />
          <SkeletonBlock width={110} height={22} radius={999} />
        </div>
        <CardSkeleton lines={6} />
      </div>
      <div className="col-lg-8 d-flex flex-column gap-3">
        <CardSkeleton lines={6} />
        <CardSkeleton lines={5} />
        <CardSkeleton lines={4} />
      </div>
    </div>
  );
}

export function ModalSkeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div className="d-flex flex-column gap-3 py-2" aria-busy="true" aria-label="Loading modal content">
      <SkeletonBlock width="70%" height={16} />
      {Array.from({ length: lines }).map((_, idx) => (
        <div key={idx} className="d-flex justify-content-between gap-3">
          <SkeletonBlock width="42%" height={13} />
          <SkeletonBlock width="30%" height={13} />
        </div>
      ))}
    </div>
  );
}

export function UpdatingIndicator({ label = "Updating…" }: { label?: string }) {
  return (
    <span className="p17-updating-pill" role="status" aria-live="polite">
      <span className="p17-updating-dot" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function ErrorStateCard({
  message = "Failed to load data.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="p13-card text-center py-4 px-3" role="alert">
      <div className="fw-semibold mb-1" style={{ color: "var(--p13-danger-text, #b42336)" }}>
        Could not load content
      </div>
      <p className="small mb-3" style={{ color: "var(--p13-muted, #5c687e)" }}>
        {message}
      </p>
      {onRetry && (
        <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function LoginSkeleton() {
  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        background: "var(--p13-bg, #ffffff)",
      }}
      aria-busy="true"
      aria-label="Loading sign in page"
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "24px 36px 0",
        }}
        aria-hidden="true"
      >
        <div className="d-flex align-items-center gap-2">
          <SkeletonBlock width={36} height={36} radius={10} />
          <div className="d-flex flex-column gap-1">
            <SkeletonBlock width={72} height={14} radius={6} />
            <SkeletonBlock width={86} height={10} radius={5} />
          </div>
        </div>
        <SkeletonBlock width={80} height={36} radius={999} />
      </div>
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px 16px 40px",
        }}
      >
        <div
          className="w-100"
          style={{
            maxWidth: 420,
            padding: "36px 34px 30px",
            borderRadius: 16,
            background: "var(--p13-surface, rgba(255, 255, 255, 0.72))",
            border: "1px solid var(--p13-border, rgba(22, 33, 58, 0.08))",
            boxShadow: "var(--p13-shadow, 0 18px 44px rgba(30, 64, 175, 0.09))",
          }}
          aria-hidden="true"
        >
          <div className="d-flex justify-content-center mb-3">
            <SkeletonBlock width={56} height={56} radius={14} />
          </div>
          <div className="d-flex justify-content-center mb-4">
            <SkeletonBlock width={170} height={26} radius={8} />
          </div>
          <div className="mb-3">
            <SkeletonBlock width={96} height={13} className="mb-2" />
            <SkeletonBlock width="100%" height={46} radius={10} />
          </div>
          <div className="mb-3">
            <SkeletonBlock width={76} height={13} className="mb-2" />
            <SkeletonBlock width="100%" height={46} radius={10} />
          </div>
          <div className="d-flex align-items-center justify-content-between mb-4">
            <SkeletonBlock width={108} height={16} radius={6} />
            <SkeletonBlock width={108} height={16} radius={6} />
          </div>
          <SkeletonBlock width="100%" height={48} radius={10} />
        </div>
      </div>
    </div>
  );
}

export function ReportSkeleton() {
  return (
    <div className="d-flex flex-column gap-3" aria-busy="true" aria-label="Loading report">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2" aria-hidden="true">
        <div className="d-flex align-items-center gap-2">
          <SkeletonBlock width={24} height={24} radius={6} />
          <SkeletonBlock width={180} height={24} />
        </div>
        <SkeletonBlock width={110} height={36} radius={12} />
      </div>
      <FormSkeleton groups={1} fieldsPerGroup={4} />
      <ChartSkeleton height={240} />
    </div>
  );
}

export function RouteMatchingSkeleton({ pathname }: { pathname?: string | null }) {
  const path = (pathname || "").split("?")[0].replace(/\/+$/, "") || "/admin";

  if (path === "/admin/login") {
    return <LoginSkeleton />;
  }
  if (path === "/admin") {
    return <DashboardSkeleton />;
  }
  if (path === "/admin/report" || path.startsWith("/admin/report/")) {
    return <ReportSkeleton />;
  }
  if (
    path === "/admin/settings" ||
    path === "/admin/seo" ||
    path === "/admin/change-password" ||
    /\/(create|edit)$/.test(path)
  ) {
    return <FormSkeleton groups={path === "/admin/change-password" ? 1 : 2} fieldsPerGroup={path === "/admin/change-password" ? 3 : 4} />;
  }
  if (
    /\/(view|detail|statement|print|iddownload|certificate)$/.test(path) ||
    path.startsWith("/admin/idcard/") ||
    path.startsWith("/admin/stuffidcard/") ||
    path.startsWith("/admin/card/")
  ) {
    return <DetailSkeleton />;
  }
  return <PageTableSkeleton rows={7} columns={7} />;
}

export function AdminShellSkeleton({ pathname }: { pathname?: string | null }) {
  return (
    <div className="p17-shell-skel" aria-busy="true" aria-label="Loading workspace">
      <aside className="p17-shell-skel-sidebar" aria-hidden="true">
        <div className="d-flex align-items-center gap-2 pb-3 mb-2" style={{ borderBottom: "1px solid var(--p17-skel-border)" }}>
          <SkeletonBlock width={32} height={32} radius={9} />
          <div className="d-flex flex-column gap-1 flex-grow-1">
            <SkeletonBlock width="58%" height={14} />
            <SkeletonBlock width="42%" height={10} />
          </div>
        </div>
        {Array.from({ length: 10 }).map((_, idx) => (
          <SkeletonBlock key={idx} width="100%" height={36} radius={10} />
        ))}
      </aside>
      <div className="p17-shell-skel-main">
        <div className="p17-shell-skel-topbar" aria-hidden="true">
          <div className="d-flex flex-column gap-1">
            <SkeletonBlock width={140} height={18} />
            <SkeletonBlock width={190} height={11} />
          </div>
          <div className="d-flex align-items-center gap-2">
            <SkeletonBlock width={200} height={38} radius={999} className="d-none d-xl-block" />
            <SkeletonBlock width={38} height={38} radius="50%" />
            <SkeletonBlock width={96} height={38} radius={12} className="d-none d-md-block" />
          </div>
        </div>
        <div className="p17-shell-skel-body">
          <RouteMatchingSkeleton pathname={pathname} />
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="d-flex flex-column gap-3" aria-busy="true" aria-label="Loading dashboard">
      <div className="row g-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="col-12 col-sm-6 col-xl-3">
            <KpiSkeleton />
          </div>
        ))}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(122px, 1fr))",
          gap: 10,
        }}
      >
        {Array.from({ length: 7 }).map((_, i) => (
          <KpiSkeleton key={i} compact />
        ))}
      </div>
      <div className="row g-3">
        <div className="col-12 col-xl-8">
          <ChartSkeleton height={220} />
        </div>
        <div className="col-12 col-xl-4">
          <DonutSkeleton height={185} />
        </div>
      </div>
      <div className="row g-3">
        <div className="col-12 col-xl-4"><CardSkeleton lines={5} /></div>
        <div className="col-12 col-xl-4"><DonutSkeleton height={180} /></div>
        <div className="col-12 col-xl-4"><ListSkeleton items={5} /></div>
      </div>
    </div>
  );
}

export function PageTableSkeleton({ rows = 7, columns = 7, withAvatar = false }: { rows?: number; columns?: number; withAvatar?: boolean }) {
  return (
    <div className="d-flex flex-column gap-3" aria-busy="true" aria-label="Loading page">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2" aria-hidden="true">
        <div className="d-flex align-items-center gap-2">
          <SkeletonBlock width={24} height={24} radius={6} />
          <SkeletonBlock width={180} height={24} />
        </div>
        <SkeletonBlock width={128} height={36} radius={12} />
      </div>
      <div className="p13-card">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3" aria-hidden="true">
          <div className="d-flex gap-2">
            <SkeletonBlock width={72} height={30} radius={999} />
            <SkeletonBlock width={86} height={30} radius={999} />
            <SkeletonBlock width={76} height={30} radius={999} />
          </div>
          <SkeletonBlock width={220} height={34} radius={10} />
        </div>
        <TableSkeleton rows={rows} columns={columns} withAvatar={withAvatar} />
      </div>
    </div>
  );
}
