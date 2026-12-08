"use client";

import { Crown, Zap } from "lucide-react";
import {
  AVATAR_PRESETS,
  type AccountTier,
  type AvatarPreset,
} from "@/lib/appAccess";

interface UserAvatarProps {
  username?: string | null;
  email?: string | null;
  preset?: AvatarPreset | string | null;
  emoji?: string | null;
  tier?: AccountTier;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<UserAvatarProps["size"]>,
  { box: string; text: string; emoji: string; crownBox: string; crownIcon: number }
> = {
  xs: {
    box: "w-7 h-7 rounded-full",
    text: "text-xs",
    emoji: "text-sm",
    crownBox: "-bottom-0.5 -right-0.5 w-3.5 h-3.5",
    crownIcon: 8,
  },
  sm: {
    box: "w-9 h-9 rounded-xl",
    text: "text-sm",
    emoji: "text-base",
    crownBox: "-bottom-1 -right-1 w-4 h-4",
    crownIcon: 9,
  },
  md: {
    box: "w-12 h-12 rounded-2xl",
    text: "text-base",
    emoji: "text-xl",
    crownBox: "-bottom-1 -right-1 w-5 h-5",
    crownIcon: 11,
  },
  lg: {
    box: "w-16 h-16 rounded-2xl",
    text: "text-xl",
    emoji: "text-2xl",
    crownBox: "-bottom-1 -right-1 w-6 h-6",
    crownIcon: 12,
  },
};

export function UserAvatar({
  username,
  email,
  preset = "nebula",
  emoji,
  tier = "free",
  size = "xs",
  className = "",
}: UserAvatarProps) {
  const safePreset = (
    preset && preset in AVATAR_PRESETS ? preset : "nebula"
  ) as AvatarPreset;
  const style = AVATAR_PRESETS[safePreset];
  const dims = SIZE_CLASSES[size];
  const initial = (username?.[0] ?? email?.[0] ?? "E").toUpperCase();
  const cleanEmoji = (emoji ?? "").trim();

  return (
    <div className={`relative inline-flex flex-shrink-0 ${className}`}>
      <div
        className={`${dims.box} bg-gradient-to-br ${style.gradient} border ${
          tier === "max"
            ? "border-nebula-400/75 shadow-[0_0_20px_rgba(168,85,247,0.32)]"
            : tier === "pro"
              ? "border-solar-300/65 shadow-[0_0_18px_rgba(251,191,36,0.22)]"
              : style.border
        } flex items-center justify-center font-mono font-bold ${style.text} select-none overflow-hidden`}
      >
        {cleanEmoji ? (
          <span className={`${dims.emoji} leading-none`}>{cleanEmoji}</span>
        ) : (
          <span className={dims.text}>{initial}</span>
        )}
      </div>

      {tier === "max" && (
        <span
          title="Observatory Max"
          className={`absolute ${dims.crownBox} rounded-full bg-void border border-nebula-400/80 text-nebula-300 flex items-center justify-center shadow-[0_0_10px_rgba(168,85,247,0.4)]`}
        >
          <Zap size={dims.crownIcon} />
        </span>
      )}

      {tier === "pro" && (
        <span
          title="Observatory Pro"
          className={`absolute ${dims.crownBox} rounded-full bg-void border border-solar-300/75 text-solar-300 flex items-center justify-center shadow`}
        >
          <Crown size={dims.crownIcon} />
        </span>
      )}
    </div>
  );
}
