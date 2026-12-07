"use client";

import { useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Crown,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { TierBadge } from "@/components/auth/TierBadge";
import { PromoCodeRedeemCard } from "@/components/auth/PromoCodeRedeemCard";
import { WaveDivider } from "@/components/ui";
import { FREE_PLAN_FEATURES, PRO_PLAN_FEATURES } from "@/lib/appAccess";

export function PricingClient() {
  const { user, effectivePlan, isPro, entitlements } = useAuth();

  const { freeApps, proApps } = useMemo(() => {
    const all = Object.values(entitlements).sort((a, b) =>
      a.title.localeCompare(b.title),
    );
    return {
      freeApps: all.filter((item) => item.requiredPlan === "free"),
      proApps: all.filter((item) => item.requiredPlan === "pro"),
    };
  }, [entitlements]);

  return (
    <div className="min-h-screen celestial-bg">
      <div className="section-container py-10 sm:py-16 pb-24 max-w-5xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-4"
        >
          <div className="text-xs font-mono text-quantum/65 uppercase tracking-widest">
            {"// Membership Tiers"}
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif font-bold">
            <span className="gradient-text-solar">Free &amp; Pro</span>{" "}
            <span className="text-foreground">Access</span>
          </h1>
          <p className="text-sm sm:text-base text-foreground/60 leading-relaxed">
            Every existing app on{" "}
            <span className="font-mono text-quantum">xurashad.github.io</span> is{" "}
            <strong className="text-foreground font-semibold">100% free</strong> right
            now. As new specialised scientific and AI apps evolve, select apps can be
            designated <strong className="text-solar-300 font-semibold">Pro</strong>{" "}
            without disrupting your existing toolkit.
          </p>

          {user && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass border border-foreground/15 dark:border-white/15 text-xs font-mono">
              <span className="text-foreground/60">Your current plan:</span>
              <TierBadge tier={effectivePlan} />
            </div>
          )}
        </motion.div>

        {/* Plan Comparison Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {/* Free Tier */}
          <div className="glass-card border border-quantum/25 p-5 sm:p-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <TierBadge tier="free" size="sm" />
                <span className="text-xs font-mono text-foreground/45">Forever Free</span>
              </div>
              <div>
                <h2 className="text-2xl font-serif font-bold text-foreground">
                  Explorer (Free)
                </h2>
                <p className="text-xs text-foreground/60 mt-1">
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
                  Manage Free Account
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
                <span className="text-xs font-mono text-solar-300/80">
                  Specialised Access
                </span>
              </div>
              <div>
                <h2 className="text-2xl font-serif font-bold text-foreground">
                  Observatory Pro
                </h2>
                <p className="text-xs text-foreground/60 mt-1">
                  Unlocks any application or advanced module marked as Pro, enforced at
                  both the route gate and database entitlement layer.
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

            <div className="space-y-3 pt-2">
              <div className="rounded-xl border border-solar-400/25 bg-black/15 px-3.5 py-2.5 text-[11px] text-foreground/65 leading-relaxed">
                Pro status is verified directly from your encrypted Supabase profile and
                activated by a promotion code or the site owner.
              </div>
              {isPro ? (
                <Link
                  href="/apps"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-solar-400/20 hover:bg-solar-400/30 border border-solar-300/45 text-sm font-medium text-solar-300 transition-colors"
                >
                  <Sparkles size={15} />
                  Pro Active — Browse All Apps
                </Link>
              ) : (
                <Link
                  href="/contact"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-solar-400/20 hover:bg-solar-400/30 border border-solar-300/45 text-sm font-medium text-solar-300 transition-colors"
                >
                  <Mail size={15} />
                  Request Pro Upgrade
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="mb-12">
          <PromoCodeRedeemCard returnPath="/pricing" />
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
                {freeApps.length} Free · {proApps.length} Pro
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

          {proApps.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-solar-300 flex items-center gap-1.5">
                <Lock size={11} />
                Pro-Only Apps ({proApps.length})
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
                    <TierBadge tier="pro" locked={!isPro} />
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
                  <span className="text-xs text-foreground/85 truncate">{app.title}</span>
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
