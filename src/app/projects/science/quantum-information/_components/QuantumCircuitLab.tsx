"use client";

import React, { useMemo, useState } from "react";
import { Eraser, RotateCcw, Sparkles } from "lucide-react";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";
import {
  apply1QubitGate,
  applyCNOT,
  applyCZ,
  applySWAP,
  cAbs2,
  cArg,
  getGateMatrix,
  initZeroState,
  reducedQubitEntropy,
  sampleShots,
  type Complex,
} from "../_lib/quantumEngine";

interface QuantumCircuitLabProps {
  theme: ScienceSuiteTheme;
}

type Op =
  | { kind: "H" | "X" | "Y" | "Z" | "S" | "T" | "Ry4"; target: number }
  | { kind: "CNOT" | "CZ" | "SWAP"; q1: number; q2: number };

const COLS = 8;

type PaletteTool = "H" | "X" | "Y" | "Z" | "S" | "T" | "Ry4" | "CNOT" | "CZ" | "SWAP" | "ERASE";

const PRESETS: Array<{ id: string; label: string; nQubits: number; cols: Array<Op | null> }> = [
  {
    id: "bell",
    label: "Bell |Φ⁺⟩",
    nQubits: 2,
    cols: [{ kind: "H", target: 0 }, { kind: "CNOT", q1: 0, q2: 1 }, null, null, null, null, null, null],
  },
  {
    id: "ghz",
    label: "GHZ-3",
    nQubits: 3,
    cols: [
      { kind: "H", target: 0 },
      { kind: "CNOT", q1: 0, q2: 1 },
      { kind: "CNOT", q1: 1, q2: 2 },
      null, null, null, null, null,
    ],
  },
  {
    id: "grover",
    label: "Grover (|11⟩)",
    nQubits: 2,
    cols: [
      { kind: "H", target: 0 },
      { kind: "H", target: 1 },
      { kind: "CZ", q1: 0, q2: 1 },
      { kind: "H", target: 0 },
      { kind: "H", target: 1 },
      { kind: "Z", target: 0 },
      { kind: "Z", target: 1 },
      { kind: "CZ", q1: 0, q2: 1 },
    ],
  },
  {
    id: "superdense",
    label: "Superdense",
    nQubits: 2,
    cols: [
      { kind: "H", target: 0 },
      { kind: "CNOT", q1: 0, q2: 1 },
      { kind: "Z", target: 0 },
      { kind: "X", target: 0 },
      { kind: "CNOT", q1: 0, q2: 1 },
      { kind: "H", target: 0 },
      null, null,
    ],
  },
  {
    id: "qft3",
    label: "3-Qubit Mix",
    nQubits: 3,
    cols: [
      { kind: "X", target: 0 },
      { kind: "H", target: 0 },
      { kind: "S", target: 1 },
      { kind: "H", target: 1 },
      { kind: "CNOT", q1: 0, q2: 2 },
      { kind: "H", target: 2 },
      { kind: "SWAP", q1: 0, q2: 2 },
      null,
    ],
  },
];

export function QuantumCircuitLab({ theme }: QuantumCircuitLabProps) {
  const [nQubits, setNQubits] = useState(3);
  const [cols, setCols] = useState<Array<Op | null>>([
    { kind: "H", target: 0 },
    { kind: "CNOT", q1: 0, q2: 1 },
    { kind: "CNOT", q1: 1, q2: 2 },
    null, null, null, null, null,
  ]);
  const [tool, setTool] = useState<PaletteTool>("H");
  const [step, setStep] = useState(COLS);
  const [shots, setShots] = useState<number[] | null>(null);

  const statesByStep = useMemo(() => {
    const out: Complex[][] = [initZeroState(nQubits)];
    let cur = out[0];
    for (let c = 0; c < COLS; c++) {
      const op = cols[c];
      if (op) {
        if (op.kind === "CNOT" && op.q1 < nQubits && op.q2 < nQubits) {
          cur = applyCNOT(cur, nQubits, op.q1, op.q2);
        } else if (op.kind === "CZ" && op.q1 < nQubits && op.q2 < nQubits) {
          cur = applyCZ(cur, nQubits, op.q1, op.q2);
        } else if (op.kind === "SWAP" && op.q1 < nQubits && op.q2 < nQubits) {
          cur = applySWAP(cur, nQubits, op.q1, op.q2);
        } else if ("target" in op && op.target < nQubits) {
          const mat =
            op.kind === "Ry4"
              ? getGateMatrix("Ry", Math.PI / 4)
              : getGateMatrix(op.kind);
          cur = apply1QubitGate(cur, nQubits, op.target, mat);
        }
      }
      out.push(cur);
    }
    return out;
  }, [cols, nQubits]);

  const activeState = statesByStep[Math.min(step, COLS)];
  const probs = useMemo(() => activeState.map((a) => cAbs2(a)), [activeState]);
  const entropies = useMemo(
    () => Array.from({ length: nQubits }, (_, q) => reducedQubitEntropy(activeState, nQubits, q)),
    [activeState, nQubits],
  );

  const handleCellClick = (colIdx: number, rowIdx: number) => {
    setCols((prev) => {
      const next = [...prev];
      if (tool === "ERASE") {
        next[colIdx] = null;
      } else if (tool === "CNOT" || tool === "CZ" || tool === "SWAP") {
        const other = rowIdx + 1 < nQubits ? rowIdx + 1 : rowIdx - 1;
        next[colIdx] = { kind: tool, q1: rowIdx, q2: Math.max(0, other) };
      } else {
        next[colIdx] = { kind: tool, target: rowIdx };
      }
      return next;
    });
    setShots(null);
  };

  const loadPreset = (presetId: string) => {
    const p = PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setNQubits(p.nQubits);
    setCols([...p.cols]);
    setStep(COLS);
    setShots(null);
  };

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 02 · Exact Statevector Simulator"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Quantum Circuit <span className="sci-gradient-text">Composer</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => loadPreset(p.id)}
              className="sci-pill px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Circuit Board */}
      <div className="sci-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(["H", "X", "Y", "Z", "S", "T", "Ry4", "CNOT", "CZ", "SWAP", "ERASE"] as PaletteTool[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTool(t)}
                className={`px-2.5 py-1 rounded-lg text-xs sci-mono font-semibold cursor-pointer inline-flex items-center gap-1 ${
                  tool === t ? "sci-pill-active" : "sci-pill"
                }`}
              >
                {t === "ERASE" ? <Eraser size={12} /> : t === "Ry4" ? "Ry(π/4)" : t}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {[2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setNQubits(n);
                  setShots(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs sci-mono cursor-pointer ${
                  nQubits === n ? "sci-pill-active" : "sci-pill"
                }`}
              >
                {n}Q
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setCols(Array.from({ length: COLS }, () => null));
                setShots(null);
              }}
              className="sci-pill p-1.5 cursor-pointer"
              title="Clear circuit"
              aria-label="Clear circuit"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>

        {/* Wires & Grid */}
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[640px] space-y-3">
            {Array.from({ length: nQubits }, (_, q) => (
              <div key={q} className="grid grid-cols-[64px_repeat(8,1fr)] items-center gap-1.5">
                <div className="sci-mono text-xs font-semibold pr-2 text-right" style={{ color: "var(--sci-cyan)" }}>
                  q[{q}] |0⟩
                </div>
                {Array.from({ length: COLS }, (_, cIdx) => {
                  const op = cols[cIdx];
                  const isActiveCol = cIdx < step;
                  let badge = "";
                  let isCtrl = false;
                  if (op) {
                    if ("target" in op && op.target === q) badge = op.kind === "Ry4" ? "Ry" : op.kind;
                    if (op.kind === "CNOT") {
                      if (op.q1 === q) { badge = "●"; isCtrl = true; }
                      if (op.q2 === q) badge = "⊕";
                    }
                    if (op.kind === "CZ" && (op.q1 === q || op.q2 === q)) {
                      badge = "●";
                      isCtrl = true;
                    }
                    if (op.kind === "SWAP" && (op.q1 === q || op.q2 === q)) {
                      badge = "×";
                    }
                  }
                  return (
                    <button
                      key={cIdx}
                      type="button"
                      onClick={() => handleCellClick(cIdx, q)}
                      className="relative h-12 rounded-xl border flex items-center justify-center cursor-pointer transition hover:border-[var(--sci-border-strong)]"
                      style={{
                        borderColor: badge ? "var(--sci-border-strong)" : "var(--sci-border)",
                        background: badge
                          ? isActiveCol
                            ? "linear-gradient(135deg, rgba(14,165,233,0.32), rgba(147,51,234,0.35))"
                            : "var(--sci-surface-alt)"
                          : isActiveCol
                            ? "color-mix(in srgb, var(--sci-accent-soft) 50%, transparent)"
                            : "transparent",
                        opacity: isActiveCol ? 1 : 0.45,
                      }}
                    >
                      <span
                        className="pointer-events-none absolute inset-x-0 h-px"
                        style={{ background: "var(--sci-border-strong)" }}
                        aria-hidden="true"
                      />
                      {badge && (
                        <span
                          className={`relative z-10 sci-mono text-xs font-bold px-2.5 py-1 rounded-md ${
                            isCtrl ? "text-base" : ""
                          }`}
                          style={{
                            background: isCtrl ? "transparent" : "var(--sci-surface)",
                            color: theme === "dark" ? "#f0f5ff" : "#0f172a",
                          }}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Step scrubber */}
        <label className="flex items-center gap-4 pt-1">
          <span className="sci-mono text-xs shrink-0" style={{ color: "var(--sci-ink-muted)" }}>
            Step {step} / {COLS}
          </span>
          <input
            type="range"
            min={0}
            max={COLS}
            step={1}
            value={step}
            onChange={(e) => setStep(parseInt(e.target.value, 10))}
            className="sci-slider flex-1"
          />
          <button
            type="button"
            onClick={() => setShots(sampleShots(probs, 1024))}
            className="sci-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
          >
            <Sparkles size={12} />
            1,024 Shots
          </button>
        </label>
      </div>

      {/* Statevector + Entanglement Readout */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-6">
        <div className="sci-card rounded-2xl p-5 space-y-3">
          <h2 className="sci-serif text-lg font-bold">Basis Probabilities &amp; Phase</h2>
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {activeState.map((amp, i) => {
              const p = probs[i];
              const phaseDeg = (cArg(amp) * 180) / Math.PI;
              const bits = i.toString(2).padStart(nQubits, "0");
              return (
                <div key={i} className="grid grid-cols-[62px_1fr_84px_46px] items-center gap-3 text-xs sci-mono">
                  <span style={{ color: p > 0.001 ? "var(--sci-cyan)" : "var(--sci-ink-muted)" }}>
                    |{bits}⟩
                  </span>
                  <div className="h-3 rounded-full overflow-hidden" style={{ background: "var(--sci-surface-alt)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${p * 100}%`,
                        background: "linear-gradient(90deg, #00d4ff, #6366f1, #a855f7)",
                      }}
                    />
                  </div>
                  <span className="text-right">
                    {(p * 100).toFixed(1)}%
                    {shots ? ` (${shots[i]})` : ""}
                  </span>
                  <span
                    className="h-5 w-5 rounded-full border flex items-center justify-center mx-auto"
                    style={{ borderColor: "var(--sci-border-strong)" }}
                    title={`Phase: ${phaseDeg.toFixed(0)}°`}
                  >
                    <span
                      className="block w-2 h-0.5 origin-left"
                      style={{
                        background: p > 0.001 ? "var(--sci-violet)" : "transparent",
                        transform: `translateX(50%) rotate(${-phaseDeg}deg)`,
                      }}
                    />
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="sci-card rounded-2xl p-5 space-y-4">
          <h2 className="sci-serif text-lg font-bold">Per-Qubit Entanglement Entropy</h2>
          <p className="text-xs leading-relaxed" style={{ color: "var(--sci-ink-muted)" }}>
            For a pure global state, <strong className="sci-mono">S(ρᵢ) = 0</strong> means qubit{" "}
            <em>i</em> is separable; <strong className="sci-mono">S(ρᵢ) = 1.00 bit</strong> means it
            is maximally entangled with the rest of the register.
          </p>
          <div className="space-y-3">
            {entropies.map((s, q) => (
              <div key={q} className="space-y-1">
                <div className="flex justify-between text-xs sci-mono">
                  <span>Qubit q[{q}]</span>
                  <span style={{ color: s > 0.1 ? "var(--sci-violet)" : "var(--sci-emerald)" }}>
                    {s.toFixed(3)} bits
                  </span>
                </div>
                <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "var(--sci-surface-alt)" }}>
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, s * 100)}%`,
                      background: "linear-gradient(90deg, #6366f1, #e879f9)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
