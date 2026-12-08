"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Loader2,
  LogIn,
  Sparkles,
  Ticket,
  UserPlus,
  Zap,
} from "lucide-react";
import { useAuth } from "./AuthProvider";

interface PromoCodeRedeemCardProps {
  compact?: boolean;
  returnPath?: string;
  initialCode?: string | null;
  onSuccess?: () => void;
}

export function PromoCodeRedeemCard({
  compact = false,
  returnPath = "/account",
  initialCode = null,
  onSuccess,
}: PromoCodeRedeemCardProps) {
  const { user, profile, isMax, isConfigured, redeemPromoCode } = useAuth();

  const [code, setCode] = useState(() => (initialCode ?? "").trim().toUpperCase());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const clean = (initialCode ?? "").trim().toUpperCase();
    if (clean) {
      setCode(clean);
    }
  }, [initialCode]);

  const isLifetimeMax = Boolean(isMax && !profile?.plan_expires_at);
  const encodedReturn = encodeURIComponent(
    code && returnPath === "/pricing"
      ? `/pricing?code=${encodeURIComponent(code)}`
      : returnPath,
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      const res = await redeemPromoCode(code);
      if (!res.ok) {
        setError(res.error ?? "Unable to redeem promotion code.");
        return;
      }

      const tierLabel = res.grantedPlan === "max" ? "Observatory Max" : "Observatory Pro";
      setCode("");
      const expiryText = res.planExpiresAt
        ? `${tierLabel} unlocked through ${new Date(res.planExpiresAt).toLocaleDateString()}${
            res.durationDays ? ` (+${res.durationDays} days)` : ""
          }.`
        : `Lifetime ${tierLabel} unlocked!`;
      setSuccessMessage(
        res.description ? `${expiryText} ${res.description}` : expiryText,
      );
      onSuccess?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border border-solar-400/30 bg-solar-500/[0.04] text-left ${
        compact ? "p-4 space-y-3" : "p-5 sm:p-6 space-y-4"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-solar-400/15 border border-solar-300/35 flex items-center justify-center text-solar-300 flex-shrink-0">
            <Ticket size={15} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground font-sans">
              Redeem a Promotion or Gift Code
            </h3>
            <p className="text-xs text-foreground/60 mt-0.5">
              Have a Pro, Max, or gift promotion code? Enter it below to unlock or extend your plan.
            </p>
          </div>
        </div>
      </div>

      {!isConfigured ? (
        <p className="text-xs font-mono text-foreground/55">
          Promotion code redemption activates once Supabase environment keys are configured.
        </p>
      ) : !user ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-foreground/10 dark:border-white/10 bg-background/40 px-3.5 py-3">
          <span className="text-xs text-foreground/65">
            {code
              ? `Sign in or create a free account to redeem code ${code}.`
              : "Sign in or create a free account to apply a promotion or gift code to your profile."}
          </span>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link
              href={`/login?next=${encodedReturn}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-quantum/18 hover:bg-quantum/28 border border-quantum/40 text-xs font-mono text-quantum transition-colors"
            >
              <LogIn size={12} />
              Sign In
            </Link>
            <Link
              href={`/signup?next=${encodedReturn}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass border border-foreground/15 dark:border-white/15 hover:border-solar-300/45 text-xs font-mono text-foreground/85 transition-colors"
            >
              <UserPlus size={12} />
              Sign Up
            </Link>
          </div>
        </div>
      ) : isLifetimeMax ? (
        <div className="space-y-2.5">
          {successMessage && (
            <div
              role="status"
              className="rounded-xl border border-nebula-400/45 bg-nebula-500/15 px-3.5 py-2.5 text-xs text-nebula-200 flex items-center gap-2"
            >
              <CheckCircle2 size={14} className="text-nebula-300 flex-shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}
          <div className="rounded-xl border border-nebula-400/35 bg-nebula-500/10 px-3.5 py-2.5 flex items-center gap-2 text-xs text-nebula-200 font-mono">
            <Zap size={14} className="flex-shrink-0 text-nebula-300" />
            <span>Lifetime Observatory Max Active — no promotion code needed.</span>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2.5 text-xs text-crimson"
            >
              {error}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="rounded-xl border border-solar-300/45 bg-solar-400/15 px-3.5 py-2.5 text-xs text-solar-200 flex items-center gap-2"
            >
              <CheckCircle2 size={14} className="text-solar-300 flex-shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={64}
              placeholder="ENTER-PROMO-OR-GIFT-CODE"
              aria-label="Promotion or gift code"
              disabled={submitting}
              className="flex-1 px-3.5 py-2.5 sm:py-2 rounded-xl bg-transparent border border-solar-400/35 text-base sm:text-sm font-mono uppercase tracking-wider text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-solar-300 transition-colors"
            />
            <button
              type="submit"
              disabled={submitting || !code.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-solar-400/20 hover:bg-solar-400/30 disabled:opacity-45 border border-solar-300/45 text-xs font-mono font-medium text-solar-300 transition-colors cursor-pointer disabled:cursor-not-allowed flex-shrink-0"
            >
              {submitting ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Sparkles size={13} />
              )}
              Redeem Code
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
