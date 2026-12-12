"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { SupabaseSetupNotice } from "@/components/auth/SupabaseSetupNotice";
import { TierBadge } from "@/components/auth/TierBadge";
import { UserAvatar } from "@/components/auth/UserAvatar";
import { sanitizeNextPath } from "@/lib/authValidation";

export function LoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"), "/account");

  const {
    user,
    profile,
    effectivePlan,
    loading: authLoading,
    isConfigured,
    signIn,
    signInWithMagicLink,
    resendVerificationEmail,
    signOut,
    requestPasswordReset,
  } = useAuth();

  const [authMode, setAuthMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showResendVerification, setShowResendVerification] = useState(false);

  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState<string | null>(null);

  useEffect(() => {
    const queryErr = searchParams.get("error_description") || searchParams.get("error");
    let hashErr = "";
    if (typeof window !== "undefined" && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      hashErr = hashParams.get("error_description") || hashParams.get("error") || "";
    }
    const rawErr = queryErr || hashErr;
    if (rawErr) {
      const raf = requestAnimationFrame(() => {
        setError(
          `${rawErr.replace(/\+/g, " ")} — If you opened this link in another browser or device, please request a fresh link below.`,
        );
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [searchParams]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusNotice(null);
    setShowResendVerification(false);
    setSubmitting(true);
    try {
      if (authMode === "magic") {
        const res = await signInWithMagicLink(email, nextPath);
        if (!res.ok) {
          setError(res.error ?? "Unable to send magic link.");
          return;
        }
        setStatusNotice(
          "Magic sign-in link sent! Check your inbox and open the link on this device.",
        );
        return;
      }

      const res = await signIn({ email, password });
      if (!res.ok) {
        const msg = res.error ?? "Unable to sign in.";
        setError(msg);
        if (msg.toLowerCase().includes("verify your email")) {
          setShowResendVerification(true);
        }
        return;
      }
      router.push(nextPath);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setError(null);
    setStatusNotice(null);
    setSubmitting(true);
    try {
      const res = await resendVerificationEmail(email);
      if (!res.ok) {
        setError(res.error ?? "Could not resend confirmation email.");
        return;
      }
      setShowResendVerification(false);
      setStatusNotice("Verification email re-sent. Please check your inbox.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetSent(null);
    setSubmitting(true);
    try {
      const res = await requestPasswordReset(resetEmail);
      if (!res.ok) {
        setError(res.error ?? "Failed to send recovery email.");
        return;
      }
      setResetSent(
        "If an account exists for that email, a password reset link has been sent to your inbox.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen celestial-bg py-10 sm:py-16 px-4 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="w-full max-w-md space-y-6"
      >
        <div className="text-center space-y-2">
          <Link
            href="/"
            aria-label="Rashad Hamidi Home"
            className="block w-20 h-20 rounded-2xl overflow-hidden border border-quantum/30 bg-[#030b20] shadow-[0_0_28px_rgba(0,195,245,0.2)] mx-auto mb-3 hover:scale-105 transition-transform"
          >
            <Image
              src="/images/logo-256.png"
              alt="Rashad Hamidi crest"
              width={80}
              height={80}
              className="w-full h-full object-cover"
            />
          </Link>
          <div className="text-xs font-mono text-quantum/65 uppercase tracking-widest">
            {"// Member Access"}
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold">
            <span className="gradient-text-fluor">
              {forgotMode ? "Reset Password" : "Welcome Back"}
            </span>
          </h1>
          <p className="text-sm text-foreground/55">
            {forgotMode
              ? "We will send a secure one-time recovery link to your email."
              : "Sign in with your email to access your private profile and account tier."}
          </p>
        </div>

        {!isConfigured && <SupabaseSetupNotice />}

        {!authLoading && user ? (
          <div className="glass-card border border-quantum/25 p-6 space-y-5 text-center">
            <div className="flex justify-center">
              <UserAvatar
                username={profile?.username}
                email={user.email}
                preset={profile?.avatar_preset}
                emoji={profile?.avatar_emoji}
                tier={effectivePlan}
                size="md"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-center gap-2">
                <span className="font-mono text-sm text-quantum">
                  @{profile?.username ?? "explorer"}
                </span>
                <TierBadge tier={effectivePlan} />
              </div>
              <p className="text-xs text-foreground/60">
                Signed in as <span className="text-foreground/85">{user.email}</span>
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <Link
                href={nextPath}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-quantum/18 hover:bg-quantum/28 border border-quantum/40 text-sm font-medium text-quantum transition-colors"
              >
                Continue
                <ArrowRight size={14} />
              </Link>
              <button
                type="button"
                onClick={() => signOut()}
                className="px-4 py-2.5 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-crimson/40 text-sm text-foreground/75 hover:text-crimson transition-colors cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 sm:p-7 space-y-5">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-crimson/40 bg-crimson/10 px-4 py-3 text-xs text-crimson leading-relaxed space-y-2"
              >
                <p>{error}</p>
                {showResendVerification && email && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleResendVerification}
                    className="inline-flex items-center gap-1.5 font-mono text-quantum hover:underline cursor-pointer"
                  >
                    <RefreshCw size={12} />
                    Resend verification email
                  </button>
                )}
              </div>
            )}

            {(resetSent || statusNotice) && (
              <div
                role="status"
                className="rounded-xl border border-olive/40 bg-olive/10 px-4 py-3 text-xs text-olive-300 flex items-start gap-2.5 leading-relaxed"
              >
                <CheckCircle2 size={15} className="mt-0.5 flex-shrink-0" />
                <span>{resetSent || statusNotice}</span>
              </div>
            )}

            {forgotMode ? (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="reset-email"
                    className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-2"
                  >
                    Account Email
                  </label>
                  <div className="relative">
                    <Mail
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/35"
                    />
                    <input
                      id="reset-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-quantum/60 transition-colors"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !isConfigured}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-quantum/20 hover:bg-quantum/30 disabled:opacity-50 border border-quantum/40 text-sm font-medium text-quantum transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  {submitting ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <KeyRound size={15} />
                  )}
                  Send Recovery Link
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setError(null);
                    setResetSent(null);
                  }}
                  className="w-full text-center text-xs font-mono text-foreground/55 hover:text-quantum transition-colors cursor-pointer"
                >
                  Back to sign in
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                {/* Mode toggle: Password vs Passwordless Magic Link */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl glass border border-foreground/10 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("password");
                      setError(null);
                      setStatusNotice(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                      authMode === "password"
                        ? "bg-quantum/18 text-quantum"
                        : "text-foreground/55 hover:text-foreground"
                    }`}
                  >
                    <Lock size={12} />
                    Password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("magic");
                      setError(null);
                      setStatusNotice(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                      authMode === "magic"
                        ? "bg-quantum/18 text-quantum"
                        : "text-foreground/55 hover:text-foreground"
                    }`}
                  >
                    <Sparkles size={12} />
                    Magic Link
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-2"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/35"
                    />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-quantum/60 transition-colors"
                    />
                  </div>
                </div>

                {authMode === "password" ? (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-mono text-foreground/50 uppercase tracking-wider"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotMode(true);
                          setResetEmail(email);
                          setError(null);
                          setStatusNotice(null);
                        }}
                        className="text-[11px] font-mono text-quantum/80 hover:text-quantum transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock
                        size={15}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/35"
                      />
                      <input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-quantum/60 transition-colors"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/40 hover:text-foreground cursor-pointer"
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-foreground/60 leading-relaxed">
                    We will email you a one-click sign-in link — no password typing required.
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || !isConfigured}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-quantum/20 hover:bg-quantum/30 disabled:opacity-50 border border-quantum/40 text-sm font-medium text-quantum transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  {submitting ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : authMode === "magic" ? (
                    <Sparkles size={15} />
                  ) : (
                    <LogIn size={15} />
                  )}
                  {authMode === "magic" ? "Send Magic Sign-In Link" : "Sign In"}
                </button>
              </form>
            )}

            <div className="pt-4 border-t border-foreground/10 dark:border-white/10 flex items-center justify-between text-xs">
              <span className="text-foreground/50">New here?</span>
              <Link
                href={
                  nextPath !== "/account"
                    ? `/signup?next=${encodeURIComponent(nextPath)}`
                    : "/signup"
                }
                className="inline-flex items-center gap-1.5 font-mono text-quantum hover:underline"
              >
                <UserPlus size={13} />
                Create Free Account
              </Link>
            </div>
          </div>
        )}

        <p className="text-center text-[11px] font-mono text-foreground/40 flex items-center justify-center gap-1.5">
          <ShieldCheck size={12} className="text-olive-400" />
          Protected by Row-Level Security &amp; encrypted HTTPS transport
        </p>
      </motion.div>
    </div>
  );
}
