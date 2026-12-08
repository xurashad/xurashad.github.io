"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useKitsuneEnabled } from "@/lib/kitsuneState";
import { isFocusModePath } from "@/lib/focusMode";

const KitsuneCompanion = dynamic(
  () => import("./KitsuneCompanion").then((m) => m.KitsuneCompanion),
  { ssr: false }
);

const emptySubscribe = () => () => {};

export function KitsuneLoader() {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const pathname = usePathname();
  const [enabled] = useKitsuneEnabled();
  const [idleReady, setIdleReady] = useState(false);

  useEffect(() => {
    if (!mounted || !enabled || isFocusModePath(pathname)) return;
    if (idleReady) return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(() => setIdleReady(true), { timeout: 1500 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = setTimeout(() => setIdleReady(true), 600);
    return () => clearTimeout(timer);
  }, [mounted, enabled, pathname, idleReady]);

  if (!mounted || !enabled || !idleReady || isFocusModePath(pathname)) return null;

  return <KitsuneCompanion />;
}
