"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  AtSign,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { SupabaseSetupNotice } from "@/components/auth/SupabaseSetupNotice";
import { TierBadge } from "@/components/auth/TierBadge";
import { UserAvatar } from "@/components/auth/UserAvatar";
import { AVATAR_PRESETS, type AvatarPreset } from "@/lib/appAccess";
import {
  evaluatePasswordStrength,
  sanitizeNextPath,
  validateUsername,
} from "@/lib/authValidation";

export function SignupClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"), "/account");

  const {
    user,
    profile,
    effectivePlan,
    loading: authLoading,
    isConfigured,
    signUp,
    signOut,
    resendVerificationEmail,
    checkUsernameAvailable,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatarPreset, setAvatarPreset] = useState<AvatarPreset>("nebula");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "unavailable" | "invalid"
  >("idle");
  const [usernameMessage, setUsernameMessage] = useState<string>("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  const passwordStrength = useMemo(
    () => evaluatePasswordStrength(password),
    [password],
  );

  // Debounced live username availability check
  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed) {
      setUsernameStatus("idle");
      setUsernameMessage("");
      return;
    }

    const formatCheck = validateUsername(trimmed);
    if (!formatCheck.valid) {
      setUsernameStatus("invalid");
      setUsernameMessage(formatCheck.error ?? "Invalid username.");
      return;
    }

    if (!isConfigured) {
      setUsernameStatus("idle");
      setUsernameMessage("Format valid (database check available once connected).");
      return;
    }

    let cancelled = false;
    setUsernameStatus("checking");
    setUsernameMessage("Checking availability…");

    const timer = setTimeout(async () => {
      const res = await checkUsernameAvailable(trimmed);
      if (cancelled) return;
      if (res.available) {
        setUsernameStatus("available");
        setUsernameMessage(`@${formatCheck.normalized} is available`);
      } else {
        setUsernameStatus("unavailable");
        setUsernameMessage(res.error ?? "That username is already taken.");
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, isConfigured, checkUsernameAvailable]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!passwordStrength.valid) {
      setError(
        "Please choose a stronger password (at least 10 characters with uppercase, lowercase, numbers, or symbols).",
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await signUp({
        email,
        password,
        username,
        displayName,
        avatarPreset,
      });

      if (!res.ok) {
        setError(res.error ?? "Failed to create account.");
        return;
      }

      if (res.needsEmailConfirmation) {
        setConfirmationEmail(email.trim().toLowerCase());
        return;
      }

      router.push(nextPath);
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
        className="w-full max-w-lg space-y-6"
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
            {"// Create Account"}
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold">
            <span className="gradient-text-fluor">Join the Observatory</span>
          </h1>
          <p className="text-sm text-foreground/55 max-w-md mx-auto">
            Create a private account with your email and a customisable{" "}
            <code className="font-mono text-quantum">@username</code>. All existing
            apps are included for free.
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
        ) : confirmationEmail ? (
          <div className="glass-card border border-olive/40 p-7 text-center space-y-5">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-olive/15 border border-olive/35 flex items-center justify-center text-olive-400">
              <CheckCircle2 size={24} />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-serif font-bold text-foreground">
                Verify Your Email
              </h2>
              <p className="text-sm text-foreground/65 leading-relaxed">
                We sent a confirmation link to{" "}
                <span className="font-mono text-quantum">{confirmationEmail}</span>.
                Open the link in your inbox to activate your account, then sign in.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-quantum/20 hover:bg-quantum/30 border border-quantum/40 text-sm font-medium text-quantum transition-colors"
              >
                Go to Sign In
              </Link>
              <Link
                href="/apps"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl glass border border-foreground/15 dark:border-white/15 text-sm text-foreground/80"
              >
                Explore Free Apps
              </Link>
            </div>
            <div className="pt-2 border-t border-foreground/10 dark:border-white/10 space-y-2">
              {resendStatus && (
                <p className="text-xs font-mono text-olive-400">{resendStatus}</p>
              )}
              <button
                type="button"
                disabled={resending || resendCooldown > 0}
                onClick={async () => {
                  setResending(true);
                  try {
                    const res = await resendVerificationEmail(confirmationEmail);
                    if (res.ok) {
                      setResendStatus("Verification link sent again.");
                      setResendCooldown(60);
                    } else {
                      setResendStatus(res.error ?? "Please wait before resending.");
                    }
                  } finally {
                    setResending(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-quantum/80 hover:text-quantum disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                <RefreshCw size={12} />
                {resendCooldown > 0
                  ? `Resend email available in ${resendCooldown}s`
                  : "Didn't receive it? Resend confirmation email"}
              </button>
            </div>
          </div>
        ) : (
          <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 sm:p-7 space-y-5">
            {/* Free tier summary banner */}
            <div className="rounded-xl border border-quantum/25 bg-quantum/[0.06] px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-foreground/75">
                <Sparkles size={15} className="text-quantum flex-shrink-0" />
                <span>Starts on the Free plan — all 25 existing apps unlocked.</span>
              </div>
              <TierBadge tier="free" />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-crimson/40 bg-crimson/10 px-4 py-3 text-xs text-crimson leading-relaxed"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Email */}
              <div>
                <label
                  htmlFor="signup-email"
                  className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                >
                  Email Address (Private) <span className="text-crimson">*</span>
                </label>
                <div className="relative">
                  <Mail
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/35"
                  />
                  <input
                    id="signup-email"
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

              {/* Customisable Username */}
              <div>
                <label
                  htmlFor="signup-username"
                  className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                >
                  Customisable Username <span className="text-crimson">*</span>
                </label>
                <div className="relative">
                  <AtSign
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/35"
                  />
                  <input
                    id="signup-username"
                    type="text"
                    autoComplete="username"
                    required
                    maxLength={24}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. quantumnomad"
                    className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm font-mono text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-quantum/60 transition-colors"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2">
                    {usernameStatus === "checking" && (
                      <Loader2 size={14} className="animate-spin text-quantum" />
                    )}
                    {usernameStatus === "available" && (
                      <Check size={14} className="text-olive-400" />
                    )}
                    {(usernameStatus === "unavailable" ||
                      usernameStatus === "invalid") && (
                      <X size={14} className="text-crimson" />
                    )}
                  </span>
                </div>
                {usernameMessage && (
                  <p
                    className={`mt-1.5 text-[11px] font-mono ${
                      usernameStatus === "available"
                        ? "text-olive-400"
                        : usernameStatus === "checking" || usernameStatus === "idle"
                          ? "text-foreground/55"
                          : "text-crimson"
                    }`}
                  >
                    {usernameMessage}
                  </p>
                )}
              </div>

              {/* Optional Display Name */}
              <div>
                <label
                  htmlFor="signup-display-name"
                  className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                >
                  Display Name <span className="text-foreground/35">(Optional)</span>
                </label>
                <div className="relative">
                  <User
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/35"
                  />
                  <input
                    id="signup-display-name"
                    type="text"
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="How you appear inside your dashboard"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-transparent border border-foreground/15 dark:border-white/15 text-base sm:text-sm text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-quantum/60 transition-colors"
                  />
                </div>
              </div>

              {/* Choose Avatar Style */}
              <div>
                <span className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-2">
                  Cosmic Avatar Style
                </span>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {(Object.keys(AVATAR_PRESETS) as AvatarPreset[]).map((key) => {
                    const preset = AVATAR_PRESETS[key];
                    const selected = avatarPreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        title={preset.label}
                        onClick={() => setAvatarPreset(key)}
                        className={`h-9 rounded-xl bg-gradient-to-br ${preset.gradient} border flex items-center justify-center text-xs font-mono font-bold ${preset.text} transition-all cursor-pointer ${
                          selected
                            ? "ring-2 ring-quantum border-quantum scale-105"
                            : `${preset.border} opacity-75 hover:opacity-100`
                        }`}
                      >
                        {(username.trim()[0] ?? "E").toUpperCase()}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Password + Strength Meter */}
              <div>
                <label
                  htmlFor="signup-password"
                  className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                >
                  Password <span className="text-crimson">*</span>
                </label>
                <div className="relative">
                  <Lock
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/35"
                  />
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 10 characters"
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

                {password.length > 0 && (
                  <div className="mt-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-foreground/50">Strength</span>
                      <span
                        className={
                          passwordStrength.score >= 3
                            ? "text-olive-400"
                            : passwordStrength.score === 2
                              ? "text-solar-300"
                              : "text-crimson"
                        }
                      >
                        {passwordStrength.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((level) => (
                        <div
                          key={level}
                          className={`h-1 rounded-full transition-colors ${
                            passwordStrength.score >= level
                              ? passwordStrength.score >= 3
                                ? "bg-olive-400"
                                : passwordStrength.score === 2
                                  ? "bg-solar-400"
                                  : "bg-crimson"
                              : "bg-foreground/10 dark:bg-white/10"
                          }`}
                        />
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] font-mono text-foreground/55">
                      {[
                        { ok: passwordStrength.checks.minLength, text: "10+ characters" },
                        { ok: passwordStrength.checks.uppercase, text: "Uppercase letter" },
                        { ok: passwordStrength.checks.lowercase, text: "Lowercase letter" },
                        { ok: passwordStrength.checks.number, text: "Number" },
                        { ok: passwordStrength.checks.symbol, text: "Special symbol" },
                      ].map((item) => (
                        <div key={item.text} className="flex items-center gap-1.5">
                          {item.ok ? (
                            <Check size={11} className="text-olive-400" />
                          ) : (
                            <span className="w-2.5 h-2.5 rounded-full border border-foreground/25 inline-block" />
                          )}
                          <span className={item.ok ? "text-foreground/85" : ""}>
                            {item.text}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="signup-confirm-password"
                  className="block text-xs font-mono text-foreground/50 uppercase tracking-wider mb-1.5"
                >
                  Confirm Password <span className="text-crimson">*</span>
                </label>
                <div className="relative">
                  <Lock
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/35"
                  />
                  <input
                    id="signup-confirm-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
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
                  <UserPlus size={15} />
                )}
                Create Free Account
              </button>
            </form>

            <div className="pt-4 border-t border-foreground/10 dark:border-white/10 flex items-center justify-between text-xs">
              <span className="text-foreground/50">Already have an account?</span>
              <Link
                href={
                  nextPath !== "/account"
                    ? `/login?next=${encodeURIComponent(nextPath)}`
                    : "/login"
                }
                className="font-mono text-quantum hover:underline"
              >
                Sign In
              </Link>
            </div>
          </div>
        )}

        <p className="text-center text-[11px] font-mono text-foreground/40 flex items-center justify-center gap-1.5">
          <ShieldCheck size={12} className="text-olive-400" />
          Your email is strictly private and never exposed to other users.
        </p>
      </motion.div>
    </div>
  );
}
