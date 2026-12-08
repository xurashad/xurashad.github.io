"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Crown,
  ExternalLink,
  Gift,
  Loader2,
  RefreshCw,
  Sparkles,
  Zap,
} from "lucide-react";
import { useAuth, type ClaimGiftCodeResult } from "./AuthProvider";
import { TierBadge } from "./TierBadge";
import {
  buildStripeCheckoutUrl,
  clearPendingGiftClaim,
  formatGbp,
  generateClaimToken,
  PLAN_PRICING,
  readPendingGiftClaim,
  savePendingGiftClaim,
  type BillingInterval,
  type PaidTier,
} from "@/lib/stripePlans";
import { getSiteOrigin } from "@/lib/supabase/client";

interface GiftPromoSectionProps {
  compact?: boolean;
  sessionId?: string | null;
  onClaimed?: (result: ClaimGiftCodeResult) => void;
}

export function GiftPromoSection({
  compact = false,
  sessionId = null,
  onClaimed,
}: GiftPromoSectionProps) {
  const { user, claimGiftCode } = useAuth();

  const [tier, setTier] = useState<PaidTier>("pro");
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [claimedGift, setClaimedGift] = useState<ClaimGiftCodeResult | null>(
    null,
  );
  const [claimHint, setClaimHint] = useState<string | null>(null);

  const onClaimedRef = useRef(onClaimed);
  onClaimedRef.current = onClaimed;
  const claimedKeyRef = useRef<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const selectedSpec = PLAN_PRICING[tier][interval];

  const runClaimLookup = useCallback(
    async (opts: { sessionId?: string | null; claimToken?: string | null }) => {
      if (!opts.sessionId && !opts.claimToken) return null;
      setClaiming(true);
      try {
        const res = await claimGiftCode(opts);
        if (res.found && res.orderType === "gift_code" && res.code) {
          claimedKeyRef.current = `${opts.sessionId ?? ""}|${opts.claimToken ?? ""}`;
          setClaimedGift(res);
          setClaimHint(null);
          clearPendingGiftClaim();
          onClaimedRef.current?.(res);
          return res;
        }
        return res;
      } finally {
        setClaiming(false);
      }
    },
    [claimGiftCode],
  );

  // Check for returning Stripe session_id or saved local claimToken
  useEffect(() => {
    const pending = readPendingGiftClaim();
    const token = pending?.claimToken ?? null;
    const effectiveSessionId = sessionId?.trim() || null;

    if (!effectiveSessionId && !token) return;

    const lookupKey = `${effectiveSessionId ?? ""}|${token ?? ""}`;
    if (claimedKeyRef.current === lookupKey) return;

    // Strip sensitive session_id from address bar once captured
    if (effectiveSessionId && typeof window !== "undefined") {
      try {
        const cleanUrl = new URL(window.location.href);
        if (cleanUrl.searchParams.has("session_id")) {
          cleanUrl.searchParams.delete("session_id");
          window.history.replaceState({}, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
        }
      } catch {
        // Ignore history restrictions
      }
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    const maxAttempts = 5;

    const poll = async () => {
      if (cancelled) return;
      if (token && attempts === 0) {
        setPendingToken(token);
      }
      attempts += 1;

      const res = await runClaimLookup({
        sessionId: effectiveSessionId,
        claimToken: token,
      });

      if (cancelled) return;
      if (res?.found) {
        if (res.orderType !== "gift_code") {
          claimedKeyRef.current = lookupKey;
          clearPendingGiftClaim();
        }
        return;
      }

      if (attempts < maxAttempts) {
        setClaimHint("Waiting for Stripe webhook confirmation…");
        timer = setTimeout(() => {
          void poll();
        }, 2500);
      } else {
        setClaimHint(
          "If you just completed a gift purchase, click Check Gift Code in a few seconds (or view Purchased Gift Codes in /account).",
        );
      }
    };

    timer = setTimeout(() => {
      void poll();
    }, 50);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [sessionId, runClaimLookup]);

  const handleBuyGift = () => {
    const claimToken = generateClaimToken();
    savePendingGiftClaim({
      claimToken,
      tier,
      interval,
      createdAt: Date.now(),
    });
    setPendingToken(claimToken);
    setClaimedGift(null);
    setClaimHint(null);

    const checkoutUrl = buildStripeCheckoutUrl({
      tier,
      interval,
      mode: "gift",
      userId: user?.id ?? null,
      email: user?.email ?? null,
      claimToken,
    });

    window.open(checkoutUrl, "_blank", "noopener,noreferrer");
  };

  const shareUrl = claimedGift?.code
    ? `${getSiteOrigin()}/pricing?code=${encodeURIComponent(claimedGift.code)}`
    : "";

  const handleCopy = (value: string, kind: "code" | "link") => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard
      .writeText(value)
      .then(() => {
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        if (kind === "code") {
          setCopiedCode(true);
          copyTimerRef.current = setTimeout(() => setCopiedCode(false), 1800);
        } else {
          setCopiedLink(true);
          copyTimerRef.current = setTimeout(() => setCopiedLink(false), 1800);
        }
      })
      .catch(() => undefined);
  };

  return (
    <div
      className={`rounded-2xl border border-nebula-400/35 bg-gradient-to-br from-nebula-500/[0.06] via-aurora-500/[0.04] to-solar-500/[0.04] text-left ${
        compact ? "p-4 sm:p-5 space-y-4" : "p-5 sm:p-7 space-y-5"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-nebula-500/18 border border-nebula-400/40 flex items-center justify-center text-nebula-300 flex-shrink-0">
            <Gift size={17} />
          </div>
          <div>
            <h3 className="text-base font-serif font-bold text-foreground">
              Buy a Gift Promotion Code
            </h3>
            <p className="text-xs text-foreground/60 mt-0.5 leading-relaxed">
              Pay once via Stripe and receive a unique single-use promotion code for{" "}
              <strong className="text-foreground/85">1 Month</strong> or{" "}
              <strong className="text-foreground/85">1 Year</strong> to share with a friend, colleague, or student.
            </p>
          </div>
        </div>
        <span className="self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-nebula-500/15 border border-nebula-400/35 text-[10px] font-mono uppercase tracking-wider text-nebula-200">
          <Sparkles size={10} />
          Single-Use Pass
        </span>
      </div>

      {/* Tier + Duration Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="space-y-2">
          <span className="block text-[11px] font-mono uppercase tracking-wider text-foreground/50">
            1. Choose Plan Tier
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(["pro", "max"] as const).map((t) => {
              const active = tier === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTier(t)}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs font-mono transition-all cursor-pointer ${
                    active
                      ? t === "max"
                        ? "border-nebula-400/60 bg-nebula-500/20 text-nebula-200"
                        : "border-solar-300/60 bg-solar-400/18 text-solar-300"
                      : "border-foreground/12 dark:border-white/12 text-foreground/65 hover:border-foreground/25"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {t === "max" ? <Zap size={13} /> : <Crown size={13} />}
                    {t === "max" ? "Max" : "Pro"}
                  </span>
                  <span className="text-[11px] opacity-85">
                    £{PLAN_PRICING[t][interval].amountGbp}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-[11px] font-mono uppercase tracking-wider text-foreground/50">
            2. Choose Duration
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(["monthly", "annual"] as const).map((intv) => {
              const active = interval === intv;
              const spec = PLAN_PRICING[tier][intv];
              return (
                <button
                  key={intv}
                  type="button"
                  onClick={() => setInterval(intv)}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs font-mono transition-all cursor-pointer ${
                    active
                      ? "border-quantum/55 bg-quantum/16 text-quantum"
                      : "border-foreground/12 dark:border-white/12 text-foreground/65 hover:border-foreground/25"
                  }`}
                >
                  <span>{spec.giftDurationLabel}</span>
                  <span className="inline-flex items-center gap-1">
                    <span className="font-semibold">£{spec.amountGbp}</span>
                    {spec.savingsBadge && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-olive/20 text-olive-300 border border-olive/35">
                        -50%
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Purchase CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-foreground/10 dark:border-white/10 bg-background/35 px-4 py-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <TierBadge tier={tier} />
            <span>
              {selectedSpec.giftDurationLabel} Gift Pass —{" "}
              <strong className="font-mono text-foreground">
                £{selectedSpec.amountGbp} GBP
              </strong>
            </span>
          </div>
          <p className="text-[11px] text-foreground/55">
            {user
              ? `Linked to ${user.email ?? `@${user.id.slice(0, 8)}`} — your code also appears in Account → Plan & Access.`
              : "Works with or without an account; return to this tab after payment to reveal your code."}
          </p>
        </div>

        <button
          type="button"
          onClick={handleBuyGift}
          className={`shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-medium transition-all cursor-pointer ${
            tier === "max"
              ? "bg-nebula-500/22 hover:bg-nebula-500/32 border border-nebula-400/50 text-nebula-200"
              : "bg-solar-400/20 hover:bg-solar-400/30 border border-solar-300/45 text-solar-300"
          }`}
        >
          <Gift size={14} />
          Buy Gift Code (£{selectedSpec.amountGbp})
          <ExternalLink size={12} />
        </button>
      </div>

      {/* Claim / Reveal Result */}
      {(claiming || claimedGift?.code || pendingToken || claimHint) && (
        <div className="rounded-xl border border-quantum/35 bg-quantum/[0.06] p-4 space-y-3">
          {claimedGift?.code ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Sparkles size={14} className="text-quantum" />
                  <span>Your Gift Promotion Code is Ready!</span>
                  {claimedGift.targetPlan && (
                    <TierBadge tier={claimedGift.targetPlan} />
                  )}
                </div>
                {typeof claimedGift.amountGbpPence === "number" && (
                  <span className="text-[11px] font-mono text-foreground/55">
                    {claimedGift.durationDays && claimedGift.durationDays >= 360
                      ? "1 Year"
                      : "1 Month"}{" "}
                    · {formatGbp(claimedGift.amountGbpPence)}
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <code className="flex-1 px-3.5 py-2.5 rounded-xl bg-foreground/[0.05] dark:bg-black/25 border border-quantum/35 font-mono text-sm tracking-wider text-quantum select-all">
                  {claimedGift.code}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(claimedGift.code!, "code")}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl glass border border-quantum/35 hover:bg-quantum/15 text-xs font-mono text-quantum cursor-pointer"
                >
                  {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                  {copiedCode ? "Copied" : "Copy Code"}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(shareUrl, "link")}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl glass border border-foreground/15 dark:border-white/15 hover:border-nebula-400/45 text-xs font-mono text-foreground/80 cursor-pointer"
                >
                  {copiedLink ? <Check size={13} /> : <Copy size={13} />}
                  {copiedLink ? "Link Copied" : "Copy Gift Link"}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-foreground/60">
                <span>
                  Anyone can redeem this code on{" "}
                  <Link href="/pricing" className="text-quantum underline">
                    /pricing
                  </Link>{" "}
                  or in{" "}
                  <Link href="/account" className="text-quantum underline">
                    /account
                  </Link>
                  .
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setClaimedGift(null);
                    setPendingToken(null);
                    clearPendingGiftClaim();
                  }}
                  className="font-mono text-foreground/45 hover:text-foreground cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-foreground/75">
                {claiming ? (
                  <Loader2 size={14} className="animate-spin text-quantum" />
                ) : (
                  <Gift size={14} className="text-quantum" />
                )}
                <span>
                  {claimHint ||
                    "Completed your Stripe gift payment? Check for your generated gift promotion code."}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => {
                    void runClaimLookup({
                      sessionId: sessionId?.trim() || null,
                      claimToken: pendingToken,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-quantum/18 hover:bg-quantum/28 border border-quantum/40 font-mono text-quantum cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw size={12} className={claiming ? "animate-spin" : ""} />
                  Check Gift Code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingToken(null);
                    setClaimHint(null);
                    clearPendingGiftClaim();
                  }}
                  className="px-2.5 py-1.5 rounded-lg font-mono text-foreground/45 hover:text-foreground cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
