"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { ArrowLeft, Maximize2, Minimize2, Moon, Sun } from "lucide-react";
import { DEFAULT_APP_ENTITLEMENTS, getAppSlugFromPathname } from "@/lib/appAccess";
import { usesSharedFocusBar } from "@/lib/focusMode";

const emptySubscribe = () => () => {};
const getMountedSnapshot = () => true;
const getServerFalse = () => false;
const getCanFullscreenSnapshot = () =>
  typeof document !== "undefined" && Boolean(document.fullscreenEnabled);

export function FocusAppBar() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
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

  const visible = usesSharedFocusBar(pathname);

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

  if (!visible) return null;

  const slug = getAppSlugFromPathname(pathname);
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
    <header className="sticky top-0 z-30 h-11 w-full bg-background/85 backdrop-blur-xl border-b border-foreground/10 dark:border-white/10 select-none">
      <div className="w-full px-3 sm:px-4 h-full flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/"
            title="Rashad Hamidi — Home"
            aria-label="Rashad Hamidi Home"
            className="w-6 h-6 rounded-md overflow-hidden bg-[#030b20] ring-1 ring-quantum/25 dark:ring-white/15 hover:ring-quantum/60 transition-all shrink-0"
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
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/75 hover:text-quantum hover:border-quantum/40 transition-colors shrink-0"
          >
            <ArrowLeft size={13} />
            <span>Apps</span>
          </Link>

          <span className="text-foreground/25 text-xs select-none shrink-0">
            /
          </span>

          <span className="text-xs sm:text-sm font-medium text-foreground/85 truncate">
            {appTitle}
          </span>

          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-quantum/10 text-quantum border border-quantum/25 shrink-0">
            Focus Mode
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {mounted && canFullscreen && (
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/70 hover:text-quantum hover:border-quantum/40 flex items-center justify-center transition-colors cursor-pointer"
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
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] dark:bg-white/[0.04] text-foreground/70 hover:text-quantum hover:border-quantum/40 flex items-center justify-center transition-colors cursor-pointer"
            >
              {isDark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
