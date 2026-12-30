export type ScienceSuiteTheme = "dark" | "light";

const SHARED_THEME_KEY = "science-suite-theme-v1";

export function readScienceTheme(
  appKey: string,
  defaultTheme: ScienceSuiteTheme = "dark",
): ScienceSuiteTheme {
  if (typeof window === "undefined") return defaultTheme;
  try {
    const shared = window.localStorage.getItem(SHARED_THEME_KEY);
    const local = window.localStorage.getItem(appKey);
    const candidate = shared === "light" || shared === "dark" ? shared : local;
    if (candidate === "light" || candidate === "dark") return candidate;
  } catch {
    // ignore storage errors
  }
  return defaultTheme;
}

export function writeScienceTheme(appKey: string, theme: ScienceSuiteTheme): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(appKey, theme);
    window.localStorage.setItem(SHARED_THEME_KEY, theme);
  } catch {
    // ignore storage errors
  }
}
