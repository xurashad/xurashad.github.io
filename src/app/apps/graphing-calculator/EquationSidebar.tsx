"use client";

import { memo, useMemo, useRef, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  EyeOff,
  FileText,
  Keyboard,
  Palette,
  Pause,
  Play,
  Plus,
  Sparkles,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import {
  evalExplicitAt,
  evaluateScalar,
  numericalArcLength,
  numericalIntegral,
  numericalRiemannSum,
  type CompiledItem,
  type RegressionResult,
  type WorkspaceRuntime,
} from "./lib/analysis";
import {
  compileScalarExpression,
  expressionToLatex,
  type EvalContext,
} from "./lib/mathEngine";
import { PRESET_CATEGORIES } from "./lib/presets";
import {
  COLORS,
  DEFAULT_PARAMETRIC_DOMAIN,
  DEFAULT_POLAR_DOMAIN,
  formatCoordinate,
  toFractionString,
  type Equation,
  type LineStyle,
  type RegressionModel,
  type RiemannRule,
  type SliderPlayMode,
} from "./lib/types";

export type MobileSheetMode = "collapsed" | "half" | "full";

interface Props {
  equations: Equation[];
  runtime: WorkspaceRuntime;
  activeEqId: number | null;
  onSetActiveEqId: (id: number | null) => void;
  onAddExpression: (text?: string) => void;
  onAddSlider: (name: string) => void;
  onAddTable: () => void;
  onAddNote: () => void;
  onGenerateTableFromEq: (id: number) => void;
  onRemove: (id: number) => void;
  onDuplicate: (id: number) => void;
  onMove: (id: number, dir: -1 | 1) => void;
  onUpdateEquation: (id: number, patch: Partial<Equation>) => void;
  onClearAll: () => void;
  onOpenScenes: () => void;
  onRegisterActiveInput: (el: HTMLInputElement | null) => void;
  isOpen: boolean;
  onToggle: () => void;
  isMobile: boolean;
  mobileSheetMode: MobileSheetMode;
  onSetMobileSheetMode: (mode: MobileSheetMode) => void;
  keypadOpen: boolean;
  onToggleKeypad: () => void;
  suppressNativeKeyboard: boolean;
  sidebarWidth?: number;
  showTangentOnTrace?: boolean;
  onToggleTangentOnTrace?: () => void;
}

const KATEX_CACHE_LIMIT = 240;
const katexCache = new Map<string, string>();

function renderKatexHtml(tex: string): string {
  if (!tex) return "";
  const hit = katexCache.get(tex);
  if (hit !== undefined) return hit;
  try {
    const html = katex.renderToString(tex, {
      throwOnError: false,
      displayMode: false,
      strict: false,
    });
    if (katexCache.size >= KATEX_CACHE_LIMIT) {
      const oldestKey = katexCache.keys().next().value;
      if (oldestKey !== undefined) katexCache.delete(oldestKey);
    }
    katexCache.set(tex, html);
    return html;
  } catch {
    return "";
  }
}

function getTypeLabel(type: string, op?: string): string {
  switch (type) {
    case "inequality":
      return `Inequality (y ${op ?? "<="})`;
    case "inequality-y":
      return `Inequality (x ${op ?? "<="})`;
    case "implicit-inequality":
      return "2D Region";
    case "vertical":
      return "Vertical line";
    case "horizontal":
      return "Horizontal line";
    case "explicit-y":
      return "Curve x = f(y)";
    case "polar":
      return "Polar r(θ)";
    case "parametric":
      return "Parametric (x(t), y(t))";
    case "function":
      return "Function Def";
    case "point":
      return "Point";
    case "slider":
      return "Slider";
    case "constant":
      return "Evaluate";
    case "implicit":
      return "Implicit Curve";
    case "table":
      return "Data Table";
    case "note":
      return "Note";
    default:
      return "y = f(x)";
  }
}

interface EquationRowProps {
  eq: Equation;
  index: number;
  totalCount: number;
  item: CompiledItem | undefined;
  ctx: EvalContext;
  regression: RegressionResult | undefined;
  isActive: boolean;
  isStyleOpen: boolean;
  showFraction: boolean;
  isCsvOpen: boolean;
  csvDraft: string;
  suppressNativeKeyboard: boolean;
  showTangentOnTrace: boolean;
  onSelect: (id: number) => void;
  onToggleStyle: (id: number) => void;
  onToggleFraction: (id: number) => void;
  onToggleCsv: (id: number) => void;
  onCsvDraftChange: (val: string) => void;
  onImportCsv: (eq: Equation) => void;
  onAddExpression: (text?: string) => void;
  onAddSlider: (name: string) => void;
  onGenerateTableFromEq: (id: number) => void;
  onRemove: (id: number) => void;
  onDuplicate: (id: number) => void;
  onMove: (id: number, dir: -1 | 1) => void;
  onUpdateEquation: (id: number, patch: Partial<Equation>) => void;
  onRegisterActiveInput: (el: HTMLInputElement | null) => void;
  onToggleTangentOnTrace?: () => void;
}

const EquationRow = memo(function EquationRow({
  eq,
  index,
  totalCount,
  item,
  ctx,
  regression,
  isActive,
  isStyleOpen,
  showFraction,
  isCsvOpen,
  csvDraft,
  suppressNativeKeyboard,
  showTangentOnTrace,
  onSelect,
  onToggleStyle,
  onToggleFraction,
  onToggleCsv,
  onCsvDraftChange,
  onImportCsv,
  onAddExpression,
  onAddSlider,
  onGenerateTableFromEq,
  onRemove,
  onDuplicate,
  onMove,
  onUpdateEquation,
  onRegisterActiveInput,
  onToggleTangentOnTrace,
}: EquationRowProps) {
  const compiled = item?.compiled;
  const isExplicitLike =
    compiled &&
    !compiled.error &&
    compiled.missingParams.length === 0 &&
    (compiled.type === "explicit" ||
      compiled.type === "function" ||
      compiled.type === "horizontal");
  const isDomainCurve =
    compiled &&
    !compiled.error &&
    (compiled.type === "polar" || compiled.type === "parametric");

  const latexHtml = useMemo(() => {
    if (eq.itemKind !== "expression" || !eq.text.trim()) return "";
    return renderKatexHtml(expressionToLatex(eq.text));
  }, [eq.itemKind, eq.text]);

  const regLatexHtml = useMemo(() => {
    return regression ? renderKatexHtml(regression.latex) : "";
  }, [regression]);

  const scalarVal = useMemo(() => {
    if (
      compiled?.type !== "constant" ||
      !compiled.ast ||
      compiled.missingParams.length > 0
    ) {
      return null;
    }
    return evaluateScalar(compiled.ast, ctx);
  }, [compiled, ctx]);

  const fractionStr = useMemo(() => {
    if (scalarVal === null || !Number.isFinite(scalarVal)) return null;
    return toFractionString(scalarVal);
  }, [scalarVal]);

  const integralMetrics = useMemo(() => {
    if (!isExplicitLike || !eq.integral?.enabled || !compiled?.ast) {
      return null;
    }
    const fnNames = new Set(Object.keys(ctx.functions));
    const sliderNames = new Set(Object.keys(ctx.sliders));
    const aAst = compileScalarExpression(eq.integral.aText, fnNames, sliderNames).ast;
    const bAst = compileScalarExpression(eq.integral.bText, fnNames, sliderNames).ast;
    const aVal = aAst ? evaluateScalar(aAst, ctx) : NaN;
    const bVal = bAst ? evaluateScalar(bAst, ctx) : NaN;
    if (!Number.isFinite(aVal) || !Number.isFinite(bVal)) return null;

    const ast = compiled.ast;
    const dom = compiled.domainConditions;
    const fn = (x: number) => evalExplicitAt(ast, ctx, x, dom);
    const area = numericalIntegral(fn, aVal, bVal, 16);
    const arcLength = numericalArcLength(fn, aVal, bVal);

    let riemannSumVal: number | null = null;
    if (eq.integral.riemannEnabled) {
      const lo = Math.min(aVal, bVal);
      const hi = Math.max(aVal, bVal);
      const n = eq.integral.riemannN ?? 12;
      const rule = eq.integral.riemannRule ?? "mid";
      riemannSumVal = numericalRiemannSum(fn, lo, hi, n, rule).sum;
    }
    return { area, arcLength, riemannSumVal };
  }, [isExplicitLike, eq.integral, compiled, ctx]);

  return (
    <div
      onClick={() => onSelect(eq.id)}
      className="rounded-xl border transition-all overflow-hidden"
      style={{
        background: isActive ? "var(--gc-card-active)" : "var(--gc-card-bg)",
        borderColor: compiled?.error
          ? "rgba(244, 63, 94, 0.55)"
          : isActive
            ? "var(--gc-accent)"
            : "var(--gc-border)",
      }}
    >
      {/* Note Card */}
      {eq.itemKind === "note" ? (
        <div className="p-2.5 flex items-start gap-2">
          <span className="text-[10px] font-mono opacity-45 pt-1 w-4 text-right shrink-0">
            {index + 1}
          </span>
          <textarea
            value={eq.text}
            onChange={(e) => onUpdateEquation(eq.id, { text: e.target.value })}
            placeholder="Write a mathematical note or observation..."
            rows={2}
            className="gc-mobile-input flex-1 min-w-0 bg-transparent text-xs leading-relaxed resize-y focus:outline-none gc-selectable"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove(eq.id);
            }}
            className="p-2 md:p-1 rounded opacity-45 hover:opacity-100 hover:text-rose-400 cursor-pointer touch-manipulation"
            aria-label="Delete note"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ) : eq.itemKind === "table" ? (
        /* Data Table & Regression Card */
        <div className="p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono opacity-45 w-4 text-right">
                {index + 1}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateEquation(eq.id, { visible: !eq.visible });
                }}
                className="w-7 h-7 md:w-5 md:h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
                style={{
                  backgroundColor: eq.visible ? eq.color : "transparent",
                  border: `2px solid ${eq.color}`,
                }}
                title={eq.visible ? "Hide table" : "Show table"}
              >
                {!eq.visible && <EyeOff size={10} />}
              </button>
              <span className="text-xs font-semibold">Data Table</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleStyle(eq.id);
                }}
                className="p-2 md:p-1 rounded opacity-60 hover:opacity-100 cursor-pointer touch-manipulation"
                title="Table color"
              >
                <Palette size={14} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(eq.id);
                }}
                className="p-2 md:p-1 rounded opacity-55 hover:opacity-100 hover:text-rose-400 cursor-pointer touch-manipulation"
                title="Delete table"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          {/* Table grid with >=40px mobile touch targets */}
          <div
            className="rounded-lg border overflow-hidden"
            style={{ borderColor: "var(--gc-border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="grid grid-cols-[1fr_1fr_40px] md:grid-cols-[1fr_1fr_28px] text-[10px] font-mono uppercase opacity-60 px-2 py-1 border-b"
              style={{ borderColor: "var(--gc-border)" }}
            >
              <span>x</span>
              <span>y</span>
              <span />
            </div>
            <div
              className="max-h-44 overflow-y-auto gc-scroll divide-y"
              style={{ borderColor: "var(--gc-border)" }}
            >
              {(eq.tableRows ?? []).map((row, rIdx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-[1fr_1fr_40px] md:grid-cols-[1fr_1fr_28px] items-center"
                >
                  <input
                    type="text"
                    value={row.x}
                    onChange={(e) => {
                      const nextRows = (eq.tableRows ?? []).map((r, i) =>
                        i === rIdx ? { ...r, x: e.target.value } : r,
                      );
                      onUpdateEquation(eq.id, { tableRows: nextRows });
                    }}
                    className="gc-mobile-input min-h-[40px] md:min-h-0 px-2 py-1 text-xs font-mono bg-transparent focus:outline-none border-r gc-selectable"
                    style={{ borderColor: "var(--gc-border)" }}
                  />
                  <input
                    type="text"
                    value={row.y}
                    onChange={(e) => {
                      const nextRows = (eq.tableRows ?? []).map((r, i) =>
                        i === rIdx ? { ...r, y: e.target.value } : r,
                      );
                      onUpdateEquation(eq.id, { tableRows: nextRows });
                    }}
                    className="gc-mobile-input min-h-[40px] md:min-h-0 px-2 py-1 text-xs font-mono bg-transparent focus:outline-none gc-selectable"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const nextRows = (eq.tableRows ?? []).filter((_, i) => i !== rIdx);
                      onUpdateEquation(eq.id, { tableRows: nextRows });
                    }}
                    className="w-10 h-10 md:w-7 md:h-7 text-sm md:text-[12px] opacity-45 hover:opacity-100 hover:text-rose-400 flex items-center justify-center cursor-pointer touch-manipulation"
                    title="Remove row"
                    aria-label="Remove row"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Table Controls with >=40px mobile touch targets */}
          <div
            className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateEquation(eq.id, {
                    tableRows: [
                      ...(eq.tableRows ?? []),
                      { id: `r-${Date.now()}`, x: "", y: "" },
                    ],
                  })
                }
                className="min-h-[40px] md:min-h-0 px-3 md:px-2 py-1 md:py-0.5 rounded-lg md:rounded border text-xs md:text-[10px] font-mono cursor-pointer touch-manipulation"
                style={{ borderColor: "var(--gc-border)" }}
              >
                + Row
              </button>
              <button
                type="button"
                onClick={() => onToggleCsv(eq.id)}
                className="min-h-[40px] md:min-h-0 px-3 md:px-2 py-1 md:py-0.5 rounded-lg md:rounded border text-xs md:text-[10px] font-mono cursor-pointer touch-manipulation"
                style={{ borderColor: "var(--gc-border)" }}
              >
                Paste CSV
              </button>
              <label className="inline-flex items-center gap-1.5 min-h-[40px] md:min-h-0 text-[11px] md:text-[10px] font-mono opacity-80 cursor-pointer ml-1 touch-manipulation">
                <input
                  type="checkbox"
                  checked={Boolean(eq.tableConnectLines)}
                  onChange={(e) =>
                    onUpdateEquation(eq.id, { tableConnectLines: e.target.checked })
                  }
                  className="accent-cyan-400 w-4 h-4 md:w-3.5 md:h-3.5"
                />
                Lines
              </label>
            </div>

            <select
              value={eq.regressionModel ?? "none"}
              onChange={(e) =>
                onUpdateEquation(eq.id, {
                  regressionModel: e.target.value as RegressionModel,
                })
              }
              className="min-h-[40px] md:min-h-0 px-2 md:px-1.5 py-1 md:py-0.5 rounded-lg md:rounded border text-xs md:text-[10px] font-mono bg-transparent cursor-pointer focus:outline-none"
              style={{
                borderColor: "var(--gc-border)",
                background: "var(--gc-sidebar-bg)",
              }}
              aria-label="Regression model"
            >
              <option value="none">Fit: None</option>
              <option value="linear">Fit: Linear</option>
              <option value="quadratic">Fit: Quadratic</option>
              <option value="cubic">Fit: Cubic</option>
              <option value="exponential">Fit: Exponential</option>
              <option value="power">Fit: Power</option>
              <option value="logarithmic">Fit: Logarithmic</option>
            </select>
          </div>

          {isCsvOpen && (
            <div className="space-y-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
              <textarea
                value={csvDraft}
                onChange={(e) => onCsvDraftChange(e.target.value)}
                rows={3}
                placeholder="Paste x, y rows (comma/tab/space separated)&#10;0, 1&#10;1, 2.5&#10;2, 4.1"
                className="w-full p-2 rounded-lg border text-[11px] font-mono bg-transparent focus:outline-none gc-selectable"
                style={{ borderColor: "var(--gc-border)" }}
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleCsv(eq.id)}
                  className="min-h-[40px] md:min-h-0 px-3 md:px-2 py-1 md:py-0.5 text-xs md:text-[10px] rounded border cursor-pointer touch-manipulation"
                  style={{ borderColor: "var(--gc-border)" }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => onImportCsv(eq)}
                  className="min-h-[40px] md:min-h-0 px-3 md:px-2 py-1 md:py-0.5 text-xs md:text-[10px] rounded bg-cyan-500 text-black font-semibold cursor-pointer touch-manipulation"
                >
                  Apply CSV
                </button>
              </div>
            </div>
          )}

          {regression && (
            <div
              className="p-2 rounded-lg border space-y-1"
              style={{
                borderColor: "var(--gc-border)",
                background: "var(--gc-input-bg)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {regLatexHtml && (
                <div
                  className="gc-katex text-xs"
                  dangerouslySetInnerHTML={{ __html: regLatexHtml }}
                />
              )}
              <div className="flex items-center justify-between text-[10px] font-mono opacity-80">
                <span>
                  R² = {regression.r2.toFixed(5)} · RMSE = {regression.rmse.toFixed(4)}
                </span>
                <button
                  type="button"
                  onClick={() => onAddExpression(regression.formulaText)}
                  className="px-2 py-1 md:px-1.5 md:py-0.5 rounded bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 cursor-pointer touch-manipulation"
                >
                  Plot
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Standard Expression / Slider Card */
        <>
          <div className="flex items-start gap-2 p-2.5">
            <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0">
              <span className="text-[10px] font-mono opacity-40 leading-none">
                {index + 1}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateEquation(eq.id, { visible: !eq.visible });
                }}
                className="w-7 h-7 md:w-5 md:h-5 rounded-full flex items-center justify-center transition-transform hover:scale-110 cursor-pointer touch-manipulation"
                style={{
                  backgroundColor: eq.visible ? eq.color : "transparent",
                  border: `2px solid ${eq.color}`,
                }}
                title={eq.visible ? "Hide" : "Show"}
                aria-label={`Toggle visibility ${index + 1}`}
              >
                {!eq.visible && <EyeOff size={11} />}
              </button>
            </div>

            <div className="flex-1 min-w-0">
              <input
                type="text"
                value={eq.text}
                inputMode={suppressNativeKeyboard ? "none" : "text"}
                onFocus={(e) => {
                  onSelect(eq.id);
                  onRegisterActiveInput(e.currentTarget);
                }}
                onClick={(e) => onRegisterActiveInput(e.currentTarget)}
                onChange={(e) => onUpdateEquation(eq.id, { text: e.target.value })}
                placeholder="e.g. y = sin(x), r = 4cos(3theta), a = 2"
                className="gc-mobile-input w-full bg-transparent text-base md:text-sm font-mono focus:outline-none gc-selectable"
                style={{
                  color: compiled?.error ? "var(--gc-danger-text)" : "var(--gc-text)",
                }}
                spellCheck={false}
              />

              {/* Live KaTeX Preview & Scalar Readout */}
              {latexHtml && !compiled?.error && eq.text.trim() && (
                <div className="mt-1 flex items-center justify-between gap-2">
                  <div
                    className="gc-katex opacity-85 flex-1 min-w-0"
                    dangerouslySetInnerHTML={{ __html: latexHtml }}
                  />
                  {scalarVal !== null && Number.isFinite(scalarVal) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (fractionStr) onToggleFraction(eq.id);
                      }}
                      title={fractionStr ? "Click to toggle decimal/fraction" : undefined}
                      className="px-1.5 py-0.5 rounded font-mono text-[11px] font-semibold shrink-0 cursor-pointer"
                      style={{
                        background: "var(--gc-accent-bg)",
                        color: "var(--gc-accent)",
                      }}
                    >
                      ={" "}
                      {showFraction && fractionStr
                        ? fractionStr
                        : formatCoordinate(scalarVal, 6)}
                    </button>
                  )}
                </div>
              )}

              {/* Type Badge / Error */}
              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                <span className="text-[9.5px] font-mono uppercase opacity-50">
                  {getTypeLabel(compiled?.type ?? "explicit", compiled?.inequalityOp)}
                </span>
                {compiled?.error && (
                  <span
                    className="text-[10px] font-mono truncate"
                    style={{ color: "var(--gc-danger-text)" }}
                  >
                    · {compiled.error}
                  </span>
                )}
              </div>
            </div>

            {/* Row Actions */}
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleStyle(eq.id);
                }}
                className="p-2 md:p-1 rounded-lg opacity-60 hover:opacity-100 cursor-pointer touch-manipulation"
                title="Style & Calculus tools"
              >
                <Palette size={14} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMove(eq.id, -1);
                }}
                disabled={index === 0}
                className="hidden md:inline-flex p-1 rounded opacity-35 hover:opacity-100 disabled:opacity-15 cursor-pointer"
                title="Move up"
              >
                <ArrowUp size={12} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMove(eq.id, 1);
                }}
                disabled={index === totalCount - 1}
                className="hidden md:inline-flex p-1 rounded opacity-35 hover:opacity-100 disabled:opacity-15 cursor-pointer"
                title="Move down"
              >
                <ArrowDown size={12} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate(eq.id);
                }}
                className="hidden md:inline-flex p-1 rounded opacity-40 hover:opacity-100 cursor-pointer"
                title="Duplicate"
              >
                <Copy size={12} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(eq.id);
                }}
                className="p-2 md:p-1 rounded-lg opacity-55 hover:opacity-100 hover:text-rose-500 cursor-pointer touch-manipulation"
                title="Delete"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          {/* Auto "Add Slider" Bar */}
          {compiled && compiled.missingParams.length > 0 && (
            <div
              className="px-3 py-1.5 border-t flex items-center gap-1.5 flex-wrap text-[11px]"
              style={{
                borderColor: "var(--gc-border)",
                background: "var(--gc-input-bg)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <span className="font-mono opacity-65">Add slider:</span>
              {compiled.missingParams.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onAddSlider(p)}
                  className="px-2 py-0.5 rounded-md border font-mono font-semibold cursor-pointer"
                  style={{
                    background: "var(--gc-accent-bg)",
                    color: "var(--gc-accent)",
                    borderColor: "var(--gc-accent-border)",
                  }}
                >
                  {p}
                </button>
              ))}
              {compiled.missingParams.length > 1 && (
                <button
                  type="button"
                  onClick={() => compiled.missingParams.forEach((p) => onAddSlider(p))}
                  className="px-2 py-0.5 rounded-md border font-mono cursor-pointer"
                  style={{
                    background: "rgba(168, 85, 247, 0.14)",
                    color: "var(--gc-fn-text)",
                    borderColor: "rgba(168, 85, 247, 0.32)",
                  }}
                >
                  all
                </button>
              )}
            </div>
          )}

          {/* Polar / Parametric Domain Bounds */}
          {isDomainCurve && (
            <div
              className="px-3 py-1.5 border-t flex items-center gap-1.5 text-[11px] font-mono"
              style={{ borderColor: "var(--gc-border)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <span className="opacity-60">
                {compiled?.type === "polar" ? "θ ∈" : "t ∈"}
              </span>
              <input
                type="text"
                value={
                  (
                    eq.domain ??
                    (compiled?.type === "polar"
                      ? DEFAULT_POLAR_DOMAIN
                      : DEFAULT_PARAMETRIC_DOMAIN)
                  ).minText
                }
                onChange={(e) => {
                  const base =
                    eq.domain ??
                    (compiled?.type === "polar"
                      ? DEFAULT_POLAR_DOMAIN
                      : DEFAULT_PARAMETRIC_DOMAIN);
                  onUpdateEquation(eq.id, {
                    domain: { ...base, minText: e.target.value },
                  });
                }}
                className="w-16 px-1.5 py-0.5 rounded border bg-transparent text-center focus:outline-none"
                style={{ borderColor: "var(--gc-border)" }}
              />
              <span className="opacity-50">to</span>
              <input
                type="text"
                value={
                  (
                    eq.domain ??
                    (compiled?.type === "polar"
                      ? DEFAULT_POLAR_DOMAIN
                      : DEFAULT_PARAMETRIC_DOMAIN)
                  ).maxText
                }
                onChange={(e) => {
                  const base =
                    eq.domain ??
                    (compiled?.type === "polar"
                      ? DEFAULT_POLAR_DOMAIN
                      : DEFAULT_PARAMETRIC_DOMAIN);
                  onUpdateEquation(eq.id, {
                    domain: { ...base, maxText: e.target.value },
                  });
                }}
                className="w-16 px-1.5 py-0.5 rounded border bg-transparent text-center focus:outline-none"
                style={{ borderColor: "var(--gc-border)" }}
              />
            </div>
          )}

          {/* Definite Integral & Riemann Sum Controls */}
          {isExplicitLike && eq.integral?.enabled && (
            <div
              className="px-3 py-2 border-t space-y-2 text-[11px] font-mono"
              style={{
                borderColor: "var(--gc-border)",
                background: "var(--gc-input-bg)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="opacity-70">∫ from</span>
                <input
                  type="text"
                  value={eq.integral.aText}
                  onChange={(e) =>
                    onUpdateEquation(eq.id, {
                      integral: { ...eq.integral!, aText: e.target.value },
                    })
                  }
                  className="w-14 px-1.5 py-0.5 rounded border bg-transparent text-center focus:outline-none"
                  style={{ borderColor: "var(--gc-border)" }}
                />
                <span className="opacity-70">to</span>
                <input
                  type="text"
                  value={eq.integral.bText}
                  onChange={(e) =>
                    onUpdateEquation(eq.id, {
                      integral: { ...eq.integral!, bText: e.target.value },
                    })
                  }
                  className="w-14 px-1.5 py-0.5 rounded border bg-transparent text-center focus:outline-none"
                  style={{ borderColor: "var(--gc-border)" }}
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEquation(eq.id, {
                      integral: { ...eq.integral!, enabled: false },
                    })
                  }
                  className="ml-auto text-[10px] opacity-60 hover:opacity-100 cursor-pointer"
                >
                  Hide
                </button>
              </div>

              {integralMetrics && Number.isFinite(integralMetrics.area) && (
                <div className="flex items-center justify-between text-[10.5px] text-cyan-400">
                  <span>∫ Area = {formatCoordinate(integralMetrics.area, 5)}</span>
                  {Number.isFinite(integralMetrics.arcLength) && (
                    <span className="opacity-80">
                      Arc L = {formatCoordinate(integralMetrics.arcLength, 4)}
                    </span>
                  )}
                </div>
              )}

              {/* Riemann Sum Sub-Panel */}
              <div
                className="pt-1.5 border-t space-y-1.5"
                style={{ borderColor: "var(--gc-border)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[10.5px]">
                    <input
                      type="checkbox"
                      checked={Boolean(eq.integral.riemannEnabled)}
                      onChange={(e) =>
                        onUpdateEquation(eq.id, {
                          integral: {
                            ...eq.integral!,
                            riemannEnabled: e.target.checked,
                            riemannN: eq.integral!.riemannN ?? 12,
                            riemannRule: eq.integral!.riemannRule ?? "mid",
                          },
                        })
                      }
                      className="accent-cyan-400"
                    />
                    <span>Riemann Sum Overlay</span>
                  </label>
                  {eq.integral.riemannEnabled && (
                    <div className="flex items-center gap-0.5">
                      {(["left", "mid", "right"] as RiemannRule[]).map((rule) => (
                        <button
                          key={rule}
                          type="button"
                          onClick={() =>
                            onUpdateEquation(eq.id, {
                              integral: { ...eq.integral!, riemannRule: rule },
                            })
                          }
                          className={`px-1.5 py-0.5 rounded border text-[9.5px] uppercase cursor-pointer ${
                            (eq.integral!.riemannRule ?? "mid") === rule
                              ? "border-cyan-400 bg-cyan-500/20 text-cyan-400"
                              : "opacity-65"
                          }`}
                          style={{
                            borderColor:
                              (eq.integral!.riemannRule ?? "mid") === rule
                                ? undefined
                                : "var(--gc-border)",
                          }}
                        >
                          {rule}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {eq.integral.riemannEnabled && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] opacity-70 w-10 shrink-0">
                        N = {eq.integral.riemannN ?? 12}
                      </span>
                      <input
                        type="range"
                        min={2}
                        max={80}
                        step={1}
                        value={eq.integral.riemannN ?? 12}
                        onChange={(e) =>
                          onUpdateEquation(eq.id, {
                            integral: {
                              ...eq.integral!,
                              riemannN: parseInt(e.target.value, 10),
                            },
                          })
                        }
                        className="gc-range flex-1"
                      />
                    </div>
                    {integralMetrics?.riemannSumVal !== null &&
                      integralMetrics?.riemannSumVal !== undefined &&
                      Number.isFinite(integralMetrics.riemannSumVal) && (
                        <div className="flex items-center justify-between text-[10px] opacity-85">
                          <span>
                            Rₙ ≈{" "}
                            <strong className="text-cyan-400">
                              {formatCoordinate(integralMetrics.riemannSumVal, 5)}
                            </strong>
                          </span>
                          {Number.isFinite(integralMetrics.area) && (
                            <span className="opacity-70">
                              Δ ={" "}
                              {formatCoordinate(
                                Math.abs(
                                  integralMetrics.riemannSumVal - integralMetrics.area,
                                ),
                                4,
                              )}
                            </span>
                          )}
                        </div>
                      )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Interactive Slider Controls */}
          {eq.slider && (
            <div
              className="px-3 pb-2.5 pt-1.5 border-t space-y-2"
              style={{
                borderColor: "var(--gc-border)",
                background: "var(--gc-input-bg)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-mono">
                <span className="font-semibold" style={{ color: "var(--gc-accent)" }}>
                  {eq.slider.name} = {formatCoordinate(eq.slider.value, 3)}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const modes: SliderPlayMode[] = ["bounce", "loop", "once"];
                      const cur = eq.slider?.playMode ?? "bounce";
                      const next = modes[(modes.indexOf(cur) + 1) % modes.length];
                      onUpdateEquation(eq.id, {
                        slider: { ...eq.slider!, playMode: next },
                      });
                    }}
                    className="px-1.5 py-1 md:py-0.5 rounded border text-[10px] opacity-80 hover:opacity-100 cursor-pointer"
                    style={{ borderColor: "var(--gc-border)" }}
                    title="Cycle animation mode (Bounce / Loop / Once)"
                  >
                    {eq.slider.playMode === "loop"
                      ? "Loop →"
                      : eq.slider.playMode === "once"
                        ? "Once ⇥"
                        : "Bounce ↔"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const speeds = [0.5, 1, 2];
                      const cur = eq.slider?.speed ?? 1;
                      const next = speeds[(speeds.indexOf(cur) + 1) % speeds.length] ?? 1;
                      onUpdateEquation(eq.id, {
                        slider: { ...eq.slider!, speed: next },
                      });
                    }}
                    className="px-1.5 py-1 md:py-0.5 rounded border text-[10px] opacity-80 hover:opacity-100 cursor-pointer"
                    style={{ borderColor: "var(--gc-border)" }}
                    title="Animation speed"
                  >
                    {eq.slider.speed ?? 1}×
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateEquation(eq.id, {
                        slider: {
                          ...eq.slider!,
                          isPlaying: !eq.slider!.isPlaying,
                        },
                      })
                    }
                    className="px-2 py-1 md:py-0.5 rounded border flex items-center gap-1 text-[10px] cursor-pointer"
                    style={{
                      background: eq.slider.isPlaying
                        ? "rgba(245, 158, 11, 0.16)"
                        : "var(--gc-accent-bg)",
                      color: eq.slider.isPlaying
                        ? "var(--gc-op-text)"
                        : "var(--gc-accent)",
                      borderColor: eq.slider.isPlaying
                        ? "rgba(245, 158, 11, 0.45)"
                        : "var(--gc-accent-border)",
                    }}
                  >
                    {eq.slider.isPlaying ? <Pause size={10} /> : <Play size={10} />}
                    <span>{eq.slider.isPlaying ? "Pause" : "Play"}</span>
                  </button>
                </div>
              </div>

              <input
                type="range"
                min={eq.slider.min}
                max={eq.slider.max}
                step={eq.slider.step}
                value={eq.slider.value}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onUpdateEquation(eq.id, {
                    text: `${eq.slider!.name} = ${formatCoordinate(val, 4)}`,
                    slider: { ...eq.slider!, value: val },
                  });
                }}
                className="gc-range"
              />

              <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono">
                <label className="flex items-center gap-1 opacity-75">
                  <span>min</span>
                  <input
                    type="number"
                    value={eq.slider.min}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v)) {
                        onUpdateEquation(eq.id, {
                          slider: { ...eq.slider!, min: v },
                        });
                      }
                    }}
                    className="gc-mobile-input w-full px-1 py-0.5 rounded border bg-transparent focus:outline-none"
                    style={{ borderColor: "var(--gc-border)" }}
                  />
                </label>
                <label className="flex items-center gap-1 opacity-75">
                  <span>max</span>
                  <input
                    type="number"
                    value={eq.slider.max}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v)) {
                        onUpdateEquation(eq.id, {
                          slider: { ...eq.slider!, max: v },
                        });
                      }
                    }}
                    className="gc-mobile-input w-full px-1 py-0.5 rounded border bg-transparent focus:outline-none"
                    style={{ borderColor: "var(--gc-border)" }}
                  />
                </label>
                <label className="flex items-center gap-1 opacity-75">
                  <span>step</span>
                  <input
                    type="number"
                    value={eq.slider.step}
                    min={0.001}
                    step="any"
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v) && v > 0) {
                        onUpdateEquation(eq.id, {
                          slider: { ...eq.slider!, step: v },
                        });
                      }
                    }}
                    className="gc-mobile-input w-full px-1 py-0.5 rounded border bg-transparent focus:outline-none"
                    style={{ borderColor: "var(--gc-border)" }}
                  />
                </label>
              </div>
            </div>
          )}
        </>
      )}

      {/* Style & Calculus Tools Popover */}
      {isStyleOpen && eq.itemKind !== "note" && (
        <div
          className="px-3 py-2.5 border-t space-y-2.5 text-[11px]"
          style={{
            borderColor: "var(--gc-border)",
            background: "var(--gc-input-bg)",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-wrap gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onUpdateEquation(eq.id, { color: c })}
                className={`w-5 h-5 rounded-full border transition-transform hover:scale-115 cursor-pointer ${
                  eq.color === c ? "ring-2 ring-white scale-110" : "border-black/40"
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Color ${c}`}
              />
            ))}
          </div>

          {eq.itemKind === "expression" && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1">
                  {(["solid", "dashed", "dotted"] as LineStyle[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onUpdateEquation(eq.id, { lineStyle: st })}
                      className={`px-2 py-0.5 rounded border text-[10px] font-mono capitalize cursor-pointer ${
                        eq.lineStyle === st
                          ? "border-cyan-400 bg-cyan-500/20 text-cyan-400"
                          : "opacity-65"
                      }`}
                      style={{
                        borderColor: eq.lineStyle === st ? undefined : "var(--gc-border)",
                      }}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[10px]">
                  <span className="opacity-60">W</span>
                  <input
                    type="range"
                    min={1.2}
                    max={5}
                    step={0.2}
                    value={eq.lineWidth}
                    onChange={(e) =>
                      onUpdateEquation(eq.id, {
                        lineWidth: parseFloat(e.target.value),
                      })
                    }
                    className="w-16 gc-range"
                  />
                </div>
              </div>

              {isExplicitLike && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateEquation(eq.id, {
                        showDerivative: !eq.showDerivative,
                      })
                    }
                    className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
                      eq.showDerivative
                        ? "border-cyan-400 bg-cyan-500/20 text-cyan-400"
                        : "opacity-75"
                    }`}
                    style={{
                      borderColor: eq.showDerivative ? undefined : "var(--gc-border)",
                    }}
                  >
                    Plot f&apos;(x)
                  </button>
                  {onToggleTangentOnTrace && (
                    <button
                      type="button"
                      onClick={onToggleTangentOnTrace}
                      className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
                        showTangentOnTrace
                          ? "border-cyan-400 bg-cyan-500/20 text-cyan-400"
                          : "opacity-75"
                      }`}
                      style={{
                        borderColor: showTangentOnTrace ? undefined : "var(--gc-border)",
                      }}
                    >
                      Tangent Line
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateEquation(eq.id, {
                        integral: {
                          enabled: !(eq.integral?.enabled ?? false),
                          aText: eq.integral?.aText ?? "0",
                          bText: eq.integral?.bText ?? "2",
                          riemannEnabled: eq.integral?.riemannEnabled ?? false,
                          riemannN: eq.integral?.riemannN ?? 12,
                          riemannRule: eq.integral?.riemannRule ?? "mid",
                        },
                      })
                    }
                    className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
                      eq.integral?.enabled
                        ? "border-cyan-400 bg-cyan-500/20 text-cyan-400"
                        : "opacity-75"
                    }`}
                    style={{
                      borderColor: eq.integral?.enabled ? undefined : "var(--gc-border)",
                    }}
                  >
                    ∫ Area / Riemann
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onGenerateTableFromEq(eq.id);
                      onToggleStyle(eq.id);
                    }}
                    className="px-2 py-1 rounded border text-[10px] font-mono opacity-80 hover:opacity-100 cursor-pointer"
                    style={{ borderColor: "var(--gc-border)" }}
                  >
                    Make Table
                  </button>
                </div>
              )}
            </>
          )}

          {/* Mobile-only reorder & duplicate actions inside Style tray */}
          <div
            className="flex md:hidden items-center justify-between gap-1.5 pt-2 border-t"
            style={{ borderColor: "var(--gc-border)" }}
          >
            <button
              type="button"
              onClick={() => onMove(eq.id, -1)}
              disabled={index === 0}
              className="flex-1 min-h-[40px] py-1.5 rounded-lg border text-[11px] font-mono inline-flex items-center justify-center gap-1 disabled:opacity-30 cursor-pointer touch-manipulation"
              style={{ borderColor: "var(--gc-border)" }}
            >
              <ArrowUp size={12} />
              <span>Up</span>
            </button>
            <button
              type="button"
              onClick={() => onMove(eq.id, 1)}
              disabled={index === totalCount - 1}
              className="flex-1 min-h-[40px] py-1.5 rounded-lg border text-[11px] font-mono inline-flex items-center justify-center gap-1 disabled:opacity-30 cursor-pointer touch-manipulation"
              style={{ borderColor: "var(--gc-border)" }}
            >
              <ArrowDown size={12} />
              <span>Down</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onDuplicate(eq.id);
                onToggleStyle(eq.id);
              }}
              className="flex-1 min-h-[40px] py-1.5 rounded-lg border text-[11px] font-mono inline-flex items-center justify-center gap-1 cursor-pointer touch-manipulation"
              style={{ borderColor: "var(--gc-border)" }}
            >
              <Copy size={12} />
              <span>Copy</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

export function EquationSidebar({
  equations,
  runtime,
  activeEqId,
  onSetActiveEqId,
  onAddExpression,
  onAddSlider,
  onAddTable,
  onAddNote,
  onGenerateTableFromEq,
  onRemove,
  onDuplicate,
  onMove,
  onUpdateEquation,
  onClearAll,
  onOpenScenes,
  onRegisterActiveInput,
  isOpen,
  onToggle,
  isMobile,
  mobileSheetMode,
  onSetMobileSheetMode,
  keypadOpen,
  onToggleKeypad,
  suppressNativeKeyboard,
  sidebarWidth = 360,
  showTangentOnTrace = false,
  onToggleTangentOnTrace,
}: Props) {
  const [quickInput, setQuickInput] = useState("");
  const [styleMenuEqId, setStyleMenuEqId] = useState<number | null>(null);
  const [fractionMap, setFractionMap] = useState<Record<number, boolean>>({});
  const [csvOpenId, setCsvOpenId] = useState<number | null>(null);
  const [csvDraft, setCsvDraft] = useState("");
  const [snippetCatIdx, setSnippetCatIdx] = useState(0);
  const quickInputRef = useRef<HTMLInputElement>(null);
  const sheetDragStartYRef = useRef<number | null>(null);

  const itemMap = useMemo(() => {
    const m = new Map<number, CompiledItem>();
    for (const item of runtime.items) m.set(item.equation.id, item);
    return m;
  }, [runtime]);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const t = quickInput.trim();
    if (!t) return;
    onAddExpression(t);
    setQuickInput("");
  };

  const handleImportCsv = (eq: Equation) => {
    const lines = csvDraft
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsedRows = lines
      .map((line, idx) => {
        const parts = line.split(/[,\t;\s]+/).filter(Boolean);
        if (parts.length < 2) return null;
        return {
          id: `csv-${Date.now()}-${idx}`,
          x: parts[0],
          y: parts[1],
        };
      })
      .filter((r): r is { id: string; x: string; y: string } => Boolean(r));
    if (parsedRows.length > 0) {
      onUpdateEquation(eq.id, { tableRows: parsedRows });
    }
    setCsvOpenId(null);
    setCsvDraft("");
  };

  const handleToggleStyle = (id: number) =>
    setStyleMenuEqId((prev) => (prev === id ? null : id));

  const handleToggleFraction = (id: number) =>
    setFractionMap((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleToggleCsv = (id: number) =>
    setCsvOpenId((prev) => (prev === id ? null : id));

  if (!isMobile && !isOpen) {
    return null;
  }
  if (isMobile && mobileSheetMode === "collapsed") {
    return null;
  }

  const handleSheetTouchStart = (e: React.TouchEvent) => {
    sheetDragStartYRef.current = e.touches[0].clientY;
  };

  const handleSheetTouchEnd = (e: React.TouchEvent) => {
    if (sheetDragStartYRef.current === null) return;
    const dy = e.changedTouches[0].clientY - sheetDragStartYRef.current;
    sheetDragStartYRef.current = null;
    if (dy < -36) {
      if (mobileSheetMode === "half") onSetMobileSheetMode("full");
    } else if (dy > 36) {
      if (mobileSheetMode === "full") onSetMobileSheetMode("half");
      else if (mobileSheetMode === "half") onSetMobileSheetMode("collapsed");
    }
  };

  const mobileHeightClass =
    mobileSheetMode === "full"
      ? "flex-1 min-h-0"
      : keypadOpen
        ? "gc-mobile-sheet-half-keypad"
        : "gc-mobile-sheet-half";

  return (
    <aside
      className={`gc-sidebar flex flex-col shrink-0 transition-[height,opacity] duration-200 ease-out ${
        isMobile
          ? `w-full ${mobileHeightClass} rounded-t-2xl border-t border-r-0 relative z-20 shadow-[0_-10px_30px_rgba(0,0,0,0.35)]`
          : "h-full relative z-20"
      }`}
      style={!isMobile ? { width: sidebarWidth } : undefined}
    >
      {/* Mobile Draggable Sheet Handle */}
      {isMobile && (
        <div
          onTouchStart={handleSheetTouchStart}
          onTouchEnd={handleSheetTouchEnd}
          className="pt-2 pb-1 px-3 flex items-center justify-between cursor-grab active:cursor-grabbing touch-none"
        >
          <span className="text-[10px] font-mono uppercase opacity-55">
            Expressions ({equations.length})
          </span>
          <div className="gc-sheet-handle" />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                onSetMobileSheetMode(mobileSheetMode === "full" ? "half" : "full")
              }
              className="p-1.5 rounded-md border opacity-75 hover:opacity-100 cursor-pointer touch-manipulation"
              style={{ borderColor: "var(--gc-border)" }}
              aria-label={mobileSheetMode === "full" ? "Split view" : "Expand expressions"}
              title={mobileSheetMode === "full" ? "Split view" : "Expand expressions"}
            >
              {mobileSheetMode === "full" ? (
                <ChevronDown size={14} />
              ) : (
                <ChevronUp size={14} />
              )}
            </button>
            <button
              type="button"
              onClick={() => onSetMobileSheetMode("collapsed")}
              className="p-1.5 rounded-md border opacity-75 hover:opacity-100 cursor-pointer touch-manipulation"
              style={{ borderColor: "var(--gc-border)" }}
              aria-label="Minimize expressions sheet"
              title="Back to graph"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Top Action Strip */}
      <div
        className="px-3 py-2 border-b flex items-center justify-between gap-1.5"
        style={{ borderColor: "var(--gc-border)" }}
      >
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => onAddExpression("")}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 md:px-2 md:py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer touch-manipulation"
            style={{
              background: "var(--gc-accent-bg)",
              color: "var(--gc-accent)",
              borderColor: "var(--gc-accent-border)",
            }}
            title="Add expression"
          >
            <Plus size={12} />
            <span>Expr</span>
          </button>
          <button
            type="button"
            onClick={onAddTable}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 md:px-2 md:py-1 rounded-lg text-[11px] font-medium border hover:opacity-90 transition-colors cursor-pointer touch-manipulation"
            style={{
              background: "var(--gc-card-bg)",
              borderColor: "var(--gc-border)",
            }}
            title="Add data table & regression"
          >
            <Table2 size={12} />
            <span>Table</span>
          </button>
          <button
            type="button"
            onClick={onAddNote}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 md:px-2 md:py-1 rounded-lg text-[11px] font-medium border hover:opacity-90 transition-colors cursor-pointer touch-manipulation"
            style={{
              background: "var(--gc-card-bg)",
              borderColor: "var(--gc-border)",
            }}
            title="Add annotation note"
          >
            <FileText size={12} />
            <span>Note</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          {isMobile && (
            <button
              type="button"
              onClick={onToggleKeypad}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer touch-manipulation"
              style={{
                background: keypadOpen ? "var(--gc-accent-bg)" : "var(--gc-card-bg)",
                color: keypadOpen ? "var(--gc-accent)" : undefined,
                borderColor: keypadOpen
                  ? "var(--gc-accent-border)"
                  : "var(--gc-border)",
              }}
              title="Toggle Math Keypad"
            >
              <Keyboard size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenScenes}
            className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer"
            style={{
              background: "rgba(168, 85, 247, 0.14)",
              color: "var(--gc-fn-text)",
              borderColor: "rgba(168, 85, 247, 0.32)",
            }}
            title="Browse interactive showcase scenes & snippets"
          >
            <Sparkles size={11} />
            <span>Scenes</span>
          </button>
          {equations.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="px-2 py-1 rounded-lg text-[11px] font-mono opacity-65 hover:opacity-100 hover:text-rose-500 transition-colors cursor-pointer touch-manipulation"
              title="Clear all items"
            >
              Clear
            </button>
          )}
          {!isMobile && (
            <button
              type="button"
              onClick={onToggle}
              className="hidden p-1 rounded-lg border cursor-pointer"
              style={{ borderColor: "var(--gc-border)" }}
              aria-label="Close expressions drawer"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Expression List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2 gc-scroll">
        {equations.map((eq, index) => (
          <EquationRow
            key={eq.id}
            eq={eq}
            index={index}
            totalCount={equations.length}
            item={itemMap.get(eq.id)}
            ctx={runtime.ctx}
            regression={runtime.regressions.get(eq.id)}
            isActive={activeEqId === eq.id}
            isStyleOpen={styleMenuEqId === eq.id}
            showFraction={Boolean(fractionMap[eq.id])}
            isCsvOpen={csvOpenId === eq.id}
            csvDraft={csvOpenId === eq.id ? csvDraft : ""}
            suppressNativeKeyboard={suppressNativeKeyboard}
            showTangentOnTrace={showTangentOnTrace}
            onSelect={onSetActiveEqId}
            onToggleStyle={handleToggleStyle}
            onToggleFraction={handleToggleFraction}
            onToggleCsv={handleToggleCsv}
            onCsvDraftChange={setCsvDraft}
            onImportCsv={handleImportCsv}
            onAddExpression={onAddExpression}
            onAddSlider={onAddSlider}
            onGenerateTableFromEq={onGenerateTableFromEq}
            onRemove={onRemove}
            onDuplicate={onDuplicate}
            onMove={onMove}
            onUpdateEquation={onUpdateEquation}
            onRegisterActiveInput={onRegisterActiveInput}
            onToggleTangentOnTrace={onToggleTangentOnTrace}
          />
        ))}

        {equations.length === 0 && (
          <div className="text-center py-10 text-xs font-mono opacity-50">
            Workspace is empty. Type an expression below or open Scenes.
          </div>
        )}
      </div>

      {/* Footer Quick Add + Snippets */}
      {!(isMobile && keypadOpen) && (
        <div
          className="border-t p-2.5 space-y-2"
          style={{ borderColor: "var(--gc-border)" }}
        >
          <form onSubmit={handleQuickAdd} className="flex gap-1.5">
            <input
              ref={quickInputRef}
              type="text"
              value={quickInput}
              onFocus={(e) => onRegisterActiveInput(e.currentTarget)}
              onChange={(e) => setQuickInput(e.target.value)}
              placeholder="Type equation & press Enter..."
              className="gc-mobile-input flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono rounded-lg border focus:outline-none gc-selectable"
              style={{
                background: "var(--gc-input-bg)",
                borderColor: "var(--gc-border)",
              }}
              spellCheck={false}
            />
            <button
              type="submit"
              disabled={!quickInput.trim()}
              className="px-3 py-1.5 rounded-lg bg-cyan-500 text-black font-semibold text-xs hover:bg-cyan-400 disabled:opacity-35 cursor-pointer"
            >
              Add
            </button>
          </form>

          <div className="space-y-1">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {PRESET_CATEGORIES.map((cat, idx) => (
                <button
                  key={cat.category}
                  type="button"
                  onClick={() => setSnippetCatIdx(idx)}
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 cursor-pointer ${
                    snippetCatIdx === idx ? "font-semibold" : "opacity-60 hover:opacity-95"
                  }`}
                  style={
                    snippetCatIdx === idx
                      ? {
                          background: "var(--gc-accent-bg)",
                          color: "var(--gc-accent)",
                        }
                      : undefined
                  }
                >
                  {cat.category}
                </button>
              ))}
            </div>
            <div className="flex gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {PRESET_CATEGORIES[snippetCatIdx].items.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => onAddExpression(item.equation)}
                  title={item.equation}
                  className="text-[10px] font-mono px-2 py-0.5 rounded-md border shrink-0 hover:border-cyan-400/50 transition-colors cursor-pointer"
                  style={{
                    background: "var(--gc-card-bg)",
                    borderColor: "var(--gc-border)",
                  }}
                >
                  {item.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
