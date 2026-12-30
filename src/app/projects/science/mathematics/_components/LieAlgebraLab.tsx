"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { KatexMath } from "../../_shared/KatexMath";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";
import { LIE_ALGEBRAS, type LieAlgebraId } from "../_data/mathematicsData";

interface LieAlgebraLabProps {
  theme: ScienceSuiteTheme;
}

export function LieAlgebraLab({ theme }: LieAlgebraLabProps) {
  const [algId, setAlgId] = useState<LieAlgebraId>("G2");
  const [selectedMirror, setSelectedMirror] = useState<number | null>(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const alg = useMemo(() => LIE_ALGEBRAS.find((a) => a.id === algId) ?? LIE_ALGEBRAS[0], [algId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const w = canvas.width, h = canvas.height;
      const cx = w / 2, cy = h / 2;
      const maxLen = Math.max(...alg.roots.map((r) => Math.hypot(r[0], r[1])));
      const scale = (Math.min(w, h) * 0.37) / maxLen;
      const isDark = theme === "dark";

      ctx.clearRect(0, 0, w, h);

      // Reference circles
      const radii = Array.from(new Set(alg.roots.map((r) => Number(Math.hypot(r[0], r[1]).toFixed(3)))));
      radii.forEach((rad) => {
        ctx.strokeStyle = isDark ? "rgba(99,132,255,0.14)" : "rgba(79,70,229,0.12)";
        ctx.lineWidth = dpr;
        ctx.beginPath();
        ctx.arc(cx, cy, rad * scale, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Weyl reflection hyperplane for selected simple root
      if (selectedMirror !== null && alg.simpleRoots[selectedMirror]) {
        const sr = alg.simpleRoots[selectedMirror];
        const len = Math.hypot(sr[0], sr[1]);
        const px = -sr[1] / len;
        const py = sr[0] / len;
        const span = Math.max(w, h) * 0.6;
        ctx.save();
        ctx.setLineDash([6 * dpr, 5 * dpr]);
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 1.8 * dpr;
        ctx.beginPath();
        ctx.moveTo(cx - px * span, cy + py * span);
        ctx.lineTo(cx + px * span, cy - py * span);
        ctx.stroke();
        ctx.restore();
      }

      // Draw all roots
      alg.roots.forEach((r) => {
        const isSimple0 = Math.hypot(r[0] - alg.simpleRoots[0][0], r[1] - alg.simpleRoots[0][1]) < 0.01;
        const isSimple1 = Math.hypot(r[0] - alg.simpleRoots[1][0], r[1] - alg.simpleRoots[1][1]) < 0.01;
        const color = isSimple0 ? "#00d4ff" : isSimple1 ? "#e879f9" : isDark ? "#818cf8" : "#6366f1";
        const ex = cx + r[0] * scale;
        const ey = cy - r[1] * scale;

        ctx.strokeStyle = color;
        ctx.lineWidth = (isSimple0 || isSimple1 ? 3.2 : 1.8) * dpr;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(ex, ey, (isSimple0 || isSimple1 ? 6 : 4) * dpr, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });

      // Center Cartan subalgebra dot
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? "#f0f5ff" : "#0f172a";
      ctx.fill();
    };
    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [alg, selectedMirror, theme]);

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 01 · Semisimple Lie Algebras"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Root Systems <span className="sci-gradient-text">&amp; Weyl Reflections</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {LIE_ALGEBRAS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setAlgId(a.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs sci-mono font-semibold cursor-pointer ${
                algId === a.id ? "sci-pill-active" : "sci-pill"
              }`}
            >
              {a.id}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-6">
        <div className="sci-card rounded-2xl p-4 space-y-2">
          <div className="flex flex-wrap justify-between text-[11px] sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
            <span>Cyan = α₁ · Magenta = α₂ · Dashed gold = Weyl mirror</span>
            <span>{alg.roots.length} roots · dim(𝔤) = {alg.dim}</span>
          </div>
          <div className="sci-canvas-box h-[380px] sm:h-[440px]">
            <canvas ref={canvasRef} className="w-full h-full block" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="sci-card rounded-2xl p-5 space-y-3">
            <h2 className="sci-serif text-xl font-bold">{alg.name}</h2>
            <div className="grid grid-cols-3 gap-2.5 text-center text-xs sci-mono">
              <div className="sci-card-alt rounded-xl p-2.5">
                <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>Rank</div>
                <div className="text-base font-bold" style={{ color: "var(--sci-cyan)" }}>2</div>
              </div>
              <div className="sci-card-alt rounded-xl p-2.5">
                <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>Dimension</div>
                <div className="text-base font-bold" style={{ color: "var(--sci-violet)" }}>{alg.dim}</div>
              </div>
              <div className="sci-card-alt rounded-xl p-2.5">
                <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>Dual Coxeter h∨</div>
                <div className="text-base font-bold" style={{ color: "var(--sci-gold)" }}>{alg.dualCoxeter}</div>
              </div>
            </div>
            <div className="sci-card-alt rounded-xl p-3 overflow-x-auto text-sm">
              <KatexMath tex={alg.cartanTex} displayMode />
            </div>
          </div>

          <div className="sci-card rounded-2xl p-5 space-y-3">
            <h3 className="sci-serif text-base font-bold">Dynkin Diagram</h3>
            <svg viewBox="0 0 220 70" className="w-full max-w-[260px] h-auto mx-auto">
              {alg.dynkinBond >= 1 && (
                <line x1="65" y1="35" x2="155" y2="35" stroke="var(--sci-cyan)" strokeWidth="2.5" />
              )}
              {alg.dynkinBond >= 2 && (
                <>
                  <line x1="65" y1="28" x2="155" y2="28" stroke="var(--sci-cyan)" strokeWidth="2" />
                  <line x1="65" y1="42" x2="155" y2="42" stroke="var(--sci-cyan)" strokeWidth="2" />
                </>
              )}
              {alg.dynkinBond === 3 && (
                <line x1="65" y1="35" x2="155" y2="35" stroke="var(--sci-violet)" strokeWidth="2" />
              )}
              {alg.dynkinArrow === "right" && (
                <path d="M104 23 L118 35 L104 47" fill="none" stroke="#fbbf24" strokeWidth="2.5" />
              )}
              {alg.dynkinArrow === "left" && (
                <path d="M116 23 L102 35 L116 47" fill="none" stroke="#fbbf24" strokeWidth="2.5" />
              )}
              <circle cx="65" cy="35" r="10" fill={alg.id === "C2" || alg.id === "G2" ? "var(--sci-cyan)" : "#040716"} stroke="var(--sci-cyan)" strokeWidth="3" />
              <circle cx="155" cy="35" r="10" fill={alg.id === "B2" ? "var(--sci-violet)" : "#040716"} stroke="var(--sci-orchid)" strokeWidth="3" />
              <text x="65" y="62" textAnchor="middle" fill="currentColor" fontSize="11" fontFamily="monospace">α₁</text>
              <text x="155" y="62" textAnchor="middle" fill="currentColor" fontSize="11" fontFamily="monospace">α₂</text>
            </svg>
          </div>

          <div className="sci-card rounded-2xl p-5 space-y-2.5">
            <h3 className="sci-serif text-base font-bold">Weyl Reflection Hyperplane</h3>
            <div className="flex gap-2">
              {[
                { val: 0, label: "Reflect s₁ (α₁)" },
                { val: 1, label: "Reflect s₂ (α₂)" },
                { val: null, label: "Hide" },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => setSelectedMirror(btn.val)}
                  className={`flex-1 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    selectedMirror === btn.val ? "sci-pill-active" : "sci-pill"
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
            <div className="text-xs sci-mono pt-1" style={{ color: "var(--sci-ink-muted)" }}>
              <KatexMath tex={String.raw`s_\alpha(\beta) = \beta - \frac{2\langle \beta, \alpha \rangle}{\langle \alpha, \alpha \rangle}\alpha`} displayMode />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
