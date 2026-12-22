import { useState, type FormEvent } from "react";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ApiError } from "../lib/api";
import { useAdminAuth } from "../auth/auth-provider";

function safeRedirect(value: string | null) {
  if (!value) return "/overview";

  try {
    const destination = new URL(value, window.location.origin);
    if (
      destination.origin === window.location.origin &&
      destination.pathname !== "/login"
    ) {
      return `${destination.pathname}${destination.search}${destination.hash}`;
    }
  } catch {
    return "/overview";
  }

  return "/overview";
}

export function LoginPage() {
  const { login, isAuthenticated, isLoading } = useAdminAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = safeRedirect(searchParams.get("redirect"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="screen-state" role="status">
        <span className="spinner" aria-hidden="true" />
        <span>Checking staff session</span>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={redirect} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await login(email.trim(), password);
      navigate(redirect, { replace: true });
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Sign-in was not completed. Check your details and try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-brand-panel" aria-label="LÁBí staff portal">
        <div className="login-brand-content">
          <span className="brand-mark brand-mark-large" aria-hidden="true">L</span>
          <p className="login-wordmark">LÁBí</p>
          <p className="login-brand-caption">People, products, and daily operations.</p>
          <div className="login-divider" />
          <p className="login-security-note">
            <ShieldCheck size={17} aria-hidden="true" />
            Staff access only
          </p>
        </div>
        <span className="login-edition">OPERATIONS / 01</span>
      </section>

      <section className="login-form-panel">
        <div className="login-form-wrap">
          <p className="eyebrow">STAFF WORKSPACE</p>
          <h1>Sign in to continue</h1>
          <p className="login-intro">
            Use your LÁBí staff account. Customer accounts cannot access this workspace.
          </p>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="staff-email">Work email</label>
              <input
                id="staff-email"
                type="email"
                autoComplete="username"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoFocus
              />
            </div>

            <div className="form-field">
              <label htmlFor="staff-password">Password</label>
              <div className="password-field">
                <input
                  id="staff-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  className="password-toggle"
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff size={18} aria-hidden="true" />
                  ) : (
                    <Eye size={18} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="form-error" role="alert" aria-live="polite">
                {error}
              </div>
            )}

            <button className="primary-button" type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <span className="spinner spinner-dark" aria-hidden="true" />
                  Signing in
                </>
              ) : (
                "Continue to workspace"
              )}
            </button>
          </form>

          <p className="login-footnote">
            Your session is managed by the LÁBí API. This app does not store staff passwords or access tokens in the browser.
          </p>
        </div>
      </section>
    </main>
  );
}
