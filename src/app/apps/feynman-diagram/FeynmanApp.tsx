"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  Download,
  Trash2,
  Copy,
  RotateCw,
  Undo2,
  Redo2,
  Grid,
  Magnet,
  ChevronDown,
  ArrowRight,
  ShieldCheck,
  Save,
  FolderOpen,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Palette } from "./components/Palette";
import { DiagramCanvas } from "./components/DiagramCanvas";
import { PropertyInspector } from "./components/PropertyInspector";
import { generateLatex } from "./lib/latex";
import { PRESETS } from "./lib/presets";
import {
  GRID_SPACING,
  DEFAULT_ELLIPSE_RADIUS,
  DEFAULT_RECT_WIDTH,
  DEFAULT_RECT_HEIGHT,
} from "./lib/constants";
import type {
  DiagramState,
  Selection,
  DragPayload,
  PaletteItem,
  Particle,
} from "./lib/types";

const ExportModal = dynamic(
  () => import("./components/ExportModal").then((m) => m.ExportModal),
  { ssr: false }
);

const EMPTY_SELECTION: Selection = {
  vertices: new Set(),
  particles: new Set(),
  textLabels: new Set(),
  ellipses: new Set(),
  rectangles: new Set(),
};

const DEFAULT_PRESET = PRESETS[0];

function isValidDiagramState(data: unknown): data is DiagramState {
  if (!data || typeof data !== "object") return false;
  const d = data as Record<string, unknown>;
  return (
    Array.isArray(d.vertices) &&
    Array.isArray(d.particles) &&
    Array.isArray(d.textLabels) &&
    Array.isArray(d.ellipses) &&
    Array.isArray(d.rectangles)
  );
}

export function FeynmanApp() {
  const [state, setState] = useState<DiagramState>(DEFAULT_PRESET.state);
  const [selection, setSelection] = useState<Selection>(EMPTY_SELECTION);
  const [showExport, setShowExport] = useState(false);
  const [zoom, setZoom] = useState<number>(1);
  const [fitSignal, setFitSignal] = useState<number>(0);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [showMomentum, setShowMomentum] = useState<boolean>(false);
  const [showConservation, setShowConservation] = useState<boolean>(true);
  const [mobileTab, setMobileTab] = useState<"canvas" | "palette">("canvas");
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DEFAULT_PRESET.id);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // Undo / Redo history
  const [history, setHistory] = useState<DiagramState[]>([DEFAULT_PRESET.state]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const svgRef = useRef<SVGSVGElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const commitState = useCallback(
    (newState: DiagramState) => {
      setState(newState);
      setHistory((prev) => {
        const upToCurrent = prev.slice(0, historyIndex + 1);
        const nextHistory = [...upToCurrent, newState];
        if (nextHistory.length > 30) nextHistory.shift();
        return nextHistory;
      });
      setHistoryIndex((prev) => Math.min(prev + 1, 29));
    },
    [historyIndex]
  );

  const handleLiveStateChange = useCallback((newState: DiagramState) => {
    setState(newState);
  }, []);

  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const nextIndex = historyIndex - 1;
      setHistoryIndex(nextIndex);
      setState(history[nextIndex]);
      setSelection(EMPTY_SELECTION);
    }
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      setHistoryIndex(nextIndex);
      setState(history[nextIndex]);
      setSelection(EMPTY_SELECTION);
    }
  }, [history, historyIndex]);

  const selectedCount =
    selection.vertices.size +
    selection.particles.size +
    selection.textLabels.size +
    selection.ellipses.size +
    selection.rectangles.size;
  const activeSelection = selectedCount > 0;

  // Grouped presets for clean dropdown
  const groupedPresets = useMemo(() => {
    const groups: Record<string, typeof PRESETS> = {};
    for (const p of PRESETS) {
      if (!groups[p.category]) groups[p.category] = [];
      groups[p.category].push(p);
    }
    return groups;
  }, []);

  // Add Item to Canvas
  const handleAddItem = useCallback(
    (item: DragPayload | PaletteItem, customPos?: { x: number; y: number }) => {
      const pos = customPos || {
        x: Math.round((500 + Math.random() * 80) / GRID_SPACING) * GRID_SPACING,
        y: Math.round((320 + Math.random() * 80) / GRID_SPACING) * GRID_SPACING,
      };

      const now = Date.now();
      let updated: DiagramState;

      if (item.type === "vertex") {
        updated = {
          ...state,
          vertices: [...state.vertices, { id: now, x: pos.x, y: pos.y }],
        };
      } else if (item.type === "text") {
        updated = {
          ...state,
          textLabels: [
            ...state.textLabels,
            { id: now, x: pos.x, y: pos.y, text: "Label" },
          ],
        };
      } else if (item.type === "ellipse") {
        updated = {
          ...state,
          ellipses: [
            ...state.ellipses,
            {
              id: now,
              x: pos.x,
              y: pos.y,
              rx: DEFAULT_ELLIPSE_RADIUS,
              ry: DEFAULT_ELLIPSE_RADIUS,
            },
          ],
        };
      } else if (item.type === "rectangle") {
        updated = {
          ...state,
          rectangles: [
            ...state.rectangles,
            {
              id: now,
              x: pos.x,
              y: pos.y,
              width: DEFAULT_RECT_WIDTH,
              height: DEFAULT_RECT_HEIGHT,
            },
          ],
        };
      } else {
        const half = 2 * GRID_SPACING;
        updated = {
          ...state,
          particles: [
            ...state.particles,
            {
              id: now,
              type: item.type,
              startX: pos.x - half,
              startY: pos.y,
              endX: pos.x + half,
              endY: pos.y,
              startVertex: null,
              endVertex: null,
              bend: 0,
            },
          ],
        };
      }

      commitState(updated);
      setMobileTab("canvas");
      notify(`Added ${item.label}`);
    },
    [state, commitState, notify]
  );

  // Delete Selection
  const handleDelete = useCallback(() => {
    const vertices = state.vertices.filter((v) => !selection.vertices.has(v.id));
    const textLabels = state.textLabels.filter((l) => !selection.textLabels.has(l.id));
    const ellipses = state.ellipses.filter((e) => !selection.ellipses.has(e.id));
    const rectangles = state.rectangles.filter((r) => !selection.rectangles.has(r.id));
    const unselectedParticles = state.particles.filter(
      (p) => !selection.particles.has(p.id)
    );

    const particles = unselectedParticles.map((p) => {
      const np = { ...p };
      if (p.startVertex && selection.vertices.has(p.startVertex)) np.startVertex = null;
      if (p.endVertex && selection.vertices.has(p.endVertex)) np.endVertex = null;
      return np;
    });

    commitState({ vertices, particles, textLabels, ellipses, rectangles });
    setSelection(EMPTY_SELECTION);
    setMobileInspectorOpen(false);
  }, [state, selection, commitState]);

  // Duplicate Selection
  const handleDuplicate = useCallback(() => {
    if (!activeSelection) return;

    const offset = GRID_SPACING * 2;
    const now = Date.now();
    let counter = 0;

    const ns: Selection = {
      vertices: new Set(),
      particles: new Set(),
      textLabels: new Set(),
      ellipses: new Set(),
      rectangles: new Set(),
    };
    const vidMap = new Map<number, number>();

    const vertices = state.vertices
      .filter((v) => selection.vertices.has(v.id))
      .map((v) => {
        const id = now + ++counter;
        vidMap.set(v.id, id);
        ns.vertices.add(id);
        return { ...v, id, x: v.x + offset, y: v.y + offset };
      });

    const particles = state.particles
      .filter((p) => selection.particles.has(p.id))
      .map((p) => {
        const id = now + ++counter;
        ns.particles.add(id);
        return {
          ...p,
          id,
          startX: p.startX + offset,
          startY: p.startY + offset,
          endX: p.endX + offset,
          endY: p.endY + offset,
          startVertex:
            p.startVertex && vidMap.has(p.startVertex)
              ? vidMap.get(p.startVertex)!
              : null,
          endVertex:
            p.endVertex && vidMap.has(p.endVertex)
              ? vidMap.get(p.endVertex)!
              : null,
        };
      });

    const textLabels = state.textLabels
      .filter((t) => selection.textLabels.has(t.id))
      .map((t) => {
        const id = now + ++counter;
        ns.textLabels.add(id);
        return { ...t, id, x: t.x + offset, y: t.y + offset };
      });

    const ellipses = state.ellipses
      .filter((e) => selection.ellipses.has(e.id))
      .map((e) => {
        const id = now + ++counter;
        ns.ellipses.add(id);
        return { ...e, id, x: e.x + offset, y: e.y + offset };
      });

    const rectangles = state.rectangles
      .filter((r) => selection.rectangles.has(r.id))
      .map((r) => {
        const id = now + ++counter;
        ns.rectangles.add(id);
        return { ...r, id, x: r.x + offset, y: r.y + offset };
      });

    commitState({
      vertices: [...state.vertices, ...vertices],
      particles: [...state.particles, ...particles],
      textLabels: [...state.textLabels, ...textLabels],
      ellipses: [...state.ellipses, ...ellipses],
      rectangles: [...state.rectangles, ...rectangles],
    });
    setSelection(ns);
  }, [activeSelection, selection, state, commitState]);

  // Flip arrow on selected particles
  const handleReverse = useCallback(() => {
    commitState({
      ...state,
      particles: state.particles.map((p) =>
        selection.particles.has(p.id) ? { ...p, reversed: !p.reversed } : p
      ),
    });
  }, [state, selection, commitState]);

  // Clear Canvas (non-blocking confirmation)
  const handleClearConfirmed = useCallback(() => {
    commitState({
      vertices: [],
      particles: [],
      textLabels: [],
      ellipses: [],
      rectangles: [],
    });
    setSelection(EMPTY_SELECTION);
    setConfirmClear(false);
    setMobileInspectorOpen(false);
    notify("Canvas cleared");
  }, [commitState, notify]);

  // Load a physics preset
  const handleLoadPreset = useCallback(
    (presetId: string) => {
      const preset = PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setSelectedPresetId(presetId);
      commitState(structuredClone(preset.state));
      setSelection(EMPTY_SELECTION);
      setMobileTab("canvas");
      setFitSignal((n) => n + 1);
      notify(`Loaded: ${preset.name}`);
    },
    [commitState, notify]
  );

  // JSON Save / Load
  const handleSaveJSON = useCallback(() => {
    const payload = {
      app: "feynman-diagram-studio",
      version: 1,
      state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedPresetId || "feynman-diagram"}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify("Saved diagram JSON");
  }, [state, selectedPresetId, notify]);

  const handleLoadJSONFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const candidate = isValidDiagramState(parsed)
            ? parsed
            : parsed && isValidDiagramState(parsed.state)
            ? parsed.state
            : null;
          if (!candidate) {
            notify("Invalid diagram JSON file");
            return;
          }
          commitState(candidate);
          setSelection(EMPTY_SELECTION);
          setFitSignal((n) => n + 1);
          setMobileTab("canvas");
          notify(`Loaded ${file.name}`);
        } catch {
          notify("Could not parse JSON file");
        }
      };
      reader.readAsText(file);
    },
    [commitState, notify]
  );

  // Property Inspector updates
  const handleUpdateParticle = useCallback(
    (id: number, patch: Partial<Particle>) => {
      commitState({
        ...state,
        particles: state.particles.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      });
    },
    [state, commitState]
  );

  const handleUpdateTextLabel = useCallback(
    (id: number, text: string) => {
      commitState({
        ...state,
        textLabels: state.textLabels.map((t) => (t.id === id ? { ...t, text } : t)),
      });
    },
    [state, commitState]
  );

  // Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeType = document.activeElement?.tagName.toLowerCase();
      if (activeType === "input" || activeType === "textarea" || activeType === "select") return;

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        handleDelete();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "y") {
        e.preventDefault();
        handleRedo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "d") {
        e.preventDefault();
        handleDuplicate();
      }
      if (e.key === "r" && selection.particles.size > 0) {
        e.preventDefault();
        handleReverse();
      }
      if (e.key === "Escape") {
        setSelection(EMPTY_SELECTION);
        setShowExport(false);
        setConfirmClear(false);
        setMobileInspectorOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleDelete,
    handleDuplicate,
    handleReverse,
    handleUndo,
    handleRedo,
    selection.particles.size,
  ]);

  const iconBtnClass =
    "min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-2 sm:p-1.5 flex items-center justify-center hover:bg-foreground/10 dark:hover:bg-white/10 text-foreground/70 hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition-colors";

  return (
    <div className="h-[calc(100dvh-44px)] w-full celestial-bg flex flex-col overflow-hidden">
      <div className="w-full px-2 sm:px-3 py-2 flex-1 flex flex-col min-h-0 gap-2">
        {/* ── Toolbar ────────────────────────────────────────────────────────── */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-background/90 dark:bg-black/45 border border-foreground/10 dark:border-white/10 rounded-xl p-2 backdrop-blur-xl shadow-sm">
          {/* Left: Presets, History & View toggles */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {/* Presets dropdown */}
            <div className="relative">
              <select
                value={selectedPresetId}
                onChange={(e) => handleLoadPreset(e.target.value)}
                className="min-h-[40px] sm:min-h-0 max-w-[205px] sm:max-w-[260px] truncate appearance-none bg-quantum/10 border border-quantum/35 rounded-lg px-2.5 py-1.5 pr-7 text-xs font-mono text-quantum font-medium cursor-pointer hover:bg-quantum/20 transition-all focus:outline-none"
                aria-label="Load physics preset"
              >
                {Object.entries(groupedPresets).map(([cat, list]) => (
                  <optgroup
                    key={cat}
                    label={`⚡ ${cat}`}
                    className="bg-background dark:bg-[#0d0d1a] text-foreground"
                  >
                    {list.map((p) => (
                      <option
                        key={p.id}
                        value={p.id}
                        className="bg-background dark:bg-[#0d0d1a] text-foreground"
                      >
                        {p.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <ChevronDown
                size={13}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-quantum pointer-events-none"
              />
            </div>

            {/* Undo / Redo */}
            <div className="flex items-center border border-foreground/12 dark:border-white/10 rounded-lg overflow-hidden bg-foreground/[0.03] dark:bg-white/[0.03]">
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyIndex <= 0}
                className={iconBtnClass}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
              >
                <Undo2 size={15} />
              </button>
              <div className="w-px h-5 bg-foreground/12 dark:bg-white/10" />
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyIndex >= history.length - 1}
                className={iconBtnClass}
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
              >
                <Redo2 size={15} />
              </button>
            </div>

            {/* Grid, Snap, Momentum, Conservation toggles (Visible on ALL viewports) */}
            <div className="flex items-center gap-0.5 border border-foreground/12 dark:border-white/10 rounded-lg p-0.5 bg-foreground/[0.03] dark:bg-white/[0.03]">
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className={`min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1.5 flex items-center justify-center rounded-md transition-all ${
                  showGrid
                    ? "bg-quantum/20 text-quantum"
                    : "text-foreground/45 hover:text-foreground/80"
                }`}
                title={showGrid ? "Hide Grid" : "Show Grid"}
                aria-label="Toggle grid"
              >
                <Grid size={14} />
              </button>
              <button
                type="button"
                onClick={() => setSnapToGrid((s) => !s)}
                className={`min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1.5 flex items-center justify-center rounded-md transition-all ${
                  snapToGrid
                    ? "bg-quantum/20 text-quantum"
                    : "text-foreground/45 hover:text-foreground/80"
                }`}
                title={snapToGrid ? "Disable Snap-to-Grid" : "Enable Snap-to-Grid"}
                aria-label="Toggle snap to grid"
              >
                <Magnet size={14} />
              </button>
              <button
                type="button"
                onClick={() => setShowMomentum((m) => !m)}
                className={`min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1.5 flex items-center justify-center rounded-md transition-all ${
                  showMomentum
                    ? "bg-quantum/20 text-quantum"
                    : "text-foreground/45 hover:text-foreground/80"
                }`}
                title={showMomentum ? "Hide Momentum Arrows" : "Show Momentum Arrows"}
                aria-label="Toggle momentum arrows"
              >
                <ArrowRight size={14} />
              </button>
              <button
                type="button"
                onClick={() => setShowConservation((c) => !c)}
                className={`min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1.5 flex items-center justify-center rounded-md transition-all ${
                  showConservation
                    ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                    : "text-foreground/45 hover:text-foreground/80"
                }`}
                title={
                  showConservation
                    ? "Hide Q/L/B Conservation Badges"
                    : "Check Q/L/B Conservation"
                }
                aria-label="Toggle vertex conservation checker"
              >
                <ShieldCheck size={14} />
              </button>
            </div>
          </div>

          {/* Right: Actions, JSON Save/Load & Export */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Mobile Canvas / Tools Switcher */}
            <div className="flex sm:hidden border border-foreground/15 dark:border-white/12 rounded-lg overflow-hidden text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setMobileTab("canvas")}
                className={`min-h-[40px] px-2.5 ${
                  mobileTab === "canvas"
                    ? "bg-quantum text-black font-semibold"
                    : "text-foreground/70"
                }`}
              >
                Canvas
              </button>
              <button
                type="button"
                onClick={() => setMobileTab("palette")}
                className={`min-h-[40px] px-2.5 ${
                  mobileTab === "palette"
                    ? "bg-quantum text-black font-semibold"
                    : "text-foreground/70"
                }`}
              >
                Tools
              </button>
            </div>

            {selection.particles.size > 0 && (
              <button
                type="button"
                onClick={handleReverse}
                className="min-h-[40px] sm:min-h-0 flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-foreground/12 dark:border-white/12 hover:border-quantum/40 hover:bg-quantum/8 transition-all text-foreground/85"
                title="Flip arrow direction (R)"
              >
                <RotateCw size={13} />
                <span className="hidden sm:inline">Flip (R)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDuplicate}
              disabled={!activeSelection}
              className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-mono rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed bg-foreground/[0.04] dark:bg-white/6 border border-foreground/12 dark:border-white/12 hover:border-foreground/25 text-foreground/80"
              title="Duplicate (Ctrl+D)"
              aria-label="Duplicate selection"
            >
              <Copy size={13} />
              <span className="hidden lg:inline">Dup</span>
            </button>

            <button
              type="button"
              onClick={handleDelete}
              disabled={!activeSelection}
              className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-mono rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 hover:bg-red-500/20"
              title="Delete (Del)"
              aria-label="Delete selection"
            >
              <Trash2 size={13} />
              <span className="hidden lg:inline">Del</span>
            </button>

            {/* Save / Load JSON */}
            <div className="flex items-center border border-foreground/12 dark:border-white/12 rounded-lg overflow-hidden bg-foreground/[0.03] dark:bg-white/[0.03]">
              <button
                type="button"
                onClick={handleSaveJSON}
                className={iconBtnClass}
                title="Save Diagram JSON"
                aria-label="Save JSON"
              >
                <Save size={14} />
              </button>
              <div className="w-px h-5 bg-foreground/12 dark:bg-white/10" />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={iconBtnClass}
                title="Load Diagram JSON"
                aria-label="Load JSON"
              >
                <FolderOpen size={14} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleLoadJSONFile}
                className="hidden"
              />
            </div>

            {confirmClear ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleClearConfirmed}
                  className="min-h-[40px] sm:min-h-0 px-2.5 py-1.5 text-xs font-mono font-semibold rounded-lg bg-red-600 text-white hover:bg-red-500 transition-colors"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[40px] sm:min-h-0 px-2 py-1.5 text-xs font-mono rounded-lg border border-foreground/15 text-foreground/70 hover:text-foreground"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-[40px] sm:min-h-0 flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono rounded-lg transition-all bg-foreground/[0.04] dark:bg-white/6 border border-foreground/12 dark:border-white/12 hover:border-red-500/35 hover:text-red-600 dark:hover:text-red-400 text-foreground/65"
                title="Clear Canvas"
              >
                Clear
              </button>
            )}

            <button
              id="feynman-export-btn"
              type="button"
              onClick={() => setShowExport(true)}
              className="min-h-[40px] sm:min-h-0 flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold rounded-lg bg-[#22d3ee] text-black hover:bg-[#1bb8d0] transition-colors shadow-md shadow-cyan-500/15"
            >
              <Download size={13} />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* ── Main Workspace ─────────────────────────────────────────────────── */}
        <div className="w-full flex flex-col flex-1 min-h-0 border border-foreground/12 dark:border-white/10 rounded-2xl overflow-hidden bg-background/60 dark:bg-black/25 backdrop-blur-md shadow-xl relative">
          <div className="flex-1 flex min-h-0 relative overflow-hidden">
            {/* Palette: docked on desktop, overlay drawer on mobile */}
            <Palette
              onAddItem={handleAddItem}
              className={`w-64 flex-shrink-0 transition-all ${
                mobileTab === "palette"
                  ? "flex w-full sm:w-64 absolute inset-0 z-20 sm:relative sm:z-auto"
                  : "hidden sm:flex"
              }`}
            />

            {/* Canvas */}
            <div className="flex-1 min-h-0 relative w-full h-full p-1.5 sm:p-2.5 overflow-hidden bg-slate-100/80 dark:bg-[#070710]/70 flex flex-col">
              <DiagramCanvas
                state={state}
                selection={selection}
                onStateChange={handleLiveStateChange}
                onCommitState={commitState}
                onSelectionChange={setSelection}
                onDrop={(payload, pos) => handleAddItem(payload, pos)}
                svgRef={svgRef}
                zoom={zoom}
                onZoomChange={setZoom}
                fitSignal={fitSignal}
                showGrid={showGrid}
                snapToGrid={snapToGrid}
                showMomentum={showMomentum}
                showConservation={showConservation}
              />

              {/* Mobile floating Inspector Drawer toggle */}
              <button
                type="button"
                onClick={() => setMobileInspectorOpen((v) => !v)}
                className={`sm:hidden absolute bottom-4 left-3 z-20 min-h-[42px] px-3 rounded-xl border backdrop-blur-md shadow-lg flex items-center gap-1.5 text-xs font-mono font-medium transition-colors ${
                  activeSelection
                    ? "bg-quantum text-black border-quantum"
                    : "bg-background/90 dark:bg-black/75 text-foreground border-foreground/15 dark:border-white/15"
                }`}
                aria-label="Open property inspector"
              >
                <SlidersHorizontal size={14} />
                <span>{activeSelection ? `Edit (${selectedCount})` : "Inspect"}</span>
              </button>

              {/* Non-blocking Toast */}
              {toast && (
                <div className="pointer-events-none absolute top-3 right-3 z-30 px-3 py-1.5 rounded-lg bg-background/95 dark:bg-[#0d0d1a]/95 border border-quantum/40 text-xs font-mono text-quantum shadow-lg backdrop-blur-md">
                  {toast}
                </div>
              )}
            </div>
          </div>

          {/* Desktop Docked Property Inspector */}
          <PropertyInspector
            state={state}
            selection={selection}
            onUpdateParticle={handleUpdateParticle}
            onUpdateTextLabel={handleUpdateTextLabel}
            onDeleteSelection={handleDelete}
            onFlipSelection={handleReverse}
            className="hidden sm:flex flex-shrink-0"
          />

          {/* Mobile Collapsible Inspector Drawer Sheet */}
          {mobileInspectorOpen && (
            <div className="sm:hidden absolute inset-x-0 bottom-0 z-30 max-h-[65%] overflow-y-auto overscroll-contain bg-background dark:bg-[#0d0d1a] border-t border-quantum/35 rounded-t-2xl shadow-2xl">
              <div className="flex items-center justify-between px-3 py-2 border-b border-foreground/10 dark:border-white/10">
                <span className="text-xs font-mono font-semibold text-quantum">
                  Property Inspector
                </span>
                <button
                  type="button"
                  onClick={() => setMobileInspectorOpen(false)}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-foreground/10 dark:hover:bg-white/10 text-foreground/70"
                  aria-label="Close inspector"
                >
                  <X size={16} />
                </button>
              </div>
              <PropertyInspector
                state={state}
                selection={selection}
                onUpdateParticle={handleUpdateParticle}
                onUpdateTextLabel={handleUpdateTextLabel}
                onDeleteSelection={handleDelete}
                onFlipSelection={handleReverse}
                className="border-t-0"
              />
            </div>
          )}
        </div>
      </div>

      {/* Lazy-loaded Export Modal */}
      {showExport && (
        <ExportModal
          latex={generateLatex(state)}
          state={state}
          onClose={() => setShowExport(false)}
          svgElementId="feynman-svg"
        />
      )}
    </div>
  );
}
