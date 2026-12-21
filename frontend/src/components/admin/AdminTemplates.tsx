import React from "react";
import Link from "next/link";
import { FaIcon } from "@/components/admin/FaIcon";

export function AdminPageHeader({
  title,
  subtitle,
  icon,
  actions,
}: {
  title: string;
  subtitle?: string;
  icon?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="p14-template-header d-print-none">
      <div>
        <h1 className="p14-page-title">
          {icon ? <FaIcon name={icon} size={22} /> : null}
          <span>{title}</span>
        </h1>
        {subtitle ? <p className="p14-template-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="d-flex flex-wrap align-items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function AdminListTemplate({
  title,
  subtitle,
  icon,
  actions,
  filters,
  notice,
  error,
  footer,
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: string;
  actions?: React.ReactNode;
  filters?: React.ReactNode;
  notice?: string;
  error?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <AdminPageHeader title={title} subtitle={subtitle} icon={icon} actions={actions} />
      {notice ? <div className="alert alert-success mb-3">{notice}</div> : null}
      {error ? <div className="alert alert-danger mb-3">{error}</div> : null}
      <div className="p13-card">
        {filters ? <div className="mb-3">{filters}</div> : null}
        <div className="table-responsive">{children}</div>
        {footer ? <div className="mt-3 pt-2 border-top">{footer}</div> : null}
      </div>
    </div>
  );
}

export function AdminFormTemplate({
  title,
  subtitle,
  icon,
  backHref,
  backLabel = "Back",
  error,
  notice,
  actionBar,
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: string;
  backHref: string;
  backLabel?: string;
  error?: string;
  notice?: string;
  actionBar?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <AdminPageHeader
        title={title}
        subtitle={subtitle}
        icon={icon}
        actions={
          <Link href={backHref} className="btn btn-secondary">
            {backLabel}
          </Link>
        }
      />
      {notice ? <div className="alert alert-success mb-3">{notice}</div> : null}
      {error ? <div className="alert alert-danger mb-3">{error}</div> : null}
      <div className="d-flex flex-column gap-3">{children}</div>
      {actionBar ? <div className="p14-sticky-bar d-print-none">{actionBar}</div> : null}
    </div>
  );
}

export function AdminViewTemplate({
  title,
  subtitle,
  icon,
  actions,
  summary,
  tabs,
  error,
  notice,
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: string;
  actions?: React.ReactNode;
  summary?: React.ReactNode;
  tabs?: React.ReactNode;
  error?: string;
  notice?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <AdminPageHeader title={title} subtitle={subtitle} icon={icon} actions={actions} />
      {notice ? <div className="alert alert-success mb-3">{notice}</div> : null}
      {error ? <div className="alert alert-danger mb-3">{error}</div> : null}
      {summary ? <div className="p13-card mb-3">{summary}</div> : null}
      {tabs ? <div className="mb-3">{tabs}</div> : null}
      {children}
    </div>
  );
}
