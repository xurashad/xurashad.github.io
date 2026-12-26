"use client";

import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { preconnect } from "react-dom";
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Keyboard,
  Link2,
  Maximize2,
  Minimize2,
  RotateCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import "./viewer.css";

export interface ControlGuideItem {
  key: string;
  action: string;
}

export interface QuickTargetItem {
  name: string;
  query: string;
  category?: string;
  note?: string;
}

export interface ExternalAppViewerProps {
  src: string;
  title: string;
  description?: string;
  projectUrl: string;
  projectName: string;
  tags?: string[];
  allowPermissions?: string;
  extraSandbox?: string;
  preconnectOrigins?: string[];
  controlsGuide?: ControlGuideItem[];
  quickTargets?: QuickTargetItem[];
  bortleRef?: boolean;
  supportsNightVision?: boolean;
}

type DrawerTab = "guide" | "targets" | "bortle";

interface BortleClassInfo {
  level: number;
  name: string;
  nelm: string;
  sqm: string;
  color: string;
  textColor: string;
  summary: string;
}

const BORTLE_SCALE: BortleClassInfo[] = [
  {
    level: 1,
    name: "Excellent dark-sky site",
    nelm: "7.6–8.0",
    sqm: "21.99–22.00",
    color: "#090b16",
    textColor: "#e2e8f0",
    summary:
      "Zodiacal light, gegenschein, and M33 are obvious with the naked eye; Milky Way casts faint shadows.",
  },
  {
    level: 2,
    name: "Typical truly dark site",
    nelm: "7.1–7.5",
    sqm: "21.89–21.99",
    color: "#15192d",
    textColor: "#e2e8f0",
    summary:
      "Summer Milky Way is richly structured; airglow is faintly visible near the horizon.",
  },
  {
    level: 3,
    name: "Rural sky",
    nelm: "6.6–7.0",
    sqm: "21.69–21.89",
    color: "#1e293b",
    textColor: "#e2e8f0",
    summary:
      "Slight light pollution on the horizon; Milky Way still appears complex and M31 is easy unaided.",
  },
  {
    level: 4,
    name: "Rural / suburban transition",
    nelm: "6.1–6.5",
    sqm: "20.49–21.69",
    color: "#1e3a5f",
    textColor: "#f1f5f9",
    summary:
      "Light domes visible over nearby towns; Milky Way shows moderate detail high overhead.",
  },
  {
    level: 5,
    name: "Suburban sky",
    nelm: "5.6–6.0",
    sqm: "19.50–20.49",
    color: "#2b5957",
    textColor: "#f8fafc",
    summary:
      "Milky Way is faint or washed out near the horizon; light domes appear in most directions.",
  },
  {
    level: 6,
    name: "Bright suburban sky",
    nelm: "5.1–5.5",
    sqm: "18.94–19.50",
    color: "#6b6e2f",
    textColor: "#f8fafc",
    summary:
      "Milky Way is visible only near the zenith; sky glows grayish-white up to 35° elevation.",
  },
  {
    level: 7,
    name: "Suburban / urban transition",
    nelm: "4.6–5.0",
    sqm: "18.38–18.94",
    color: "#9a5b13",
    textColor: "#fff7ed",
    summary:
      "Entire sky has a hazy glow; Milky Way is invisible and strong light sources dominate horizons.",
  },
  {
    level: 8,
    name: "City sky",
    nelm: "4.1–4.5",
    sqm: "17.80–18.38",
    color: "#b8432b",
    textColor: "#fff7ed",
    summary:
      "Sky glows whitish-orange; only bright stars, planets, and familiar constellations stand out.",
  },
  {
    level: 9,
    name: "Inner-city sky",
    nelm: "≤ 4.0",
    sqm: "< 17.80",
    color: "#cbd5e1",
    textColor: "#0f172a",
    summary:
      "Brightest sky class; best suited for Moon, planets, double stars, and narrowband imaging.",
  },
];

const BASE_SANDBOX_TOKENS = [
  "allow-scripts",
  "allow-same-origin",
  "allow-forms",
  "allow-popups",
  "allow-popups-to-escape-sandbox",
  "allow-downloads",
];

const LOAD_TIMEOUT_MS = 12_000;

const emptySubscribe = () => () => {};
const getServerFalse = () => false;

function getFullscreenEnabledSnapshot() {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.fullscreenEnabled ||
      (document as Document & { webkitFullscreenEnabled?: boolean })
        .webkitFullscreenEnabled,
  );
}

// Same-tab + cross-tab sessionStorage subscription registry
const storageListeners = new Set<() => void>();

function subscribeBannerDismissed(callback: () => void) {
  storageListeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith("ev-banner-dismissed:")) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    storageListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function readBannerDismissed(storageKey: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(storageKey) === "1";
  } catch {
    return false;
  }
}

function writeBannerDismissed(storageKey: string, dismissed: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (dismissed) {
      window.sessionStorage.setItem(storageKey, "1");
    } else {
      window.sessionStorage.removeItem(storageKey);
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
  storageListeners.forEach((listener) => listener());
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy copy path
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    area.style.pointerEvents = "none";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

const ControlsList = memo(function ControlsList({
  items,
}: {
  items: ControlGuideItem[];
}) {
  return (
    <div className="ev-controls-list">
      {items.map((item) => (
        <div key={`${item.key}-${item.action}`} className="ev-control-item">
          <span className="ev-control-action">{item.action}</span>
          <kbd className="ev-kbd">{item.key}</kbd>
        </div>
      ))}
    </div>
  );
});

const TargetCard = memo(function TargetCard({
  target,
  copied,
  onCopy,
}: {
  target: QuickTargetItem;
  copied: boolean;
  onCopy: (target: QuickTargetItem) => void;
}) {
  return (
    <div className="ev-target-card">
      <div className="ev-target-info">
        <div className="ev-target-header">
          <span className="ev-target-name">{target.name}</span>
          {target.category && (
            <span className="ev-target-cat">{target.category}</span>
          )}
        </div>
        {target.note && <p className="ev-target-note">{target.note}</p>}
        <div className="ev-target-query">{target.query}</div>
      </div>
      <button
        type="button"
        className={`ev-copy-btn${copied ? " is-copied" : ""}`}
        onClick={() => onCopy(target)}
        aria-label={`Copy search query for ${target.name}`}
      >
        {copied ? (
          <>
            <Check size={14} aria-hidden="true" />
            <span>Copied!</span>
          </>
        ) : (
          <>
            <Copy size={14} aria-hidden="true" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  );
});

const BortleScalePanel = memo(function BortleScalePanel() {
  const [selectedLevel, setSelectedLevel] = useState<number>(4);
  const selected =
    BORTLE_SCALE.find((item) => item.level === selectedLevel) ?? BORTLE_SCALE[3];

  return (
    <div className="ev-section">
      <p className="ev-description">
        The Bortle scale rates night-sky brightness from Class 1 (darkest rural
        skies) to Class 9 (inner city). Tap a class to inspect limiting
        magnitude and what remains visible.
      </p>

      <div
        className="ev-bortle-bar"
        role="group"
        aria-label="Bortle light-pollution classes 1 to 9"
      >
        {BORTLE_SCALE.map((entry) => {
          const active = entry.level === selectedLevel;
          return (
            <button
              key={entry.level}
              type="button"
              className={`ev-bortle-step${active ? " is-selected" : ""}`}
              style={{
                backgroundColor: entry.color,
                color: entry.textColor,
              }}
              onClick={() => setSelectedLevel(entry.level)}
              aria-pressed={active}
              aria-label={`Bortle Class ${entry.level}: ${entry.name}`}
            >
              {entry.level}
            </button>
          );
        })}
      </div>

      <div className="ev-bortle-detail">
        <div className="ev-bortle-detail-head">
          <span className="ev-bortle-detail-title">
            Class {selected.level} · {selected.name}
          </span>
          <span className="ev-bortle-nelm">NELM {selected.nelm}</span>
        </div>
        <p className="ev-description">{selected.summary}</p>
        <div className="ev-target-query" style={{ marginTop: 8 }}>
          SQM: {selected.sqm} mag/arcsec²
        </div>
      </div>

      <div className="ev-bortle-list">
        {BORTLE_SCALE.map((entry) => {
          const active = entry.level === selectedLevel;
          return (
            <button
              key={entry.level}
              type="button"
              className={`ev-bortle-row${active ? " is-selected" : ""}`}
              onClick={() => setSelectedLevel(entry.level)}
            >
              <span
                className="ev-bortle-swatch"
                style={{ backgroundColor: entry.color }}
                aria-hidden="true"
              />
              <span className="ev-bortle-row-label">
                {entry.level}. {entry.name}
              </span>
              <span className="ev-bortle-row-mag">{entry.nelm}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
});

export default function ExternalAppViewer({
  src,
  title,
  description,
  projectUrl,
  projectName,
  tags,
  allowPermissions = "fullscreen",
  extraSandbox,
  preconnectOrigins,
  controlsGuide,
  quickTargets,
  bortleRef = false,
  supportsNightVision = false,
}: ExternalAppViewerProps) {
  // React 19 resource preconnect hint (deduplicated across renders & SSR)
  if (preconnectOrigins && preconnectOrigins.length > 0) {
    const seen = new Set<string>();
    for (const origin of preconnectOrigins) {
      if (origin && !seen.has(origin)) {
        seen.add(origin);
        preconnect(origin, { crossOrigin: "anonymous" });
      }
    }
  }

  const rootRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const storageKey = `ev-banner-dismissed:${src}`;
  const bannerDismissed = useSyncExternalStore(
    subscribeBannerDismissed,
    () => readBannerDismissed(storageKey),
    getServerFalse,
  );
  const canFullscreen = useSyncExternalStore(
    emptySubscribe,
    getFullscreenEnabledSnapshot,
    getServerFalse,
  );

  const [bannerExpanded, setBannerExpanded] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [loadState, setLoadState] = useState<"loading" | "loaded" | "error">(
    "loading",
  );
  const [timedOut, setTimedOut] = useState(false);
  const [dismissedTimeoutCard, setDismissedTimeoutCard] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [nightVision, setNightVision] = useState(false);
  const [redSkyVeil, setRedSkyVeil] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DrawerTab>("guide");
  const [targetQuery, setTargetQuery] = useState("");
  const [targetCategory, setTargetCategory] = useState<string>("All");
  const [copiedQueryKey, setCopiedQueryKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const deferredTargetQuery = useDeferredValue(targetQuery);

  const sandboxValue = useMemo(() => {
    const tokens = new Set(BASE_SANDBOX_TOKENS);
    if (extraSandbox) {
      for (const token of extraSandbox.split(/\s+/)) {
        if (token) tokens.add(token);
      }
    }
    return Array.from(tokens).join(" ");
  }, [extraSandbox]);

  const hasTargets = Boolean(quickTargets && quickTargets.length > 0);
  const hasControls = Boolean(controlsGuide && controlsGuide.length > 0);
  const hasGuideContent = Boolean(
    description || (tags && tags.length > 0) || hasControls || supportsNightVision,
  );

  const targetCategories = useMemo(() => {
    if (!quickTargets || quickTargets.length === 0) return [];
    const set = new Set<string>();
    for (const t of quickTargets) {
      if (t.category) set.add(t.category);
    }
    return set.size > 1 ? ["All", ...Array.from(set)] : [];
  }, [quickTargets]);

  const filteredTargets = useMemo(() => {
    if (!quickTargets) return [];
    const needle = deferredTargetQuery.trim().toLowerCase();
    return quickTargets.filter((item) => {
      if (targetCategory !== "All" && item.category !== targetCategory) {
        return false;
      }
      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.query.toLowerCase().includes(needle) ||
        (item.category?.toLowerCase().includes(needle) ?? false) ||
        (item.note?.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [quickTargets, deferredTargetQuery, targetCategory]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Timed fallback card if iframe has not finished loading after 12s
  useEffect(() => {
    if (loadState !== "loading") return;
    const timer = window.setTimeout(() => {
      setTimedOut(true);
    }, LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [iframeKey, loadState]);

  // Track wrapper fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      const fsEl =
        document.fullscreenElement ??
        (document as Document & { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement ??
        null;
      setIsFullscreen(Boolean(fsEl && fsEl === rootRef.current));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
    };
  }, []);

  // Close drawer on Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const handleReload = useCallback(() => {
    setLoadState("loading");
    setTimedOut(false);
    setDismissedTimeoutCard(false);
    setIframeKey((prev) => prev + 1);
    showToast(`Reloading ${title}…`);
  }, [showToast, title]);

  const handleToggleFullscreen = useCallback(async () => {
    const el = rootRef.current as
      | (HTMLDivElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        })
      | null;
    if (!el) return;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    try {
      const activeEl = doc.fullscreenElement ?? doc.webkitFullscreenElement;
      if (activeEl) {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else {
          doc.webkitExitFullscreen?.();
        }
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else {
        el.webkitRequestFullscreen?.();
      }
    } catch {
      showToast("Fullscreen unavailable in this browser.");
    }
  }, [showToast]);

  const handleCopyTarget = useCallback(
    async (target: QuickTargetItem) => {
      const ok = await copyText(target.query);
      if (ok) {
        const key = `${target.name}:${target.query}`;
        setCopiedQueryKey(key);
        showToast(`Copied "${target.query}" — paste in search`);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => {
          setCopiedQueryKey(null);
          copyTimerRef.current = null;
        }, 1800);
      } else {
        showToast("Could not access clipboard");
      }
    },
    [showToast],
  );

  const handleCopyAppUrl = useCallback(async () => {
    const ok = await copyText(src);
    showToast(ok ? "Copied app URL" : "Could not access clipboard");
  }, [showToast, src]);

  const handleOpenDrawer = useCallback(() => {
    if (!drawerOpen) {
      if (!hasGuideContent && hasTargets) {
        setActiveTab("targets");
      } else if (!hasGuideContent && !hasTargets && bortleRef) {
        setActiveTab("bortle");
      }
    }
    setDrawerOpen((prev) => !prev);
  }, [bortleRef, drawerOpen, hasGuideContent, hasTargets]);

  const showFallbackCard =
    loadState === "error" ||
    (loadState === "loading" && timedOut && !dismissedTimeoutCard);

  const effectiveTab: DrawerTab =
    activeTab === "targets" && !hasTargets
      ? "guide"
      : activeTab === "bortle" && !bortleRef
        ? "guide"
        : activeTab;

  return (
    <div
      ref={rootRef}
      className={`ev-root${nightVision ? " ev-night-vision" : ""}`}
    >
      {/* Attribution Banner (single-line collapsible on mobile) */}
      {!bannerDismissed && (
        <div className="ev-banner" role="region" aria-label="External application notice">
          <div className="ev-banner-row">
            <span className="ev-banner-icon" aria-hidden="true">
              <Link2 size={13} />
            </span>

            {/* Desktop full text */}
            <div className="ev-banner-text">
              <strong>{title}</strong> is an external app created by{" "}
              <a
                href={projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ev-banner-link"
              >
                {projectName}
              </a>
              . Embedded here for convenience; not affiliated with this site.
            </div>

            {/* Mobile single-line compact text */}
            <div className="ev-banner-compact-label">
              <strong>{title}</strong> · {projectName}
            </div>

            <div className="ev-banner-actions">
              <a
                href={projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ev-btn ev-btn-outline ev-banner-desktop-link"
              >
                <ExternalLink size={12} aria-hidden="true" />
                <span>Original Site</span>
              </a>

              <button
                type="button"
                className="ev-btn ev-btn-ghost ev-btn-icon ev-banner-expand-btn"
                onClick={() => setBannerExpanded((prev) => !prev)}
                aria-expanded={bannerExpanded}
                aria-label={
                  bannerExpanded
                    ? "Collapse attribution details"
                    : "Expand attribution details"
                }
              >
                {bannerExpanded ? (
                  <ChevronUp size={16} aria-hidden="true" />
                ) : (
                  <ChevronDown size={16} aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                className="ev-btn ev-btn-ghost ev-btn-icon"
                onClick={() => {
                  setBannerExpanded(false);
                  writeBannerDismissed(storageKey, true);
                }}
                aria-label="Dismiss external app banner"
                title="Dismiss banner"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>

          {bannerExpanded && (
            <div className="ev-banner-expanded">
              <div>
                <strong>{title}</strong> is an external application created by{" "}
                <a
                  href={projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ev-banner-link"
                >
                  {projectName}
                </a>
                . It is embedded here for convenience and is not affiliated with
                this website.
              </div>
              <div className="ev-banner-expanded-actions">
                <a
                  href={projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ev-btn ev-btn-outline"
                >
                  <ExternalLink size={13} aria-hidden="true" />
                  <span>Original Site</span>
                </a>
                <a
                  href={src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ev-btn ev-btn-ghost"
                >
                  Open App Directly
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Iframe Stage */}
      <div className="ev-stage">
        <iframe
          key={iframeKey}
          src={src}
          title={title}
          sandbox={sandboxValue}
          referrerPolicy="no-referrer"
          allow={allowPermissions}
          allowFullScreen
          className="ev-iframe"
          onLoad={() => {
            setLoadState("loaded");
            setTimedOut(false);
            setDismissedTimeoutCard(false);
          }}
          onError={() => {
            setLoadState("error");
          }}
        />

        {/* Optional dark-sky red-light veil */}
        {nightVision && redSkyVeil && (
          <div className="ev-red-veil" aria-hidden="true" />
        )}

        {/* Animated Loading Overlay */}
        <div
          className={`ev-loading${loadState !== "loading" ? " is-hidden" : ""}`}
          aria-hidden={loadState !== "loading"}
          aria-live="polite"
        >
          <div className="ev-orbit" aria-hidden="true">
            <span className="ev-orbit-ring" />
            <span className="ev-orbit-ring ev-orbit-ring-inner" />
            <span className="ev-orbit-core" />
          </div>
          <p className="ev-loading-title">Launching {title}</p>
          <p className="ev-loading-sub">
            Connecting to {projectName} and initializing the interactive sky
            viewport…
          </p>
        </div>

        {/* Timed / Error Fallback Card */}
        {showFallbackCard && (
          <div
            className="ev-fallback-backdrop"
            role="dialog"
            aria-modal="false"
            aria-label={`${title} loading help`}
          >
            <div className="ev-fallback-card">
              <div className="ev-fallback-icon" aria-hidden="true">
                {loadState === "error" ? (
                  <AlertTriangle size={22} />
                ) : (
                  <Clock size={22} />
                )}
              </div>
              <h2 className="ev-fallback-title">
                {loadState === "error"
                  ? `Unable to load ${title}`
                  : `${title} is taking longer than usual`}
              </h2>
              <p className="ev-fallback-desc">
                {loadState === "error"
                  ? "The external site could not be embedded right now. Try reloading or launch it directly in a new tab."
                  : "WebGL sky apps can take extra time on first visit, or privacy extensions may block embedded frames."}
              </p>
              <div className="ev-fallback-actions">
                <button
                  type="button"
                  className="ev-btn ev-btn-primary"
                  onClick={handleReload}
                >
                  <RotateCw size={14} aria-hidden="true" />
                  <span>Retry</span>
                </button>
                <a
                  href={src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ev-btn ev-btn-outline"
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  <span>Open in New Tab</span>
                </a>
                {loadState === "loading" && (
                  <button
                    type="button"
                    className="ev-btn ev-btn-ghost"
                    onClick={() => setDismissedTimeoutCard(true)}
                  >
                    Keep Waiting
                  </button>
                )}
              </div>
              <div className="ev-fallback-meta">
                Powered by{" "}
                <a
                  href={projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ev-banner-link"
                >
                  {projectName}
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Top-Right Compact HUD Strip (clear of native bottom-right controls) */}
        <div
          className="ev-hud"
          role="toolbar"
          aria-label={`${title} viewer controls`}
        >
          <button
            type="button"
            className={`ev-hud-btn${drawerOpen ? " is-active" : ""}`}
            onClick={handleOpenDrawer}
            aria-expanded={drawerOpen}
            aria-label="Open companion guide and targets"
            title="Companion Guide & Targets"
          >
            <BookOpen size={15} aria-hidden="true" />
            <span className="ev-hud-label">Guide</span>
          </button>

          {supportsNightVision && (
            <button
              type="button"
              className="ev-hud-btn ev-hud-btn-icon"
              onClick={() => {
                setNightVision((prev) => {
                  const next = !prev;
                  showToast(
                    next
                      ? "Red-light night vision enabled"
                      : "Night vision disabled",
                  );
                  return next;
                });
              }}
              aria-pressed={nightVision}
              aria-label={
                nightVision
                  ? "Disable red-light night vision"
                  : "Enable red-light night vision"
              }
              title={
                nightVision
                  ? "Disable Night Vision"
                  : "Red-Light Night Vision"
              }
            >
              {nightVision ? (
                <Eye size={15} aria-hidden="true" />
              ) : (
                <EyeOff size={15} aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            className="ev-hud-btn ev-hud-btn-icon"
            onClick={handleReload}
            aria-label={`Reload ${title}`}
            title="Reload app"
          >
            <RotateCw
              size={14}
              className={loadState === "loading" ? "ev-spin" : undefined}
              aria-hidden="true"
            />
          </button>

          {canFullscreen && (
            <button
              type="button"
              className="ev-hud-btn ev-hud-btn-icon"
              onClick={handleToggleFullscreen}
              aria-pressed={isFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? (
                <Minimize2 size={14} aria-hidden="true" />
              ) : (
                <Maximize2 size={14} aria-hidden="true" />
              )}
            </button>
          )}

          {bannerDismissed && (
            <>
              <span className="ev-hud-divider" aria-hidden="true" />
              <a
                href={projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ev-hud-btn ev-hud-btn-icon"
                aria-label={`Open ${projectName} website`}
                title={`External app by ${projectName}`}
              >
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            </>
          )}
        </div>

        {/* Non-blocking Toast */}
        {toast && (
          <div className="ev-toast" role="status" aria-live="polite">
            <Check size={13} aria-hidden="true" />
            <span>{toast}</span>
          </div>
        )}

        {/* Companion Guide & Targets Slide-Over Drawer */}
        {drawerOpen && (
          <>
            <div
              className="ev-drawer-scrim"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside
              className="ev-drawer"
              role="dialog"
              aria-modal="true"
              aria-label={`${title} companion guide`}
            >
              <div className="ev-drawer-header">
                <div>
                  <h2 className="ev-drawer-title">{title} Companion</h2>
                  <p className="ev-drawer-subtitle">By {projectName}</p>
                </div>
                <button
                  type="button"
                  className="ev-btn ev-btn-ghost ev-btn-icon"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close companion guide"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              {(hasGuideContent || hasTargets || bortleRef) && (
                <div className="ev-drawer-tabs" role="tablist">
                  {hasGuideContent && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={effectiveTab === "guide"}
                      className={`ev-tab${effectiveTab === "guide" ? " is-active" : ""}`}
                      onClick={() => setActiveTab("guide")}
                    >
                      <Keyboard size={13} aria-hidden="true" />
                      <span>Guide</span>
                    </button>
                  )}
                  {hasTargets && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={effectiveTab === "targets"}
                      className={`ev-tab${effectiveTab === "targets" ? " is-active" : ""}`}
                      onClick={() => setActiveTab("targets")}
                    >
                      <Compass size={13} aria-hidden="true" />
                      <span>Targets ({quickTargets?.length ?? 0})</span>
                    </button>
                  )}
                  {bortleRef && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={effectiveTab === "bortle"}
                      className={`ev-tab${effectiveTab === "bortle" ? " is-active" : ""}`}
                      onClick={() => setActiveTab("bortle")}
                    >
                      <Sparkles size={13} aria-hidden="true" />
                      <span>Bortle Scale</span>
                    </button>
                  )}
                </div>
              )}

              <div className="ev-drawer-body">
                {effectiveTab === "guide" && (
                  <>
                    {description && (
                      <section className="ev-section">
                        <h3 className="ev-section-title">About</h3>
                        <p className="ev-description">{description}</p>
                        {tags && tags.length > 0 && (
                          <div className="ev-tags">
                            {tags.map((tag) => (
                              <span key={tag} className="ev-tag">
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </section>
                    )}

                    {supportsNightVision && (
                      <section className="ev-section">
                        <h3 className="ev-section-title">Dark-Sky Viewing</h3>
                        <div className="ev-setting-row">
                          <div>
                            <div className="ev-setting-label">
                              Red-Light HUD Chrome
                            </div>
                            <div className="ev-setting-sub">
                              Preserves night adaptation during stargazing.
                            </div>
                          </div>
                          <button
                            type="button"
                            className={`ev-btn ${nightVision ? "ev-btn-primary" : "ev-btn-outline"}`}
                            aria-pressed={nightVision}
                            onClick={() => setNightVision((prev) => !prev)}
                          >
                            {nightVision ? "On" : "Off"}
                          </button>
                        </div>

                        {nightVision && (
                          <div className="ev-setting-row">
                            <div>
                              <div className="ev-setting-label">
                                Red Sky Filter Veil
                              </div>
                              <div className="ev-setting-sub">
                                Cuts blue & green channels over the viewport.
                              </div>
                            </div>
                            <button
                              type="button"
                              className={`ev-btn ${redSkyVeil ? "ev-btn-primary" : "ev-btn-outline"}`}
                              aria-pressed={redSkyVeil}
                              onClick={() => setRedSkyVeil((prev) => !prev)}
                            >
                              {redSkyVeil ? "On" : "Off"}
                            </button>
                          </div>
                        )}
                      </section>
                    )}

                    {hasControls && controlsGuide && (
                      <section className="ev-section">
                        <h3 className="ev-section-title">Controls & Hotkeys</h3>
                        <ControlsList items={controlsGuide} />
                      </section>
                    )}
                  </>
                )}

                {effectiveTab === "targets" && quickTargets && (
                  <section className="ev-section">
                    <p className="ev-description">
                      Copy any object below and paste it into the app&apos;s
                      built-in search bar to jump straight there.
                    </p>

                    <div className="ev-search-wrap">
                      <Search
                        size={14}
                        className="ev-search-icon"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={targetQuery}
                        onChange={(e) => setTargetQuery(e.target.value)}
                        placeholder="Filter targets…"
                        className="ev-search-input"
                        aria-label="Filter quick targets"
                      />
                    </div>

                    {targetCategories.length > 0 && (
                      <div className="ev-chip-row" role="group" aria-label="Target categories">
                        {targetCategories.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            className={`ev-chip${targetCategory === cat ? " is-active" : ""}`}
                            onClick={() => setTargetCategory(cat)}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    )}

                    {filteredTargets.length > 0 ? (
                      <div className="ev-target-list">
                        {filteredTargets.map((target) => {
                          const key = `${target.name}:${target.query}`;
                          return (
                            <TargetCard
                              key={key}
                              target={target}
                              copied={copiedQueryKey === key}
                              onCopy={handleCopyTarget}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <div className="ev-empty-state">
                        No targets match &ldquo;{targetQuery}&rdquo;.
                      </div>
                    )}
                  </section>
                )}

                {effectiveTab === "bortle" && bortleRef && (
                  <BortleScalePanel />
                )}
              </div>

              <div className="ev-drawer-footer">
                <a
                  href={projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ev-btn ev-btn-primary"
                >
                  <ExternalLink size={13} aria-hidden="true" />
                  <span>Original Site</span>
                </a>
                <button
                  type="button"
                  className="ev-btn ev-btn-ghost"
                  onClick={handleCopyAppUrl}
                >
                  <Copy size={13} aria-hidden="true" />
                  <span>Copy URL</span>
                </button>
                {bannerDismissed && (
                  <button
                    type="button"
                    className="ev-btn ev-btn-ghost"
                    onClick={() => writeBannerDismissed(storageKey, false)}
                  >
                    Show Banner
                  </button>
                )}
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
