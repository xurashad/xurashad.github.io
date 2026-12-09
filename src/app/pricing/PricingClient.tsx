"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  ExternalLink,
  Loader2,
  Lock,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { TierBadge } from "@/components/auth/TierBadge";
import { PromoCodeRedeemCard } from "@/components/auth/PromoCodeRedeemCard";
import { GiftPromoSection } from "@/components/auth/GiftPromoSection";
import { WaveDivider } from "@/components/ui";
import {
  FREE_PLAN_FEATURES,
  hasTierAccess,
  MAX_PLAN_FEATURES,
  PRO_PLAN_FEATURES,
} from "@/lib/appAccess";
import {
  buildStripeCheckoutUrl,
  PLAN_PRICING,
  type BillingInterval,
} from "@/lib/stripePlans";

interface PricingQueryParams {
  codeParam: string | null;
  checkoutParam: string | null;
  sessionIdParam: string | null;
}

function PricingSearchParamsSync({
  onChange,
}: {
  onChange: (params: PricingQueryParams) => void;
}) {
  const searchParams = useSearchParams();
  const codeParam = searchParams.get("code");
  const checkoutParam = searchParams.get("checkout");
  const sessionIdParam = searchParams.get("session_id");

  useEffect(() => {
    onChange({ codeParam, checkoutParam, sessionIdParam });
  }, [codeParam, checkoutParam, sessionIdParam, onChange]);

  return null;
}

export function PricingClient() {
  const [{ codeParam, checkoutParam, sessionIdParam }, setQueryParams] =
    useState<PricingQueryParams>({
      codeParam: null,
      checkoutParam: null,
      sessionIdParam: null,
    });
  const handleQueryParamsChange = useCallback((next: PricingQueryParams) => {
    setQueryParams(next);
  }, []);

  const {
    user,
    profile,
    effectivePlan,
    isPro,
    isMax,
    isOnProTrial,
    canStartProTrial,
    entitlements,
    refreshProfile,
    startProTrial,
  } = useAuth();

  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [refreshing, setRefreshing] = useState(false);
  const [startingTrial, setStartingTrial] = useState(false);
  const [trialError, setTrialError] = useState<string | null>(null);
  const [trialSuccess, setTrialSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (checkoutParam !== "success" || !user) return;
    const timer = setTimeout(() => {
      void refreshProfile();
    }, 300);
    return () => clearTimeout(timer);
  }, [checkoutParam, user, refreshProfile]);

  const { freeApps, proApps, maxApps } = useMemo(() => {
    const all = Object.values(entitlements).sort((a, b) =>
      a.title.localeCompare(b.title),
    );
    return {
      freeApps: all.filter((item) => item.requiredPlan === "free"),
      proApps: all.filter((item) => item.requiredPlan === "pro"),
      maxApps: all.filter((item) => item.requiredPlan === "max"),
    };
  }, [entitlements]);

  const proSpec = PLAN_PRICING.pro[interval];
  const maxSpec = PLAN_PRICING.max[interval];

  const handleDirectUpgrade = (tier: "pro" | "max") => {
    const url = buildStripeCheckoutUrl({
      tier,
      interval,
      mode: "subscription",
      userId: user?.id ?? null,
      email: user?.email ?? null,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleStartTrial = async () => {
    setTrialError(null);
    setTrialSuccess(null);
    setStartingTrial(true);
    try {
      const res = await startProTrial();
      if (!res.ok) {
        setTrialError(res.error ?? "Unable to start 3-day Pro trial.");
        return;
      }
      const untilText = res.planExpiresAt
        ? new Date(res.planExpiresAt).toLocaleString()
        : "3 days";
      setTrialSuccess(`3-day Pro trial active until ${untilText}.`);
    } finally {
      setStartingTrial(false);
    }
  };

  return (
    <div className="min-h-screen celestial-bg">
      <Suspense fallback={null}>
        <PricingSearchParamsSync onChange={handleQueryParamsChange} />
      </Suspense>
      <div className="section-container py-10 sm:py-16 pb-24 max-w-6xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center max-w-2xl mx-auto mb-8 sm:mb-10 space-y-4"
        >
          <div className="text-xs font-mono text-quantum/65 uppercase tracking-widest">
            {"// Membership Tiers"}
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif font-bold">
            <span className="gradient-text-solar">Free, Pro &amp; Max</span>{" "}
            <span className="text-foreground">Access</span>
          </h1>
          <p className="text-sm sm:text-base text-foreground/60 leading-relaxed">
            Every existing app on{" "}
            <span className="font-mono text-quantum">xurashad.github.io</span> is{" "}
            <strong className="text-foreground font-semibold">100% free</strong> right
            now. Upgrade directly via Stripe to{" "}
            <strong className="text-solar-300 font-semibold">Pro</strong> or{" "}
            <strong className="text-nebula-300 font-semibold">Max</strong>, redeem a
            promotion code, or buy a gift pass.
          </p>

          {user && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass border border-foreground/15 dark:border-white/15 text-xs font-mono">
              <span className="text-foreground/60">Your current plan:</span>
              <TierBadge tier={effectivePlan} />
            </div>
          )}
        </motion.div>

        {checkoutParam === "success" && (
          <div className="mb-8 rounded-2xl border border-olive/45 bg-olive/10 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5 text-olive-200">
              <CheckCircle2 size={16} className="text-olive-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-semibold text-foreground">
                  Stripe Payment Received
                </div>
                <p className="text-foreground/70">
                  If you upgraded your own account, your plan updates automatically within a few seconds. If you bought a gift code, check the Gift section below.
                </p>
              </div>
            </div>
            {user && (
              <button
                type="button"
                disabled={refreshing}
                onClick={async () => {
                  setRefreshing(true);
                  try {
                    await refreshProfile();
                  } finally {
                    setRefreshing(false);
                  }
                }}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-olive/45 bg-olive/15 hover:bg-olive/25 font-mono text-olive-300 cursor-pointer shrink-0"
              >
                <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
                Refresh Plan
              </button>
            )}
          </div>
        )}

        {/* Billing Cycle Toggle */}
        <div className="flex justify-center mb-8">
          <div className="inline-flex items-center p-1 rounded-2xl glass border border-foreground/15 dark:border-white/15">
            <button
              type="button"
              onClick={() => setInterval("monthly")}
              className={`px-4 py-2 rounded-xl text-xs font-mono transition-all cursor-pointer ${
                interval === "monthly"
                  ? "bg-quantum/20 text-quantum border border-quantum/40"
                  : "text-foreground/60 hover:text-foreground"
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setInterval("annual")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono transition-all cursor-pointer ${
                interval === "annual"
                  ? "bg-solar-400/20 text-solar-300 border border-solar-300/45"
                  : "text-foreground/60 hover:text-foreground"
              }`}
            >
              <span>Annual Billing</span>
              <span className="px-1.5 py-0.5 rounded-full bg-olive/20 border border-olive/40 text-[10px] text-olive-300">
                Save 50%
              </span>
            </button>
          </div>
        </div>

        {/* Plan Comparison Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12">
          {/* Free Tier */}
          <div className="glass-card border border-quantum/25 p-5 sm:p-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <TierBadge tier="free" size="sm" />
                <span className="text-xs font-mono text-foreground/45">
                  Forever Free
                </span>
              </div>
              <div>
                <h2 className="text-2xl font-serif font-bold text-foreground">
                  Explorer
                </h2>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-serif font-bold text-foreground">
                    £0
                  </span>
                  <span className="text-xs font-mono text-foreground/50">
                    / forever
                  </span>
                </div>
                <p className="text-xs text-foreground/60 mt-2">
                  Full access to all {freeApps.length} currently free apps, datasets,
                  notebooks, and personal account controls.
                </p>
              </div>
              <ul className="space-y-2.5 pt-2">
                {FREE_PLAN_FEATURES.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2.5 text-xs text-foreground/75 leading-relaxed"
                  >
                    <Check size={14} className="text-quantum mt-0.5 flex-shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2">
              {!user ? (
                <Link
                  href="/signup"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-quantum/18 hover:bg-quantum/28 border border-quantum/40 text-sm font-medium text-quantum transition-colors"
                >
                  <UserPlus size={15} />
                  Create Free Account
                </Link>
              ) : (
                <Link
                  href="/account"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl glass border border-quantum/35 text-sm font-medium text-quantum hover:bg-quantum/10 transition-colors"
                >
                  Manage Account
                  <ArrowRight size={14} />
                </Link>
              )}
            </div>
          </div>

          {/* Pro Tier */}
          <div className="glass-card border border-solar-400/40 bg-solar-500/[0.04] p-5 sm:p-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <TierBadge tier="pro" size="sm" />
                <span className="text-xs font-mono text-solar-300/85">
                  {interval === "annual" ? "£5/mo equiv · Save 50%" : "Specialised Access"}
                </span>
              </div>
              <div>
                <h2 className="text-2xl font-serif font-bold text-foreground">
                  Observatory Pro
                </h2>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-serif font-bold text-solar-300">
                    £{proSpec.amountGbp}
                  </span>
                  <span className="text-xs font-mono text-foreground/55">
                    {proSpec.intervalLabel}
                  </span>
                  {interval === "annual" && (
                    <span className="ml-1 text-[11px] font-mono line-through text-foreground/35">
                      £120
                    </span>
                  )}
                </div>
                <p className="text-xs text-foreground/60 mt-2">
                  Unlocks every Pro application and module, verified directly via Stripe
                  or a promotion code.
                </p>
              </div>
              <ul className="space-y-2.5 pt-2">
                {PRO_PLAN_FEATURES.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2.5 text-xs text-foreground/80 leading-relaxed"
                  >
                    <Crown size={14} className="text-solar-300 mt-0.5 flex-shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5 pt-2">
              {trialError && (
                <div
                  role="alert"
                  className="rounded-xl border border-crimson/40 bg-crimson/10 px-3 py-2 text-xs text-crimson"
                >
                  {trialError}
                </div>
              )}
              {trialSuccess && (
                <div
                  role="status"
                  className="rounded-xl border border-olive/40 bg-olive/10 px-3 py-2 text-xs text-olive-300 flex items-center gap-1.5"
                >
                  <CheckCircle2 size={13} className="shrink-0" />
                  <span>{trialSuccess}</span>
                </div>
              )}

              {!user ? (
                <div className="space-y-2">
                  <Link
                    href="/signup?next=/pricing"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-solar-400/22 hover:bg-solar-400/32 border border-solar-300/50 text-sm font-medium text-solar-300 transition-colors"
                  >
                    <Clock size={15} />
                    Start 3-Day Free Trial (No Card)
                  </Link>
                  <Link
                    href="/login?next=/pricing"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-solar-300/45 text-xs font-mono text-foreground/85 transition-colors"
                  >
                    <LogIn size={14} />
                    Sign In to Upgrade — {proSpec.shortPriceLabel}
                  </Link>
                </div>
              ) : isOnProTrial ? (
                <div className="space-y-2">
                  <div className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-solar-300/45 bg-solar-400/14 text-xs font-mono text-solar-300">
                    <Clock size={14} />
                    <span>
                      3-Day Pro Trial Active
                      {profile?.plan_expires_at
                        ? ` (ends ${new Date(profile.plan_expires_at).toLocaleDateString()})`
                        : ""}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDirectUpgrade("pro")}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-solar-400/22 hover:bg-solar-400/32 border border-solar-300/50 text-sm font-medium text-solar-300 transition-colors cursor-pointer"
                  >
                    <CreditCard size={15} />
                    Upgrade to Keep Pro — {proSpec.shortPriceLabel}
                    <ExternalLink size={13} />
                  </button>
                </div>
              ) : effectivePlan === "pro" ? (
                <div className="space-y-2">
                  <div className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-solar-300/35 bg-solar-400/12 text-xs font-mono text-solar-300">
                    <CheckCircle2 size={14} />
                    Observatory Pro Active
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDirectUpgrade("pro")}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-solar-300/45 text-xs font-mono text-foreground/75 cursor-pointer"
                  >
                    <CreditCard size={13} />
                    Switch / Renew via Stripe ({proSpec.shortPriceLabel})
                    <ExternalLink size={11} />
                  </button>
                </div>
              ) : isMax ? (
                <div className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-nebula-400/35 bg-nebula-500/10 text-xs font-mono text-nebula-200">
                  <CheckCircle2 size={14} className="text-nebula-300" />
                  Included in your Max Plan
                </div>
              ) : (
                <div className="space-y-2">
                  {canStartProTrial && (
                    <button
                      type="button"
                      disabled={startingTrial}
                      onClick={handleStartTrial}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-solar-400/25 hover:bg-solar-400/35 disabled:opacity-50 border border-solar-300/55 text-sm font-medium text-solar-200 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      {startingTrial ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Clock size={15} />
                      )}
                      Start 3-Day Free Pro Trial
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDirectUpgrade("pro")}
                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      canStartProTrial
                        ? "glass border border-solar-300/40 hover:bg-solar-400/15 text-solar-300"
                        : "bg-solar-400/22 hover:bg-solar-400/32 border border-solar-300/50 text-solar-300"
                    }`}
                  >
                    <CreditCard size={15} />
                    Upgrade to Pro — {proSpec.shortPriceLabel}
                    <ExternalLink size={13} />
                  </button>
                </div>
              )}
              <p className="text-[11px] font-mono text-foreground/45 text-center">
                {canStartProTrial
                  ? "72h free trial (no card) · or redeem a promo code"
                  : "Or redeem a promo code below"}
              </p>
            </div>
          </div>

          {/* Max Tier (2x Pro pricing) */}
          <div className="glass-card border border-nebula-400/50 bg-gradient-to-b from-nebula-500/[0.08] via-aurora-500/[0.04] to-transparent p-5 sm:p-7 flex flex-col justify-between space-y-6 shadow-[0_0_32px_rgba(147,51,234,0.16)]">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <TierBadge tier="max" size="sm" />
                <span className="text-xs font-mono text-nebula-200/90">
                  {interval === "annual" ? "£10/mo equiv · Save 50%" : "2× Pro · Full Power"}
                </span>
              </div>
              <div>
                <h2 className="text-2xl font-serif font-bold text-foreground">
                  Observatory Max
                </h2>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-serif font-bold text-nebula-200">
                    £{maxSpec.amountGbp}
                  </span>
                  <span className="text-xs font-mono text-foreground/55">
                    {maxSpec.intervalLabel}
                  </span>
                  {interval === "annual" && (
                    <span className="ml-1 text-[11px] font-mono line-through text-foreground/35">
                      £240
                    </span>
                  )}
                </div>
                <p className="text-xs text-foreground/60 mt-2">
                  Complete access to everything in Free &amp; Pro plus exclusive Max-tier
                  compute, AI, and research tools.
                </p>
              </div>
              <ul className="space-y-2.5 pt-2">
                {MAX_PLAN_FEATURES.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2.5 text-xs text-foreground/85 leading-relaxed"
                  >
                    <Zap size={14} className="text-nebula-300 mt-0.5 flex-shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5 pt-2">
              {!user ? (
                <Link
                  href="/login?next=/pricing"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-nebula-500/24 hover:bg-nebula-500/34 border border-nebula-400/55 text-sm font-medium text-nebula-200 transition-colors"
                >
                  <LogIn size={15} />
                  Sign In to Upgrade — {maxSpec.shortPriceLabel}
                </Link>
              ) : isMax ? (
                <div className="space-y-2">
                  <div className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-nebula-400/45 bg-nebula-500/15 text-xs font-mono text-nebula-200">
                    <CheckCircle2 size={14} />
                    Observatory Max Active
                  </div>
                  <Link
                    href="/apps"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl glass border border-nebula-400/35 hover:bg-nebula-500/15 text-xs font-mono text-nebula-200"
                  >
                    <Sparkles size={13} />
                    Browse All Apps
                  </Link>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDirectUpgrade("max")}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-nebula-500/24 hover:bg-nebula-500/34 border border-nebula-400/55 text-sm font-medium text-nebula-200 transition-colors cursor-pointer"
                >
                  <Zap size={15} />
                  {isPro
                    ? `Upgrade to Max — ${maxSpec.shortPriceLabel}`
                    : `Get Max — ${maxSpec.shortPriceLabel}`}
                  <ExternalLink size={13} />
                </button>
              )}
              <p className="text-[11px] font-mono text-foreground/45 text-center">
                Direct Stripe Checkout · Cancel anytime
              </p>
            </div>
          </div>
        </div>

        {/* Gift Promotion Code Purchase + Redemption */}
        <div className="space-y-6 mb-12">
          <GiftPromoSection sessionId={sessionIdParam} />
          <PromoCodeRedeemCard returnPath="/pricing" initialCode={codeParam} />
        </div>

        <WaveDivider variant="celestial" />

        {/* Live Entitlement Matrix */}
        <div className="glass-card border border-foreground/10 dark:border-white/12 p-6 sm:p-8 space-y-5 mt-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-serif font-bold text-foreground">
                Live App Tier Directory
              </h2>
              <p className="text-xs text-foreground/55 mt-0.5">
                Synced with <code className="font-mono">public.app_entitlements</code> —{" "}
                {freeApps.length} Free · {proApps.length} Pro · {maxApps.length} Max
              </p>
            </div>
            <Link
              href="/apps"
              className="text-xs font-mono text-quantum hover:underline inline-flex items-center gap-1"
            >
              Open Apps Showcase
              <ArrowRight size={12} />
            </Link>
          </div>

          {maxApps.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-nebula-300 flex items-center gap-1.5">
                <Zap size={11} />
                Max-Only Apps ({maxApps.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {maxApps.map((app) => (
                  <Link
                    key={app.slug}
                    href={`/apps/${app.slug}`}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-nebula-400/35 bg-nebula-500/[0.06] hover:border-nebula-300/55 transition-colors"
                  >
                    <span className="text-xs font-medium text-foreground truncate">
                      {app.title}
                    </span>
                    <TierBadge
                      tier="max"
                      locked={!hasTierAccess(effectivePlan, "max")}
                    />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {proApps.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-solar-300 flex items-center gap-1.5">
                <Lock size={11} />
                Pro Apps ({proApps.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {proApps.map((app) => (
                  <Link
                    key={app.slug}
                    href={`/apps/${app.slug}`}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-solar-400/30 bg-solar-500/[0.06] hover:border-solar-300/55 transition-colors"
                  >
                    <span className="text-xs font-medium text-foreground truncate">
                      {app.title}
                    </span>
                    <TierBadge
                      tier="pro"
                      locked={!hasTierAccess(effectivePlan, "pro")}
                    />
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-quantum flex items-center gap-1.5">
              <Sparkles size={11} />
              Free Apps ({freeApps.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {freeApps.map((app) => (
                <Link
                  key={app.slug}
                  href={`/apps/${app.slug}`}
                  className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-foreground/10 dark:border-white/10 hover:border-quantum/35 transition-colors"
                >
                  <span className="text-xs text-foreground/85 truncate">
                    {app.title}
                  </span>
                  <TierBadge tier="free" />
                </Link>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center gap-2 text-[11px] font-mono text-foreground/45">
            <ShieldCheck size={13} className="text-olive-400" />
            All user accounts keep emails &amp; personal data private via strict RLS.
          </div>
        </div>
      </div>
    </div>
  );
}
