"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";

export type TurnstileFormKey =
  | "admission"
  | "contact"
  | "seminar"
  | "portal_login"
  | "portal_register"
  | "admin_login";

interface TurnstileConfig {
  enabled: boolean;
  siteKey: string;
  flags: Record<TurnstileFormKey, boolean>;
}

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
    );
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Turnstile script failed")), { once: true });
      return;
    }

    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("Turnstile script failed to load"));
    };
    document.head.appendChild(s);
  });

  return scriptPromise;
}

interface TurnstileWidgetProps {
  formKey: TurnstileFormKey;
  onToken: (token: string) => void;
  onRequiredChange?: (required: boolean) => void;
  resetSignal?: number;
  theme?: "auto" | "light" | "dark";
}

export default function TurnstileWidget({
  formKey,
  onToken,
  onRequiredChange,
  resetSignal = 0,
  theme = "auto",
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  const [config, setConfig] = useState<TurnstileConfig | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<Record<string, unknown>>("/settings", { revalidate: 0 })
      .then((res) => {
        if (!active) return;
        const d = res.data || {};
        const enabled = String(d.turnstile_enabled ?? "0") === "1";
        const siteKey = String(d.turnstile_site_key ?? "").trim();
        const cfg: TurnstileConfig = {
          enabled: enabled && siteKey !== "",
          siteKey,
          flags: {
            admission: String(d.turnstile_on_admission ?? "1") === "1",
            contact: String(d.turnstile_on_contact ?? "1") === "1",
            seminar: String(d.turnstile_on_seminar ?? "1") === "1",
            portal_login: String(d.turnstile_on_portal_login ?? "1") === "1",
            portal_register: String(d.turnstile_on_portal_register ?? "1") === "1",
            admin_login: String(d.turnstile_on_admin_login ?? "0") === "1",
          },
        };
        setConfig(cfg);
        onRequiredChange?.(cfg.enabled && cfg.flags[formKey]);
      })
      .catch(() => {
        if (active) {
          setConfig(null);
          onRequiredChange?.(false);
        }
      });
    return () => {
      active = false;
    };
  }, [formKey, onRequiredChange]);

  const shouldRender = Boolean(config?.enabled && config?.siteKey && config.flags[formKey]);

  useEffect(() => {
    if (!shouldRender || !config?.siteKey || !containerRef.current) return;

    let cancelled = false;
    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // ignore
          }
          widgetIdRef.current = null;
        }
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: config.siteKey,
          theme,
          callback: (token: string) => onTokenRef.current(token || ""),
          "expired-callback": () => onTokenRef.current(""),
          "error-callback": () => onTokenRef.current(""),
        });
      })
      .catch(() => {
        onTokenRef.current("");
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
        widgetIdRef.current = null;
      }
    };
  }, [shouldRender, config?.siteKey, theme]);

  useEffect(() => {
    if (!resetSignal || !widgetIdRef.current || !window.turnstile) return;
    try {
      window.turnstile.reset(widgetIdRef.current);
      onTokenRef.current("");
    } catch {
      // ignore
    }
  }, [resetSignal]);

  if (!shouldRender) return null;

  return (
    <div className="my-2">
      <div ref={containerRef} />
    </div>
  );
}
