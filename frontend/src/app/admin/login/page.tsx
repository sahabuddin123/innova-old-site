"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { apiFetch, assetUrl, setToken } from "@/lib/api";
import { clearAdminSessionCache } from "@/components/admin/AdminShell";
import { AdminThemeProvider, useAdminTheme } from "@/components/admin/AdminThemeProvider";
import { getSafeAdminNextPath } from "@/lib/adminPermissions";
import TurnstileWidget from "@/components/TurnstileWidget";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faCircleExclamation,
  faEnvelope,
  faLock,
  faMoon,
  faSpinner,
  faSun,
  faTriangleExclamation,
} from "@fortawesome/free-solid-svg-icons";
import { faEye, faEyeSlash } from "@fortawesome/free-regular-svg-icons";
import { LoginSkeleton } from "@/components/ui/Skeleton";
import "./login.css";

const ADMIN_LOGO_CACHE_KEY = "innova_admin_site_logo";

/**
 * Displays the real pixel-C icon cropped directly from the actual INNOVA logo PNG
 * (1920x825, pixel-C ink box x=62..504, y=160..624). Never uses a placeholder SVG.
 */
function InnovaLogoMark({ src, size }: { src: string; size: number }) {
  const height = size * 1.6337;
  const width = height * (1920 / 825);
  const left = -size * 0.0644;
  const top = -size * 0.2772;

  return (
    <span className="p22-logo-mark" style={{ width: size, height: size }} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        style={{ width, height, left, top }}
        onError={(e) => {
          const img = e.currentTarget;
          if (!img.src.endsWith("/innova-logo.png")) {
            img.src = "/innova-logo.png";
          }
        }}
      />
    </span>
  );
}

function AdminLoginForm() {
  const searchParams = useSearchParams();
  const safeNext = getSafeAdminNextPath(searchParams.get("next"));
  const { theme, setTheme } = useAdminTheme();

  const [siteLogo, setSiteLogo] = useState("/innova-logo.png");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileRequired, setTurnstileRequired] = useState(false);
  const [turnstileReset, setTurnstileReset] = useState(0);

  // Reuse the same Settings logo source as AdminShell
  useEffect(() => {
    let active = true;
    try {
      const cached = window.sessionStorage.getItem(ADMIN_LOGO_CACHE_KEY);
      if (cached) {
        setSiteLogo(cached);
        return;
      }
    } catch {
      // ignore storage errors
    }

    apiFetch<{ site_logo?: string }>("/settings")
      .then((res) => {
        const url = res.data?.site_logo ? assetUrl(res.data.site_logo) : "";
        if (active && url) {
          setSiteLogo(url);
          try {
            window.sessionStorage.setItem(ADMIN_LOGO_CACHE_KEY, url);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // Fallback already set to /innova-logo.png
      });

    return () => {
      active = false;
    };
  }, []);

  // Close Forgot Password modal with Escape key
  useEffect(() => {
    if (!forgotOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setForgotOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [forgotOpen]);

  function handlePasswordKeyEvent(e: React.KeyboardEvent<HTMLInputElement>) {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  }

  function validateFields(): boolean {
    let ok = true;
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setEmailError("Please enter your email address.");
      ok = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError("Please enter a valid email address.");
      ok = false;
    } else {
      setEmailError("");
    }

    if (!password) {
      setPasswordError("Please enter your password.");
      ok = false;
    } else {
      setPasswordError("");
    }

    return ok;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!validateFields()) return;

    if (turnstileRequired && !turnstileToken) {
      setError("Please complete the security verification (Cloudflare Turnstile).");
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ token: string }>("/admin/auth/login", {
        method: "POST",
        body: {
          email: email.trim(),
          password,
          remember,
          cf_turnstile_response: turnstileToken,
        },
      });
      clearAdminSessionCache();
      setToken("admin", res.data.token);
      window.location.replace(safeNext || "/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid admin credentials.");
      setPassword("");
      setLoading(false);
      setTurnstileReset((n) => n + 1);
    }
  }

  return (
    <div className="p22-login-root" data-theme={theme}>
      <div className="p22-blobs" aria-hidden="true">
        <span className="p22-blob p22-blob-tr" />
        <span className="p22-blob p22-blob-bl" />
        <span className="p22-blob p22-blob-mid" />
      </div>

      <header className="p22-header">
        <div className="p22-brand" aria-label="INNOVA Computers BD">
          <InnovaLogoMark src={siteLogo} size={36} />
          <span className="p22-brand-text">
            <span className="p22-brand-title">INNOVA</span>
            <span className="p22-brand-sub">Computers BD</span>
          </span>
        </div>

        <div className="p22-theme-toggle" role="group" aria-label="Color theme">
          <button
            type="button"
            className={`p22-theme-btn${theme === "light" ? " is-active" : ""}`}
            onClick={() => setTheme("light")}
            aria-label="Light mode"
            aria-pressed={theme === "light"}
          >
            <FontAwesomeIcon icon={faSun} style={{ width: 13, height: 13 }} />
          </button>
          <button
            type="button"
            className={`p22-theme-btn${theme === "dark" ? " is-active" : ""}`}
            onClick={() => setTheme("dark")}
            aria-label="Dark mode"
            aria-pressed={theme === "dark"}
          >
            <FontAwesomeIcon icon={faMoon} style={{ width: 13, height: 13 }} />
          </button>
        </div>
      </header>

      <main className="p22-main">
        <div
          className="p22-card"
          style={{
            WebkitBackdropFilter: "blur(16px) saturate(140%)",
            backdropFilter: "blur(16px) saturate(140%)",
          }}
        >
          <div className="p22-card-logo">
            <InnovaLogoMark src={siteLogo} size={56} />
          </div>

          <h1 className="p22-heading">Admin Sign In</h1>

          <div aria-live="assertive" aria-atomic="true">
            {error && (
              <div className="p22-error-banner" role="alert">
                <FontAwesomeIcon icon={faCircleExclamation} style={{ width: 15, height: 15 }} />
                <span>{error}</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="p22-field">
              <label htmlFor="admin-email" className="p22-label">
                Email Address
              </label>
              <div className="p22-input-wrap">
                <span className="p22-input-icon" aria-hidden="true">
                  <FontAwesomeIcon icon={faEnvelope} style={{ width: 15, height: 15 }} />
                </span>
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  disabled={loading}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError("");
                  }}
                  className="p22-input"
                  aria-invalid={emailError ? "true" : "false"}
                  aria-describedby={emailError ? "admin-email-error" : undefined}
                />
              </div>
              {emailError && (
                <p id="admin-email-error" className="p22-field-error" role="alert">
                  {emailError}
                </p>
              )}
            </div>

            <div className="p22-field">
              <label htmlFor="admin-password" className="p22-label">
                Password
              </label>
              <div className="p22-input-wrap">
                <span className="p22-input-icon" aria-hidden="true">
                  <FontAwesomeIcon icon={faLock} style={{ width: 14, height: 14 }} />
                </span>
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  disabled={loading}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError("");
                  }}
                  onKeyDown={handlePasswordKeyEvent}
                  onKeyUp={handlePasswordKeyEvent}
                  onBlur={() => setCapsLockOn(false)}
                  className="p22-input p22-input-pw"
                  aria-invalid={passwordError ? "true" : "false"}
                  aria-describedby={
                    passwordError ? "admin-password-error" : capsLockOn ? "admin-caps-hint" : undefined
                  }
                />
                <button
                  type="button"
                  className="p22-pw-toggle"
                  disabled={loading}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <FontAwesomeIcon
                    icon={showPassword ? faEyeSlash : faEye}
                    style={{ width: 15, height: 15 }}
                  />
                </button>
              </div>
              {passwordError && (
                <p id="admin-password-error" className="p22-field-error" role="alert">
                  {passwordError}
                </p>
              )}
              {capsLockOn && !passwordError && (
                <span id="admin-caps-hint" className="p22-caps-hint" role="status" aria-live="polite">
                  <FontAwesomeIcon icon={faTriangleExclamation} style={{ width: 12, height: 12 }} />
                  <span>Caps Lock is on</span>
                </span>
              )}
            </div>

            <div className="p22-meta-row">
              <label className="p22-remember" htmlFor="admin-remember">
                <input
                  id="admin-remember"
                  type="checkbox"
                  checked={remember}
                  disabled={loading}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <span>Remember me</span>
              </label>

              <button
                type="button"
                className="p22-forgot-btn"
                onClick={() => setForgotOpen(true)}
              >
                Forgot password?
              </button>
            </div>

            <TurnstileWidget
              formKey="admin_login"
              onToken={setTurnstileToken}
              onRequiredChange={setTurnstileRequired}
              resetSignal={turnstileReset}
            />

            <button type="submit" disabled={loading} className="p22-submit">
              {loading ? (
                <>
                  <FontAwesomeIcon icon={faSpinner} spin style={{ width: 15, height: 15 }} />
                  <span>Signing in…</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <FontAwesomeIcon icon={faArrowRight} style={{ width: 14, height: 14 }} />
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      {forgotOpen && (
        <div
          className="p22-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="p22-forgot-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setForgotOpen(false);
          }}
        >
          <div className="p22-modal">
            <h2 id="p22-forgot-title" className="p22-modal-title">
              Reset Admin Password
            </h2>
            <p className="p22-modal-body">
              Self-service admin password reset is disabled for security. Please contact your Super
              Admin or email{" "}
              <a href="mailto:innovacomputersbd@gmail.com">innovacomputersbd@gmail.com</a> to reset
              your administrator password.
            </p>
            <button
              type="button"
              className="p22-submit"
              style={{ height: 42 }}
              onClick={() => setForgotOpen(false)}
              autoFocus
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <AdminThemeProvider>
      <Suspense fallback={<LoginSkeleton />}>
        <AdminLoginForm />
      </Suspense>
    </AdminThemeProvider>
  );
}
