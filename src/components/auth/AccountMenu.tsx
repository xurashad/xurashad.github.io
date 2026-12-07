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
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { TierBadge } from "./TierBadge";
import { UserAvatar } from "./UserAvatar";

export function AccountMenu() {
  const { user, profile, effectivePlan, loading, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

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
      <div className="h-10 w-24 rounded-full glass border border-foreground/10 dark:border-white/10 animate-pulse hidden sm:block" />
    );
  }

  if (!user) {
    return (
      <Link
        href="/login"
        className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full glass border border-quantum/30 hover:border-quantum/60 text-xs font-mono font-medium text-quantum hover:bg-quantum/10 transition-all"
      >
        <LogIn size={14} />
        <span>Sign In</span>
      </Link>
    );
  }

  const handleLabel = profile?.username
    ? `@${profile.username}`
    : (user.email?.split("@")[0] ?? "Account");

  return (
    <div ref={containerRef} className="relative hidden sm:block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="h-10 pl-1.5 pr-2.5 rounded-full glass border border-foreground/10 dark:border-white/15 hover:border-quantum/45 flex items-center gap-2 transition-all cursor-pointer"
      >
        <UserAvatar
          username={profile?.username}
          email={user.email}
          preset={profile?.avatar_preset}
          emoji={profile?.avatar_emoji}
          tier={effectivePlan}
          size="xs"
        />
        <span className="max-w-[110px] truncate text-xs font-mono text-foreground/85">
          {handleLabel}
        </span>
        <span
          className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full border ${
            effectivePlan === "pro"
              ? "bg-solar-400/20 text-solar-300 border-solar-300/40"
              : "bg-quantum/10 text-quantum border-quantum/25"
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
            <div className="relative overflow-hidden glass-card border border-quantum/25 dark:border-nebula/30 p-3 shadow-[0_18px_50px_rgba(2,4,18,0.45)] space-y-2.5">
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
                    <div className="text-[11px] font-mono text-quantum truncate">
                      {handleLabel}
                    </div>
                  </div>
                </div>
                {profile?.title_badge && (
                  <div className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-foreground/[0.04] dark:bg-white/[0.04] border border-foreground/10 dark:border-white/10 text-foreground/65 w-fit max-w-full truncate">
                    {profile.title_badge}
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-[11px] text-foreground/50 truncate">
                  <ShieldCheck size={11} className="text-olive-400 flex-shrink-0" />
                  <span className="truncate">{user.email}</span>
                </div>
              </div>

              <div className="h-px bg-foreground/10 dark:bg-white/10" />

              <div className="space-y-1">
                <Link
                  href="/account"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-foreground/80 hover:text-quantum hover:bg-foreground/[0.04] dark:hover:bg-white/5 transition-colors"
                >
                  <Settings size={14} />
                  <span>Account &amp; Profile</span>
                </Link>
                <Link
                  href="/pricing"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-foreground/80 hover:text-solar-300 hover:bg-foreground/[0.04] dark:hover:bg-white/5 transition-colors"
                >
                  {effectivePlan === "pro" ? <Crown size={14} /> : <Sparkles size={14} />}
                  <span>Free &amp; Pro Plans</span>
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
  );
}

export function MobileAccountSection({ onNavigate }: { onNavigate: () => void }) {
  const { user, profile, effectivePlan, signOut } = useAuth();
  const router = useRouter();

  if (!user) {
    return (
      <div className="mt-2 pt-3 border-t border-foreground/10 dark:border-white/10 grid grid-cols-2 gap-2 px-1">
        <Link
          href="/login"
          onClick={onNavigate}
          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl glass border border-quantum/30 text-xs font-mono text-quantum"
        >
          <LogIn size={14} />
          Sign In
        </Link>
        <Link
          href="/signup"
          onClick={onNavigate}
          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-quantum/15 border border-quantum/40 text-xs font-mono text-foreground"
        >
          <UserIcon size={14} />
          Create Account
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-2 pt-3 border-t border-foreground/10 dark:border-white/10 px-1 space-y-2">
      <div className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] border border-foreground/10 dark:border-white/10">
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
            <div className="text-xs font-mono text-quantum truncate">
              @{profile?.username ?? "explorer"}
            </div>
            <div className="text-[11px] text-foreground/50 truncate">{user.email}</div>
          </div>
        </div>
        <TierBadge tier={effectivePlan} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link
          href="/account"
          onClick={onNavigate}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl glass border border-foreground/10 dark:border-white/10 text-xs text-foreground/80"
        >
          <Settings size={13} />
          Account
        </Link>
        <button
          type="button"
          onClick={async () => {
            onNavigate();
            await signOut();
            router.push("/");
          }}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-crimson/30 bg-crimson/10 text-xs text-crimson cursor-pointer"
        >
          <LogOut size={13} />
          Sign Out
        </button>
      </div>
    </div>
  );
}
