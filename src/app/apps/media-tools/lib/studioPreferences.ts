/**
 * Persistent MediaForge Studio Workspace Preferences & Customization System.
 */

export type StudioAccentId =
  | "cyan"
  | "violet"
  | "amber"
  | "emerald"
  | "rose"
  | "custom";

export const STUDIO_ACCENT_PRESETS: Array<{
  id: Exclude<StudioAccentId, "custom">;
  label: string;
  hex: string;
}> = [
  { id: "cyan", label: "Quantum Cyan", hex: "#00c3f5" },
  { id: "violet", label: "Nebula Violet", hex: "#a855f7" },
  { id: "amber", label: "Solar Gold", hex: "#f59e0b" },
  { id: "emerald", label: "Jade Emerald", hex: "#10b981" },
  { id: "rose", label: "Crimson Rose", hex: "#f43f5e" },
];

export type StudioLayoutPreset =
  | "balanced"
  | "focus-monitor"
  | "cinema-timeline"
  | "theater";

export type MonitorGuideMode = "none" | "thirds" | "safe-9-16" | "crosshair";

export type MonitorBackdropMode = "black" | "checker" | "slate" | "grid";

export type StudioDensity = "compact" | "comfortable" | "spacious";

export interface StudioPreferences {
  accentId: StudioAccentId;
  customAccentHex: string;
  density: StudioDensity;
  hubView: "grid" | "list";
  hubSort: "featured" | "az" | "category";
  layoutPreset: StudioLayoutPreset;
  showLibraryPanel: boolean;
  showInspectorPanel: boolean;
  showToolRail: boolean;
  libraryWidthPct: number; // 14..42
  inspectorWidthPct: number; // 16..46
  timelineHeightPx: number; // 180..460
  monitorGuide: MonitorGuideMode;
  monitorBackdrop: MonitorBackdropMode;
  defaultAspect: "16:9" | "9:16" | "1:1" | "4:5" | "21:9";
  defaultFps: 24 | 30 | 60;
  defaultExportFmt: "fast" | "mp4";
  loopPlayback: boolean;
  autoSaveEnabled: boolean;
  showWaveforms: boolean;
  snapToGrid: boolean;
  defaultBgColor: string;
}

export const STUDIO_PREFS_STORAGE_KEY = "mediaforge_studio_prefs_v1";

export const DEFAULT_STUDIO_PREFS: StudioPreferences = {
  accentId: "cyan",
  customAccentHex: "#00c3f5",
  density: "comfortable",
  hubView: "grid",
  hubSort: "featured",
  layoutPreset: "balanced",
  showLibraryPanel: true,
  showInspectorPanel: true,
  showToolRail: false,
  libraryWidthPct: 23,
  inspectorWidthPct: 28,
  timelineHeightPx: 268,
  monitorGuide: "none",
  monitorBackdrop: "black",
  defaultAspect: "16:9",
  defaultFps: 30,
  defaultExportFmt: "fast",
  loopPlayback: false,
  autoSaveEnabled: true,
  showWaveforms: true,
  snapToGrid: true,
  defaultBgColor: "#050714",
};

export function resolveAccentHex(prefs: StudioPreferences): string {
  if (prefs.accentId === "custom") {
    return /^#[0-9a-f]{6}$/i.test(prefs.customAccentHex)
      ? prefs.customAccentHex
      : DEFAULT_STUDIO_PREFS.customAccentHex;
  }
  return (
    STUDIO_ACCENT_PRESETS.find((p) => p.id === prefs.accentId)?.hex ??
    DEFAULT_STUDIO_PREFS.customAccentHex
  );
}

export function applyLayoutPresetPatch(
  preset: StudioLayoutPreset
): Partial<StudioPreferences> {
  if (preset === "focus-monitor") {
    return {
      layoutPreset: preset,
      showLibraryPanel: false,
      showInspectorPanel: true,
      inspectorWidthPct: 26,
      timelineHeightPx: 225,
    };
  }
  if (preset === "cinema-timeline") {
    return {
      layoutPreset: preset,
      showLibraryPanel: true,
      showInspectorPanel: true,
      libraryWidthPct: 21,
      inspectorWidthPct: 25,
      timelineHeightPx: 340,
    };
  }
  if (preset === "theater") {
    return {
      layoutPreset: preset,
      showLibraryPanel: false,
      showInspectorPanel: false,
      timelineHeightPx: 220,
    };
  }
  return {
    layoutPreset: "balanced",
    showLibraryPanel: true,
    showInspectorPanel: true,
    libraryWidthPct: 23,
    inspectorWidthPct: 28,
    timelineHeightPx: 268,
  };
}

export function loadStudioPrefs(): StudioPreferences {
  if (typeof window === "undefined") return DEFAULT_STUDIO_PREFS;
  try {
    const raw = window.localStorage.getItem(STUDIO_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_STUDIO_PREFS;
    const parsed = JSON.parse(raw) as Partial<StudioPreferences>;
    const merged = { ...DEFAULT_STUDIO_PREFS, ...parsed };
    return {
      ...merged,
      libraryWidthPct: Math.max(14, Math.min(42, Number(merged.libraryWidthPct) || 23)),
      inspectorWidthPct: Math.max(16, Math.min(46, Number(merged.inspectorWidthPct) || 28)),
      timelineHeightPx: Math.max(180, Math.min(460, Number(merged.timelineHeightPx) || 268)),
    };
  } catch {
    return DEFAULT_STUDIO_PREFS;
  }
}

export function saveStudioPrefs(prefs: StudioPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STUDIO_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}
