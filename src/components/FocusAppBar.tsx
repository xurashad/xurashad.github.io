"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  ChevronDown,
  Cpu,
  Maximize2,
  Minimize2,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { DEFAULT_APP_ENTITLEMENTS, getAppSlugFromPathname } from "@/lib/appAccess";
import { OVERVIEW_APP_SLUGS, usesSharedFocusBar } from "@/lib/focusMode";
import { useCelestialQuality } from "@/lib/celestialPerformance";

const emptySubscribe = () => () => {};
const getMountedSnapshot = () => true;
const getServerFalse = () => false;
const getCanFullscreenSnapshot = () =>
  typeof document !== "undefined" &&
  Boolean(
    document.fullscreenEnabled ||
      (document as Document & { webkitFullscreenEnabled?: boolean })
        .webkitFullscreenEnabled,
  );

const QUALITY_LABELS: Record<string, string> = {
  auto: "Auto",
  high: "High",
  balanced: "Bal",
  lite: "Lite",
};

function getAppLaunchHref(slug: string): string {
  return OVERVIEW_APP_SLUGS.has(slug) ? `/apps/${slug}/editor` : `/apps/${slug}`;
}

export function FocusAppBar() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const { quality, setting, cycleSetting } = useCelestialQuality();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getMountedSnapshot,
    getServerFalse,
  );
  const canFullscreen = useSyncExternalStore(
    emptySubscribe,
    getCanFullscreenSnapshot,
    getServerFalse,
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherQuery, setSwitcherQuery] = useState("");
  const switcherRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const visible = usesSharedFocusBar(pathname);
  const slug = getAppSlugFromPathname(pathname);

  useEffect(() => {
    if (!visible) return;
    const root = document.documentElement;
    root.style.setProperty(
      "--focus-bar-h",
      "calc(44px + env(safe-area-inset-top, 0px))",
    );
    return () => {
      root.style.removeProperty("--focus-bar-h");
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const onFsChange = () => {
      const fsEl =
        document.fullscreenElement ??
        (document as Document & { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement ??
        null;
      setIsFullscreen(Boolean(fsEl));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSwitcherOpen((prev) => !prev);
      } else if (e.key === "Escape" && switcherOpen) {
        setSwitcherOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, switcherOpen]);

  useEffect(() => {
    if (!switcherOpen) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 20);
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        switcherRef.current &&
        !switcherRef.current.contains(e.target as Node)
      ) {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown, { passive: true });
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [switcherOpen]);

  const appList = useMemo(() => {
    const entries = Object.entries(DEFAULT_APP_ENTITLEMENTS).map(
      ([appSlug, info]) => ({
        slug: appSlug,
        title: info.title,
        href: getAppLaunchHref(appSlug),
      }),
    );
    const q = switcherQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q),
    );
  }, [switcherQuery]);

  if (!visible) return null;

  const appTitle =
    (slug ? DEFAULT_APP_ENTITLEMENTS[slug]?.title : undefined) ?? "App";
  const isDark = resolvedTheme !== "light";

  const toggleFullscreen = () => {
    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };

      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) {
          void document.exitFullscreen().catch(() => {});
        } else if (doc.webkitExitFullscreen) {
          doc.webkitExitFullscreen();
        }
      } else if (el.requestFullscreen) {
        void el.requestFullscreen().catch(() => {});
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
    } catch {
      // ignore fullscreen errors on unsupported environments
    }
  };

  return (
    <header
      className="sticky top-0 z-30 w-full bg-background/85 backdrop-blur-xl border-b border-foreground/10 dark:border-white/10 select-none"
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      <div
        className="w-full h-11 flex items-center justify-between gap-2"
        style={{
          paddingLeft: "max(0.75rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(0.75rem, env(safe-area-inset-right, 0px))",
        }}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Link
            href="/"
            title="Rashad Hamidi — Home"
            aria-label="Rashad Hamidi Home"
            className="w-7 h-7 sm:w-6 sm:h-6 rounded-md overflow-hidden bg-[#030b20] ring-1 ring-quantum/25 dark:ring-white/15 hover:ring-quantum/60 transition-all shrink-0"
          >
            <Image
              src="/images/logo-mark.png"
              alt="Rashad Hamidi"
              width={24}
              height={24}
              className="w-full h-full object-cover"
            />
          </Link>

          <Link
            href="/apps"
            title="Back to Apps"
            aria-label="Back to Apps"
            className="inline-flex items-center gap-1 px-2.5 h-8 sm:h-7 rounded-lg text-xs font-mono border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/75 hover:text-quantum hover:border-quantum/40 transition-colors shrink-0"
          >
            <ArrowLeft size={13} />
            <span className="hidden xs:inline sm:inline">Apps</span>
          </Link>

          <span className="text-foreground/25 text-xs select-none shrink-0 hidden sm:inline">
            /
          </span>

          {/* Quick App Switcher */}
          <div ref={switcherRef} className="relative min-w-0">
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              aria-expanded={switcherOpen}
              aria-label="Switch app (Ctrl+K)"
              title="Switch app (Ctrl+K)"
              className="inline-flex items-center gap-1.5 max-w-[165px] sm:max-w-[260px] px-2 h-8 sm:h-7 rounded-lg text-xs sm:text-sm font-medium text-foreground/85 hover:text-quantum hover:bg-foreground/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer min-w-0"
            >
              <span className="truncate">{appTitle}</span>
              <ChevronDown
                size={13}
                className={`shrink-0 text-foreground/45 transition-transform duration-150 ${switcherOpen ? "rotate-180 text-quantum" : ""}`}
              />
            </button>

            {switcherOpen && (
              <div className="fixed sm:absolute left-3 right-3 sm:left-0 sm:right-auto top-[calc(var(--focus-bar-h,44px)+6px)] sm:top-full sm:mt-1.5 sm:w-72 z-50 rounded-xl border border-foreground/15 dark:border-white/15 bg-background/95 backdrop-blur-2xl shadow-2xl overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-2 border-b border-foreground/10 dark:border-white/10">
                  <Search size={13} className="text-foreground/40 shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={switcherQuery}
                    onChange={(e) => setSwitcherQuery(e.target.value)}
                    placeholder="Switch app…"
                    className="w-full bg-transparent text-xs text-foreground placeholder:text-foreground/40 focus:outline-none"
                  />
                  {switcherQuery && (
                    <button
                      type="button"
                      onClick={() => setSwitcherQuery("")}
                      aria-label="Clear filter"
                      className="text-foreground/40 hover:text-foreground p-0.5 cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
                <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
                  {appList.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs font-mono text-foreground/40">
                      No matching apps
                    </div>
                  ) : (
                    appList.map((item) => {
                      const isCurrent = item.slug === slug;
                      return (
                        <Link
                          key={item.slug}
                          href={item.href}
                          onClick={() => {
                            setSwitcherOpen(false);
                            setSwitcherQuery("");
                          }}
                          className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                            isCurrent
                              ? "bg-quantum/15 text-quantum font-medium"
                              : "text-foreground/75 hover:bg-foreground/[0.06] dark:hover:bg-white/[0.06] hover:text-foreground"
                          }`}
                        >
                          <span className="truncate">{item.title}</span>
                          {isCurrent && (
                            <Sparkles size={11} className="shrink-0 text-quantum" />
                          )}
                        </Link>
                      );
                    })
                  )}
                </div>
                <div className="px-3 py-1.5 border-t border-foreground/10 dark:border-white/10 text-[10px] font-mono text-foreground/40 flex items-center justify-between">
                  <span>{appList.length} apps</span>
                  <span>Ctrl+K / Esc</span>
                </div>
              </div>
            )}
          </div>

          <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-quantum/10 text-quantum border border-quantum/25 shrink-0">
            Focus
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {mounted && (
            <button
              type="button"
              onClick={cycleSetting}
              title={`Graphics quality: ${setting} (active: ${quality}) — click to cycle`}
              aria-label={`Graphics quality: ${setting}, active ${quality}`}
              className="hidden sm:inline-flex items-center gap-1 px-2 h-8 rounded-lg border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] dark:bg-white/[0.04] text-[10px] font-mono uppercase tracking-wider text-foreground/65 hover:text-quantum hover:border-quantum/40 transition-colors cursor-pointer"
            >
              <Cpu size={12} />
              <span>{QUALITY_LABELS[setting] ?? setting}</span>
            </button>
          )}

          {mounted && canFullscreen && (
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/70 hover:text-quantum hover:border-quantum/40 flex items-center justify-center transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          )}

          {mounted && (
            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/70 hover:text-quantum hover:border-quantum/40 flex items-center justify-center transition-colors cursor-pointer"
            >
              {isDark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
