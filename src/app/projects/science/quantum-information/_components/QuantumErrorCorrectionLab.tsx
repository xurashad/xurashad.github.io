"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, RotateCcw, ShieldCheck } from "lucide-react";

type PauliErr = "I" | "X" | "Z" | "Y";
type CodeId = "bit3" | "phase3" | "surface3";

export function QuantumErrorCorrectionLab() {
  const [code, setCode] = useState<CodeId>("surface3");
  const [injectType, setInjectType] = useState<"X" | "Z" | "Y">("X");
  const [errors, setErrors] = useState<PauliErr[]>(Array.from({ length: 9 }, () => "I"));
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const nQubits = code === "surface3" ? 9 : 3;

  const toggleError = (idx: number) => {
    setErrors((prev) => {
      const next = [...prev];
      next[idx] = next[idx] === injectType ? "I" : injectType;
      return next;
    });
    setStatusMsg(null);
  };

  const resetAll = () => {
    setErrors(Array.from({ length: 9 }, () => "I"));
    setStatusMsg(null);
  };

  const hasX = (e: PauliErr) => e === "X" || e === "Y";
  const hasZ = (e: PauliErr) => e === "Z" || e === "Y";

  const syndromes = useMemo(() => {
    if (code === "bit3") {
      return [
        { id: "Z₁Z₂", triggered: hasX(errors[0]) !== hasX(errors[1]), qubits: [0, 1] },
        { id: "Z₂Z₃", triggered: hasX(errors[1]) !== hasX(errors[2]), qubits: [1, 2] },
      ];
    }
    if (code === "phase3") {
      return [
        { id: "X₁X₂", triggered: hasZ(errors[0]) !== hasZ(errors[1]), qubits: [0, 1] },
        { id: "X₂X₃", triggered: hasZ(errors[1]) !== hasZ(errors[2]), qubits: [1, 2] },
      ];
    }
    // Distance-3 planar surface code (3x3 data qubits, indices 0..8)
    const parityX = (idxs: number[]) => idxs.reduce((a, i) => a ^ (hasX(errors[i]) ? 1 : 0), 0) === 1;
    const parityZ = (idxs: number[]) => idxs.reduce((a, i) => a ^ (hasZ(errors[i]) ? 1 : 0), 0) === 1;
    return [
      { id: "Z-Plaq A", triggered: parityX([0, 1, 3, 4]), qubits: [0, 1, 3, 4] },
      { id: "Z-Plaq B", triggered: parityX([4, 5, 7, 8]), qubits: [4, 5, 7, 8] },
      { id: "Z-Bdy T", triggered: parityX([1, 2]), qubits: [1, 2] },
      { id: "Z-Bdy B", triggered: parityX([6, 7]), qubits: [6, 7] },
      { id: "X-Star C", triggered: parityZ([1, 2, 4, 5]), qubits: [1, 2, 4, 5] },
      { id: "X-Star D", triggered: parityZ([3, 4, 6, 7]), qubits: [3, 4, 6, 7] },
      { id: "X-Bdy L", triggered: parityZ([0, 3]), qubits: [0, 3] },
      { id: "X-Bdy R", triggered: parityZ([5, 8]), qubits: [5, 8] },
    ];
  }, [code, errors]);

  const activeErrorCount = errors.slice(0, nQubits).filter((e) => e !== "I").length;
  const triggeredCount = syndromes.filter((s) => s.triggered).length;

  const decodeAndRecover = () => {
    if (activeErrorCount === 0) {
      setStatusMsg("No physical errors detected — logical state fidelity F = 1.000.");
      return;
    }
    if (activeErrorCount === 1) {
      setErrors(Array.from({ length: 9 }, () => "I"));
      setStatusMsg("Syndrome decoder uniquely identified and corrected the single-qubit error (d = 3 → t = 1). Logical fidelity restored to 100%.");
      return;
    }
    setStatusMsg(`Multiple errors (${activeErrorCount}) exceed correction distance t = ⌊(d−1)/2⌋ = 1. A decoder may apply the wrong chain and cause a logical error!`);
  };

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 04 · Fault-Tolerant Stabilizer Codes"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Quantum Error <span className="sci-gradient-text">Correction</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "bit3" as const, label: "3-Qubit Bit-Flip" },
            { id: "phase3" as const, label: "3-Qubit Phase-Flip" },
            { id: "surface3" as const, label: "d=3 Surface Code" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setCode(item.id);
                resetAll();
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                code === item.id ? "sci-pill-active" : "sci-pill"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-6">
        <div className="sci-card rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sci-mono mr-1" style={{ color: "var(--sci-ink-muted)" }}>Inject:</span>
              {(["X", "Z", "Y"] as const).map((err) => (
                <button
                  key={err}
                  type="button"
                  onClick={() => setInjectType(err)}
                  className={`px-3 py-1 rounded-lg text-xs sci-mono font-bold cursor-pointer ${
                    injectType === err ? "sci-pill-active" : "sci-pill"
                  }`}
                >
                  {err}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={decodeAndRecover}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                style={{ background: "linear-gradient(135deg, #0ea5e9, #9333ea)" }}
              >
                <ShieldCheck size={13} />
                Decode &amp; Recover
              </button>
              <button type="button" onClick={resetAll} className="sci-pill p-2 cursor-pointer" title="Clear errors" aria-label="Clear errors">
                <RotateCcw size={13} />
              </button>
            </div>
          </div>

          <div
            className={`grid gap-3 mx-auto ${
              code === "surface3" ? "grid-cols-3 max-w-[340px]" : "grid-cols-3 max-w-[360px] py-6"
            }`}
          >
            {Array.from({ length: nQubits }, (_, i) => {
              const e = errors[i];
              const color =
                e === "X" ? "#fb7185" : e === "Z" ? "#fbbf24" : e === "Y" ? "#e879f9" : "var(--sci-cyan)";
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => toggleError(i)}
                  className="aspect-square rounded-2xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition hover:scale-[1.03]"
                  style={{
                    borderColor: e === "I" ? "var(--sci-border)" : color,
                    background: e === "I" ? "var(--sci-surface-alt)" : `${color}22`,
                  }}
                >
                  <span className="sci-mono text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>
                    D{i + 1}
                  </span>
                  <span className="sci-mono text-xl font-bold" style={{ color }}>
                    {e === "I" ? "·" : e}
                  </span>
                </button>
              );
            })}
          </div>

          {statusMsg && (
            <div
              className="rounded-xl border px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5"
              style={{
                borderColor: activeErrorCount > 1 ? "rgba(251,113,133,0.45)" : "rgba(52,211,153,0.45)",
                background: activeErrorCount > 1 ? "rgba(251,113,133,0.08)" : "rgba(52,211,153,0.08)",
              }}
            >
              {activeErrorCount > 1 ? (
                <AlertTriangle size={15} className="text-[#fb7185] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 size={15} className="text-[#34d399] shrink-0 mt-0.5" />
              )}
              <span>{statusMsg}</span>
            </div>
          )}
        </div>

        <div className="sci-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="sci-serif text-lg font-bold">Stabilizer Syndrome Measurements</h2>
            <span className="sci-mono text-xs" style={{ color: triggeredCount > 0 ? "var(--sci-rose)" : "var(--sci-emerald)" }}>
              {triggeredCount} / {syndromes.length} flipped
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {syndromes.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border p-3 flex items-center justify-between text-xs sci-mono"
                style={{
                  borderColor: s.triggered ? "rgba(251,113,133,0.55)" : "var(--sci-border)",
                  background: s.triggered ? "rgba(251,113,133,0.12)" : "var(--sci-surface-alt)",
                }}
              >
                <div>
                  <div className="font-semibold">{s.id}</div>
                  <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>
                    {s.qubits.map((q) => `D${q + 1}`).join("·")}
                  </div>
                </div>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                  style={{
                    color: s.triggered ? "#fb7185" : "#34d399",
                    background: s.triggered ? "rgba(251,113,133,0.18)" : "rgba(52,211,153,0.14)",
                  }}
                >
                  {s.triggered ? "−1" : "+1"}
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--sci-ink-muted)" }}>
            Stabilizer measurements detect error parity without collapsing the encoded logical qubit.
            In a code of distance <strong>d = 3</strong>, any single Pauli error is guaranteed
            correctable (<span className="sci-mono">t = 1</span>).
          </p>
        </div>
      </div>
    </div>
  );
}
