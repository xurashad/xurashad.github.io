"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { isFocusModePath } from "@/lib/focusMode";

export function MainShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isFocusMode = isFocusModePath(pathname);

  return (
    <main id="main-content" className={isFocusMode ? "flex-1" : "flex-1 pt-20"}>{children}</main>
  );
}
