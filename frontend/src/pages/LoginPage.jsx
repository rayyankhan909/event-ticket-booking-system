import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { extractErrorMessage } from "../api/axiosClient";
import StatusBanner from "../components/StatusBanner";
import AuthLayout from "../components/auth/AuthLayout";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(
    () => localStorage.getItem("onshow_remembered_email") || ""
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(
    () => Boolean(localStorage.getItem("onshow_remembered_email"))
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  const registeredMessage = location.state?.registered
    ? "Account created successfully. Please sign in."
    : "";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Email and password are required.");
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: trimmedEmail, password });
      if (rememberMe) {
        localStorage.setItem("onshow_remembered_email", trimmedEmail);
      } else {
        localStorage.removeItem("onshow_remembered_email");
      }
      const destination = location.state?.redirectTo || "/";
      navigate(destination, {
        replace: true,
        state: location.state?.openBooking ? { openBooking: true } : null,
      });
    } catch (err) {
      setError(extractErrorMessage(err, "Login failed. Check your credentials."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Sign In to your Account"
      subtitle="Enter your credentials to access your tickets, events, and bookings"
    >
      <div className="mb-4 space-y-2.5">
        <StatusBanner type="success" message={registeredMessage} />
        <StatusBanner type="info" message={infoMessage} onDismiss={() => setInfoMessage("")} />
        <StatusBanner type="error" message={error} onDismiss={() => setError("")} />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700">
            Email Address
          </label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            required
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-200"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
              Password
            </label>
            <button
              type="button"
              onClick={() =>
                setInfoMessage("Please contact support at rayyanjuraidkhan@gmail.com to reset your password.")
              }
              className="text-xs font-medium text-violet-700 hover:underline"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder-slate-400 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-200"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-violet-700"
          />
          <span>Remember me</span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-between rounded-xl bg-gradient-to-r from-[#6d17ff] via-[#a832db] to-[#ff6136] px-5 py-2.5 text-sm font-bold tracking-wide text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
        >
          <span className="flex-1 text-center">{submitting ? "SIGNING IN..." : "SIGN IN"}</span>
          <span aria-hidden="true">&rarr;</span>
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-slate-600 md:text-left">
        New to OnShow?{" "}
        <Link to="/register" className="font-semibold text-violet-700 hover:underline">
          Create an account
        </Link>
      </p>

      <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-400 md:text-left">
        Or sign in with Google / Phone
      </div>
    </AuthLayout>
  );
}
