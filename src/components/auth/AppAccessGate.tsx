"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Clock, Crown, Loader2, Lock, LogIn, Sparkles, Zap } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { getAppSlugFromPathname, hasTierAccess } from "@/lib/appAccess";
import { QuantumLoader } from "@/components/ui";
import { TierBadge } from "./TierBadge";
import { PromoCodeRedeemCard } from "./PromoCodeRedeemCard";

export function AppAccessGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const {
    user,
    effectivePlan,
    loading,
    isConfigured,
    entitlementsLoaded,
    entitlements,
    canStartProTrial,
    startProTrial,
  } = useAuth();
  const [startingTrial, setStartingTrial] = useState(false);
  const [trialError, setTrialError] = useState<string | null>(null);

  const slug = getAppSlugFromPathname(pathname);
  const entitlement = slug ? entitlements[slug] : undefined;
  const requiredPlan = entitlement?.requiredPlan ?? "free";
  const requiresAccount = Boolean(entitlement?.minAccountRequired);

  if (!slug) {
    return <>{children}</>;
  }

  // Render free, public apps immediately during SSR/static export;
  // live Supabase overrides still take effect once entitlements load on the client.
  if (requiredPlan === "free" && !requiresAccount) {
    return <>{children}</>;
  }

  if (isConfigured && !entitlementsLoaded) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
        <QuantumLoader />
        <p className="text-xs font-mono text-foreground/45 mt-2">
          Checking application access…
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
        <QuantumLoader />
        <p className="text-xs font-mono text-foreground/45 mt-2">
          {requiredPlan === "max"
            ? "Verifying Max membership…"
            : requiredPlan === "pro"
              ? "Verifying Pro membership…"
              : "Checking member session…"}
        </p>
      </div>
    );
  }

  if (requiredPlan === "free" && requiresAccount && user) {
    return <>{children}</>;
  }

  if (requiredPlan !== "free" && hasTierAccess(effectivePlan, requiredPlan)) {
    return <>{children}</>;
  }

  const nextUrl = encodeURIComponent(pathname || "/apps");

  if (requiredPlan === "free" && requiresAccount && !user) {
    return (
      <div className="min-h-[75vh] celestial-bg flex items-center justify-center px-4 py-16">
        <div className="max-w-lg w-full glass-card border border-quantum/35 p-7 sm:p-9 text-center space-y-6">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-quantum/15 border border-quantum/35 flex items-center justify-center text-quantum">
            <Lock size={26} />
          </div>
          <div className="space-y-2">
            <div className="flex justify-center">
              <TierBadge tier="free" size="sm" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-foreground">
              {entitlement?.title ?? "Member Application"}
            </h1>
            <p className="text-sm text-foreground/60 leading-relaxed">
              Sign in with your free account to launch this application.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
            <Link
              href={`/login?next=${nextUrl}`}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-quantum/18 hover:bg-quantum/28 border border-quantum/40 text-sm font-medium text-quantum transition-all"
            >
              <LogIn size={15} />
              Sign In (Free)
            </Link>
            <Link
              href={`/signup?next=${nextUrl}`}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-quantum/45 text-sm font-medium text-foreground/85 transition-all"
            >
              <Sparkles size={15} className="text-quantum" />
              Create Free Account
            </Link>
          </div>
          <div>
            <Link
              href="/apps"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-foreground/45 hover:text-quantum transition-colors"
            >
              <ArrowLeft size={12} />
              Back to all apps
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isMaxGate = requiredPlan === "max";

  const handleStartTrial = async () => {
    setTrialError(null);
    setStartingTrial(true);
    try {
      const res = await startProTrial();
      if (!res.ok) {
        setTrialError(res.error ?? "Unable to activate 3-day Pro trial.");
      }
    } finally {
      setStartingTrial(false);
    }
  };

  return (
    <div className="min-h-[75vh] celestial-bg flex items-center justify-center px-4 py-16">
      <div
        className={`max-w-lg w-full glass-card p-7 sm:p-9 text-center space-y-6 ${
          isMaxGate ? "border border-nebula-400/40" : "border border-solar-400/35"
        }`}
      >
        <div
          className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center ${
            isMaxGate
              ? "bg-nebula-500/15 border border-nebula-400/40 text-nebula-300 shadow-[0_0_28px_rgba(168,85,247,0.24)]"
              : "bg-solar-400/15 border border-solar-300/35 text-solar-300 shadow-[0_0_28px_rgba(251,191,36,0.2)]"
          }`}
        >
          <Lock size={26} />
        </div>

        <div className="space-y-2">
          <div className="flex justify-center">
            <TierBadge tier={requiredPlan} locked size="sm" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-foreground">
            {entitlement?.title ?? (isMaxGate ? "Max Application" : "Pro Application")}
          </h1>
          <p className="text-sm text-foreground/60 leading-relaxed">
            {entitlement?.proPitch ||
              (isMaxGate
                ? "This application is reserved for Observatory Max members. Upgrade to Max (£20/mo or £120/yr) or redeem a Max code."
                : "This application is reserved for Observatory Pro and Max members. Start a free 3-day Pro trial, upgrade via Stripe, or redeem a promotion code.")}
          </p>
        </div>

        {trialError && (
          <div
            role="alert"
            className="rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2 text-xs text-crimson"
          >
            {trialError}
          </div>
        )}

        <div className="flex flex-col sm:flex-row flex-wrap gap-3 justify-center pt-1">
          {!isMaxGate && user && canStartProTrial && (
            <button
              type="button"
              disabled={startingTrial}
              onClick={handleStartTrial}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-solar-400/24 hover:bg-solar-400/34 disabled:opacity-50 border border-solar-300/55 text-sm font-medium text-solar-200 transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              {startingTrial ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Clock size={15} />
              )}
              Start 3-Day Free Pro Trial
            </button>
          )}
          {!user ? (
            <Link
              href={`/login?next=${nextUrl}`}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-quantum/18 hover:bg-quantum/28 border border-quantum/40 text-sm font-medium text-quantum transition-all"
            >
              <LogIn size={15} />
              Sign In{!isMaxGate ? " (Includes 3-Day Trial)" : " to Unlock"}
            </Link>
          ) : (
            <Link
              href="/pricing"
              className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isMaxGate
                  ? "bg-nebula-500/20 hover:bg-nebula-500/30 border border-nebula-400/45 text-nebula-200"
                  : canStartProTrial
                    ? "glass border border-solar-300/40 hover:bg-solar-400/15 text-solar-300"
                    : "bg-solar-400/20 hover:bg-solar-400/30 border border-solar-300/45 text-solar-300"
              }`}
            >
              {isMaxGate ? <Zap size={15} /> : <Crown size={15} />}
              {isMaxGate ? "Upgrade to Max — £20/mo" : "Upgrade to Pro — £10/mo"}
            </Link>
          )}
          <Link
            href={user ? "/account" : "/pricing"}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-solar-300/45 text-sm font-medium text-foreground/85 transition-all"
          >
            <Sparkles size={15} className={isMaxGate ? "text-nebula-300" : "text-solar-300"} />
            {user ? "Manage Account" : "View Plans & Pricing"}
          </Link>
        </div>

        <PromoCodeRedeemCard compact returnPath={pathname || "/apps"} />

        <div>
          <Link
            href="/apps"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-foreground/45 hover:text-quantum transition-colors"
          >
            <ArrowLeft size={12} />
            Back to all apps
          </Link>
        </div>
      </div>
    </div>
  );
}

interface ProFeatureGateProps {
  featureName: string;
  description?: string;
  requiredTier?: "pro" | "max";
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Reusable inline gate for locking individual Pro-only or Max-only features inside an otherwise Free app.
 */
export function ProFeatureGate({
  featureName,
  description,
  requiredTier = "pro",
  children,
  fallback,
}: ProFeatureGateProps) {
  const pathname = usePathname();
  const { user, effectivePlan, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (hasTierAccess(effectivePlan, requiredTier)) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  const isMaxGate = requiredTier === "max";

  return (
    <div
      className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        isMaxGate
          ? "border-nebula-400/35 bg-nebula-500/[0.06]"
          : "border-solar-400/30 bg-solar-500/[0.06]"
      }`}
    >
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <TierBadge tier={requiredTier} locked />
          <span className="text-sm font-semibold text-foreground">{featureName}</span>
        </div>
        {description && (
          <p className="text-xs text-foreground/60">{description}</p>
        )}
      </div>
      <Link
        href={
          user
            ? "/pricing"
            : `/login?next=${encodeURIComponent(pathname || "/apps")}`
        }
        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono flex-shrink-0 transition-colors ${
          isMaxGate
            ? "bg-nebula-500/20 hover:bg-nebula-500/30 border border-nebula-400/45 text-nebula-200"
            : "bg-solar-400/20 hover:bg-solar-400/30 border border-solar-300/40 text-solar-300"
        }`}
      >
        {isMaxGate ? <Zap size={12} /> : <Crown size={12} />}
        {user ? (isMaxGate ? "Upgrade to Max" : "Upgrade to Pro") : "Sign In"}
      </Link>
    </div>
  );
}
