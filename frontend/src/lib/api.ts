import type { ApiResponse } from "@/types/api";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost/innova-old/api/v1";

export const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost/innova-old";

export const ASSET_URL =
  process.env.NEXT_PUBLIC_ASSET_URL || BACKEND_URL;

export const TOKEN_KEYS = {
  user: "innova_user_token",
  admin: "innova_admin_token",
} as const;

export function assetUrl(path?: string | null): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const cleaned = path.replace(/^\/+/, "");
  if (cleaned.startsWith("uploads/") || cleaned.startsWith("storage/")) {
    return `${ASSET_URL}/${cleaned}`;
  }
  return `${ASSET_URL}/storage/${cleaned}`;
}

export function getToken(role: "user" | "admin"): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEYS[role]);
}

export function setToken(role: "user" | "admin", token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEYS[role], token);
}

export function clearToken(role: "user" | "admin"): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEYS[role]);
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

interface FetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  authRole?: "user" | "admin";
  revalidate?: number;
}

export async function apiFetch<T = unknown>(
  endpoint: string,
  options: FetchOptions = {}
): Promise<ApiResponse<T>> {
  const { body, authRole, headers: customHeaders, revalidate, ...rest } = options;

  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  const headers = new Headers(customHeaders);
  headers.set("Accept", "application/json");

  if (authRole) {
    const token = getToken(authRole);
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  let finalBody: BodyInit | undefined;
  if (body instanceof FormData) {
    finalBody = body;
  } else if (body !== undefined) {
    headers.set("Content-Type", "application/json");
    finalBody = JSON.stringify(body);
  }

  const fetchInit: RequestInit = {
    ...rest,
    headers,
    body: finalBody,
  };

  if (typeof window === "undefined") {
    if (revalidate !== undefined) {
      fetchInit.next = { revalidate };
    } else {
      fetchInit.cache = "no-store";
    }
  } else if (authRole === "admin") {
    fetchInit.cache = "no-store";
  }

  const res = await fetch(url, fetchInit);
  const text = await res.text();
  let json: ApiResponse<T>;

  try {
    json = JSON.parse(text) as ApiResponse<T>;
  } catch {
    throw new ApiError(`Invalid JSON response (HTTP ${res.status})`, res.status);
  }

  if (res.status === 401 && authRole === "admin" && typeof window !== "undefined") {
    clearToken("admin");
    try {
      window.sessionStorage.removeItem("innova_admin_me_cache");
    } catch {
      // ignore storage errors
    }
    const currentPath = `${window.location.pathname}${window.location.search}`;
    if (!window.location.pathname.startsWith("/admin/login")) {
      const nextParam =
        currentPath === "/admin" || currentPath.startsWith("/admin/") || currentPath.startsWith("/admin?")
          ? `?next=${encodeURIComponent(currentPath)}`
          : "";
      window.location.replace(`/admin/login${nextParam}`);
    }
  }

  if (!res.ok || json.success === false) {
    const firstFieldError = json.errors
      ? Object.values(json.errors)[0]?.[0]
      : undefined;
    throw new ApiError(
      firstFieldError || json.message || `Request failed (${res.status})`,
      res.status,
      json.errors
    );
  }

  return json;
}
