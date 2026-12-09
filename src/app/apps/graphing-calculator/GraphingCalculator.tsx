"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  BoxSelect,
  Compass,
  Download,
  Grid,
  Hand,
  HelpCircle,
  Home,
  Keyboard,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Redo2,
  ScanSearch,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TrendingUp,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { EquationSidebar } from "./EquationSidebar";
import { GraphCanvas } from "./GraphCanvas";
import { GraphSettingsPopover } from "./GraphSettingsPopover";
import { MathKeypad } from "./MathKeypad";
import { ExportModal, HelpModal, PresetsModal } from "./Modals";
import {
  computeKeyPoints,
  evalExplicitAt,
  fitRegression,
  parseTablePoints,
  type CompiledItem,
  type RegressionResult,
  type WorkspaceRuntime,
} from "./lib/analysis";
import {
  compileExpression,
  extractDefinedFunctionSignature,
  extractDefinedSliderName,
  type EvalContext,
  type MathAst,
} from "./lib/mathEngine";
import {
  decodeWorkspaceFromHash,
  encodeWorkspaceToHash,
  loadStoredWorkspace,
  saveStoredWorkspace,
} from "./lib/persistence";
import { createInitialWorkspace, type ShowcaseScene } from "./lib/presets";
import {
  COLORS,
  createDefaultEquation,
  formatCoordinate,
  type Equation,
  type GraphSettings,
  type KeyPoint,
  type ResolvedCanvasTheme,
  type ToolMode,
  type ViewBox,
  type WorkspaceSnapshot,
} from "./lib/types";
import "./graphing-calculator.css";

interface HistoryState {
  past: WorkspaceSnapshot[];
  present: WorkspaceSnapshot;
  future: WorkspaceSnapshot[];
}

const emptySubscribe = () => () => {};
const getMountedSnapshot = () => true;
const getServerFalse = () => false;
const getCanFullscreenSnapshot = () =>
  typeof document !== "undefined" && Boolean(document.fullscreenEnabled);

function ToolbarBtn({
  onClick,
  disabled,
  active,
  title,
  ariaLabel,
  children,
}: {
  onClick?: () => void;
  disabled?: boolean;
  active?: boolean;
  title?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel ?? title}
      className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium border transition-colors shrink-0 ${
        disabled
          ? "opacity-30 cursor-not-allowed"
          : active
            ? "border-cyan-400/55 bg-cyan-500/20 text-cyan-400 cursor-pointer"
            : "hover:border-cyan-400/35 cursor-pointer"
      }`}
      style={{
        borderColor: active ? undefined : "var(--gc-border)",
        background: active ? undefined : "var(--gc-card-bg)",
      }}
    >
      {children}
    </button>
  );
}

function loadInitialSnapshot(): WorkspaceSnapshot {
  if (typeof window !== "undefined") {
    const fromHash = decodeWorkspaceFromHash(window.location.hash);
    if (fromHash) return fromHash;
    const fromStorage = loadStoredWorkspace();
    if (fromStorage) return fromStorage;
  }
  return createInitialWorkspace();
}

export function GraphingCalculator() {
  const { resolvedTheme: appTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getMountedSnapshot,
    getServerFalse,
  );
  const canFullscreen = useSyncExternalStore(
    emptySubscribe,
    getCanFullscreenSnapshot,
    getServerFalse,
  );

  const [history, setHistory] = useState<HistoryState>(() => ({
    past: [],
    present: loadInitialSnapshot(),
    future: [],
  }));

  const snapshot = history.present;
  const { equations, viewBox, settings, nextId } = snapshot;

  const [activeEqId, setActiveEqId] = useState<number | null>(
    () => equations[0]?.id ?? null,
  );
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true,
  );
  const [stageDims, setStageDims] = useState({ width: 0, height: 0 });
  const [tool, setTool] = useState<ToolMode>("pan");
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [scenesOpen, setScenesOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pinnedPointIds, setPinnedPointIds] = useState<string[]>([]);
  const [cursorWorld, setCursorWorld] = useState<{ x: number; y: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const activeInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isMobile =
    typeof window !== "undefined" && stageDims.width > 0
      ? window.innerWidth < 768
      : false;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2400);
  }, []);

  // Lock outer viewport while in Focus Mode
  useEffect(() => {
    document.documentElement.classList.add("focus-viewport-lock");
    return () => {
      document.documentElement.classList.remove("focus-viewport-lock");
    };
  }, []);

  // Sync fullscreenchange listener
  useEffect(() => {
    const onFsChange = () => {
      const fsEl =
        document.fullscreenElement ??
        (document as Document & { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement ??
        null;
      setIsFullscreen(Boolean(fsEl));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
    };
  }, []);

  // Debounced LocalStorage save
  useEffect(() => {
    const timer = setTimeout(() => {
      saveStoredWorkspace(snapshot);
    }, 250);
    return () => clearTimeout(timer);
  }, [snapshot]);

  // History helpers
  const commitSnapshot = useCallback(
    (updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot) => {
      setHistory((h) => {
        const next = updater(h.present);
        if (next === h.present) return h;
        return {
          past: [...h.past.slice(-49), h.present],
          present: next,
          future: [],
        };
      });
    },
    [],
  );

  const liveSnapshot = useCallback(
    (updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot) => {
      setHistory((h) => ({
        ...h,
        present: updater(h.present),
      }));
    },
    [],
  );

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const prev = h.past[h.past.length - 1];
      return {
        past: h.past.slice(0, -1),
        present: prev,
        future: [h.present, ...h.future.slice(0, 49)],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      return {
        past: [...h.past.slice(-49), h.present],
        present: next,
        future: h.future.slice(1),
      };
    });
  }, []);

  // Observe Canvas Stage Dimensions & enforce 1:1 aspect ratio when squareAspect is active
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        const h = Math.round(entry.contentRect.height);
        if (w > 0 && h > 0) {
          setStageDims((prev) =>
            prev.width === w && prev.height === h ? prev : { width: w, height: h },
          );
          if (settings.squareAspect) {
            const targetRatio = w / h;
            liveSnapshot((prev) => {
              const xr = prev.viewBox.xMax - prev.viewBox.xMin;
              const yr = prev.viewBox.yMax - prev.viewBox.yMin;
              if (Math.abs(xr / yr - targetRatio) > 1e-4) {
                const cx = (prev.viewBox.xMin + prev.viewBox.xMax) / 2;
                const newX = yr * targetRatio;
                return {
                  ...prev,
                  viewBox: {
                    ...prev.viewBox,
                    xMin: cx - newX / 2,
                    xMax: cx + newX / 2,
                  },
                };
              }
              return prev;
            });
          }
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [settings.squareAspect, liveSnapshot]);

  // Separate structural AST compilation from live slider values so 60fps slider animation never re-parses ASTs!
  const structureSignature = useMemo(
    () =>
      equations
        .map((eq) => {
          const textForKey = eq.slider ? `${eq.slider.name}=0` : eq.text;
          return `${eq.id}:${eq.itemKind}:${textForKey}:${eq.regressionModel ?? ""}:${JSON.stringify(eq.tableRows ?? [])}`;
        })
        .join("|"),
    [equations],
  );

  const compiledStructure = useMemo(() => {
    void structureSignature;
    const definedFunctions = new Set<string>();
    const definedSliders = new Set<string>();

    for (const eq of equations) {
      if (eq.itemKind !== "expression" || !eq.text.trim()) continue;
      const fnSig = extractDefinedFunctionSignature(eq.text);
      if (fnSig) {
        definedFunctions.add(fnSig.name);
        continue;
      }
      if (eq.slider) {
        definedSliders.add(eq.slider.name);
        continue;
      }
      const sName = extractDefinedSliderName(eq.text);
      if (sName) definedSliders.add(sName);
    }

    const compiledById = new Map<number, ReturnType<typeof compileExpression>>();
    const regressions = new Map<number, RegressionResult>();

    for (const eq of equations) {
      if (eq.itemKind === "note") {
        compiledById.set(eq.id, { type: "note", error: null, missingParams: [] });
        continue;
      }
      if (eq.itemKind === "table") {
        compiledById.set(eq.id, { type: "table", error: null, missingParams: [] });
        if (eq.regressionModel && eq.regressionModel !== "none" && eq.tableRows) {
          const reg = fitRegression(eq.tableRows, eq.regressionModel);
          if (reg) regressions.set(eq.id, reg);
        }
        continue;
      }
      compiledById.set(
        eq.id,
        compileExpression(eq.text, definedFunctions, definedSliders),
      );
    }

    return { compiledById, regressions };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureSignature]);

  const runtime: WorkspaceRuntime = useMemo(() => {
    const sliders: Record<string, number> = {};
    const functions: Record<string, { param: string; ast: MathAst }> = {};
    const items: CompiledItem[] = [];

    for (const eq of equations) {
      const compiled =
        compiledStructure.compiledById.get(eq.id) ??
        ({ type: "explicit", error: null, missingParams: [] } as const);
      items.push({ equation: eq, compiled });

      if (
        !compiled.error &&
        compiled.type === "function" &&
        compiled.fnName &&
        compiled.fnParam &&
        compiled.ast
      ) {
        functions[compiled.fnName] = { param: compiled.fnParam, ast: compiled.ast };
      }
      if (eq.slider) {
        sliders[eq.slider.name] = eq.slider.value;
      } else if (!compiled.error && compiled.type === "slider" && compiled.sliderInit) {
        sliders[compiled.sliderInit.name] = compiled.sliderInit.value;
      }
    }

    const ctx: EvalContext = {
      x: 0,
      y: 0,
      t: 0,
      theta: 0,
      sliders,
      functions,
      angleMode: settings.angleMode,
    };

    return {
      items,
      ctx,
      regressions: compiledStructure.regressions,
    };
  }, [equations, compiledStructure, settings.angleMode]);

  // Compute Key Points & Intersections
  const keyPoints = useMemo<KeyPoint[]>(() => {
    if (!settings.showKeyPoints) return [];
    return computeKeyPoints(runtime.items, runtime.ctx, viewBox);
  }, [runtime, viewBox, settings.showKeyPoints]);

  // Smooth 60fps requestAnimationFrame slider animation loop
  const hasPlayingSliders = equations.some((e) => e.slider?.isPlaying);
  useEffect(() => {
    if (!hasPlayingSliders) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      liveSnapshot((prev) => {
        let changed = false;
        const nextEquations = prev.equations.map((eq) => {
          if (!eq.slider?.isPlaying) return eq;
          changed = true;
          const sl = eq.slider;
          const span = Math.max(1e-6, sl.max - sl.min);
          const speed = sl.speed ?? 1;
          const mode = sl.playMode ?? "bounce";
          let dir: 1 | -1 = sl.direction ?? 1;
          // Traverse full range in ~5 seconds at 1x speed
          const delta = (span / 5) * speed * dt * dir;
          let nextVal = sl.value + delta;
          let stillPlaying = true;

          if (mode === "bounce") {
            if (nextVal >= sl.max) {
              nextVal = sl.max - (nextVal - sl.max);
              dir = -1;
            } else if (nextVal <= sl.min) {
              nextVal = sl.min + (sl.min - nextVal);
              dir = 1;
            }
          } else if (mode === "loop") {
            if (nextVal > sl.max) nextVal = sl.min + (nextVal - sl.max);
            else if (nextVal < sl.min) nextVal = sl.max - (sl.min - nextVal);
          } else {
            if (nextVal >= sl.max) {
              nextVal = sl.max;
              stillPlaying = false;
            }
          }

          // Snap to step if step >= 0.5 (e.g. integer harmonic slider N)
          const displayVal =
            sl.step >= 0.5 ? Math.round(nextVal / sl.step) * sl.step : nextVal;

          return {
            ...eq,
            text: `${sl.name} = ${formatCoordinate(displayVal, 3)}`,
            slider: {
              ...sl,
              value: nextVal,
              direction: dir,
              isPlaying: stillPlaying,
            },
          };
        });

        return changed ? { ...prev, equations: nextEquations } : prev;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasPlayingSliders, liveSnapshot]);

  // Resolved canvas theme
  const resolvedCanvasTheme: ResolvedCanvasTheme = useMemo(() => {
    if (settings.canvasTheme !== "auto") return settings.canvasTheme;
    if (!mounted) return "dark";
    return appTheme === "light" ? "light" : "dark";
  }, [settings.canvasTheme, mounted, appTheme]);

  // Expression CRUD handlers
  const handleAddExpression = useCallback(
    (text = "") => {
      const id = nextId;
      commitSnapshot((prev) => {
        const compiled = text.trim()
          ? compileExpression(text, new Set(), new Set())
          : null;
        const eq = createDefaultEquation(
          prev.nextId,
          text,
          COLORS[(prev.nextId - 1) % COLORS.length],
          compiled?.type === "slider" && compiled.sliderInit
            ? {
                slider: {
                  name: compiled.sliderInit.name,
                  value: compiled.sliderInit.value,
                  min: -10,
                  max: 10,
                  step: 0.1,
                  playMode: "bounce",
                  speed: 1,
                  direction: 1,
                },
              }
            : undefined,
        );
        return {
          ...prev,
          equations: [...prev.equations, eq],
          nextId: prev.nextId + 1,
        };
      });
      setActiveEqId(id);
    },
    [nextId, commitSnapshot],
  );

  const handleAddSlider = useCallback(
    (name: string) => {
      commitSnapshot((prev) => {
        const exists = prev.equations.some((e) => e.slider?.name === name);
        if (exists) return prev;
        const eq = createDefaultEquation(
          prev.nextId,
          `${name} = 1`,
          COLORS[(prev.nextId - 1) % COLORS.length],
          {
            slider: {
              name,
              value: 1,
              min: -10,
              max: 10,
              step: 0.1,
              playMode: "bounce",
              speed: 1,
              direction: 1,
            },
          },
        );
        return {
          ...prev,
          equations: [...prev.equations, eq],
          nextId: prev.nextId + 1,
        };
      });
    },
    [commitSnapshot],
  );

  const handleAddTable = useCallback(() => {
    const id = nextId;
    commitSnapshot((prev) => ({
      ...prev,
      equations: [
        ...prev.equations,
        createDefaultEquation(
          prev.nextId,
          "",
          COLORS[(prev.nextId - 1) % COLORS.length],
          {
            itemKind: "table",
            tableConnectLines: false,
            regressionModel: "linear",
            tableRows: [
              { id: "r1", x: "0", y: "1" },
              { id: "r2", x: "1", y: "2.4" },
              { id: "r3", x: "2", y: "3.9" },
              { id: "r4", x: "3", y: "5.2" },
            ],
          },
        ),
      ],
      nextId: prev.nextId + 1,
    }));
    setActiveEqId(id);
  }, [nextId, commitSnapshot]);

  const handleAddNote = useCallback(() => {
    const id = nextId;
    commitSnapshot((prev) => ({
      ...prev,
      equations: [
        ...prev.equations,
        createDefaultEquation(prev.nextId, "", COLORS[0], { itemKind: "note" }),
      ],
      nextId: prev.nextId + 1,
    }));
    setActiveEqId(id);
  }, [nextId, commitSnapshot]);

  const handleGenerateTableFromEq = useCallback(
    (eqId: number) => {
      const item = runtime.items.find((i) => i.equation.id === eqId);
      if (!item || !item.compiled.ast) return;
      const rows: { id: string; x: string; y: string }[] = [];
      for (let x = -4; x <= 4; x += 1) {
        const y = evalExplicitAt(
          item.compiled.ast,
          runtime.ctx,
          x,
          item.compiled.domainConditions,
        );
        if (Number.isFinite(y)) {
          rows.push({
            id: `gen-${Date.now()}-${x}`,
            x: String(x),
            y: formatCoordinate(y, 4),
          });
        }
      }
      if (rows.length === 0) return;
      const newId = nextId;
      commitSnapshot((prev) => ({
        ...prev,
        equations: [
          ...prev.equations,
          createDefaultEquation(prev.nextId, "", item.equation.color, {
            itemKind: "table",
            tableRows: rows,
            regressionModel: "none",
          }),
        ],
        nextId: prev.nextId + 1,
      }));
      setActiveEqId(newId);
    },
    [runtime, nextId, commitSnapshot],
  );

  const handleUpdateEquation = useCallback(
    (id: number, patch: Partial<Equation>) => {
      const isLiveSliderDrag = Boolean(patch.slider && Object.keys(patch).length <= 2);
      const fn = isLiveSliderDrag ? liveSnapshot : commitSnapshot;

      fn((prev) => ({
        ...prev,
        equations: prev.equations.map((eq) => {
          if (eq.id !== id) return eq;
          const nextEq = { ...eq, ...patch };
          // Auto-sync slider metadata when editing expression text
          if (patch.text !== undefined && !patch.slider && eq.itemKind === "expression") {
            const compiled = compileExpression(patch.text, new Set(), new Set());
            if (!compiled.error && compiled.type === "slider" && compiled.sliderInit) {
              nextEq.slider = eq.slider
                ? {
                    ...eq.slider,
                    name: compiled.sliderInit.name,
                    value: compiled.sliderInit.value,
                    min: Math.min(eq.slider.min, compiled.sliderInit.value),
                    max: Math.max(eq.slider.max, compiled.sliderInit.value),
                  }
                : {
                    name: compiled.sliderInit.name,
                    value: compiled.sliderInit.value,
                    min: Math.min(-10, compiled.sliderInit.value - 5),
                    max: Math.max(10, compiled.sliderInit.value + 5),
                    step: 0.1,
                    playMode: "bounce",
                    speed: 1,
                    direction: 1,
                  };
            } else if (compiled.type !== "slider") {
              nextEq.slider = undefined;
            }
          }
          return nextEq;
        }),
      }));
    },
    [liveSnapshot, commitSnapshot],
  );

  const handleRemoveEquation = useCallback(
    (id: number) => {
      commitSnapshot((prev) => ({
        ...prev,
        equations: prev.equations.filter((e) => e.id !== id),
      }));
      if (activeEqId === id) setActiveEqId(null);
    },
    [activeEqId, commitSnapshot],
  );

  const handleDuplicateEquation = useCallback(
    (id: number) => {
      const newId = nextId;
      commitSnapshot((prev) => {
        const src = prev.equations.find((e) => e.id === id);
        if (!src) return prev;
        const copy: Equation = {
          ...src,
          id: prev.nextId,
          color: COLORS[(prev.nextId - 1) % COLORS.length],
          slider: src.slider ? { ...src.slider, isPlaying: false } : undefined,
        };
        return {
          ...prev,
          equations: [...prev.equations, copy],
          nextId: prev.nextId + 1,
        };
      });
      setActiveEqId(newId);
    },
    [nextId, commitSnapshot],
  );

  const handleMoveEquation = useCallback(
    (id: number, dir: -1 | 1) => {
      commitSnapshot((prev) => {
        const idx = prev.equations.findIndex((e) => e.id === id);
        const target = idx + dir;
        if (idx === -1 || target < 0 || target >= prev.equations.length) return prev;
        const copy = [...prev.equations];
        const tmp = copy[idx];
        copy[idx] = copy[target];
        copy[target] = tmp;
        return { ...prev, equations: copy };
      });
    },
    [commitSnapshot],
  );

  // Viewport Actions
  const resetView = useCallback(() => {
    const ratio =
      stageDims.width > 0 && stageDims.height > 0
        ? stageDims.width / stageDims.height
        : 1.4;
    const halfY = 10;
    const halfX = settings.squareAspect ? halfY * ratio : 10;
    commitSnapshot((prev) => ({
      ...prev,
      viewBox: { xMin: -halfX, xMax: halfX, yMin: -halfY, yMax: halfY },
    }));
  }, [stageDims, settings.squareAspect, commitSnapshot]);

  const zoomCenter = useCallback(
    (factor: number) => {
      liveSnapshot((prev) => {
        const cx = (prev.viewBox.xMin + prev.viewBox.xMax) / 2;
        const cy = (prev.viewBox.yMin + prev.viewBox.yMax) / 2;
        const xr = (prev.viewBox.xMax - prev.viewBox.xMin) * factor;
        const yr = (prev.viewBox.yMax - prev.viewBox.yMin) * factor;
        if (xr < 1e-8 || xr > 1e8 || yr < 1e-8 || yr > 1e8) return prev;
        return {
          ...prev,
          viewBox: {
            xMin: cx - xr / 2,
            xMax: cx + xr / 2,
            yMin: cy - yr / 2,
            yMax: cy + yr / 2,
          },
        };
      });
    },
    [liveSnapshot],
  );

  const zoomToFit = useCallback(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const kp of keyPoints) {
      minX = Math.min(minX, kp.x);
      maxX = Math.max(maxX, kp.x);
      minY = Math.min(minY, kp.y);
      maxY = Math.max(maxY, kp.y);
    }

    for (const { equation, compiled } of runtime.items) {
      if (!equation.visible) continue;
      if (equation.itemKind === "table" && equation.tableRows) {
        for (const p of parseTablePoints(equation.tableRows)) {
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          minY = Math.min(minY, p.y);
          maxY = Math.max(maxY, p.y);
        }
      } else if (
        (compiled.type === "explicit" || compiled.type === "function") &&
        compiled.ast
      ) {
        for (let x = -8; x <= 8; x += 0.5) {
          const y = evalExplicitAt(
            compiled.ast,
            runtime.ctx,
            x,
            compiled.domainConditions,
          );
          if (Number.isFinite(y) && Math.abs(y) < 50) {
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
          }
        }
      }
    }

    if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
      resetView();
      return;
    }

    const padX = Math.max(2, (maxX - minX) * 0.18);
    const padY = Math.max(2, (maxY - minY) * 0.18);
    let nxMin = minX - padX;
    let nxMax = maxX + padX;
    let nyMin = minY - padY;
    let nyMax = maxY + padY;

    if (settings.squareAspect && stageDims.width > 0 && stageDims.height > 0) {
      const ratio = stageDims.width / stageDims.height;
      const cx = (nxMin + nxMax) / 2;
      const cy = (nyMin + nyMax) / 2;
      const w = nxMax - nxMin;
      const h = nyMax - nyMin;
      if (w / h > ratio) {
        const adjH = w / ratio;
        nyMin = cy - adjH / 2;
        nyMax = cy + adjH / 2;
      } else {
        const adjW = h * ratio;
        nxMin = cx - adjW / 2;
        nxMax = cx + adjW / 2;
      }
    }

    commitSnapshot((prev) => ({
      ...prev,
      viewBox: { xMin: nxMin, xMax: nxMax, yMin: nyMin, yMax: nyMax },
    }));
  }, [keyPoints, runtime, settings.squareAspect, stageDims, resetView, commitSnapshot]);

  const handleLoadScene = useCallback(
    (scene: ShowcaseScene) => {
      const eqs = scene.buildEquations();
      const ratio =
        stageDims.width > 0 && stageDims.height > 0
          ? stageDims.width / stageDims.height
          : 1.4;
      const vb = { ...scene.viewBox };
      const yr = vb.yMax - vb.yMin;
      const cx = (vb.xMin + vb.xMax) / 2;
      if (settings.squareAspect) {
        vb.xMin = cx - (yr * ratio) / 2;
        vb.xMax = cx + (yr * ratio) / 2;
      }
      commitSnapshot((prev) => ({
        equations: eqs,
        viewBox: vb,
        settings: { ...prev.settings, ...(scene.settingsPatch ?? {}) },
        nextId: eqs.length + 1,
      }));
      setActiveEqId(eqs[0]?.id ?? null);
      setPinnedPointIds([]);
      showToast(`Loaded scene: ${scene.title}`);
    },
    [stageDims, settings.squareAspect, commitSnapshot, showToast],
  );

  // Cursor-aware Virtual Math Keypad insertion
  const handleKeypadInsert = useCallback(
    (insertText: string, cursorBack = 0) => {
      const inputEl = activeInputRef.current;
      const targetId = activeEqId ?? equations[0]?.id ?? null;

      if (!targetId) {
        handleAddExpression(insertText);
        return;
      }

      const eq = equations.find((e) => e.id === targetId);
      if (!eq || eq.itemKind !== "expression") return;

      if (inputEl && document.activeElement === inputEl) {
        const start = inputEl.selectionStart ?? inputEl.value.length;
        const end = inputEl.selectionEnd ?? start;
        const nextText =
          inputEl.value.slice(0, start) + insertText + inputEl.value.slice(end);
        handleUpdateEquation(targetId, { text: nextText });
        const nextPos = Math.max(0, start + insertText.length - cursorBack);
        requestAnimationFrame(() => {
          inputEl.focus();
          inputEl.setSelectionRange(nextPos, nextPos);
        });
      } else {
        handleUpdateEquation(targetId, { text: eq.text + insertText });
      }
    },
    [activeEqId, equations, handleAddExpression, handleUpdateEquation],
  );

  const handleKeypadBackspace = useCallback(() => {
    const inputEl = activeInputRef.current;
    const targetId = activeEqId ?? equations[0]?.id ?? null;
    if (!targetId) return;
    const eq = equations.find((e) => e.id === targetId);
    if (!eq || eq.itemKind !== "expression") return;

    if (inputEl && document.activeElement === inputEl) {
      const start = inputEl.selectionStart ?? inputEl.value.length;
      const end = inputEl.selectionEnd ?? start;
      if (start === 0 && end === 0) return;
      const nextText =
        start !== end
          ? inputEl.value.slice(0, start) + inputEl.value.slice(end)
          : inputEl.value.slice(0, start - 1) + inputEl.value.slice(end);
      const nextPos = start !== end ? start : Math.max(0, start - 1);
      handleUpdateEquation(targetId, { text: nextText });
      requestAnimationFrame(() => {
        inputEl.focus();
        inputEl.setSelectionRange(nextPos, nextPos);
      });
    } else if (eq.text.length > 0) {
      handleUpdateEquation(targetId, { text: eq.text.slice(0, -1) });
    }
  }, [activeEqId, equations, handleUpdateEquation]);

  const handleKeypadClear = useCallback(() => {
    if (!activeEqId) return;
    handleUpdateEquation(activeEqId, { text: "" });
  }, [activeEqId, handleUpdateEquation]);

  // Share Permalink
  const handleShareUrl = useCallback(() => {
    const hash = encodeWorkspaceToHash(snapshot);
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, "", hash);
    navigator.clipboard.writeText(url).catch(() => {});
    showToast("Shareable permalink copied to clipboard");
  }, [snapshot, showToast]);

  // Fullscreen toggle (Native API + CSS fallback)
  const toggleFullscreen = useCallback(() => {
    const el = rootRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => void })
      | null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => void;
    };
    if (!el) return;

    if (document.fullscreenElement || doc.webkitFullscreenElement) {
      if (document.exitFullscreen) {
        void document.exitFullscreen().catch(() => setIsFullscreen(false));
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      } else {
        setIsFullscreen(false);
      }
      return;
    }

    if (canFullscreen && el.requestFullscreen) {
      void el.requestFullscreen().catch(() => setIsFullscreen((f) => !f));
    } else if (canFullscreen && el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    } else {
      setIsFullscreen((f) => !f);
    }
  }, [canFullscreen]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSettingsOpen(false);
        setExportOpen(false);
        setScenesOpen(false);
        setHelpOpen(false);
        setPinnedPointIds([]);
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      const isTyping =
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (isTyping) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        if (isTyping) return;
        e.preventDefault();
        redo();
        return;
      }

      if (isTyping) return;

      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        zoomCenter(0.8);
      } else if (e.key === "-") {
        e.preventDefault();
        zoomCenter(1.25);
      } else if (e.key === "0") {
        e.preventDefault();
        resetView();
      } else if (e.key.toLowerCase() === "g") {
        commitSnapshot((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            gridMode: prev.settings.gridMode === "off" ? "cartesian" : "off",
          },
        }));
      } else if (e.key.toLowerCase() === "k") {
        setKeypadOpen((k) => !k);
      } else if (e.key.toLowerCase() === "t") {
        setTool((t) => (t === "tangent" ? "pan" : "tangent"));
      } else if (e.key.toLowerCase() === "b") {
        setTool((t) => (t === "box-zoom" ? "pan" : "box-zoom"));
      } else if (e.key.toLowerCase() === "f") {
        toggleFullscreen();
      } else if (e.key === "?") {
        setHelpOpen((h) => !h);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo, zoomCenter, resetView, commitSnapshot, toggleFullscreen]);

  const updateSettings = useCallback(
    (patch: Partial<GraphSettings>) => {
      commitSnapshot((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [commitSnapshot],
  );

  const handleTogglePinPoint = useCallback((kp: KeyPoint) => {
    setPinnedPointIds((prev) =>
      prev.includes(kp.id) ? prev.filter((id) => id !== kp.id) : [...prev, kp.id],
    );
  }, []);

  const zoomScaleLabel = useMemo(() => {
    const span = viewBox.yMax - viewBox.yMin;
    const z = 20 / Math.max(1e-9, span);
    return z >= 100 || z < 0.05 ? `${z.toExponential(1)}×` : `${z.toFixed(1)}×`;
  }, [viewBox]);

  const isDarkGlobal = mounted ? appTheme !== "light" : true;

  return (
    <div
      ref={rootRef}
      data-canvas-theme={resolvedCanvasTheme}
      className={`gc-root ${isFullscreen ? "gc-fullscreen-active" : ""}`}
      onClick={() => {
        if (settingsOpen) setSettingsOpen(false);
      }}
    >
      {/* Integrated Slim Full-Viewport Studio Header */}
      <header className="gc-toolbar h-11 shrink-0 px-2.5 sm:px-3 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar z-30">
        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            href="/apps"
            title="Back to Apps"
            aria-label="Back to Apps"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono border hover:border-cyan-400/50 transition-colors"
            style={{
              borderColor: "var(--gc-border)",
              background: "var(--gc-card-bg)",
            }}
          >
            <ArrowLeft size={13} />
            <span className="hidden sm:inline">Apps</span>
          </Link>

          <ToolbarBtn
            onClick={() => setSidebarOpen((o) => !o)}
            active={sidebarOpen}
            title={sidebarOpen ? "Hide expressions panel" : "Show expressions panel"}
          >
            {sidebarOpen ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
          </ToolbarBtn>

          <div className="flex items-center gap-1.5 px-1.5">
            <TrendingUp size={15} className="text-cyan-400" />
            <span className="font-serif font-bold text-sm tracking-tight hidden sm:inline">
              Graphing Studio
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              updateSettings({
                angleMode: settings.angleMode === "rad" ? "deg" : "rad",
              })
            }
            className="px-2 py-0.5 rounded-md text-[10px] font-mono uppercase border border-cyan-400/35 bg-cyan-500/15 text-cyan-400 cursor-pointer"
            title="Toggle RAD / DEG"
          >
            {settings.angleMode}
          </button>
        </div>

        {/* Center Studio Tools */}
        <div className="flex items-center gap-1 shrink-0">
          <ToolbarBtn
            active={tool === "pan"}
            onClick={() => setTool("pan")}
            title="Pan & Trace Tool"
          >
            <Hand size={13} />
            <span className="hidden md:inline">Pan</span>
          </ToolbarBtn>
          <ToolbarBtn
            active={tool === "box-zoom"}
            onClick={() => setTool((t) => (t === "box-zoom" ? "pan" : "box-zoom"))}
            title="Box Zoom (B or Shift+Drag)"
          >
            <BoxSelect size={13} />
            <span className="hidden md:inline">Box</span>
          </ToolbarBtn>
          <ToolbarBtn
            active={tool === "tangent"}
            onClick={() => setTool((t) => (t === "tangent" ? "pan" : "tangent"))}
            title="Live Tangent & Derivative Probe (T)"
          >
            <Compass size={13} />
            <span className="hidden md:inline">Tangent</span>
          </ToolbarBtn>

          <div className="h-4 w-px mx-0.5 opacity-20 bg-current hidden sm:block" />

          <ToolbarBtn
            onClick={undo}
            disabled={history.past.length === 0}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={13} />
          </ToolbarBtn>
          <ToolbarBtn
            onClick={redo}
            disabled={history.future.length === 0}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 size={13} />
          </ToolbarBtn>

          <ToolbarBtn
            onClick={() => setScenesOpen(true)}
            title="Showcase Scenes & Formula Gallery"
          >
            <Sparkles size={13} className="text-purple-400" />
            <span className="hidden lg:inline">Scenes</span>
          </ToolbarBtn>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <ToolbarBtn
            active={settingsOpen}
            onClick={() => setSettingsOpen((o) => !o)}
            title="Graph Settings & Bounds"
          >
            <SlidersHorizontal size={13} />
          </ToolbarBtn>
          <ToolbarBtn onClick={handleShareUrl} title="Copy Shareable Permalink">
            <Share2 size={13} />
            <span className="hidden lg:inline">Share</span>
          </ToolbarBtn>
          <ToolbarBtn onClick={() => setExportOpen(true)} title="Export PNG / SVG / JSON">
            <Download size={13} />
            <span className="hidden md:inline">Export</span>
          </ToolbarBtn>
          <ToolbarBtn onClick={() => setHelpOpen(true)} title="Syntax & Shortcuts (?)">
            <HelpCircle size={13} />
          </ToolbarBtn>
          {mounted && (
            <ToolbarBtn
              onClick={() => setTheme(isDarkGlobal ? "light" : "dark")}
              title={isDarkGlobal ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDarkGlobal ? <Sun size={13} /> : <Moon size={13} />}
            </ToolbarBtn>
          )}
          <ToolbarBtn
            active={isFullscreen}
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen (F)" : "Fullscreen (F)"}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </ToolbarBtn>
        </div>
      </header>

      {/* Settings Popover */}
      <GraphSettingsPopover
        isOpen={settingsOpen}
        settings={settings}
        viewBox={viewBox}
        onUpdateSettings={updateSettings}
        onApplyViewBox={(vb) =>
          commitSnapshot((prev) => ({ ...prev, viewBox: vb }))
        }
        onResetOrigin={resetView}
        onZoomToFit={zoomToFit}
      />

      {/* Main Flex Workspace */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        <EquationSidebar
          equations={equations}
          runtime={runtime}
          activeEqId={activeEqId}
          onSetActiveEqId={setActiveEqId}
          onAddExpression={handleAddExpression}
          onAddSlider={handleAddSlider}
          onAddTable={handleAddTable}
          onAddNote={handleAddNote}
          onGenerateTableFromEq={handleGenerateTableFromEq}
          onRemove={handleRemoveEquation}
          onDuplicate={handleDuplicateEquation}
          onMove={handleMoveEquation}
          onUpdateEquation={handleUpdateEquation}
          onClearAll={() =>
            commitSnapshot((prev) => ({ ...prev, equations: [] }))
          }
          onOpenScenes={() => setScenesOpen(true)}
          onRegisterActiveInput={(el) => {
            activeInputRef.current = el;
          }}
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen((o) => !o)}
          isMobile={isMobile}
        />

        {/* Canvas Viewport Stage */}
        <div ref={stageRef} className="flex-1 min-w-0 h-full relative overflow-hidden">
          <GraphCanvas
            runtime={runtime}
            viewBox={viewBox}
            settings={settings}
            resolvedTheme={resolvedCanvasTheme}
            keyPoints={keyPoints}
            pinnedPointIds={pinnedPointIds}
            onTogglePinPoint={handleTogglePinPoint}
            tool={tool}
            activeEqId={activeEqId}
            width={stageDims.width}
            height={stageDims.height}
            onViewBoxChange={(vb: ViewBox) =>
              liveSnapshot((prev) => ({ ...prev, viewBox: vb }))
            }
            onCursorWorldChange={setCursorWorld}
          />

          {/* Compact Bottom-Left Telemetry HUD */}
          <div
            className="gc-glass absolute left-3 z-20 px-2.5 py-1 rounded-xl text-[10.5px] font-mono flex items-center gap-2.5 transition-all"
            style={{ bottom: keypadOpen ? 186 : 12 }}
          >
            {cursorWorld ? (
              <>
                <span>
                  ({formatCoordinate(cursorWorld.x, 3)},{" "}
                  {formatCoordinate(cursorWorld.y, 3)})
                </span>
                {settings.gridMode === "polar" && (
                  <span className="opacity-70 hidden sm:inline">
                    r={formatCoordinate(Math.hypot(cursorWorld.x, cursorWorld.y), 2)}{" "}
                    θ=
                    {formatCoordinate(
                      settings.angleMode === "deg"
                        ? (Math.atan2(cursorWorld.y, cursorWorld.x) * 180) / Math.PI
                        : Math.atan2(cursorWorld.y, cursorWorld.x),
                      2,
                    )}
                  </span>
                )}
              </>
            ) : (
              <span className="opacity-65">Hover canvas to trace</span>
            )}
            <span className="opacity-40">|</span>
            <span className="opacity-75">{zoomScaleLabel}</span>
            {pinnedPointIds.length > 0 && (
              <>
                <span className="opacity-40">|</span>
                <button
                  type="button"
                  onClick={() => setPinnedPointIds([])}
                  className="text-cyan-400 hover:underline cursor-pointer"
                >
                  Clear {pinnedPointIds.length} pin
                  {pinnedPointIds.length > 1 ? "s" : ""}
                </button>
              </>
            )}
          </div>

          {/* Floating Bottom-Right Quick Controls */}
          <div
            className="gc-glass absolute right-3 z-20 p-1 rounded-2xl flex flex-col gap-1 transition-all"
            style={{ bottom: keypadOpen ? 186 : 12 }}
          >
            <button
              type="button"
              onClick={() => zoomCenter(0.8)}
              className="p-2 rounded-xl hover:bg-cyan-500/15 hover:text-cyan-400 transition-colors cursor-pointer"
              title="Zoom In (+)"
              aria-label="Zoom in"
            >
              <ZoomIn size={16} />
            </button>
            <button
              type="button"
              onClick={() => zoomCenter(1.25)}
              className="p-2 rounded-xl hover:bg-cyan-500/15 hover:text-cyan-400 transition-colors cursor-pointer"
              title="Zoom Out (-)"
              aria-label="Zoom out"
            >
              <ZoomOut size={16} />
            </button>
            <button
              type="button"
              onClick={resetView}
              className="p-2 rounded-xl hover:bg-cyan-500/15 hover:text-cyan-400 transition-colors cursor-pointer"
              title="Reset Origin (0)"
              aria-label="Reset origin"
            >
              <Home size={16} />
            </button>
            <button
              type="button"
              onClick={zoomToFit}
              className="p-2 rounded-xl hover:bg-cyan-500/15 hover:text-cyan-400 transition-colors cursor-pointer"
              title="Zoom to Fit Content"
              aria-label="Zoom to fit"
            >
              <ScanSearch size={16} />
            </button>
            <div className="h-px w-full opacity-20 bg-current my-0.5" />
            <button
              type="button"
              onClick={() =>
                updateSettings({
                  gridMode: settings.gridMode === "off" ? "cartesian" : "off",
                })
              }
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                settings.gridMode !== "off"
                  ? "bg-cyan-500/20 text-cyan-400"
                  : "opacity-65 hover:opacity-100"
              }`}
              title="Toggle Grid (G)"
              aria-label="Toggle grid"
            >
              <Grid size={16} />
            </button>
            <button
              type="button"
              onClick={() => setKeypadOpen((k) => !k)}
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                keypadOpen
                  ? "bg-cyan-500 text-black font-semibold"
                  : "opacity-75 hover:opacity-100"
              }`}
              title="Virtual Math Keypad (K)"
              aria-label="Toggle math keypad"
            >
              <Keyboard size={16} />
            </button>
          </div>

          {/* Dockable Virtual Math Keypad */}
          <MathKeypad
            isOpen={keypadOpen}
            onClose={() => setKeypadOpen(false)}
            onInsert={handleKeypadInsert}
            onBackspace={handleKeypadBackspace}
            onClear={handleKeypadClear}
          />
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="gc-glass fixed bottom-5 left-1/2 -translate-x-1/2 z-[9500] px-4 py-2 rounded-full text-xs font-mono border-cyan-400/40 text-cyan-400 shadow-2xl">
          {toast}
        </div>
      )}

      {/* Modals */}
      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        width={stageDims.width}
        height={stageDims.height}
        runtime={runtime}
        viewBox={viewBox}
        settings={settings}
        resolvedTheme={resolvedCanvasTheme}
        keyPoints={keyPoints}
        activeEqId={activeEqId}
        snapshot={snapshot}
        onImportSnapshot={(imported) => {
          commitSnapshot(() => imported);
          showToast("Workspace imported");
        }}
      />
      <PresetsModal
        isOpen={scenesOpen}
        onClose={() => setScenesOpen(false)}
        onLoadScene={handleLoadScene}
        onAddSnippet={(eqText) => handleAddExpression(eqText)}
      />
      <HelpModal isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
