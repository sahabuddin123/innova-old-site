export interface ModulePermissionSpec {
  list: string[];
  view: string[];
  create: string[];
  edit: string[];
  delete: string[];
}

function crudSpec(prefix: string, hasViewPerm = true): ModulePermissionSpec {
  return {
    list: [`${prefix}-list`],
    view: hasViewPerm ? [`${prefix}-view`, `${prefix}-list`] : [`${prefix}-list`],
    create: [`${prefix}-create`],
    edit: [`${prefix}-edit`],
    delete: [`${prefix}-delete`],
  };
}

/**
 * Maps every admin activeKey / moduleKey to its required backend permission names.
 */
export const MODULE_PERMISSIONS: Record<string, ModulePermissionSpec> = {
  admins: crudSpec("admin", true),
  roles: crudSpec("role", true),
  users: crudSpec("user", true),
  shareholders: crudSpec("shareholder", true),
  investments: crudSpec("investment", true),
  "investment-withdraws": crudSpec("investment-withdraw", false),
  "dividend-withdraws": crudSpec("dividend-withdraw", false),

  "course-categories": crudSpec("course-category", true),
  courses: crudSpec("course", true),
  "training-materials": crudSpec("training-material", false),
  "question-bank": crudSpec("question", false),
  batches: crudSpec("batch", true),
  attendance: {
    list: ["attendance-list"],
    view: ["attendance-list"],
    create: ["attendance-create"],
    edit: ["attendance-edit", "attendance-create"],
    delete: ["attendance-edit"],
  },
  "staff-attendance": {
    list: ["attendance-list"],
    view: ["attendance-list"],
    create: ["attendance-create"],
    edit: ["attendance-edit", "attendance-create"],
    delete: ["attendance-edit"],
  },
  biometric: {
    list: ["attendance-list"],
    view: ["attendance-list"],
    create: ["attendance-create", "attendance-edit"],
    edit: ["attendance-edit"],
    delete: ["attendance-edit"],
  },
  results: crudSpec("result", false),
  students: crudSpec("student", true),
  "document-requests": {
    list: ["document-list", "document-approve"],
    view: ["document-list", "document-approve"],
    create: ["document-approve"],
    edit: ["document-approve"],
    delete: ["document-approve"],
  },
  messages: {
    list: ["message-list"],
    view: ["message-list"],
    create: ["message-create"],
    edit: ["message-create"],
    delete: ["message-delete"],
  },
  admissions: crudSpec("admission", true),

  sessions: crudSpec("session", true),
  registrations: crudSpec("registration", true),
  certificates: crudSpec("certificate", true),
  "certificates-icbd": crudSpec("certificate-icbd", true),

  "fees-summary": {
    list: ["fees-list", "fees-log"],
    view: ["fees-view", "fees-list", "fees-log"],
    create: ["fees-create"],
    edit: ["fees-edit"],
    delete: ["fees-delete"],
  },
  fees: {
    list: ["fees-list", "fees-log"],
    view: ["fees-view", "fees-list", "fees-log"],
    create: ["fees-create"],
    edit: ["fees-edit"],
    delete: ["fees-delete"],
  },

  staff: crudSpec("stuff", true),
  branches: crudSpec("branch", false),
  "income-categories": crudSpec("income-category", false),
  incomes: crudSpec("income", true),
  "expense-categories": crudSpec("expanse-categoris", false),
  expenses: crudSpec("expanse", true),
  reports: {
    list: ["report-list"],
    view: ["report-list"],
    create: ["report-list"],
    edit: ["report-list"],
    delete: ["report-list"],
  },

  sliders: crudSpec("slider", false),
  "success-stories": crudSpec("success-story", false),
  reviews: crudSpec("review", false),
  "blog-categories": crudSpec("blog-category", false),
  blogs: crudSpec("blog", true),
  "student-notices": crudSpec("notice", false),
  "cms-about": crudSpec("cms-about", false),
  seminars: crudSpec("seminar", false),
  "seminar-registrations": crudSpec("seminar-registration", false),
  gallery: crudSpec("gallery", false),
  services: crudSpec("service", true),
  products: crudSpec("product", true),
  concerns: crudSpec("concern", true),
  workflows: crudSpec("workflow", true),
  clients: crudSpec("client", false),
  technologies: crudSpec("technology", false),
  teams: crudSpec("team", false),

  "bank-loans": crudSpec("bank-loan", true),
  "emi-installments": crudSpec("emi-installment", true),
  campaigns: {
    list: ["campaigns.view"],
    view: ["campaigns.view"],
    create: ["campaigns.create"],
    edit: ["campaigns.edit"],
    delete: ["campaigns.delete"],
  },
  coupons: {
    list: ["coupons.view"],
    view: ["coupons.view"],
    create: ["coupons.create"],
    edit: ["coupons.edit"],
    delete: ["coupons.delete"],
  },
  "campaign-report": {
    list: ["campaign-reports.view", "campaigns.view", "report-list"],
    view: ["campaign-reports.view", "campaigns.view", "report-list"],
    create: ["campaign-reports.view"],
    edit: ["campaign-reports.view"],
    delete: ["campaign-reports.view"],
  },

  templates: crudSpec("template", true),

  seo: {
    list: ["setting-list", "setting-edit"],
    view: ["setting-list", "setting-edit"],
    create: ["setting-edit"],
    edit: ["setting-edit"],
    delete: ["setting-edit"],
  },

  settings: {
    list: ["setting-list", "setting-edit"],
    view: ["setting-list", "setting-edit"],
    create: ["setting-edit"],
    edit: ["setting-edit"],
    delete: ["setting-edit"],
  },
};

/**
 * Route-segment to activeKey fallback for pages that omit activeKey or use alias routes.
 */
const ROUTE_PREFIX_TO_MODULE: Array<{ prefix: string; key: string }> = [
  { prefix: "/admin/admins", key: "admins" },
  { prefix: "/admin/roles", key: "roles" },
  { prefix: "/admin/users", key: "users" },
  { prefix: "/admin/shareholder", key: "shareholders" },
  { prefix: "/admin/investment-withdraw", key: "investment-withdraws" },
  { prefix: "/admin/dividend-withdraw", key: "dividend-withdraws" },
  { prefix: "/admin/investment", key: "investments" },
  { prefix: "/admin/coursecatg", key: "course-categories" },
  { prefix: "/admin/courses", key: "courses" },
  { prefix: "/admin/training-materials", key: "training-materials" },
  { prefix: "/admin/question-bank", key: "question-bank" },
  { prefix: "/admin/batchs", key: "batches" },
  { prefix: "/admin/attendance", key: "attendance" },
  { prefix: "/admin/staff-attendance", key: "staff-attendance" },
  { prefix: "/admin/biometric", key: "biometric" },
  { prefix: "/admin/results", key: "results" },
  { prefix: "/admin/students", key: "students" },
  { prefix: "/admin/document-requests", key: "document-requests" },
  { prefix: "/admin/student-notices", key: "student-notices" },
  { prefix: "/admin/messages", key: "messages" },
  { prefix: "/admin/card", key: "students" },
  { prefix: "/admin/idcard", key: "students" },
  { prefix: "/admin/admission", key: "admissions" },
  { prefix: "/admin/session", key: "sessions" },
  { prefix: "/admin/registration", key: "registrations" },
  { prefix: "/admin/certificate-icbd", key: "certificates-icbd" },
  { prefix: "/admin/certificate", key: "certificates" },
  { prefix: "/admin/payments", key: "fees" },
  { prefix: "/admin/stuffidcard", key: "staff" },
  { prefix: "/admin/stuff", key: "staff" },
  { prefix: "/admin/branchs", key: "branches" },
  { prefix: "/admin/inccategoris", key: "income-categories" },
  { prefix: "/admin/income", key: "incomes" },
  { prefix: "/admin/expcategoris", key: "expense-categories" },
  { prefix: "/admin/expance", key: "expenses" },
  { prefix: "/admin/report", key: "reports" },
  { prefix: "/admin/slider", key: "sliders" },
  { prefix: "/admin/story", key: "success-stories" },
  { prefix: "/admin/review", key: "reviews" },
  { prefix: "/admin/blogcatg", key: "blog-categories" },
  { prefix: "/admin/blogs", key: "blogs" },
  { prefix: "/admin/cms-about", key: "cms-about" },
  { prefix: "/admin/seminorreg", key: "seminar-registrations" },
  { prefix: "/admin/seminor", key: "seminars" },
  { prefix: "/admin/gallery", key: "gallery" },
  { prefix: "/admin/services", key: "services" },
  { prefix: "/admin/products", key: "products" },
  { prefix: "/admin/concerns", key: "concerns" },
  { prefix: "/admin/workflows", key: "workflows" },
  { prefix: "/admin/clients", key: "clients" },
  { prefix: "/admin/technologies", key: "technologies" },
  { prefix: "/admin/teams", key: "teams" },
  { prefix: "/admin/bank-loan", key: "bank-loans" },
  { prefix: "/admin/emi-installment", key: "emi-installments" },
  { prefix: "/admin/campaigns/report", key: "campaign-report" },
  { prefix: "/admin/campaigns", key: "campaigns" },
  { prefix: "/admin/coupons", key: "coupons" },
  { prefix: "/admin/templates", key: "templates" },
  { prefix: "/admin/seo", key: "seo" },
  { prefix: "/admin/settings", key: "settings" },
];

export function resolveModuleKeyForPath(pathname: string, activeKey?: string): string | null {
  if (activeKey && MODULE_PERMISSIONS[activeKey]) {
    return activeKey;
  }
  for (const item of ROUTE_PREFIX_TO_MODULE) {
    if (pathname === item.prefix || pathname.startsWith(`${item.prefix}/`)) {
      return item.key;
    }
  }
  return null;
}

/**
 * Determine required permissions for the current admin route.
 * Returns null for routes accessible to all authenticated admins (Dashboard, Change Password).
 */
export function getRequiredPermissionsForRoute(pathname: string, activeKey?: string): string[] | null {
  const cleanPath = pathname.replace(/\/+$/, "") || "/";
  if (cleanPath === "/admin" || cleanPath === "/admin/change-password" || cleanPath === "/admin/login") {
    return null;
  }

  const modKey = resolveModuleKeyForPath(cleanPath, activeKey);
  if (!modKey) return null;

  const spec = MODULE_PERMISSIONS[modKey];
  if (!spec) return null;

  if (/\/create$/.test(cleanPath)) {
    return spec.create;
  }
  if (/\/edit$/.test(cleanPath)) {
    return spec.edit;
  }
  if (/\/(view|detail|statement|print|iddownload|certificate|id-cards)$/.test(cleanPath) || cleanPath.startsWith("/admin/idcard/") || cleanPath.startsWith("/admin/stuffidcard/") || cleanPath.startsWith("/admin/card/")) {
    return spec.view;
  }
  return spec.list;
}

/**
 * Strictly validate ?next= redirect targets to internal /admin/* paths only (prevents open redirects).
 */
export function getSafeAdminNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  const trimmed = next.trim();
  if (!trimmed) return null;
  if (/[\r\n\\]/.test(trimmed) || trimmed.includes("://") || trimmed.startsWith("//")) {
    return null;
  }
  if (trimmed !== "/admin" && !trimmed.startsWith("/admin/") && !trimmed.startsWith("/admin?")) {
    return null;
  }
  if (trimmed === "/admin/login" || trimmed.startsWith("/admin/login?") || trimmed.startsWith("/admin/login/")) {
    return null;
  }
  return trimmed;
}
