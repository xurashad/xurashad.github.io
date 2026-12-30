export const OVERVIEW_APP_SLUGS = new Set<string>([
  "wetex",
  "markdown-studio",
  "website-builder",
]);

export const EXTERNAL_APP_SLUGS = new Set<string>([
  "celestia",
  "stellarium",
]);

export const FULL_VIEWPORT_FOCUS_SLUGS = new Set<string>([
  "fractal-explorer",
  "earth-explorer",
  "ai-chatbot",
  "graphing-calculator",
  "media-tools",
  "universe-sandbox",
]);

export function normalizePathname(pathname: string | null | undefined): string {
  if (!pathname) return "";
  const clean = pathname.split("?")[0].split("#")[0];
  if (clean.length > 1 && clean.endsWith("/")) {
    return clean.slice(0, -1);
  }
  return clean;
}

function parseAppsPath(
  pathname: string | null | undefined,
): { slug: string; subPath: string } | null {
  const normalized = normalizePathname(pathname);
  if (!normalized.startsWith("/apps/")) return null;
  const rest = normalized.slice("/apps/".length);
  if (!rest) return null;
  const slashIdx = rest.indexOf("/");
  const slug = slashIdx === -1 ? rest : rest.slice(0, slashIdx);
  const subPath = slashIdx === -1 ? "" : rest.slice(slashIdx);
  if (!slug) return null;
  return { slug, subPath };
}

export function isPalestinePath(pathname: string | null | undefined): boolean {
  const normalized = normalizePathname(pathname);
  return (
    normalized === "/projects/palestine" ||
    normalized.startsWith("/projects/palestine/")
  );
}

export function isProjectFocusPath(
  pathname: string | null | undefined,
): boolean {
  const normalized = normalizePathname(pathname);
  return (
    normalized === "/projects/palestine/tatreez" ||
    normalized.startsWith("/projects/palestine/tatreez/") ||
    normalized === "/projects/palestine/historical-maps" ||
    normalized.startsWith("/projects/palestine/historical-maps/") ||
    normalized === "/projects/palestine/literature" ||
    normalized.startsWith("/projects/palestine/literature/") ||
    normalized === "/projects/science/integrability" ||
    normalized.startsWith("/projects/science/integrability/") ||
    normalized === "/projects/science/quantum-information" ||
    normalized.startsWith("/projects/science/quantum-information/") ||
    normalized === "/projects/science/theoretical-physics" ||
    normalized.startsWith("/projects/science/theoretical-physics/") ||
    normalized === "/projects/science/mathematics" ||
    normalized.startsWith("/projects/science/mathematics/")
  );
}

export function isFocusModePath(pathname: string | null | undefined): boolean {
  if (isProjectFocusPath(pathname)) return true;
  const normalized = normalizePathname(pathname);
  if (
    normalized === "/books/foundations-of-theoretical-physics" ||
    normalized.startsWith("/books/foundations-of-theoretical-physics/")
  ) {
    return true;
  }
  const parsed = parseAppsPath(pathname);
  if (!parsed) return false;
  const { slug, subPath } = parsed;
  if (OVERVIEW_APP_SLUGS.has(slug)) {
    return subPath === "/editor" || subPath.startsWith("/editor/");
  }
  return true;
}

export function isAmbientMusicAllowedPath(
  pathname: string | null | undefined,
): boolean {
  return !isFocusModePath(pathname) || isProjectFocusPath(pathname);
}

export function usesSharedFocusBar(
  pathname: string | null | undefined,
): boolean {
  if (!isFocusModePath(pathname)) return false;
  const parsed = parseAppsPath(pathname);
  if (!parsed) return false;
  return (
    !OVERVIEW_APP_SLUGS.has(parsed.slug) &&
    !FULL_VIEWPORT_FOCUS_SLUGS.has(parsed.slug)
  );
}

export function isAppSlugFocusMode(slug: string | null | undefined): boolean {
  return Boolean(slug && !OVERVIEW_APP_SLUGS.has(slug));
}

export interface FocusShellConfig {
  slug: string | null;
  isFocusMode: boolean;
  usesSharedBar: boolean;
  isExternal: boolean;
}

export function getFocusShellConfig(
  pathname: string | null | undefined,
): FocusShellConfig {
  const parsed = parseAppsPath(pathname);
  const slug = parsed?.slug ?? null;
  const isFocusMode = isFocusModePath(pathname);
  const usesSharedBar = usesSharedFocusBar(pathname);
  const isExternal = Boolean(slug && EXTERNAL_APP_SLUGS.has(slug));
  return { slug, isFocusMode, usesSharedBar, isExternal };
}
