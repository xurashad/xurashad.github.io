export type PalestineSuiteTheme = "dark" | "light";
export type PalestineSuiteLang = "en" | "ar";

const SHARED_THEME_KEY = "palestine-suite-theme-v1";
const SHARED_LANG_KEY = "palestine-suite-lang-v1";

export function readSuiteTheme(
  appKey: string,
  defaultTheme: PalestineSuiteTheme = "dark",
): PalestineSuiteTheme {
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

export function writeSuiteTheme(appKey: string, theme: PalestineSuiteTheme): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(appKey, theme);
    window.localStorage.setItem(SHARED_THEME_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function readSuiteLang(
  appKey: string,
  defaultLang: PalestineSuiteLang = "en",
): PalestineSuiteLang {
  if (typeof window === "undefined") return defaultLang;
  try {
    const shared = window.localStorage.getItem(SHARED_LANG_KEY);
    const local = window.localStorage.getItem(appKey);
    const candidate = shared === "ar" || shared === "en" ? shared : local;
    if (candidate === "ar" || candidate === "en") return candidate;
  } catch {
    // ignore storage errors
  }
  return defaultLang;
}

export function writeSuiteLang(appKey: string, lang: PalestineSuiteLang): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(appKey, lang);
    window.localStorage.setItem(SHARED_LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
}
