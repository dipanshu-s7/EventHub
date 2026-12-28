import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { extractApiError } from "../../api/auth.api";

const DEMO_ACCOUNTS = [
  {
    key: "attendee",
    label: "Attendee",
    subtitle: "Browse, book tickets & QR passes",
    email: "attendee@eventhub.com",
    password: "Attendee@1234",
    defaultRoute: "/",
    icon: User,
    badgeClass: "bg-slate-100 text-slate-700",
  },
  {
    key: "organizer",
    label: "Organizer",
    subtitle: "Create events, check-in & analytics",
    email: "organizer@eventhub.com",
    password: "Organizer@1234",
    defaultRoute: "/organizer",
    icon: LayoutDashboard,
    badgeClass: "bg-indigo-50 text-indigo-700",
  },
  {
    key: "admin",
    label: "Admin",
    subtitle: "Approve hosts, moderate & GTV stats",
    email: "admin@eventhub.com",
    password: "Admin@1234",
    defaultRoute: "/admin",
    icon: ShieldCheck,
    badgeClass: "bg-rose-50 text-rose-700",
  },
];

export default function LoginPage() {
  const { login, verifyOtp, resendOtp, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname || "";
  const redirectTo = fromPath || "/";

  const [step, setStep] = useState("credentials"); // "credentials" | "verify"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoLoadingKey, setDemoLoadingKey] = useState(null);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (isAuthenticated && !demoLoadingKey) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, demoLoadingKey, navigate, redirectTo]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Please enter both your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await login({ email: email.trim(), password });
      if (res?.data?.needsVerification) {
        toast.success("Verification code sent to your email.");
        setStep("verify");
        setCooldown(60);
        return;
      }

      toast.success("Welcome back!");
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(extractApiError(err, "Unable to sign in."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demo) => {
    if (submitting || demoLoadingKey) return;
    setDemoLoadingKey(demo.key);
    try {
      const res = await login({ email: demo.email, password: demo.password });
      if (res?.data?.needsVerification) {
        toast.error("Demo account needs verification.");
        return;
      }
      toast.success(`Signed in as Demo ${demo.label}!`);
      const target = fromPath && fromPath !== "/" ? fromPath : demo.defaultRoute;
      navigate(target, { replace: true });
    } catch (err) {
      toast.error(extractApiError(err, `Unable to sign in as Demo ${demo.label}.`));
    } finally {
      setDemoLoadingKey(null);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error("Please enter the 6-digit verification code.");
      return;
    }

    setSubmitting(true);
    try {
      await verifyOtp({ email: email.trim(), otp: otp.trim() });
      toast.success("Email verified! You are now signed in.");
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(extractApiError(err, "Invalid or expired verification code."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    try {
      await resendOtp({ email: email.trim(), action: "account_verification" });
      toast.success("A new 6-digit verification code has been sent.");
      setCooldown(60);
    } catch (err) {
      toast.error(extractApiError(err, "Could not resend code."));
    } finally {
      setResending(false);
    }
  };

  const isBusy = submitting || Boolean(demoLoadingKey);

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          {step === "credentials" ? (
            <>
              <div className="mb-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                  <Lock className="h-3.5 w-3.5" />
                  Welcome back
                </span>
                <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                  Sign in to EventHub
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Access your tickets, orders, or manage your hosted events.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={isBusy}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="input-field pl-10"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Password
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      disabled={isBusy}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="input-field pl-10 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button type="submit" disabled={isBusy} className="btn-primary w-full">
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      Sign In
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-slate-600">
                New to EventHub?{" "}
                <Link
                  to="/register"
                  className="font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Create an account
                </Link>
              </p>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep("credentials");
                  setOtp("");
                }}
                className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </button>

              <div className="mb-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verification required
                </span>
                <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                  Verify your email
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Enter the 6-digit code sent to{" "}
                  <span className="font-semibold text-slate-700">{email}</span>.
                </p>
              </div>

              <form onSubmit={handleVerifySubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-otp"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    6-digit verification code
                  </label>
                  <input
                    id="login-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="000000"
                    className="input-field text-center text-xl font-bold tracking-[0.4em]"
                  />
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full">
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    "Verify & Continue"
                  )}
                </button>
              </form>

              <div className="mt-5 flex items-center justify-between text-xs text-slate-500">
                <span>Didn&apos;t receive the code?</span>
                <button
                  type="button"
                  disabled={cooldown > 0 || resending}
                  onClick={handleResend}
                  className="font-semibold text-indigo-600 hover:text-indigo-700 disabled:cursor-not-allowed disabled:text-slate-400"
                >
                  {resending
                    ? "Sending..."
                    : cooldown > 0
                    ? `Resend in ${cooldown}s`
                    : "Resend code"}
                </button>
              </div>
            </>
          )}
        </div>

        {/* One-Click Demo Accounts */}
        {step === "credentials" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Quick Demo Access
              </p>
              <span className="text-[11px] font-medium text-slate-400">1-click explore</span>
            </div>

            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((demo) => {
                const Icon = demo.icon;
                const isThisLoading = demoLoadingKey === demo.key;

                return (
                  <button
                    key={demo.key}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDemoLogin(demo)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${demo.badgeClass}`}
                      >
                        {isThisLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Icon className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          Explore as {demo.label}
                        </p>
                        <p className="truncate text-xs text-slate-500">{demo.subtitle}</p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
