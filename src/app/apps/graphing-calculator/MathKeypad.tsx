"use client";

import { useState } from "react";
import { ChevronDown, Delete, Keyboard } from "lucide-react";

type KeypadTab = "main" | "funcs" | "greek";

interface KeypadKey {
  label: string;
  insert?: string;
  cursorBack?: number;
  action?: "backspace" | "clear" | "close";
  tone?: "num" | "var" | "fn" | "op" | "const" | "action";
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (text: string, cursorBack?: number) => void;
  onBackspace: () => void;
  onClear: () => void;
  isMobile?: boolean;
  activeExpressionText?: string;
  onActiveExpressionChange?: (text: string) => void;
  showInlineBar?: boolean;
  useSystemKeyboard?: boolean;
  onToggleSystemKeyboard?: () => void;
}

const DESKTOP_MAIN_KEYS: KeypadKey[][] = [
  [
    { label: "x", insert: "x", tone: "var" },
    { label: "y", insert: "y", tone: "var" },
    { label: "r", insert: "r", tone: "var" },
    { label: "θ", insert: "theta", tone: "var" },
    { label: "t", insert: "t", tone: "var" },
    { label: "x²", insert: "^2", tone: "op" },
    { label: "aᵇ", insert: "^()", cursorBack: 1, tone: "op" },
    { label: "√", insert: "sqrt()", cursorBack: 1, tone: "fn" },
    { label: "|x|", insert: "abs()", cursorBack: 1, tone: "fn" },
    { label: "{ }", insert: "{}", cursorBack: 1, tone: "op" },
  ],
  [
    { label: "7", insert: "7", tone: "num" },
    { label: "8", insert: "8", tone: "num" },
    { label: "9", insert: "9", tone: "num" },
    { label: "÷", insert: "/", tone: "op" },
    { label: "×", insert: "*", tone: "op" },
    { label: "(", insert: "(", tone: "op" },
    { label: ")", insert: ")", tone: "op" },
    { label: "<", insert: "<", tone: "op" },
    { label: ">", insert: ">", tone: "op" },
    { label: "⌫", action: "backspace", tone: "action" },
  ],
  [
    { label: "4", insert: "4", tone: "num" },
    { label: "5", insert: "5", tone: "num" },
    { label: "6", insert: "6", tone: "num" },
    { label: "−", insert: "-", tone: "op" },
    { label: "+", insert: "+", tone: "op" },
    { label: "π", insert: "pi", tone: "const" },
    { label: "e", insert: "e", tone: "const" },
    { label: "≤", insert: "<=", tone: "op" },
    { label: "≥", insert: ">=", tone: "op" },
    { label: "AC", action: "clear", tone: "action" },
  ],
  [
    { label: "1", insert: "1", tone: "num" },
    { label: "2", insert: "2", tone: "num" },
    { label: "3", insert: "3", tone: "num" },
    { label: "0", insert: "0", tone: "num" },
    { label: ".", insert: ".", tone: "num" },
    { label: ",", insert: ", ", tone: "op" },
    { label: "=", insert: " = ", tone: "op" },
    { label: "!", insert: "!", tone: "op" },
    { label: "sin", insert: "sin()", cursorBack: 1, tone: "fn" },
    { label: "cos", insert: "cos()", cursorBack: 1, tone: "fn" },
  ],
];

const MOBILE_QUICK_RIBBON: KeypadKey[] = [
  { label: "r", insert: "r", tone: "var" },
  { label: "θ", insert: "theta", tone: "var" },
  { label: "t", insert: "t", tone: "var" },
  { label: "aᵇ", insert: "^()", cursorBack: 1, tone: "op" },
  { label: "|x|", insert: "abs()", cursorBack: 1, tone: "fn" },
  { label: "{ }", insert: "{}", cursorBack: 1, tone: "op" },
  { label: "<", insert: "<", tone: "op" },
  { label: ">", insert: ">", tone: "op" },
  { label: "≤", insert: "<=", tone: "op" },
  { label: "≥", insert: ">=", tone: "op" },
  { label: "e", insert: "e", tone: "const" },
  { label: "!", insert: "!", tone: "op" },
  { label: ",", insert: ", ", tone: "op" },
];

const MOBILE_MAIN_KEYS: KeypadKey[][] = [
  [
    { label: "x", insert: "x", tone: "var" },
    { label: "y", insert: "y", tone: "var" },
    { label: "x²", insert: "^2", tone: "op" },
    { label: "√", insert: "sqrt()", cursorBack: 1, tone: "fn" },
    { label: "⌫", action: "backspace", tone: "action" },
  ],
  [
    { label: "7", insert: "7", tone: "num" },
    { label: "8", insert: "8", tone: "num" },
    { label: "9", insert: "9", tone: "num" },
    { label: "÷", insert: "/", tone: "op" },
    { label: "(", insert: "(", tone: "op" },
  ],
  [
    { label: "4", insert: "4", tone: "num" },
    { label: "5", insert: "5", tone: "num" },
    { label: "6", insert: "6", tone: "num" },
    { label: "×", insert: "*", tone: "op" },
    { label: ")", insert: ")", tone: "op" },
  ],
  [
    { label: "1", insert: "1", tone: "num" },
    { label: "2", insert: "2", tone: "num" },
    { label: "3", insert: "3", tone: "num" },
    { label: "−", insert: "-", tone: "op" },
    { label: "=", insert: " = ", tone: "op" },
  ],
  [
    { label: "0", insert: "0", tone: "num" },
    { label: ".", insert: ".", tone: "num" },
    { label: "π", insert: "pi", tone: "const" },
    { label: "+", insert: "+", tone: "op" },
    { label: "AC", action: "clear", tone: "action" },
  ],
];

const DESKTOP_FUNC_KEYS: KeypadKey[][] = [
  [
    { label: "sin", insert: "sin()", cursorBack: 1, tone: "fn" },
    { label: "cos", insert: "cos()", cursorBack: 1, tone: "fn" },
    { label: "tan", insert: "tan()", cursorBack: 1, tone: "fn" },
    { label: "arcsin", insert: "arcsin()", cursorBack: 1, tone: "fn" },
    { label: "arccos", insert: "arccos()", cursorBack: 1, tone: "fn" },
    { label: "arctan", insert: "arctan()", cursorBack: 1, tone: "fn" },
    { label: "sinh", insert: "sinh()", cursorBack: 1, tone: "fn" },
    { label: "cosh", insert: "cosh()", cursorBack: 1, tone: "fn" },
    { label: "tanh", insert: "tanh()", cursorBack: 1, tone: "fn" },
    { label: "⌫", action: "backspace", tone: "action" },
  ],
  [
    { label: "ln", insert: "ln()", cursorBack: 1, tone: "fn" },
    { label: "log", insert: "log()", cursorBack: 1, tone: "fn" },
    { label: "log₂", insert: "log2()", cursorBack: 1, tone: "fn" },
    { label: "exp", insert: "exp()", cursorBack: 1, tone: "fn" },
    { label: "cbrt", insert: "cbrt()", cursorBack: 1, tone: "fn" },
    { label: "floor", insert: "floor()", cursorBack: 1, tone: "fn" },
    { label: "ceil", insert: "ceil()", cursorBack: 1, tone: "fn" },
    { label: "sign", insert: "sign()", cursorBack: 1, tone: "fn" },
    { label: "mod", insert: "mod(, )", cursorBack: 3, tone: "fn" },
    { label: "AC", action: "clear", tone: "action" },
  ],
  [
    { label: "d/dx", insert: "d/dx()", cursorBack: 1, tone: "op" },
    { label: "∫", insert: "integral(, 0, x)", cursorBack: 7, tone: "op" },
    { label: "Σ", insert: "sum(k, 1, 5, )", cursorBack: 1, tone: "op" },
    { label: "Π", insert: "prod(k, 1, 5, )", cursorBack: 1, tone: "op" },
    { label: "erf", insert: "erf()", cursorBack: 1, tone: "fn" },
    { label: "Γ", insert: "gamma()", cursorBack: 1, tone: "fn" },
    { label: "nCr", insert: "ncr(, )", cursorBack: 3, tone: "fn" },
    { label: "nPr", insert: "npr(, )", cursorBack: 3, tone: "fn" },
    { label: "min", insert: "min(, )", cursorBack: 3, tone: "fn" },
    { label: "max", insert: "max(, )", cursorBack: 3, tone: "fn" },
  ],
];

const MOBILE_FUNC_KEYS: KeypadKey[][] = [
  [
    { label: "sin", insert: "sin()", cursorBack: 1, tone: "fn" },
    { label: "cos", insert: "cos()", cursorBack: 1, tone: "fn" },
    { label: "tan", insert: "tan()", cursorBack: 1, tone: "fn" },
    { label: "⌫", action: "backspace", tone: "action" },
  ],
  [
    { label: "arcsin", insert: "arcsin()", cursorBack: 1, tone: "fn" },
    { label: "arccos", insert: "arccos()", cursorBack: 1, tone: "fn" },
    { label: "arctan", insert: "arctan()", cursorBack: 1, tone: "fn" },
    { label: "AC", action: "clear", tone: "action" },
  ],
  [
    { label: "ln", insert: "ln()", cursorBack: 1, tone: "fn" },
    { label: "log", insert: "log()", cursorBack: 1, tone: "fn" },
    { label: "exp", insert: "exp()", cursorBack: 1, tone: "fn" },
    { label: "cbrt", insert: "cbrt()", cursorBack: 1, tone: "fn" },
  ],
  [
    { label: "sinh", insert: "sinh()", cursorBack: 1, tone: "fn" },
    { label: "cosh", insert: "cosh()", cursorBack: 1, tone: "fn" },
    { label: "floor", insert: "floor()", cursorBack: 1, tone: "fn" },
    { label: "mod", insert: "mod(, )", cursorBack: 3, tone: "fn" },
  ],
  [
    { label: "d/dx", insert: "d/dx()", cursorBack: 1, tone: "op" },
    { label: "∫", insert: "integral(, 0, x)", cursorBack: 7, tone: "op" },
    { label: "Σ", insert: "sum(k, 1, 5, )", cursorBack: 1, tone: "op" },
    { label: "nCr", insert: "ncr(, )", cursorBack: 3, tone: "fn" },
  ],
];

const DESKTOP_GREEK_KEYS: KeypadKey[][] = [
  [
    { label: "α", insert: "alpha", tone: "var" },
    { label: "β", insert: "beta", tone: "var" },
    { label: "γ", insert: "gamma", tone: "var" },
    { label: "δ", insert: "delta", tone: "var" },
    { label: "ε", insert: "epsilon", tone: "var" },
    { label: "θ", insert: "theta", tone: "var" },
    { label: "λ", insert: "lambda", tone: "var" },
    { label: "μ", insert: "mu", tone: "var" },
    { label: "ω", insert: "omega", tone: "var" },
    { label: "⌫", action: "backspace", tone: "action" },
  ],
  [
    { label: "π", insert: "pi", tone: "const" },
    { label: "τ", insert: "tau", tone: "const" },
    { label: "φ", insert: "phi", tone: "const" },
    { label: "σ", insert: "sigma", tone: "var" },
    { label: "ρ", insert: "rho", tone: "var" },
    { label: "a", insert: "a", tone: "var" },
    { label: "b", insert: "b", tone: "var" },
    { label: "c", insert: "c", tone: "var" },
    { label: "k", insert: "k", tone: "var" },
    { label: "AC", action: "clear", tone: "action" },
  ],
  [
    { label: "f(x)", insert: "f(x) = ", tone: "fn" },
    { label: "f'(x)", insert: "f'(x)", tone: "fn" },
    { label: "g(x)", insert: "g(x) = ", tone: "fn" },
    { label: "n", insert: "n", tone: "var" },
    { label: "m", insert: "m", tone: "var" },
    { label: "A", insert: "A", tone: "var" },
    { label: "N", insert: "N", tone: "var" },
    { label: "( , )", insert: "(, )", cursorBack: 3, tone: "op" },
    { label: "{x≥0}", insert: " {x >= 0}", tone: "op" },
    { label: "Hide", action: "close", tone: "action" },
  ],
];

const MOBILE_GREEK_KEYS: KeypadKey[][] = [
  [
    { label: "α", insert: "alpha", tone: "var" },
    { label: "β", insert: "beta", tone: "var" },
    { label: "γ", insert: "gamma", tone: "var" },
    { label: "δ", insert: "delta", tone: "var" },
    { label: "⌫", action: "backspace", tone: "action" },
  ],
  [
    { label: "θ", insert: "theta", tone: "var" },
    { label: "λ", insert: "lambda", tone: "var" },
    { label: "μ", insert: "mu", tone: "var" },
    { label: "ω", insert: "omega", tone: "var" },
    { label: "AC", action: "clear", tone: "action" },
  ],
  [
    { label: "π", insert: "pi", tone: "const" },
    { label: "τ", insert: "tau", tone: "const" },
    { label: "φ", insert: "phi", tone: "const" },
    { label: "a", insert: "a", tone: "var" },
    { label: "b", insert: "b", tone: "var" },
  ],
  [
    { label: "c", insert: "c", tone: "var" },
    { label: "k", insert: "k", tone: "var" },
    { label: "f(x)", insert: "f(x) = ", tone: "fn" },
    { label: "f'(x)", insert: "f'(x)", tone: "fn" },
    { label: "(,)", insert: "(, )", cursorBack: 3, tone: "op" },
  ],
];

function getKeyVisuals(tone?: KeypadKey["tone"]): {
  bg: string;
  color?: string;
  extraClass: string;
} {
  switch (tone) {
    case "num":
      return { bg: "var(--gc-card-bg)", extraClass: "font-semibold" };
    case "var":
      return {
        bg: "rgba(56, 189, 248, 0.13)",
        color: "var(--gc-var-text)",
        extraClass: "font-mono italic",
      };
    case "fn":
      return {
        bg: "rgba(168, 85, 247, 0.14)",
        color: "var(--gc-fn-text)",
        extraClass: "font-mono",
      };
    case "op":
      return {
        bg: "rgba(245, 158, 11, 0.14)",
        color: "var(--gc-op-text)",
        extraClass: "font-semibold",
      };
    case "const":
      return {
        bg: "rgba(16, 185, 129, 0.14)",
        color: "var(--gc-const-text)",
        extraClass: "font-serif font-semibold",
      };
    case "action":
      return {
        bg: "rgba(244, 63, 94, 0.16)",
        color: "var(--gc-danger-text)",
        extraClass: "font-semibold",
      };
    default:
      return { bg: "var(--gc-input-bg)", extraClass: "" };
  }
}

export function MathKeypad({
  isOpen,
  onClose,
  onInsert,
  onBackspace,
  onClear,
  isMobile = false,
  activeExpressionText,
  onActiveExpressionChange,
  showInlineBar = false,
  useSystemKeyboard = false,
  onToggleSystemKeyboard,
}: Props) {
  const [tab, setTab] = useState<KeypadTab>("main");

  if (!isOpen) return null;

  const rows = isMobile
    ? tab === "main"
      ? MOBILE_MAIN_KEYS
      : tab === "funcs"
        ? MOBILE_FUNC_KEYS
        : MOBILE_GREEK_KEYS
    : tab === "main"
      ? DESKTOP_MAIN_KEYS
      : tab === "funcs"
        ? DESKTOP_FUNC_KEYS
        : DESKTOP_GREEK_KEYS;

  const gridColsClass = isMobile
    ? tab === "funcs"
      ? "grid-cols-4"
      : "grid-cols-5"
    : "grid-cols-10";

  const handleKeyPress = (k: KeypadKey, e: React.PointerEvent) => {
    e.preventDefault(); // preserve input focus & caret selection
    if (k.action === "backspace") onBackspace();
    else if (k.action === "clear") onClear();
    else if (k.action === "close") onClose();
    else if (k.insert) onInsert(k.insert, k.cursorBack);
  };

  return (
    <div
      data-testid="math-keypad"
      className={
        isMobile
          ? "gc-glass relative shrink-0 z-30 border-t px-2 pt-2 gc-safe-bottom"
          : "gc-glass absolute bottom-0 left-0 right-0 z-30 border-t px-4 py-2 rounded-t-2xl"
      }
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-1.5">
        {/* Optional Mobile Active Expression Live Input Bar when sheet is collapsed */}
        {isMobile && showInlineBar && onActiveExpressionChange && (
          <div
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border"
            style={{
              background: "var(--gc-input-bg)",
              borderColor: "var(--gc-accent-border)",
            }}
          >
            <span
              className="text-[10px] font-mono uppercase shrink-0"
              style={{ color: "var(--gc-accent)" }}
            >
              Expr
            </span>
            <input
              type="text"
              value={activeExpressionText ?? ""}
              onChange={(e) => onActiveExpressionChange(e.target.value)}
              inputMode={useSystemKeyboard ? "text" : "none"}
              placeholder="Tap keys below to type equation..."
              className="gc-mobile-input flex-1 min-w-0 bg-transparent font-mono focus:outline-none gc-selectable"
              spellCheck={false}
            />
          </div>
        )}

        {/* Header Tabs & Controls */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-1">
            {(
              [
                ["main", isMobile ? "123" : "123 · Main"],
                ["funcs", isMobile ? "f(x)" : "f(x) · Calculus"],
                ["greek", isMobile ? "αβγ" : "αβγ · Vars"],
              ] as [KeypadTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setTab(id);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer touch-manipulation ${
                  tab === id ? "font-semibold border" : "opacity-70 hover:opacity-100"
                }`}
                style={
                  tab === id
                    ? {
                        background: "var(--gc-accent-bg)",
                        color: "var(--gc-accent)",
                        borderColor: "var(--gc-accent-border)",
                      }
                    : undefined
                }
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {isMobile && onToggleSystemKeyboard && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onToggleSystemKeyboard();
                }}
                title={useSystemKeyboard ? "Using System Keyboard" : "Enable System Keyboard"}
                className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-1 rounded border cursor-pointer touch-manipulation"
                style={{
                  borderColor: useSystemKeyboard
                    ? "var(--gc-accent-border)"
                    : "var(--gc-border)",
                  background: useSystemKeyboard ? "var(--gc-accent-bg)" : undefined,
                  color: useSystemKeyboard ? "var(--gc-accent)" : undefined,
                }}
              >
                <Keyboard size={12} />
                <span>KB</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 text-[11px] font-mono opacity-75 hover:opacity-100 px-2 py-1 rounded border cursor-pointer touch-manipulation"
              style={{ borderColor: "var(--gc-border)" }}
            >
              <span>Hide</span>
              <ChevronDown size={13} />
            </button>
          </div>
        </div>

        {/* Mobile Quick Symbol Ribbon on Main Tab */}
        {isMobile && tab === "main" && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
            {MOBILE_QUICK_RIBBON.map((k, idx) => {
              const vis = getKeyVisuals(k.tone);
              return (
                <button
                  key={idx}
                  type="button"
                  onPointerDown={(e) => handleKeyPress(k, e)}
                  className={`h-8 min-w-[38px] px-2.5 text-xs rounded-lg flex items-center justify-center border shrink-0 active:scale-95 transition-transform cursor-pointer touch-manipulation ${vis.extraClass}`}
                  style={{
                    background: vis.bg,
                    color: vis.color,
                    borderColor: "var(--gc-border)",
                  }}
                  aria-label={k.label}
                >
                  {k.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Main Keypad Grid */}
        <div className={`flex flex-col ${isMobile ? "gap-1.5" : "gap-1"}`}>
          {rows.map((row, rIdx) => (
            <div
              key={rIdx}
              className={`grid ${gridColsClass} ${isMobile ? "gap-1.5" : "gap-1"}`}
            >
              {row.map((k, cIdx) => {
                const vis = getKeyVisuals(k.tone);
                return (
                  <button
                    key={cIdx}
                    type="button"
                    onPointerDown={(e) => handleKeyPress(k, e)}
                    className={`${
                      isMobile ? "h-10 text-sm" : "h-8 text-[11px] sm:text-xs"
                    } rounded-lg flex items-center justify-center border transition-transform active:scale-95 cursor-pointer touch-manipulation ${vis.extraClass}`}
                    style={{
                      background: vis.bg,
                      color: vis.color,
                      borderColor: "var(--gc-border)",
                    }}
                    aria-label={k.label}
                  >
                    {k.action === "backspace" ? <Delete size={15} /> : k.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
