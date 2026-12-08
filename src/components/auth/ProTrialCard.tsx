"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  ExternalLink,
  Loader2,
  LogIn,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { buildStripeCheckoutUrl } from "@/lib/stripePlans";

interface ProTrialCardProps {
  compact?: boolean;
  returnPath?: string;
  showUsedNotice?: boolean;
  onActivated?: () => void;
}

export function ProTrialCard({
  compact = false,
  returnPath = "/account",
  showUsedNotice = false,
  onActivated,
}: ProTrialCardProps) {
  const {
    user,
    profile,
    isConfigured,
    canStartProTrial,
    isOnProTrial,
    startProTrial,
  } = useAuth();

  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isConfigured) {
    return null;
  }

  const encodedReturn = encodeURIComponent(returnPath);

  const handleStart = async () => {
    setError(null);
    setSuccessMsg(null);
    setStarting(true);
    try {
      const res = await startProTrial();
      if (!res.ok) {
        setError(res.error ?? "Unable to activate 3-day Pro trial.");
        return;
      }
      const untilText = res.planExpiresAt
        ? new Date(res.planExpiresAt).toLocaleString()
        : "3 days";
      setSuccessMsg(`3-day Observatory Pro trial activated! Full access until ${untilText}.`);
      onActivated?.();
    } finally {
      setStarting(false);
    }
  };

  if (!user) {
    return (
      <div
        className={`rounded-2xl border border-solar-400/35 bg-solar-500/[0.05] text-left ${
          compact ? "p-4 space-y-3" : "p-5 sm:p-6 space-y-4"
        }`}
      >
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-solar-400/15 border border-solar-300/40 flex items-center justify-center text-solar-300 flex-shrink-0">
            <Clock size={15} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground font-sans">
              3-Day Free Full-Access Pro Trial
            </h3>
            <p className="text-xs text-foreground/65 mt-0.5 leading-relaxed">
              Every account includes a one-time 3-day free trial of Observatory Pro — no credit card required.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/signup?next=${encodedReturn}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-solar-400/20 hover:bg-solar-400/30 border border-solar-300/45 text-xs font-mono text-solar-300 transition-colors"
          >
            <UserPlus size={12} />
            Create Account &amp; Try Pro Free
          </Link>
          <Link
            href={`/login?next=${encodedReturn}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-quantum/45 text-xs font-mono text-foreground/85 transition-colors"
          >
            <LogIn size={12} />
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (isOnProTrial) {
    const expiryLabel = profile?.plan_expires_at
      ? new Date(profile.plan_expires_at).toLocaleString()
      : "in 3 days";

    return (
      <div
        className={`rounded-2xl border border-solar-300/45 bg-solar-400/[0.08] text-left ${
          compact ? "p-4 space-y-3" : "p-5 sm:p-6 space-y-3.5"
        }`}
      >
        {successMsg && (
          <div
            role="status"
            className="rounded-xl border border-olive/40 bg-olive/10 px-3.5 py-2 text-xs text-olive-300 flex items-center gap-2"
          >
            <CheckCircle2 size={14} className="shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-solar-400/20 border border-solar-300/45 flex items-center justify-center text-solar-300 flex-shrink-0">
              <Crown size={15} />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">
                3-Day Pro Trial Active
              </div>
              <p className="text-xs text-foreground/65 mt-0.5">
                Full Observatory Pro access is unlocked until{" "}
                <span className="font-mono text-solar-300">{expiryLabel}</span>.
              </p>
            </div>
          </div>

          <a
            href={buildStripeCheckoutUrl({
              tier: "pro",
              interval: "monthly",
              mode: "subscription",
              userId: user.id,
              email: user.email,
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-solar-400/22 hover:bg-solar-400/32 border border-solar-300/50 text-xs font-mono font-medium text-solar-300 transition-colors"
          >
            <CreditCard size={13} />
            Keep Pro (£10/mo)
            <ExternalLink size={11} />
          </a>
        </div>
      </div>
    );
  }

  if (canStartProTrial) {
    return (
      <div
        className={`rounded-2xl border border-solar-400/40 bg-gradient-to-br from-solar-500/[0.08] via-solar-400/[0.04] to-transparent text-left ${
          compact ? "p-4 space-y-3" : "p-5 sm:p-6 space-y-4"
        }`}
      >
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2 text-xs text-crimson"
          >
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-solar-400/20 border border-solar-300/45 flex items-center justify-center text-solar-300 flex-shrink-0">
              <Sparkles size={15} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground font-sans">
                Try Observatory Pro Free for 3 Days
              </h3>
              <p className="text-xs text-foreground/65 mt-0.5 leading-relaxed">
                Unlock 72 hours of full Pro access instantly on this account — no card or promo code required.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={starting}
            onClick={handleStart}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-solar-400/22 hover:bg-solar-400/32 disabled:opacity-50 border border-solar-300/50 text-xs font-mono font-medium text-solar-300 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {starting ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Clock size={13} />
            )}
            Start 3-Day Free Pro Trial
          </button>
        </div>
      </div>
    );
  }

  if (showUsedNotice && profile?.pro_trial_used) {
    return (
      <div className="rounded-xl border border-foreground/10 dark:border-white/10 bg-foreground/[0.02] dark:bg-white/[0.02] px-4 py-2.5 text-xs font-mono text-foreground/50">
        3-day Pro trial already used on this account. Upgrade anytime via Stripe or a promotion code.
      </div>
    );
  }

  return null;
}
