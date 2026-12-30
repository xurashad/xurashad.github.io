"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { KatexMath } from "../../_shared/KatexMath";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";
import { RIEMANN_ZEROS } from "../_data/mathematicsData";

interface ComplexZetaLabProps {
  theme: ScienceSuiteTheme;
}

// Fast Dirichlet eta series with smooth tail damping for complex strip visualization
function evalZetaApprox(sigma: number, t: number): [number, number] {
  const N = 60;
  let eRe = 0;
  let eIm = 0;
  for (let n = 1; n <= N; n++) {
    const sign = n % 2 === 1 ? 1 : -1;
    const amp = sign * Math.pow(n, -sigma);
    const phase = -t * Math.log(n);
    eRe += amp * Math.cos(phase);
    eIm += amp * Math.sin(phase);
  }
  // Factor 1 - 2^(1 - s)
  const twoPow = Math.pow(2, 1 - sigma);
  const fPhase = -t * Math.LN2;
  const fRe = 1 - twoPow * Math.cos(fPhase);
  const fIm = -twoPow * Math.sin(fPhase);
  const den = fRe * fRe + fIm * fIm;
  if (den < 1e-12) return [0, 0];
  return [(eRe * fRe + eIm * fIm) / den, (eIm * fRe - eRe * fIm) / den];
}

type ConformalId = "z2" | "exp" | "inv" | "joukowsky";

function applyConformal(id: ConformalId, x: number, y: number): [number, number] {
  switch (id) {
    case "z2": return [x * x - y * y, 2 * x * y];
    case "exp": return [Math.exp(x) * Math.cos(y), Math.exp(x) * Math.sin(y)];
    case "inv": {
      const d = x * x + y * y;
      return d < 0.04 ? [0, 0] : [x / d, -y / d];
    }
    case "joukowsky": {
      const d = x * x + y * y;
      return d < 0.04 ? [x, y] : [x + x / d, y - y / d];
    }
  }
}

export function ComplexZetaLab({ theme }: ComplexZetaLabProps) {
  const [mode, setMode] = useState<"zeta" | "conformal">("zeta");
  const [sigma, setSigma] = useState(0.5);
  const [tMax, setTMax] = useState(40);
  const [confId, setConfId] = useState<ConformalId>("joukowsky");

  const zetaRef = useRef<HTMLCanvasElement>(null);
  const confRef = useRef<HTMLCanvasElement>(null);

  const visibleZeros = useMemo(() => RIEMANN_ZEROS.filter((g) => g <= tMax), [tMax]);

  useEffect(() => {
    if (mode !== "zeta") return;
    const canvas = zetaRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width, h = canvas.height;
    const padL = 42 * dpr, padR = 18 * dpr, padT = 22 * dpr, padB = 34 * dpr;
    const toX = (t: number) => padL + (t / tMax) * (w - padL - padR);
    const toY = (v: number) => h - padB - Math.min(1, v / 3.8) * (h - padT - padB);

    ctx.clearRect(0, 0, w, h);

    // Non-trivial zero vertical markers
    ctx.strokeStyle = "rgba(52,211,153,0.4)";
    ctx.setLineDash([4 * dpr, 4 * dpr]);
    visibleZeros.forEach((g) => {
      ctx.beginPath();
      ctx.moveTo(toX(g), padT);
      ctx.lineTo(toX(g), h - padB);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // |zeta(sigma + it)| curve
    const grad = ctx.createLinearGradient(padL, 0, w - padR, 0);
    grad.addColorStop(0, "#00d4ff");
    grad.addColorStop(1, "#e879f9");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.4 * dpr;
    ctx.beginPath();
    const steps = 300;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * tMax;
      const [zr, zi] = evalZetaApprox(sigma, t);
      const mag = Math.hypot(zr, zi);
      const px = toX(t), py = toY(mag);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Axis label
    ctx.fillStyle = theme === "dark" ? "#9fb2dc" : "#475569";
    ctx.font = `${Math.round(10 * dpr)}px "JetBrains Mono", monospace`;
    ctx.fillText(`|ζ(${sigma.toFixed(2)} + it)|  ·  green dashes mark known non-trivial zeros`, padL, padT - 6 * dpr);
  }, [mode, sigma, tMax, visibleZeros, theme]);

  useEffect(() => {
    if (mode !== "conformal") return;
    const canvas = confRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width, h = canvas.height;
    const cx = w / 2, cy = h / 2;
    const scale = Math.min(w, h) * 0.14;
    ctx.clearRect(0, 0, w, h);

    // Grid lines transformed by w = f(z)
    for (let x = -1.8; x <= 1.81; x += 0.36) {
      ctx.strokeStyle = "#00d4ff88";
      ctx.lineWidth = 1.4 * dpr;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const y = -1.8 + (i / 80) * 3.6;
        const [wx, wy] = applyConformal(confId, x, y);
        const px = cx + wx * scale, py = cy - wy * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    for (let y = -1.8; y <= 1.81; y += 0.36) {
      ctx.strokeStyle = "#e879f988";
      ctx.lineWidth = 1.4 * dpr;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const x = -1.8 + (i / 80) * 3.6;
        const [wx, wy] = applyConformal(confId, x, y);
        const px = cx + wx * scale, py = cy - wy * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }, [mode, confId, theme]);

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 03 · Complex Analysis & Number Theory"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Riemann Zeta <span className="sci-gradient-text">&amp; Conformal Maps</span>
          </h1>
        </div>
        <div className="flex gap-1.5 rounded-full border p-1" style={{ borderColor: "var(--sci-border)", background: "var(--sci-surface-alt)" }}>
          <button type="button" onClick={() => setMode("zeta")} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${mode === "zeta" ? "sci-pill-active" : ""}`}>
            Riemann ζ(s)
          </button>
          <button type="button" onClick={() => setMode("conformal")} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${mode === "conformal" ? "sci-pill-active" : ""}`}>
            Conformal Maps
          </button>
        </div>
      </div>

      {mode === "zeta" ? (
        <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-6">
          <div className="sci-card rounded-2xl p-4">
            <div className="sci-canvas-box h-[340px] sm:h-[390px]">
              <canvas ref={zetaRef} className="w-full h-full block" />
            </div>
          </div>
          <div className="sci-card rounded-2xl p-5 space-y-4 h-fit">
            <div className="sci-card-alt rounded-xl p-3 overflow-x-auto text-sm">
              <KatexMath tex={String.raw`\zeta(s) = \frac{1}{1 - 2^{1-s}}\sum_{n=1}^{\infty}\frac{(-1)^{n-1}}{n^s}`} displayMode />
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs">
                <span>Real part σ = Re(s)</span>
                <span className="sci-mono font-semibold" style={{ color: Math.abs(sigma - 0.5) < 0.01 ? "var(--sci-emerald)" : "var(--sci-cyan)" }}>
                  {sigma.toFixed(2)} {Math.abs(sigma - 0.5) < 0.01 ? "(Critical Line)" : ""}
                </span>
              </div>
              <input type="range" min={0.15} max={0.95} step={0.01} value={sigma} onChange={(e) => setSigma(parseFloat(e.target.value))} className="sci-slider w-full" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>Imaginary Ceiling t_max</span><span className="sci-mono">{tMax}</span></div>
              <input type="range" min={20} max={60} step={2} value={tMax} onChange={(e) => setTMax(parseInt(e.target.value, 10))} className="sci-slider w-full" />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {visibleZeros.slice(0, 8).map((g, i) => (
                <span key={g} className="sci-mono text-[10px] px-2 py-1 rounded-md border" style={{ borderColor: "rgba(52,211,153,0.35)", color: "#34d399" }}>
                  γ_{i + 1} ≈ {g.toFixed(2)}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-6">
          <div className="sci-card rounded-2xl p-4">
            <div className="sci-canvas-box h-[380px] sm:h-[420px]">
              <canvas ref={confRef} className="w-full h-full block" />
            </div>
          </div>
          <div className="sci-card rounded-2xl p-5 space-y-4 h-fit">
            <h2 className="sci-serif text-xl font-bold">Holomorphic Map f(z)</h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "z2" as const, label: "z² (Parabolic)" },
                { id: "exp" as const, label: "eᶻ (Polar)" },
                { id: "inv" as const, label: "1/z (Inversion)" },
                { id: "joukowsky" as const, label: "z + 1/z (Joukowsky)" },
              ].map((m) => (
                <button key={m.id} type="button" onClick={() => setConfId(m.id)} className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer ${confId === m.id ? "sci-pill-active" : "sci-pill"}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "var(--sci-ink-muted)" }}>
              Every holomorphic function with <span className="sci-mono">f′(z) ≠ 0</span> is conformal:
              it maps orthogonal cyan (Re z = const) and magenta (Im z = const) grid curves so that
              they continue to intersect strictly at 90° angles.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
