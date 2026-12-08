"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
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

  if (!mounted || !enabled || isFocusModePath(pathname)) return null;

  return <KitsuneCompanion />;
}
