"use client";

import { Crown, Lock, Sparkles } from "lucide-react";
import type { AccountTier } from "@/lib/appAccess";

interface TierBadgeProps {
  tier: AccountTier;
  locked?: boolean;
  size?: "xs" | "sm";
  className?: string;
}

export function TierBadge({
  tier,
  locked = false,
  size = "xs",
  className = "",
}: TierBadgeProps) {
  const padding = size === "sm" ? "px-2.5 py-1 text-[11px]" : "px-2 py-0.5 text-[9px]";
  const iconSize = size === "sm" ? 12 : 10;

  if (tier === "pro") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-mono uppercase tracking-widest font-semibold border backdrop-blur-md ${padding} ${
          locked
            ? "bg-solar-500/20 text-solar-300 border-solar-400/45 shadow-[0_0_14px_rgba(251,191,36,0.2)]"
            : "bg-solar-400/20 text-solar-300 border-solar-300/45 shadow-sm"
        } ${className}`}
      >
        {locked ? <Lock size={iconSize} /> : <Crown size={iconSize} />}
        <span>Pro</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-mono uppercase tracking-widest font-medium border backdrop-blur-md bg-quantum/12 text-quantum border-quantum/28 ${padding} ${className}`}
    >
      <Sparkles size={iconSize} />
      <span>Free</span>
    </span>
  );
}
