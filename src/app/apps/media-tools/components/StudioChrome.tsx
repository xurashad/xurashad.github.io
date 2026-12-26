"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  Check,
  Clapperboard,
  Command,
  Film,
  FolderOpen,
  Keyboard,
  Layers,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeft,
  Plus,
  RotateCcw,
  Search,
  Send,
  Sliders,
  Sparkles,
  Star,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { formatFileSize } from "../lib/mediaUtils";
import {
  applyLayoutPresetPatch,
  STUDIO_ACCENT_PRESETS,
  type MonitorBackdropMode,
  type MonitorGuideMode,
  type StudioDensity,
  type StudioLayoutPreset,
  type StudioPreferences,
} from "../lib/studioPreferences";
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  detectMediaKind,
  getToolById,
  TOOL_REGISTRY,
  type ActiveToolId,
  type ToolDefinition,
  type ToolId,
} from "../lib/types";

const emptySubscribe = () => () => {};
const getMountedSnapshot = () => true;
const getServerFalse = () => false;
const getFullscreenCapable = () =>
  typeof document !== "undefined" && Boolean(document.fullscreenEnabled);

/* ─── 1. Full-Viewport Edge-to-Edge Studio Top Command Bar ───────────────── */

interface StudioTopBarProps {
  mode: ToolId;
  activeTool?: ToolDefinition;
  isFav: boolean;
  showToolRail: boolean;
  onToggleToolRail: () => void;
  onOpenMobileTools?: () => void;
  onBackToHub: () => void;
  onToggleFav: () => void;
  onOpenPalette: () => void;
  onOpenCustomize: () => void;
  onOpenShortcuts: () => void;
  sessionMediaCount?: number;
  onOpenSessionMedia?: () => void;
  savedProjectsCount?: number;
  onOpenProjects?: () => void;
}

export function StudioTopBar({
  mode,
  activeTool,
  isFav,
  showToolRail,
  onToggleToolRail,
  onOpenMobileTools,
  onBackToHub,
  onToggleFav,
  onOpenPalette,
  onOpenCustomize,
  onOpenShortcuts,
  sessionMediaCount = 0,
  onOpenSessionMedia,
  savedProjectsCount = 0,
  onOpenProjects,
}: StudioTopBarProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, getMountedSnapshot, getServerFalse);
  const canFullscreen = useSyncExternalStore(
    emptySubscribe,
    getFullscreenCapable,
    getServerFalse
  );
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      } else {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      }
    } catch {
      // ignore
    }
  };

  const isDark = resolvedTheme !== "light";
  const activeMeta = activeTool ? CATEGORY_META[activeTool.category] : null;

  return (
    <header className="sticky top-0 z-40 h-12 w-full px-3 sm:px-4 bg-background/85 backdrop-blur-xl border-b border-foreground/10 dark:border-white/10 flex items-center justify-between gap-2 select-none">
      {/* Left: Site Return + MediaForge Studio + Active Tool Breadcrumb */}
      <div className="flex items-center gap-2 min-w-0">
        <Link
          href="/apps"
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] text-foreground/70 hover:text-quantum hover:border-quantum/40 transition-colors shrink-0"
          title="Back to Apps Directory"
        >
          <ArrowLeft size={12} />
          <span className="hidden sm:inline">Apps</span>
        </Link>

        <button
          type="button"
          onClick={onBackToHub}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-serif font-bold hover:bg-foreground/[0.05] transition-colors cursor-pointer shrink-0"
          title="MediaForge All-Tools Hub"
        >
          <Clapperboard size={15} className="text-quantum" />
          <span>
            MediaForge <span className="text-quantum hidden sm:inline">Studio</span>
          </span>
        </button>

        {mode !== "select" && activeTool && activeMeta && (
          <div className="hidden md:flex items-center gap-1.5 text-xs font-mono min-w-0">
            <span className="text-foreground/25">/</span>
            <button
              type="button"
              onClick={onBackToHub}
              className={`hover:underline cursor-pointer shrink-0 ${activeMeta.iconText}`}
            >
              {activeMeta.shortLabel}
            </button>
            <span className="text-foreground/25">/</span>
            <span className="text-foreground/90 font-semibold truncate max-w-[220px]">
              {activeTool.title}
            </span>
            <button
              type="button"
              onClick={onToggleFav}
              className={`p-1 rounded-md cursor-pointer ${
                isFav ? "text-amber-400" : "text-foreground/35 hover:text-amber-400"
              }`}
              title={isFav ? "Unpin tool" : "Pin tool to favorites"}
            >
              <Star size={12} fill={isFav ? "currentColor" : "none"} />
            </button>
          </div>
        )}
      </div>

      {/* Center: Command Palette Search Trigger */}
      <button
        type="button"
        onClick={onOpenPalette}
        className="hidden sm:flex items-center justify-between gap-3 px-3 py-1.5 rounded-xl border border-foreground/12 dark:border-white/12 bg-foreground/[0.03] hover:border-quantum/45 text-xs text-foreground/55 hover:text-foreground transition-all cursor-pointer w-64 lg:w-80 shrink-0"
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Search size={13} className="text-quantum shrink-0" />
          <span className="truncate">Jump to any of {TOOL_REGISTRY.length} tools…</span>
        </span>
        <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-foreground/10 text-foreground/70 shrink-0">
          Ctrl+K
        </kbd>
      </button>

      {/* Right: Studio Rail, Customize, Shortcuts, Theme, Fullscreen */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenPalette}
          className="sm:hidden p-1.5 rounded-lg border border-foreground/12 text-foreground/75 hover:text-quantum cursor-pointer"
          aria-label="Search tools"
        >
          <Search size={14} />
        </button>

        {mode !== "select" && (
          <>
            <button
              type="button"
              onClick={onToggleToolRail}
              className={`hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer ${
                showToolRail
                  ? "border-quantum/45 bg-quantum/15 text-quantum"
                  : "border-foreground/12 text-foreground/70 hover:text-quantum"
              }`}
              title="Toggle Quick Tool Sidebar"
            >
              <PanelLeft size={13} />
              <span>Tools</span>
            </button>
            <button
              type="button"
              onClick={onOpenMobileTools ?? onToggleToolRail}
              className="lg:hidden inline-flex items-center justify-center gap-1 px-2.5 min-h-[36px] rounded-lg text-[11px] font-mono border border-quantum/40 bg-quantum/10 text-quantum hover:bg-quantum/20 transition-colors cursor-pointer"
              title="Browse All Tools"
              aria-label="Open tool drawer"
            >
              <PanelLeft size={14} />
              <span className="hidden sm:inline">Tools</span>
            </button>
          </>
        )}

        {onOpenSessionMedia && (
          <button
            type="button"
            onClick={onOpenSessionMedia}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] text-foreground/80 hover:border-quantum/45 hover:text-quantum transition-colors cursor-pointer"
            title="View & send kept session media across tools"
          >
            <Layers size={12} className="text-quantum" />
            <span className="hidden md:inline">Media</span>
            <span className="px-1 rounded bg-quantum/15 text-quantum font-semibold">
              {sessionMediaCount}
            </span>
          </button>
        )}

        {onOpenProjects && (
          <button
            type="button"
            onClick={onOpenProjects}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] text-foreground/80 hover:border-quantum/45 hover:text-quantum transition-colors cursor-pointer"
            title="Open Saved CapCut Studio Projects"
          >
            <FolderOpen size={12} className="text-amber-400" />
            <span className="hidden lg:inline">Projects</span>
            {savedProjectsCount > 0 && (
              <span className="px-1 rounded bg-amber-500/20 text-amber-400 font-semibold">
                {savedProjectsCount}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenCustomize}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono border border-foreground/12 dark:border-white/12 bg-foreground/[0.04] text-foreground/80 hover:border-quantum/45 hover:text-quantum transition-colors cursor-pointer"
          title="Customize studio theme, layout, guides & defaults"
        >
          <Sliders size={12} />
          <span className="hidden sm:inline">Customize</span>
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          className="p-1.5 rounded-lg border border-foreground/12 text-foreground/70 hover:text-quantum hover:border-quantum/45 transition-colors cursor-pointer"
          title="Keyboard Shortcuts (?)"
          aria-label="Keyboard Shortcuts"
        >
          <Keyboard size={14} />
        </button>

        {mounted && (
          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className="p-1.5 rounded-lg border border-foreground/12 text-foreground/70 hover:text-quantum hover:border-quantum/45 transition-colors cursor-pointer"
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label="Toggle theme"
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        )}

        {canFullscreen && (
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg border border-foreground/12 text-foreground/70 hover:text-quantum hover:border-quantum/45 transition-colors cursor-pointer"
            title={isFullscreen ? "Exit Fullscreen" : "Enter Browser Fullscreen"}
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        )}
      </div>
    </header>
  );
}

/* ─── 2. Quick Command Palette (Ctrl+K) ──────────────────────────────────── */

interface PaletteItem {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  onRun: () => void;
}

export function StudioCommandPalette({
  open,
  onClose,
  onSelectTool,
  onOpenCustomize,
  onLaunchCapCutAspect,
}: {
  open: boolean;
  onClose: () => void;
  onSelectTool: (id: ToolId) => void;
  onOpenCustomize: () => void;
  onLaunchCapCutAspect: (aspect: "16:9" | "9:16" | "1:1" | "4:5") => void;
}) {
  const [query, setQuery] = useState("");
  const [cursorIdx, setCursorIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      setQuery("");
      setCursorIdx(0);
      inputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(t);
  }, [open]);

  const results = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const quickActions: PaletteItem[] = [
      {
        id: "act-capcut-16-9",
        title: "New CapCut Studio Project (16:9 YouTube)",
        subtitle: "Multi-track V1/O1/T1/A1 NLE workspace",
        badge: "Workflow",
        onRun: () => onLaunchCapCutAspect("16:9"),
      },
      {
        id: "act-capcut-9-16",
        title: "New Reels / TikTok Vertical Video (9:16)",
        subtitle: "Auto-framed vertical CapCut timeline",
        badge: "Workflow",
        onRun: () => onLaunchCapCutAspect("9:16"),
      },
      {
        id: "act-customize",
        title: "Customize Studio Theme, Layout & Safe Guides",
        subtitle: "Accent colors, workspace presets, monitor backdrops",
        badge: "Settings",
        onRun: onOpenCustomize,
      },
      {
        id: "act-hub",
        title: "Go to All-Tools Hub",
        subtitle: `Browse all ${TOOL_REGISTRY.length} tools`,
        badge: "Nav",
        onRun: () => onSelectTool("select"),
      },
    ];

    const toolItems: PaletteItem[] = TOOL_REGISTRY.map((t) => ({
      id: t.id,
      title: t.title,
      subtitle: `${CATEGORY_META[t.category].label} — ${t.description}`,
      badge: t.badge,
      onRun: () => onSelectTool(t.id),
    }));

    const combined = [...quickActions, ...toolItems];
    if (!q) return combined.slice(0, 14);
    return combined
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [query, onLaunchCapCutAspect, onOpenCustomize, onSelectTool]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-start justify-center pt-[12dvh] px-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl glass border border-quantum/35 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-foreground/10">
          <Command size={16} className="text-quantum shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursorIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                onClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setCursorIdx((i) => Math.min(Math.max(0, results.length - 1), i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setCursorIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && results[cursorIdx]) {
                e.preventDefault();
                results[cursorIdx].onRun();
                onClose();
              }
            }}
            placeholder="Type a tool name, effect, format, or workflow action…"
            className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-foreground/40"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-foreground/45 hover:text-foreground cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <p className="py-8 text-center text-xs text-foreground/50">
              No matching tools or studio actions.
            </p>
          ) : (
            results.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.onRun();
                  onClose();
                }}
                className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  idx === cursorIdx
                    ? "bg-quantum/18 text-quantum"
                    : "hover:bg-foreground/[0.06] text-foreground/85"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.title}</div>
                  <div className="text-[11px] text-foreground/50 truncate">{item.subtitle}</div>
                </div>
                {item.badge && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-quantum/12 text-quantum border border-quantum/30 shrink-0">
                    {item.badge}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── 3. Slide-Over Studio Customization Drawer ──────────────────────────── */

export function StudioCustomizeDrawer({
  open,
  prefs,
  onChange,
  onReset,
  onClose,
}: {
  open: boolean;
  prefs: StudioPreferences;
  onChange: (patch: Partial<StudioPreferences>) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex justify-end" onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm h-full bg-background/95 backdrop-blur-xl border-l border-foreground/15 dark:border-white/12 p-5 overflow-y-auto space-y-5 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-foreground/10 pb-3">
          <div className="flex items-center gap-2">
            <Sliders size={15} className="text-quantum" />
            <h2 className="text-sm font-serif font-bold">Customize Studio</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-foreground/55 hover:text-foreground cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Studio Accent Color */}
        <section className="space-y-2">
          <div className="text-[10px] font-mono uppercase tracking-widest text-foreground/55">
            Studio Accent Color
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {STUDIO_ACCENT_PRESETS.map((preset) => {
              const active = prefs.accentId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChange({ accentId: preset.id })}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs cursor-pointer transition-all ${
                    active
                      ? "border-quantum bg-quantum/15 font-semibold"
                      : "border-foreground/12 hover:border-foreground/30"
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/30 inline-flex items-center justify-center"
                    style={{ backgroundColor: preset.hex }}
                  >
                    {active && <Check size={9} className="text-black" />}
                  </span>
                  <span>{preset.label.split(" ")[1]}</span>
                </button>
              );
            })}
            <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-foreground/12 text-xs cursor-pointer">
              <input
                type="color"
                value={prefs.customAccentHex}
                onChange={(e) =>
                  onChange({ accentId: "custom", customAccentHex: e.target.value })
                }
                className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
              />
              <span>Custom</span>
            </label>
          </div>
        </section>

        {/* Workspace Layout Presets */}
        <section className="space-y-2">
          <div className="text-[10px] font-mono uppercase tracking-widest text-foreground/55">
            CapCut Workspace Layout
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: "balanced", label: "Balanced 3-Pane" },
                { id: "focus-monitor", label: "Focus Monitor" },
                { id: "cinema-timeline", label: "Wide Timeline" },
                { id: "theater", label: "Theater Preview" },
              ] as Array<{ id: StudioLayoutPreset; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange(applyLayoutPresetPatch(opt.id))}
                className={`px-2.5 py-2 rounded-xl border text-xs text-left cursor-pointer ${
                  prefs.layoutPreset === opt.id
                    ? "border-quantum bg-quantum/15 text-quantum font-semibold"
                    : "border-foreground/12 text-foreground/75 hover:border-quantum/35"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="space-y-1.5 pt-1 text-xs">
            <label className="flex items-center justify-between cursor-pointer">
              <span>Show Media Library Dock</span>
              <input
                type="checkbox"
                checked={prefs.showLibraryPanel}
                onChange={(e) => onChange({ showLibraryPanel: e.target.checked })}
                className="accent-quantum w-4 h-4 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Show Right Inspector</span>
              <input
                type="checkbox"
                checked={prefs.showInspectorPanel}
                onChange={(e) => onChange({ showInspectorPanel: e.target.checked })}
                className="accent-quantum w-4 h-4 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Show Left Tool Rail</span>
              <input
                type="checkbox"
                checked={prefs.showToolRail}
                onChange={(e) => onChange({ showToolRail: e.target.checked })}
                className="accent-quantum w-4 h-4 cursor-pointer"
              />
            </label>
          </div>
          <div className="space-y-2 pt-2 border-t border-foreground/10">
            <label className="block space-y-1 text-xs">
              <div className="flex justify-between font-mono text-[10px] text-foreground/60">
                <span>LIBRARY DOCK WIDTH</span>
                <span className="text-quantum">{prefs.libraryWidthPct}%</span>
              </div>
              <input
                type="range"
                min={14}
                max={42}
                value={prefs.libraryWidthPct}
                onChange={(e) => onChange({ libraryWidthPct: Number(e.target.value) })}
                className="w-full accent-quantum cursor-pointer"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <div className="flex justify-between font-mono text-[10px] text-foreground/60">
                <span>INSPECTOR DOCK WIDTH</span>
                <span className="text-quantum">{prefs.inspectorWidthPct}%</span>
              </div>
              <input
                type="range"
                min={16}
                max={46}
                value={prefs.inspectorWidthPct}
                onChange={(e) => onChange({ inspectorWidthPct: Number(e.target.value) })}
                className="w-full accent-quantum cursor-pointer"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <div className="flex justify-between font-mono text-[10px] text-foreground/60">
                <span>TIMELINE HEIGHT</span>
                <span className="text-quantum">{prefs.timelineHeightPx}px</span>
              </div>
              <input
                type="range"
                min={180}
                max={460}
                step={4}
                value={prefs.timelineHeightPx}
                onChange={(e) => onChange({ timelineHeightPx: Number(e.target.value) })}
                className="w-full accent-quantum cursor-pointer"
              />
            </label>
          </div>
        </section>

        {/* Monitor Guides & Stage Backdrop */}
        <section className="space-y-2">
          <div className="text-[10px] font-mono uppercase tracking-widest text-foreground/55">
            Monitor Guides &amp; Stage
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-xs">
              <span className="text-[10px] font-mono text-foreground/50">OVERLAY GUIDE</span>
              <select
                value={prefs.monitorGuide}
                onChange={(e) => onChange({ monitorGuide: e.target.value as MonitorGuideMode })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-foreground/15 bg-background text-xs cursor-pointer"
              >
                <option value="none">Off</option>
                <option value="thirds">Rule of Thirds</option>
                <option value="safe-9-16">Reels / TikTok Safe</option>
                <option value="crosshair">Center Crosshair</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-[10px] font-mono text-foreground/50">STAGE BACKDROP</span>
              <select
                value={prefs.monitorBackdrop}
                onChange={(e) =>
                  onChange({ monitorBackdrop: e.target.value as MonitorBackdropMode })
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-foreground/15 bg-background text-xs cursor-pointer"
              >
                <option value="black">Pure Black</option>
                <option value="checker">Alpha Checker</option>
                <option value="slate">Dark Slate</option>
                <option value="grid">Drafting Grid</option>
              </select>
            </label>
          </div>
        </section>

        {/* Density & Defaults */}
        <section className="space-y-2">
          <div className="text-[10px] font-mono uppercase tracking-widest text-foreground/55">
            UI Density &amp; Project Defaults
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(["compact", "comfortable", "spacious"] as StudioDensity[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChange({ density: d })}
                className={`py-1.5 rounded-lg border text-xs capitalize cursor-pointer ${
                  prefs.density === d
                    ? "border-quantum bg-quantum/15 text-quantum font-semibold"
                    : "border-foreground/12 text-foreground/65"
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-1 text-xs">
            <label className="space-y-1">
              <span className="text-[9px] font-mono text-foreground/50">ASPECT</span>
              <select
                value={prefs.defaultAspect}
                onChange={(e) =>
                  onChange({ defaultAspect: e.target.value as StudioPreferences["defaultAspect"] })
                }
                className="w-full px-2 py-1 rounded-lg border border-foreground/15 bg-background text-xs"
              >
                <option value="16:9">16:9</option>
                <option value="9:16">9:16</option>
                <option value="1:1">1:1</option>
                <option value="4:5">4:5</option>
                <option value="21:9">21:9</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[9px] font-mono text-foreground/50">FPS</span>
              <select
                value={String(prefs.defaultFps)}
                onChange={(e) => onChange({ defaultFps: Number(e.target.value) as 24 | 30 | 60 })}
                className="w-full px-2 py-1 rounded-lg border border-foreground/15 bg-background text-xs"
              >
                <option value="24">24 fps</option>
                <option value="30">30 fps</option>
                <option value="60">60 fps</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[9px] font-mono text-foreground/50">EXPORT</span>
              <select
                value={prefs.defaultExportFmt}
                onChange={(e) =>
                  onChange({ defaultExportFmt: e.target.value as "fast" | "mp4" })
                }
                className="w-full px-2 py-1 rounded-lg border border-foreground/15 bg-background text-xs"
              >
                <option value="fast">Fast</option>
                <option value="mp4">MP4</option>
              </select>
            </label>
          </div>

          <div className="space-y-1.5 pt-2 text-xs">
            <label className="flex items-center justify-between cursor-pointer">
              <span>Loop Timeline Playback</span>
              <input
                type="checkbox"
                checked={prefs.loopPlayback}
                onChange={(e) => onChange({ loopPlayback: e.target.checked })}
                className="accent-quantum w-4 h-4 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Auto-Save Projects to IndexedDB</span>
              <input
                type="checkbox"
                checked={prefs.autoSaveEnabled}
                onChange={(e) => onChange({ autoSaveEnabled: e.target.checked })}
                className="accent-quantum w-4 h-4 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Show Audio Waveform Peaks</span>
              <input
                type="checkbox"
                checked={prefs.showWaveforms}
                onChange={(e) => onChange({ showWaveforms: e.target.checked })}
                className="accent-quantum w-4 h-4 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Magnetic Half-Second &amp; Playhead Snap</span>
              <input
                type="checkbox"
                checked={prefs.snapToGrid}
                onChange={(e) => onChange({ snapToGrid: e.target.checked })}
                className="accent-quantum w-4 h-4 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span>Default Canvas Backdrop Color</span>
              <input
                type="color"
                value={prefs.defaultBgColor}
                onChange={(e) => onChange({ defaultBgColor: e.target.value })}
                className="w-7 h-7 rounded border border-foreground/15 bg-transparent cursor-pointer"
              />
            </label>
          </div>
        </section>

        <div className="pt-3 border-t border-foreground/10 flex gap-2">
          <button
            type="button"
            onClick={() => {
              onReset();
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-foreground/15 text-xs font-mono text-foreground/75 hover:border-crimson/50 hover:text-crimson cursor-pointer"
          >
            <RotateCcw size={12} /> Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-quantum text-black text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
}

/* ─── 4. Keyboard Shortcuts Cheat-Sheet Modal (?) ────────────────────────── */

export function StudioShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  const groups: Array<{ title: string; items: Array<[string, string]> }> = [
    {
      title: "Playback & Shuttle",
      items: [
        ["Space", "Play / Pause"],
        ["J / K / L", "Step Back / Pause / Fast Play Cycle (1×→1.5×→2×)"],
        ["← / →", "Step 1 Frame (1/30s)"],
        ["Shift + ← / →", "Jump ±1 Second"],
        ["Home / End", "Jump to Start / End"],
        ["M / B", "Toggle Mute / Bypass Color & FX Preview"],
      ],
    },
    {
      title: "Timeline Editing",
      items: [
        ["S / F", "Split Clip at Playhead / Insert Freeze Frame"],
        ["Ctrl+D", "Duplicate Selected Clip"],
        ["Delete", "Remove Selected Clip, Overlay, Title or Audio"],
        ["Ctrl+Z / Ctrl+Y", "Undo / Redo Edit"],
        ["[ / ]", "Zoom Timeline Out / In"],
      ],
    },
    {
      title: "Global Navigation",
      items: [
        ["Ctrl+K", "Open Command Palette"],
        ["/", "Focus Tool Search in Hub"],
        ["?", "Toggle Keyboard Shortcuts"],
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl glass border border-quantum/35 p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-foreground/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Keyboard size={16} className="text-quantum" />
            <h2 className="text-sm font-serif font-bold">Studio Keyboard Shortcuts</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-foreground/55 hover:text-foreground cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {groups.map((grp) => (
            <div key={grp.title} className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-quantum">
                {grp.title}
              </div>
              <div className="space-y-1.5">
                {grp.items.map(([key, desc]) => (
                  <div key={key} className="flex flex-col gap-0.5 text-[11px]">
                    <kbd className="w-fit font-mono px-1.5 py-0.5 rounded bg-foreground/10 border border-foreground/15 text-foreground/90">
                      {key}
                    </kbd>
                    <span className="text-foreground/60">{desc}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── 5. Collapsible Quick-Switch Left Tool Rail ─────────────────────────── */

export function StudioToolRail({
  activeId,
  favorites,
  recentIds,
  onSelectTool,
  onBackToHub,
}: {
  activeId: ActiveToolId;
  favorites: ActiveToolId[];
  recentIds: ActiveToolId[];
  onSelectTool: (id: ActiveToolId) => void;
  onBackToHub: () => void;
}) {
  const [filter, setFilter] = useState("");
  const q = filter.trim().toLowerCase();

  return (
    <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-foreground/10 dark:border-white/10 bg-background/55 backdrop-blur-md p-3 gap-3 max-h-[calc(100dvh-3rem)] overflow-y-auto">
      <button
        type="button"
        onClick={onBackToHub}
        className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-foreground/12 hover:border-quantum/45 text-xs font-mono text-foreground/80 hover:text-quantum cursor-pointer"
      >
        <LayoutGrid size={12} /> All {TOOL_REGISTRY.length} Tools
      </button>

      <div className="relative">
        <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground/40" />
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter tools…"
          className="w-full pl-7 pr-2 py-1.5 rounded-lg border border-foreground/12 bg-foreground/[0.03] text-xs outline-none focus:border-quantum/50"
        />
      </div>

      {!q && (
        <div className="space-y-1">
          <div className="text-[9px] font-mono uppercase tracking-widest text-foreground/45 px-1">
            Flagship Studios
          </div>
          {(["video-editor", "merge-videos", "image-editor-layers", "audio-equalizer"] as ActiveToolId[]).map(
            (id) => {
              const def = getToolById(id);
              if (!def) return null;
              return (
                <button
                  key={`rail-flag-${id}`}
                  type="button"
                  onClick={() => onSelectTool(id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer ${
                    activeId === id
                      ? "bg-quantum/18 text-quantum font-semibold"
                      : "text-foreground/75 hover:bg-foreground/[0.05]"
                  }`}
                >
                  {id === "video-editor" ? <Film size={12} /> : <Sparkles size={12} />}
                  <span className="truncate">{def.shortTitle}</span>
                </button>
              );
            }
          )}
        </div>
      )}

      {!q && favorites.length > 0 && (
        <div className="space-y-1">
          <div className="text-[9px] font-mono uppercase tracking-widest text-amber-400 px-1">
            Pinned ({favorites.length})
          </div>
          {favorites.map((id) => {
            const def = getToolById(id);
            if (!def) return null;
            return (
              <button
                key={`rail-fav-${id}`}
                type="button"
                onClick={() => onSelectTool(id)}
                className={`w-full text-left px-2.5 py-1 rounded-lg text-xs truncate cursor-pointer ${
                  activeId === id
                    ? "bg-quantum/18 text-quantum font-semibold"
                    : "text-foreground/70 hover:bg-foreground/[0.05]"
                }`}
              >
                ★ {def.shortTitle}
              </button>
            );
          })}
        </div>
      )}

      {!q && recentIds.length > 0 && (
        <div className="space-y-1">
          <div className="text-[9px] font-mono uppercase tracking-widest text-foreground/45 px-1">
            Recent
          </div>
          {recentIds.slice(0, 4).map((id) => {
            const def = getToolById(id);
            if (!def) return null;
            return (
              <button
                key={`rail-rec-${id}`}
                type="button"
                onClick={() => onSelectTool(id)}
                className={`w-full text-left px-2.5 py-1 rounded-lg text-xs truncate cursor-pointer ${
                  activeId === id
                    ? "bg-quantum/18 text-quantum font-semibold"
                    : "text-foreground/65 hover:bg-foreground/[0.05]"
                }`}
              >
                {def.shortTitle}
              </button>
            );
          })}
        </div>
      )}

      <div className="space-y-2.5 pt-1 border-t border-foreground/10">
        {CATEGORY_ORDER.map((catId) => {
          const items = TOOL_REGISTRY.filter(
            (t) =>
              t.category === catId &&
              (!q ||
                t.title.toLowerCase().includes(q) ||
                t.keywords.some((k) => k.toLowerCase().includes(q)))
          );
          if (items.length === 0) return null;
          return (
            <div key={catId} className="space-y-0.5">
              <div className="text-[9px] font-mono uppercase tracking-widest text-foreground/45 px-1">
                {CATEGORY_META[catId].shortLabel} ({items.length})
              </div>
              {items.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTool(t.id)}
                  className={`w-full text-left px-2 py-1 rounded-lg text-[11px] truncate cursor-pointer ${
                    activeId === t.id
                      ? "bg-quantum/18 text-quantum font-semibold"
                      : "text-foreground/70 hover:bg-foreground/[0.05]"
                  }`}
                >
                  {t.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </aside>
  );
}

/* ─── 5b. Responsive Mobile Slide-Over Tool Drawer (<lg) ─────────────────── */

export function StudioMobileToolDrawer({
  open,
  activeId,
  favorites,
  recentIds,
  onSelectTool,
  onBackToHub,
  onClose,
}: {
  open: boolean;
  activeId: ActiveToolId;
  favorites: ActiveToolId[];
  recentIds: ActiveToolId[];
  onSelectTool: (id: ActiveToolId) => void;
  onBackToHub: () => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState("");
  const q = filter.trim().toLowerCase();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 lg:hidden bg-black/60 backdrop-blur-xs flex"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-[86vw] max-w-xs h-dvh bg-background/97 dark:bg-[#080d1e]/98 backdrop-blur-xl border-r border-foreground/15 dark:border-white/12 p-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col gap-3 overflow-y-auto overscroll-contain shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-foreground/10">
          <div className="flex items-center gap-2 text-sm font-serif font-bold">
            <Clapperboard size={15} className="text-quantum" />
            <span>Tools</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tool drawer"
            className="w-10 h-10 rounded-xl border border-foreground/12 flex items-center justify-center text-foreground/70 hover:text-foreground cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onBackToHub();
            onClose();
          }}
          className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl border border-foreground/15 hover:border-quantum/45 text-xs font-mono text-foreground/85 hover:text-quantum cursor-pointer"
        >
          <LayoutGrid size={13} /> All {TOOL_REGISTRY.length} Tools
        </button>

        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter tools…"
            className="w-full min-h-[40px] pl-8 pr-8 rounded-xl border border-foreground/15 bg-foreground/[0.03] text-xs outline-none focus:border-quantum/50"
          />
          {filter && (
            <button
              type="button"
              onClick={() => setFilter("")}
              aria-label="Clear filter"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-foreground/45 hover:text-foreground cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {!q && (
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-widest text-foreground/45 px-1">
              Flagship Studios
            </div>
            {(["video-editor", "merge-videos", "image-editor-layers", "audio-equalizer"] as ActiveToolId[]).map(
              (id) => {
                const def = getToolById(id);
                if (!def) return null;
                return (
                  <button
                    key={`mrail-flag-${id}`}
                    type="button"
                    onClick={() => {
                      onSelectTool(id);
                      onClose();
                    }}
                    className={`w-full min-h-[40px] text-left px-3 py-2 rounded-xl text-xs flex items-center gap-2 cursor-pointer ${
                      activeId === id
                        ? "bg-quantum/18 text-quantum font-semibold"
                        : "text-foreground/80 hover:bg-foreground/[0.05]"
                    }`}
                  >
                    {id === "video-editor" ? <Film size={13} /> : <Sparkles size={13} />}
                    <span className="truncate">{def.shortTitle}</span>
                  </button>
                );
              }
            )}
          </div>
        )}

        {!q && favorites.length > 0 && (
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-widest text-amber-400 px-1">
              Pinned ({favorites.length})
            </div>
            {favorites.map((id) => {
              const def = getToolById(id);
              if (!def) return null;
              return (
                <button
                  key={`mrail-fav-${id}`}
                  type="button"
                  onClick={() => {
                    onSelectTool(id);
                    onClose();
                  }}
                  className={`w-full min-h-[40px] text-left px-3 py-1.5 rounded-xl text-xs truncate cursor-pointer ${
                    activeId === id
                      ? "bg-quantum/18 text-quantum font-semibold"
                      : "text-foreground/75 hover:bg-foreground/[0.05]"
                  }`}
                >
                  ★ {def.shortTitle}
                </button>
              );
            })}
          </div>
        )}

        {!q && recentIds.length > 0 && (
          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-widest text-foreground/45 px-1">
              Recent
            </div>
            {recentIds.slice(0, 4).map((id) => {
              const def = getToolById(id);
              if (!def) return null;
              return (
                <button
                  key={`mrail-rec-${id}`}
                  type="button"
                  onClick={() => {
                    onSelectTool(id);
                    onClose();
                  }}
                  className={`w-full min-h-[40px] text-left px-3 py-1.5 rounded-xl text-xs truncate cursor-pointer ${
                    activeId === id
                      ? "bg-quantum/18 text-quantum font-semibold"
                      : "text-foreground/70 hover:bg-foreground/[0.05]"
                  }`}
                >
                  {def.shortTitle}
                </button>
              );
            })}
          </div>
        )}

        <div className="space-y-3 pt-2 border-t border-foreground/10">
          {CATEGORY_ORDER.map((catId) => {
            const items = TOOL_REGISTRY.filter(
              (t) =>
                t.category === catId &&
                (!q ||
                  t.title.toLowerCase().includes(q) ||
                  t.keywords.some((k) => k.toLowerCase().includes(q)))
            );
            if (items.length === 0) return null;
            return (
              <div key={`mcat-${catId}`} className="space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-widest text-foreground/45 px-1">
                  {CATEGORY_META[catId].shortLabel} ({items.length})
                </div>
                {items.map((t) => (
                  <button
                    key={`mtool-${t.id}`}
                    type="button"
                    onClick={() => {
                      onSelectTool(t.id);
                      onClose();
                    }}
                    className={`w-full min-h-[40px] text-left px-3 py-1.5 rounded-xl text-xs truncate cursor-pointer ${
                      activeId === t.id
                        ? "bg-quantum/18 text-quantum font-semibold"
                        : "text-foreground/75 hover:bg-foreground/[0.05]"
                    }`}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
}

/* ─── 6. Shared Persistent Session Media Drawer ───────────────────────────── */

export function StudioSessionMediaDrawer({
  open,
  files,
  activeMode,
  onClose,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onSendFileToTool,
}: {
  open: boolean;
  files: File[];
  activeMode: ToolId;
  onClose: () => void;
  onAddFiles: (fs: File[]) => void;
  onRemoveFile: (idx: number) => void;
  onClearAll: () => void;
  onSendFileToTool: (targetTool: ActiveToolId, file: File) => void;
}) {
  if (!open) return null;
  const activeTarget: ActiveToolId =
    activeMode === "select" ? "video-editor" : activeMode;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-background/95 dark:bg-[#080d1e]/95 border-l border-foreground/12 dark:border-white/12 p-4 sm:p-5 flex flex-col gap-4 overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-foreground/10 pb-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Layers size={15} className="text-quantum" />
            Session Media Shelf ({files.length})
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-foreground/15 text-foreground/65 hover:text-foreground cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        <p className="text-xs text-foreground/60 leading-relaxed">
          Media loaded in any studio stays preserved here until you explicitly delete it. Switch
          freely between tools without losing active clips, images, or audio.
        </p>

        <div className="flex items-center gap-2">
          <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-quantum/15 border border-quantum/35 text-quantum text-xs font-semibold hover:bg-quantum/25 cursor-pointer">
            <Plus size={13} /> Add Media to Shelf
            <input
              type="file"
              multiple
              accept="video/*,audio/*,image/*,.gif,.pdf,.heic"
              className="hidden"
              onChange={(e) => {
                const fs = Array.from(e.target.files ?? []);
                e.target.value = "";
                if (fs.length) onAddFiles(fs);
              }}
            />
          </label>
          {files.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="px-3 py-2 rounded-xl border border-crimson/35 text-crimson text-xs font-mono hover:bg-crimson/10 cursor-pointer"
            >
              Clear All
            </button>
          )}
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto pr-1">
          {files.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-foreground/15 rounded-xl text-xs font-mono text-foreground/45">
              No shared session media yet. Drop or load files in any tool to keep them accessible here.
            </div>
          ) : (
            files.map((f, idx) => {
              const kind = detectMediaKind(f);
              return (
                <div
                  key={`${f.name}-${f.size}-${f.lastModified}-${idx}`}
                  className="p-2.5 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.02] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-quantum/15 text-quantum shrink-0">
                        {kind}
                      </span>
                      <span className="text-xs font-medium text-foreground/90 truncate">
                        {f.name}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-foreground/45 mt-0.5">
                      {formatFileSize(f.size)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onSendFileToTool(activeTarget, f);
                        onClose();
                      }}
                      className="px-2 py-1 rounded-lg bg-quantum/15 border border-quantum/35 text-quantum text-[10px] font-mono hover:bg-quantum/25 cursor-pointer flex items-center gap-1"
                      title={
                        activeMode === "select"
                          ? "Send to CapCut Studio"
                          : "Send to current active tool"
                      }
                    >
                      <Send size={10} />
                      {activeMode === "select" ? "Studio" : "Use"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveFile(idx)}
                      className="p-1.5 rounded-lg border border-foreground/10 text-foreground/50 hover:text-crimson hover:border-crimson/40 cursor-pointer"
                      title="Delete from session shelf"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}

/* ─── 7. Floating Studio Action Toast ─────────────────────────────────────── */

export function StudioToast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-xl bg-background/95 border border-quantum/50 text-xs font-mono text-quantum shadow-xl backdrop-blur-md pointer-events-none">
      ✓ {message}
    </div>
  );
}
