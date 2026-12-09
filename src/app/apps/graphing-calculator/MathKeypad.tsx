"use client";

import { useState } from "react";
import { ChevronDown, Delete } from "lucide-react";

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
}

const MAIN_KEYS: KeypadKey[][] = [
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

const FUNC_KEYS: KeypadKey[][] = [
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

const GREEK_KEYS: KeypadKey[][] = [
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

export function MathKeypad({
  isOpen,
  onClose,
  onInsert,
  onBackspace,
  onClear,
}: Props) {
  const [tab, setTab] = useState<KeypadTab>("main");

  if (!isOpen) return null;

  const rows = tab === "main" ? MAIN_KEYS : tab === "funcs" ? FUNC_KEYS : GREEK_KEYS;

  const handleKeyDown = (k: KeypadKey, e: React.MouseEvent) => {
    e.preventDefault(); // preserve input focus & caret selection
    if (k.action === "backspace") onBackspace();
    else if (k.action === "clear") onClear();
    else if (k.action === "close") onClose();
    else if (k.insert) onInsert(k.insert, k.cursorBack);
  };

  return (
    <div
      data-testid="math-keypad"
      className="gc-glass absolute bottom-0 left-0 right-0 z-30 border-t px-2 sm:px-4 py-2 rounded-t-2xl"
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1">
            {(
              [
                ["main", "123 · Main"],
                ["funcs", "f(x) · Calculus"],
                ["greek", "αβγ · Vars"],
              ] as [KeypadTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setTab(id);
                }}
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono transition-colors cursor-pointer ${
                  tab === id
                    ? "bg-cyan-500/20 text-cyan-400 font-semibold border border-cyan-400/35"
                    : "opacity-65 hover:opacity-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 text-[11px] font-mono opacity-70 hover:opacity-100 px-2 py-0.5 rounded border cursor-pointer"
            style={{ borderColor: "var(--gc-border)" }}
          >
            <span>Hide</span>
            <ChevronDown size={13} />
          </button>
        </div>

        <div className="flex flex-col gap-1">
          {rows.map((row, rIdx) => (
            <div key={rIdx} className="grid grid-cols-10 gap-1">
              {row.map((k, cIdx) => {
                let toneClass = "bg-white/5 hover:bg-white/15";
                if (k.tone === "num") {
                  toneClass = "bg-slate-500/15 font-semibold hover:bg-slate-500/25";
                } else if (k.tone === "var") {
                  toneClass = "bg-cyan-500/15 text-cyan-400 font-mono italic hover:bg-cyan-500/25";
                } else if (k.tone === "fn") {
                  toneClass = "bg-purple-500/15 text-purple-300 font-mono hover:bg-purple-500/25";
                } else if (k.tone === "op") {
                  toneClass = "bg-amber-500/15 text-amber-300 font-semibold hover:bg-amber-500/25";
                } else if (k.tone === "const") {
                  toneClass = "bg-emerald-500/15 text-emerald-400 font-serif hover:bg-emerald-500/25";
                } else if (k.action === "backspace" || k.action === "clear") {
                  toneClass = "bg-rose-500/20 text-rose-400 hover:bg-rose-500/30";
                }

                return (
                  <button
                    key={cIdx}
                    type="button"
                    onMouseDown={(e) => handleKeyDown(k, e)}
                    className={`h-8 text-[11px] sm:text-xs rounded-lg flex items-center justify-center border transition-transform active:scale-95 cursor-pointer ${toneClass}`}
                    style={{ borderColor: "var(--gc-border)" }}
                    aria-label={k.label}
                  >
                    {k.action === "backspace" ? <Delete size={14} /> : k.label}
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
