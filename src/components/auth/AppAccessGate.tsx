"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Crown, Lock, LogIn, Sparkles } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { getAppSlugFromPathname, hasTierAccess } from "@/lib/appAccess";
import { QuantumLoader } from "@/components/ui";
import { TierBadge } from "./TierBadge";
import { PromoCodeRedeemCard } from "./PromoCodeRedeemCard";

export function AppAccessGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, effectivePlan, isPro, loading, entitlements } = useAuth();

  const slug = getAppSlugFromPathname(pathname);
  const entitlement = slug ? entitlements[slug] : undefined;
  const requiredPlan = entitlement?.requiredPlan ?? "free";
  const requiresAccount = Boolean(entitlement?.minAccountRequired);

  // All free, public apps render immediately with zero loading flicker or auth friction
  if (!slug || (requiredPlan === "free" && !requiresAccount)) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
        <QuantumLoader />
        <p className="text-xs font-mono text-foreground/45 mt-2">
          {requiredPlan === "pro" ? "Verifying Pro membership…" : "Checking member session…"}
        </p>
      </div>
    );
  }

  if (requiredPlan === "free" && requiresAccount && user) {
    return <>{children}</>;
  }

  if (requiredPlan === "pro" && hasTierAccess(effectivePlan, requiredPlan) && isPro) {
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

  return (
    <div className="min-h-[75vh] celestial-bg flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full glass-card border border-solar-400/35 p-7 sm:p-9 text-center space-y-6">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-solar-400/15 border border-solar-300/35 flex items-center justify-center text-solar-300 shadow-[0_0_28px_rgba(251,191,36,0.2)]">
          <Lock size={26} />
        </div>

        <div className="space-y-2">
          <div className="flex justify-center">
            <TierBadge tier="pro" locked size="sm" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-foreground">
            {entitlement?.title ?? "Pro Application"}
          </h1>
          <p className="text-sm text-foreground/60 leading-relaxed">
            {entitlement?.proPitch ||
              "This application is reserved for Pro members. Upgrade your account to unlock full access."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
          {!user ? (
            <Link
              href={`/login?next=${nextUrl}`}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-quantum/18 hover:bg-quantum/28 border border-quantum/40 text-sm font-medium text-quantum transition-all"
            >
              <LogIn size={15} />
              Sign In to Unlock
            </Link>
          ) : (
            <Link
              href="/account"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-solar-400/20 hover:bg-solar-400/30 border border-solar-300/45 text-sm font-medium text-solar-300 transition-all"
            >
              <Crown size={15} />
              Manage Account Tier
            </Link>
          )}
          <Link
            href="/pricing"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-solar-300/45 text-sm font-medium text-foreground/85 transition-all"
          >
            <Sparkles size={15} className="text-solar-300" />
            Compare Free &amp; Pro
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
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Reusable inline gate for locking individual Pro-only features inside an otherwise Free app.
 */
export function ProFeatureGate({
  featureName,
  description,
  children,
  fallback,
}: ProFeatureGateProps) {
  const { user, isPro, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (isPro) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  return (
    <div className="rounded-xl border border-solar-400/30 bg-solar-500/[0.06] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <TierBadge tier="pro" locked />
          <span className="text-sm font-semibold text-foreground">{featureName}</span>
        </div>
        {description && (
          <p className="text-xs text-foreground/60">{description}</p>
        )}
      </div>
      <Link
        href={user ? "/pricing" : "/login"}
        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-solar-400/20 hover:bg-solar-400/30 border border-solar-300/40 text-xs font-mono text-solar-300 flex-shrink-0 transition-colors"
      >
        <Crown size={12} />
        {user ? "Upgrade to Pro" : "Sign In"}
      </Link>
    </div>
  );
}
