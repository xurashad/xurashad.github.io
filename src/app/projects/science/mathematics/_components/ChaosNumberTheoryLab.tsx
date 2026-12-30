"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";

interface ChaosNumberTheoryLabProps {
  theme: ScienceSuiteTheme;
}

export function ChaosNumberTheoryLab({ theme }: ChaosNumberTheoryLabProps) {
  const [mode, setMode] = useState<"bifurcation" | "cardioid">("bifurcation");
  const [rParam, setRParam] = useState(3.57);
  const [modN, setModN] = useState(180);
  const [mult, setMult] = useState(2);
  const [sweeping, setSweeping] = useState(false);

  const bifRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLCanvasElement>(null);

  // Bifurcation diagram
  useEffect(() => {
    if (mode !== "bifurcation") return;
    const canvas = bifRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);
    const rMin = 2.5, rMax = 4.0;
    const isDark = theme === "dark";

    for (let px = 0; px < w; px++) {
      const r = rMin + (px / (w - 1)) * (rMax - rMin);
      let x = 0.37;
      for (let i = 0; i < 120; i++) x = r * x * (1 - x);
      const t = px / w;
      ctx.fillStyle = isDark
        ? `rgba(${Math.round(0 + t * 210)}, ${Math.round(212 - t * 110)}, 255, 0.32)`
        : `rgba(${Math.round(2 + t * 130)}, ${Math.round(132 - t * 80)}, 230, 0.38)`;
      for (let i = 0; i < 38; i++) {
        x = r * x * (1 - x);
        const py = (1 - x) * (h - 1);
        ctx.fillRect(px, py, 1, 1);
      }
    }

    // Selected r line
    const rx = ((rParam - rMin) / (rMax - rMin)) * w;
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx, h);
    ctx.stroke();
  }, [mode, rParam, theme]);

  // Animate multiplier sweep for modular cardioid
  useEffect(() => {
    if (mode !== "cardioid" || !sweeping) return;
    const id = window.setInterval(() => {
      setMult((m) => (m >= 99 ? 2 : Number((m + 0.08).toFixed(2))));
    }, 32);
    return () => window.clearInterval(id);
  }, [mode, sweeping]);

  // Modular multiplication circle
  useEffect(() => {
    if (mode !== "cardioid") return;
    const canvas = cardRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cx = w / 2, cy = h / 2;
    const R = Math.min(w, h) * 0.42;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = theme === "dark" ? "rgba(0,212,255,0.45)" : "rgba(2,132,199,0.5)";
    ctx.lineWidth = 1.6 * dpr;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < modN; i++) {
      const a1 = (i / modN) * Math.PI * 2 - Math.PI / 2;
      const a2 = (((i * mult) % modN) / modN) * Math.PI * 2 - Math.PI / 2;
      const t = i / modN;
      ctx.strokeStyle = `hsla(${195 + t * 125}, 92%, ${theme === "dark" ? "66%" : "45%"}, 0.42)`;
      ctx.lineWidth = dpr;
      ctx.beginPath();
      ctx.moveTo(cx + R * Math.cos(a1), cy + R * Math.sin(a1));
      ctx.lineTo(cx + R * Math.cos(a2), cy + R * Math.sin(a2));
      ctx.stroke();
    }
  }, [mode, modN, mult, theme]);

  // Lyapunov exponent estimate at current r
  const lyapunov = (() => {
    let x = 0.37;
    for (let i = 0; i < 150; i++) x = rParam * x * (1 - x);
    let sum = 0;
    for (let i = 0; i < 300; i++) {
      const deriv = Math.abs(rParam * (1 - 2 * x));
      sum += Math.log(Math.max(1e-12, deriv));
      x = rParam * x * (1 - x);
    }
    return sum / 300;
  })();

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 04 · Nonlinear Dynamics & Modular Envelopes"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Chaos <span className="sci-gradient-text">&amp; Modular Cardioids</span>
          </h1>
        </div>
        <div className="flex gap-1.5 rounded-full border p-1" style={{ borderColor: "var(--sci-border)", background: "var(--sci-surface-alt)" }}>
          <button type="button" onClick={() => setMode("bifurcation")} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${mode === "bifurcation" ? "sci-pill-active" : ""}`}>
            Logistic Bifurcation
          </button>
          <button type="button" onClick={() => setMode("cardioid")} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${mode === "cardioid" ? "sci-pill-active" : ""}`}>
            Modular Cardioids
          </button>
        </div>
      </div>

      {mode === "bifurcation" ? (
        <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-6">
          <div className="sci-card rounded-2xl p-4">
            <div className="sci-canvas-box h-[380px] sm:h-[420px]">
              <canvas ref={bifRef} className="w-full h-full block" />
            </div>
          </div>
          <div className="sci-card rounded-2xl p-5 space-y-4 h-fit">
            <h2 className="sci-serif text-xl font-bold">Logistic Map xₙ₊₁ = r xₙ(1 − xₙ)</h2>
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span>Growth Parameter r</span>
                <span className="sci-mono font-semibold" style={{ color: "var(--sci-gold)" }}>{rParam.toFixed(3)}</span>
              </div>
              <input type="range" min={2.5} max={4.0} step={0.005} value={rParam} onChange={(e) => setRParam(parseFloat(e.target.value))} className="sci-slider w-full" />
            </label>
            <div className="sci-card-alt rounded-xl p-4 flex justify-between items-center text-xs sci-mono">
              <span style={{ color: "var(--sci-ink-muted)" }}>Lyapunov λ(r)</span>
              <span className="text-base font-bold" style={{ color: lyapunov > 0 ? "var(--sci-rose)" : "var(--sci-emerald)" }}>
                {lyapunov.toFixed(4)} ({lyapunov > 0 ? "Chaotic" : "Periodic"})
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { r: 2.9, label: "Fixed Point" },
                { r: 3.2, label: "Period-2" },
                { r: 3.57, label: "Onset of Chaos" },
                { r: 3.83, label: "Period-3 Window" },
              ].map((p) => (
                <button key={p.r} type="button" onClick={() => setRParam(p.r)} className="sci-pill px-3 py-1 text-xs cursor-pointer">
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-6">
          <div className="sci-card rounded-2xl p-4">
            <div className="sci-canvas-box h-[400px] sm:h-[440px]">
              <canvas ref={cardRef} className="w-full h-full block" />
            </div>
          </div>
          <div className="sci-card rounded-2xl p-5 space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <h2 className="sci-serif text-xl font-bold">k ↦ (m · k) mod N</h2>
              <button type="button" onClick={() => setSweeping((s) => !s)} className="sci-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer">
                {sweeping ? <Pause size={12} /> : <Play size={12} />}
                {sweeping ? "Pause" : "Sweep m"}
              </button>
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>Modulus N</span><span className="sci-mono" style={{ color: "var(--sci-cyan)" }}>{modN}</span></div>
              <input type="range" min={30} max={360} step={2} value={modN} onChange={(e) => setModN(parseInt(e.target.value, 10))} className="sci-slider w-full" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>Multiplier m</span><span className="sci-mono" style={{ color: "var(--sci-violet)" }}>{mult.toFixed(2)}</span></div>
              <input type="range" min={2} max={99} step={0.1} value={mult} onChange={(e) => { setSweeping(false); setMult(parseFloat(e.target.value)); }} className="sci-slider w-full" />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { m: 2, label: "Cardioid (m=2)" },
                { m: 3, label: "Nephroid (m=3)" },
                { m: 51, label: "m=51" },
                { m: 99, label: "m=99" },
              ].map((p) => (
                <button key={p.m} type="button" onClick={() => { setSweeping(false); setMult(p.m); }} className="sci-pill px-3 py-1 text-xs cursor-pointer">
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
