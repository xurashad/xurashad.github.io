"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calculator, Check, Copy, X } from "lucide-react";
import { ELEMENTS } from "../lib/elements";
import { getCategoryInfo, type Element } from "../lib/types";

interface Props {
  onClose: () => void;
  onSelectElement?: (el: Element) => void;
}

const ELEMENT_BY_SYMBOL = new Map<string, Element>(
  ELEMENTS.map((el) => [el.symbol, el]),
);

const PRESET_FORMULAS = [
  "H2O",
  "NaCl",
  "H2SO4",
  "C6H12O6",
  "Ca(OH)2",
  "Fe2(SO4)3",
  "K4[Fe(CN)6]",
  "CuSO4·5H2O",
];

type ParseResult =
  | { ok: true; counts: Map<string, number> }
  | { ok: false; error: string };

/**
 * Recursive-descent parser for chemical formulas.
 * Supports:
 * - Elements with optional numeric count (e.g. H2, O, Fe2)
 * - Nested parentheses & brackets: Ca(OH)2, Fe2(SO4)3, K4[Fe(CN)6]
 * - Hydrates / adducts separated by ·, •, or . (e.g. CuSO4·5H2O)
 */
function parseChemicalFormula(raw: string): ParseResult {
  const input = raw.replace(/\s+/g, "");
  if (!input) {
    return { ok: false, error: "Enter a chemical formula (e.g. H2SO4 or Fe2(SO4)3)." };
  }

  const segments = input.split(/[·•.]/);
  const totalCounts = new Map<string, number>();

  for (const seg of segments) {
    if (!seg) {
      return { ok: false, error: "Empty hydrate/adduct segment after dot." };
    }

    let i = 0;

    const readNumber = (): number | null => {
      const start = i;
      while (i < seg.length && /\d/.test(seg[i])) i++;
      if (i === start) return null;
      const n = parseInt(seg.slice(start, i), 10);
      if (!Number.isFinite(n) || n <= 0) return -1;
      return n;
    };

    const segMult = readNumber() ?? 1;
    if (segMult <= 0) {
      return { ok: false, error: "Leading coefficient must be a positive integer." };
    }

    const parseGroup = (expectedClose: string | null): Map<string, number> | string => {
      const map = new Map<string, number>();

      while (i < seg.length) {
        const ch = seg[i];

        if (ch === ")" || ch === "]") {
          if (expectedClose === ch) {
            i++;
            return map;
          }
          return `Unexpected closing bracket '${ch}' at position ${i + 1}.`;
        }

        if (ch === "(" || ch === "[") {
          const close = ch === "(" ? ")" : "]";
          i++;
          const inner = parseGroup(close);
          if (typeof inner === "string") return inner;
          if (inner.size === 0) {
            return `Empty group '${ch}${close}' is not allowed.`;
          }
          const mult = readNumber() ?? 1;
          if (mult <= 0) {
            return `Invalid subscript multiplier after '${close}'.`;
          }
          for (const [sym, cnt] of inner.entries()) {
            map.set(sym, (map.get(sym) ?? 0) + cnt * mult);
          }
          continue;
        }

        if (/[A-Z]/.test(ch)) {
          let sym = ch;
          i++;
          if (i < seg.length && /[a-z]/.test(seg[i])) {
            sym += seg[i];
            i++;
          }
          if (!ELEMENT_BY_SYMBOL.has(sym)) {
            return `Unknown element symbol '${sym}'. Check capitalization (e.g. 'Co' vs 'CO').`;
          }
          const mult = readNumber() ?? 1;
          if (mult <= 0) {
            return `Invalid atom count after '${sym}'.`;
          }
          map.set(sym, (map.get(sym) ?? 0) + mult);
          continue;
        }

        return `Unexpected character '${ch}' in '${seg}'.`;
      }

      if (expectedClose !== null) {
        return `Unclosed bracket — missing '${expectedClose}'.`;
      }
      return map;
    };

    const segMap = parseGroup(null);
    if (typeof segMap === "string") {
      return { ok: false, error: segMap };
    }
    if (segMap.size === 0) {
      return { ok: false, error: `No elements found in segment '${seg}'.` };
    }

    for (const [sym, cnt] of segMap.entries()) {
      totalCounts.set(sym, (totalCounts.get(sym) ?? 0) + cnt * segMult);
    }
  }

  return { ok: true, counts: totalCounts };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function MolarMassCalculator({ onClose, onSelectElement }: Props) {
  const [formula, setFormula] = useState("Fe2(SO4)3");
  const [activeSym, setActiveSym] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const parsed = useMemo(() => parseChemicalFormula(formula), [formula]);

  const analysis = useMemo(() => {
    if (!parsed.ok) return null;

    const rows = Array.from(parsed.counts.entries()).map(([symbol, count]) => {
      const el = ELEMENT_BY_SYMBOL.get(symbol)!;
      const subtotal = el.atomic_mass * count;
      const cat = getCategoryInfo(el.category);
      return { el, symbol, count, subtotal, color: cat.hex };
    });

    rows.sort((a, b) => b.subtotal - a.subtotal);
    const totalMass = rows.reduce((sum, r) => sum + r.subtotal, 0);
    const totalAtoms = rows.reduce((sum, r) => sum + r.count, 0);

    const divisor = rows.reduce((g, r) => gcd(g, r.count), rows[0]?.count ?? 1);
    const empirical = [...rows]
      .sort((a, b) => {
        if (a.symbol === "C") return -1;
        if (b.symbol === "C") return 1;
        if (a.symbol === "H") return -1;
        if (b.symbol === "H") return 1;
        return a.symbol.localeCompare(b.symbol);
      })
      .map((r) => {
        const reduced = r.count / divisor;
        return reduced === 1 ? r.symbol : `${r.symbol}${reduced}`;
      })
      .join("");

    const withPct = rows.map((r) => ({
      ...r,
      pct: totalMass > 0 ? (r.subtotal / totalMass) * 100 : 0,
    }));

    return { rows: withPct, totalMass, totalAtoms, empirical };
  }, [parsed]);

  const focusedRow = analysis?.rows.find((r) => r.symbol === activeSym) ?? analysis?.rows[0] ?? null;

  const handleCopyMass = async () => {
    if (!analysis) return;
    try {
      await navigator.clipboard.writeText(analysis.totalMass.toFixed(4));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Molar Mass and Chemical Formula Calculator"
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-md p-0 sm:p-4"
    >
      <div
        className="w-full max-w-2xl max-h-[92dvh] sm:max-h-[88dvh] rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#0a0e1d] border border-slate-200 dark:border-white/12 shadow-2xl flex flex-col overflow-hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.02]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center text-cyan-600 dark:text-cyan-300 shrink-0">
              <Calculator size={17} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Molar Mass Calculator
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Supports nested brackets &amp; hydrates (e.g. Fe2(SO4)3, CuSO4·5H2O)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close molar mass calculator"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {/* Input & Presets */}
          <div className="space-y-2.5">
            <label
              htmlFor="pt-molar-formula"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Chemical Formula
            </label>
            <div className="flex gap-2">
              <input
                id="pt-molar-formula"
                type="text"
                value={formula}
                onChange={(e) => setFormula(e.target.value)}
                placeholder="e.g. C6H12O6, Ca(OH)2, Fe2(SO4)3"
                spellCheck={false}
                autoComplete="off"
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl font-mono text-sm sm:text-base font-semibold border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-white/[0.04] text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              />
              {formula && (
                <button
                  type="button"
                  onClick={() => setFormula("")}
                  aria-label="Clear formula"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/[0.05] text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_FORMULAS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setFormula(preset);
                    setActiveSym(null);
                  }}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                    formula.replace(/\s+/g, "") === preset
                      ? "border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-semibold"
                      : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Error Notice */}
          {!parsed.ok && (
            <div className="px-3.5 py-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
              {parsed.error}
            </div>
          )}

          {/* Results */}
          {analysis && (
            <>
              {/* Hero Summary Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2 p-3.5 rounded-xl border border-cyan-500/30 bg-cyan-500/[0.06] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Exact Molar Mass
                    </div>
                    <div className="text-2xl font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                      {analysis.totalMass.toFixed(4)}{" "}
                      <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                        g/mol
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyMass}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:border-cyan-500/50 transition-colors"
                  >
                    {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] flex sm:flex-col justify-between">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Empirical
                    </div>
                    <div className="text-base font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                      {analysis.empirical}
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {analysis.totalAtoms} atoms · {analysis.rows.length} elem.
                  </div>
                </div>
              </div>

              {/* Stacked % Mass Bar Chart */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Mass Composition (% by Weight)
                  </span>
                  {focusedRow && (
                    <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle"
                        style={{ backgroundColor: focusedRow.color }}
                      />
                      {focusedRow.el.name} ({focusedRow.symbol}):{" "}
                      <strong>{focusedRow.pct.toFixed(2)}%</strong>
                    </span>
                  )}
                </div>

                <div className="flex w-full h-9 rounded-xl overflow-hidden border border-slate-200 dark:border-white/12 shadow-inner">
                  {analysis.rows.map((r) => {
                    const isFocused = focusedRow?.symbol === r.symbol;
                    return (
                      <button
                        key={r.symbol}
                        type="button"
                        onMouseEnter={() => setActiveSym(r.symbol)}
                        onClick={() => setActiveSym(r.symbol)}
                        title={`${r.el.name} (${r.symbol}): ${r.pct.toFixed(2)}%`}
                        aria-label={`${r.el.name} ${r.pct.toFixed(2)} percent`}
                        style={{
                          width: `${Math.max(1.5, r.pct)}%`,
                          backgroundColor: r.color,
                          opacity: isFocused ? 1 : 0.8,
                        }}
                        className="h-full flex items-center justify-center text-[10px] font-mono font-bold text-slate-950 transition-opacity border-r border-black/15 last:border-r-0 overflow-hidden"
                      >
                        {r.pct >= 11 ? `${r.symbol} ${Math.round(r.pct)}%` : r.pct >= 5 ? r.symbol : ""}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Empirical Composition Table */}
              <div className="rounded-xl border border-slate-200 dark:border-white/10 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-white/[0.03] border-b border-slate-200 dark:border-white/10 text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 px-3">Element</th>
                      <th className="py-2.5 px-2 text-right">Count</th>
                      <th className="py-2.5 px-2 text-right">Atomic Wt.</th>
                      <th className="py-2.5 px-2 text-right">Mass (g/mol)</th>
                      <th className="py-2.5 px-3 text-right">% Mass</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                    {analysis.rows.map((r) => (
                      <tr
                        key={r.symbol}
                        onMouseEnter={() => setActiveSym(r.symbol)}
                        onClick={() => setActiveSym(r.symbol)}
                        className={`transition-colors ${
                          focusedRow?.symbol === r.symbol
                            ? "bg-cyan-500/[0.07]"
                            : "hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                        }`}
                      >
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: r.color }}
                            />
                            {onSelectElement ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectElement(r.el);
                                  onClose();
                                }}
                                className="font-semibold text-slate-900 dark:text-white hover:text-cyan-600 dark:hover:text-cyan-300 text-left"
                              >
                                {r.symbol}{" "}
                                <span className="font-normal text-slate-500 dark:text-slate-400">
                                  ({r.el.name})
                                </span>
                              </button>
                            ) : (
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {r.symbol} ({r.el.name})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-slate-700 dark:text-slate-200">
                          {r.count}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-slate-500 dark:text-slate-400">
                          {r.el.atomic_mass.toFixed(3)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-medium text-slate-900 dark:text-white">
                          {r.subtotal.toFixed(4)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                          {r.pct.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
