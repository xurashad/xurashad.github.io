"use client";

import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { MotionConfig } from "framer-motion";
import { useEffect, type ReactNode } from "react";

interface ThemeProviderProps {
  children: ReactNode;
}

function ThemeSynchronizer() {
  const { theme, resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    if (theme && theme !== "dark" && theme !== "light") {
      setTheme("dark");
    }
  }, [theme, setTheme]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const isDark = resolvedTheme !== "light";
    const color = isDark ? "#020309" : "#f4f7fc";

    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.dataset.dynamicTheme = "true";
      document.head.appendChild(meta);
    }
    meta.content = color;
  }, [resolvedTheme]);

  return null;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      themes={["light", "dark"]}
      enableSystem={false}
      storageKey="quantum-resilience-theme"
      disableTransitionOnChange={false}
    >
      <ThemeSynchronizer />
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </NextThemesProvider>
  );
}
