"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Crown,
  LogIn,
  LogOut,
  Settings,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  ChevronDown,
  Zap,
} from "lucide-react";
import { ACCENT_COLOR_OPTIONS } from "@/lib/appAccess";
import { useAuth } from "./AuthProvider";
import { TierBadge } from "./TierBadge";
import { UserAvatar } from "./UserAvatar";

export function AccountMenu() {
  const { user, profile, effectivePlan, activeAccentColor, loading, signOut } =
    useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const accent = ACCENT_COLOR_OPTIONS[activeAccentColor];

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (loading) {
    return (
      <>
        <div className="h-9 w-9 rounded-full glass border border-foreground/10 dark:border-white/10 animate-pulse sm:hidden" />
        <div className="h-10 w-24 rounded-full glass border border-foreground/10 dark:border-white/10 animate-pulse hidden sm:block" />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <Link
          href="/login"
          aria-label="Sign In"
          title="Sign In"
          style={{ borderColor: accent.border }}
          className="sm:hidden w-9 h-9 rounded-full glass border flex items-center justify-center text-quantum hover:bg-quantum/10 transition-colors"
        >
          <LogIn size={15} />
        </Link>
        <Link
          href="/login"
          style={{ borderColor: accent.border }}
          className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full glass border text-xs font-mono font-medium text-quantum hover:bg-quantum/10 transition-all"
        >
          <LogIn size={14} />
          <span>Sign In</span>
        </Link>
      </>
    );
  }

  const handleLabel = profile?.username
    ? `@${profile.username}`
    : (user.email?.split("@")[0] ?? "Account");

  return (
    <>
      {/* Compact Mobile Top-Bar Account Avatar */}
      <Link
        href="/account"
        aria-label={`Account (${handleLabel})`}
        title={`Account (${handleLabel})`}
        style={{
          borderColor: accent.border,
          boxShadow: `0 0 14px ${accent.cssGlow}`,
        }}
        className="sm:hidden p-1 rounded-full glass border flex items-center justify-center transition-all"
      >
        <UserAvatar
          username={profile?.username}
          email={user.email}
          preset={profile?.avatar_preset}
          emoji={profile?.avatar_emoji}
          tier={effectivePlan}
          size="xs"
        />
      </Link>

      {/* Desktop Account Pill + Dropdown */}
      <div ref={containerRef} className="relative hidden sm:block">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          style={{
            borderColor: open ? accent.primary : accent.border,
            boxShadow: open ? `0 0 22px ${accent.cssGlow}` : undefined,
          }}
          className="h-10 pl-1.5 pr-2.5 rounded-full glass border flex items-center gap-2 transition-all cursor-pointer"
        >
          <UserAvatar
            username={profile?.username}
            email={user.email}
            preset={profile?.avatar_preset}
            emoji={profile?.avatar_emoji}
            tier={effectivePlan}
            size="xs"
          />
          <span className={`max-w-[110px] truncate text-xs font-mono ${accent.text}`}>
            {handleLabel}
          </span>
          <span
            className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full border ${
              effectivePlan === "max"
                ? "bg-nebula-500/20 text-nebula-200 border-nebula-400/45"
                : effectivePlan === "pro"
                  ? "bg-solar-400/20 text-solar-300 border-solar-300/40"
                  : accent.badge
            }`}
          >
            {effectivePlan}
          </span>
          <ChevronDown
            size={12}
            className={`text-foreground/50 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              role="menu"
              className="absolute right-0 top-full pt-2 w-64 z-50"
            >
              <div
                style={{
                  borderColor: accent.border,
                  boxShadow: `0 18px 50px rgba(2,4,18,0.45), 0 0 26px ${accent.cssGlow}`,
                }}
                className="relative overflow-hidden glass-card border p-3 space-y-2.5"
              >
                <div
                  style={{
                    background: `linear-gradient(90deg, transparent, ${accent.primary}, transparent)`,
                  }}
                  className="pointer-events-none absolute inset-x-4 top-0 h-px opacity-75"
                />

                <div className="px-1.5 py-1 space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <UserAvatar
                      username={profile?.username}
                      email={user.email}
                      preset={profile?.avatar_preset}
                      emoji={profile?.avatar_emoji}
                      tier={effectivePlan}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground truncate">
                          {profile?.display_name || handleLabel}
                        </span>
                        <TierBadge tier={effectivePlan} />
                      </div>
                      <div className={`text-[11px] font-mono truncate ${accent.text}`}>
                        {handleLabel}
                      </div>
                    </div>
                  </div>
                  {profile?.title_badge && (
                    <div
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border w-fit max-w-full truncate ${accent.badge}`}
                    >
                      {profile.title_badge}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-[11px] text-foreground/50 truncate">
                    {(profile?.email_confirmed ?? Boolean(user.email_confirmed_at)) && (
                      <ShieldCheck size={11} className="text-olive-400 flex-shrink-0" />
                    )}
                    <span className="truncate">{user.email}</span>
                  </div>
                </div>

                <div className="h-px bg-foreground/10 dark:bg-white/10" />

                <div className="space-y-1">
                  <Link
                    href="/account"
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-foreground/80 hover:text-foreground hover:bg-foreground/[0.04] dark:hover:bg-white/5 transition-colors"
                  >
                    <Settings size={14} className={accent.text} />
                    <span>Account &amp; Profile</span>
                  </Link>
                  <Link
                    href="/pricing"
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-foreground/80 hover:text-solar-300 hover:bg-foreground/[0.04] dark:hover:bg-white/5 transition-colors"
                  >
                    {effectivePlan === "max" ? (
                      <Zap size={14} className="text-nebula-300" />
                    ) : effectivePlan === "pro" ? (
                      <Crown size={14} />
                    ) : (
                      <Sparkles size={14} />
                    )}
                    <span>Plans (Free · Pro · Max)</span>
                  </Link>
                </div>

                <div className="h-px bg-foreground/10 dark:bg-white/10" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={async () => {
                    setOpen(false);
                    await signOut();
                    router.push("/");
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-crimson hover:bg-crimson/10 transition-colors cursor-pointer"
                >
                  <LogOut size={14} />
                  <span>Sign Out</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

export function MobileAccountSection({ onNavigate }: { onNavigate: () => void }) {
  const { user, profile, effectivePlan, activeAccentColor, signOut } = useAuth();
  const router = useRouter();
  const accent = ACCENT_COLOR_OPTIONS[activeAccentColor];

  if (!user) {
    return (
      <div className="mt-2 pt-3 border-t border-foreground/10 dark:border-white/10 grid grid-cols-2 gap-2 px-1">
        <Link
          href="/login"
          onClick={onNavigate}
          style={{ borderColor: accent.border }}
          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl glass border text-xs font-mono text-quantum"
        >
          <LogIn size={14} />
          Sign In
        </Link>
        <Link
          href="/signup"
          onClick={onNavigate}
          style={{
            backgroundColor: accent.softBg,
            borderColor: accent.border,
          }}
          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-mono text-foreground"
        >
          <UserIcon size={14} />
          Create Account
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-2 pt-3 border-t border-foreground/10 dark:border-white/10 px-1 space-y-2.5">
      <div
        style={{
          borderColor: accent.border,
          boxShadow: `0 0 16px ${accent.cssGlow}`,
        }}
        className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <UserAvatar
            username={profile?.username}
            email={user.email}
            preset={profile?.avatar_preset}
            emoji={profile?.avatar_emoji}
            tier={effectivePlan}
            size="sm"
          />
          <div className="min-w-0">
            <div className={`text-xs font-mono truncate ${accent.text}`}>
              @{profile?.username ?? "explorer"}
            </div>
            <div className="text-[11px] text-foreground/50 truncate">{user.email}</div>
          </div>
        </div>
        <TierBadge tier={effectivePlan} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Link
          href="/account"
          onClick={onNavigate}
          className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl glass border border-foreground/10 dark:border-white/10 text-xs text-foreground/85"
        >
          <Settings size={13} className={accent.text} />
          Account
        </Link>
        <Link
          href="/pricing"
          onClick={onNavigate}
          className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl glass border border-foreground/10 dark:border-white/10 text-xs text-foreground/85"
        >
          <Crown size={13} className="text-solar-300" />
          Plans
        </Link>
        <button
          type="button"
          onClick={async () => {
            onNavigate();
            await signOut();
            router.push("/");
          }}
          className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl border border-crimson/30 bg-crimson/10 text-xs text-crimson cursor-pointer"
        >
          <LogOut size={13} />
          Sign Out
        </button>
      </div>
    </div>
  );
}
