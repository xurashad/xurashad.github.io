"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { KatexMath } from "../../_shared/KatexMath";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";
import { NOETHER_SYMMETRIES } from "../_data/physicsData";

interface ActionSymmetryLabProps {
  theme: ScienceSuiteTheme;
}

type SystemId = "free" | "harmonic" | "gravity";

export function ActionSymmetryLab({ theme }: ActionSymmetryLabProps) {
  const [sys, setSys] = useState<SystemId>("harmonic");
  const [a1, setA1] = useState(0.55);
  const [a2, setA2] = useState(-0.2);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const T = 2.0;
  const xClassical = (t: number) => {
    if (sys === "free") return t / T;
    if (sys === "gravity") return t / T + 1.2 * t * (T - t);
    return Math.sin((1.15 * t)) / Math.sin(1.15 * T);
  };
  const xTrial = (t: number) =>
    xClassical(t) + a1 * Math.sin((Math.PI * t) / T) + a2 * Math.sin((2 * Math.PI * t) / T);

  const computeAction = (fn: (t: number) => number) => {
    const N = 240;
    const dt = T / N;
    let S = 0;
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) * dt;
      const x = fn(t);
      const v = (fn(t + 1e-4) - fn(t - 1e-4)) / 2e-4;
      const L =
        sys === "free"
          ? 0.5 * v * v
          : sys === "gravity"
            ? 0.5 * v * v - 2.4 * x
            : 0.5 * v * v - 0.5 * 1.15 * 1.15 * x * x;
      S += L * dt;
    }
    return S;
  };

  const sCl = useMemo(() => computeAction(xClassical), [sys]); // eslint-disable-line react-hooks/exhaustive-deps
  const sTr = useMemo(() => computeAction(xTrial), [sys, a1, a2]); // eslint-disable-line react-hooks/exhaustive-deps
  const deltaS = sTr - sCl;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width, h = canvas.height;
    const pad = 32 * dpr;
    const yMin = -1.2, yMax = 2.6;
    const toX = (t: number) => pad + (t / T) * (w - 2 * pad);
    const toY = (x: number) => h - pad - ((x - yMin) / (yMax - yMin)) * (h - 2 * pad);

    ctx.clearRect(0, 0, w, h);

    // Axes
    ctx.strokeStyle = theme === "dark" ? "rgba(148,163,184,0.2)" : "rgba(15,23,42,0.16)";
    ctx.lineWidth = dpr;
    ctx.beginPath();
    ctx.moveTo(pad, toY(0));
    ctx.lineTo(w - pad, toY(0));
    ctx.stroke();

    // Classical path
    ctx.setLineDash([6 * dpr, 5 * dpr]);
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 2.4 * dpr;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const t = (i / 120) * T;
      const px = toX(t), py = toY(xClassical(t));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Trial deformed path
    ctx.strokeStyle = Math.abs(deltaS) < 0.005 ? "#34d399" : "#a855f7";
    ctx.lineWidth = 2.8 * dpr;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const t = (i / 120) * T;
      const px = toX(t), py = toY(xTrial(t));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sys, a1, a2, deltaS, theme]);

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 04 · Variational Principle & Symmetries"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Stationary Action <span className="sci-gradient-text">&amp; Noether&apos;s Theorem</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "free" as const, label: "Free Particle" },
            { id: "harmonic" as const, label: "Harmonic Oscillator" },
            { id: "gravity" as const, label: "Uniform Gravity" },
          ].map((s) => (
            <button key={s.id} type="button" onClick={() => setSys(s.id)} className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${sys === s.id ? "sci-pill-active" : "sci-pill"}`}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-6">
        <div className="sci-card rounded-2xl p-4 space-y-2">
          <div className="flex justify-between text-[11px] sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
            <span>Green dashed = Classical (δS = 0) · Violet = Trial x(t)</span>
            <span style={{ color: Math.abs(deltaS) < 0.005 ? "var(--sci-emerald)" : "var(--sci-violet)" }}>
              ΔS = {deltaS >= 0 ? "+" : ""}{deltaS.toFixed(4)}
            </span>
          </div>
          <div className="sci-canvas-box h-[300px] sm:h-[340px]">
            <canvas ref={canvasRef} className="w-full h-full block" />
          </div>
        </div>

        <div className="sci-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="sci-serif text-lg font-bold">Fourier Path Perturbation</h2>
            <button type="button" onClick={() => { setA1(0); setA2(0); }} className="sci-pill inline-flex items-center gap-1 px-2.5 py-1 text-xs cursor-pointer">
              <RotateCcw size={12} /> Snap to δS = 0
            </button>
          </div>
          <div className="sci-card-alt rounded-xl p-2.5 overflow-x-auto text-sm">
            <KatexMath tex={String.raw`\delta S[x] = \delta\!\int_0^T L(x,\dot x)\,dt = 0 \implies \frac{d}{dt}\frac{\partial L}{\partial \dot x} = \frac{\partial L}{\partial x}`} displayMode />
          </div>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs"><span>1st Harmonic a₁ sin(πt/T)</span><span className="sci-mono" style={{ color: "var(--sci-cyan)" }}>{a1.toFixed(2)}</span></div>
            <input type="range" min={-1} max={1} step={0.02} value={a1} onChange={(e) => setA1(parseFloat(e.target.value))} className="sci-slider w-full" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs"><span>2nd Harmonic a₂ sin(2πt/T)</span><span className="sci-mono" style={{ color: "var(--sci-cyan)" }}>{a2.toFixed(2)}</span></div>
            <input type="range" min={-1} max={1} step={0.02} value={a2} onChange={(e) => setA2(parseFloat(e.target.value))} className="sci-slider w-full" />
          </label>
          <div className="grid grid-cols-2 gap-3 text-xs sci-mono">
            <div className="sci-card-alt rounded-xl p-3">
              <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>Classical S_cl</div>
              <div className="text-base font-bold text-[#34d399]">{sCl.toFixed(4)}</div>
            </div>
            <div className="sci-card-alt rounded-xl p-3">
              <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>Trial S[x]</div>
              <div className="text-base font-bold" style={{ color: "var(--sci-violet)" }}>{sTr.toFixed(4)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Noether Catalog */}
      <div className="sci-card rounded-2xl p-6">
        <div className="text-[11px] sci-mono uppercase tracking-[0.18em] mb-1" style={{ color: "var(--sci-violet)" }}>
          {"// Continuous Symmetries → Conserved Currents"}
        </div>
        <h2 className="sci-serif text-2xl font-bold mb-4">Noether&apos;s Theorem Reference</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {NOETHER_SYMMETRIES.map((n) => (
            <div key={n.id} className="sci-card-alt rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-semibold">{n.symmetry}</span>
                <span className="sci-mono text-[10px]" style={{ color: "var(--sci-cyan)" }}>{n.charge}</span>
              </div>
              <div className="text-xs sci-mono" style={{ color: "var(--sci-ink-muted)" }}>{n.transformation} · {n.domain}</div>
              <div className="overflow-x-auto text-xs pt-1">
                <KatexMath tex={n.currentTex} displayMode />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
