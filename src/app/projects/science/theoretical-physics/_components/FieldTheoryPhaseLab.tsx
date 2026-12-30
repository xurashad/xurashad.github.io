"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { KatexMath } from "../../_shared/KatexMath";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";
import { RG_BASELINE } from "../_data/physicsData";

interface FieldTheoryPhaseLabProps {
  theme: ScienceSuiteTheme;
}

export function FieldTheoryPhaseLab({ theme }: FieldTheoryPhaseLabProps) {
  const [mode, setMode] = useState<"ssb" | "rg">("ssb");
  const [mu2, setMu2] = useState(-1.2);
  const [lambda, setLambda] = useState(0.5);
  const [yaw, setYaw] = useState(0.65);

  const [susy, setSusy] = useState(true);
  const [nf, setNf] = useState(6);

  const ssbRef = useRef<HTMLCanvasElement>(null);
  const rgRef = useRef<HTMLCanvasElement>(null);

  const vev = useMemo(() => (mu2 < 0 ? Math.sqrt(-mu2 / (2 * lambda)) : 0), [mu2, lambda]);
  const higgsMass = useMemo(() => (mu2 < 0 ? Math.sqrt(-2 * mu2) : Math.sqrt(mu2)), [mu2]);

  // 3D Mexican-hat wireframe projection
  useEffect(() => {
    if (mode !== "ssb") return;
    const canvas = ssbRef.current;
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
      const cx = w / 2, cy = h * 0.58;
      const s = Math.min(w, h) * 0.16;
      const isDark = theme === "dark";

      ctx.clearRect(0, 0, w, h);

      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const pitch = 0.56;
      const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

      const proj = (x: number, y: number, z: number): [number, number] => {
        const rx = x * cosY - y * sinY;
        const ry = x * sinY + y * cosY;
        const sy = z * cosP - rx * sinP;
        return [cx + ry * s, cy - sy * s];
      };

      const rMax = 2.05;
      const rings = 18;
      const segs = 40;

      for (let ir = 1; ir <= rings; ir++) {
        const r = (ir / rings) * rMax;
        const vVal = Math.max(-1.6, Math.min(2.6, mu2 * r * r + lambda * r * r * r * r));
        const t = ir / rings;
        ctx.strokeStyle = isDark
          ? `rgba(${Math.round(0 + t * 180)}, ${Math.round(212 - t * 120)}, 255, ${0.22 + 0.48 * t})`
          : `rgba(${Math.round(2 + t * 120)}, ${Math.round(132 - t * 80)}, 230, ${0.25 + 0.45 * t})`;
        ctx.lineWidth = 1.2 * dpr;
        ctx.beginPath();
        for (let j = 0; j <= segs; j++) {
          const ang = (j / segs) * Math.PI * 2;
          const [px, py] = proj(r * Math.cos(ang), r * Math.sin(ang), vVal * 0.72);
          if (j === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Highlight Goldstone vacuum valley ring when broken
      if (vev > 0.05 && vev <= rMax) {
        const vMin = mu2 * vev * vev + lambda * Math.pow(vev, 4);
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2.4 * dpr;
        ctx.beginPath();
        for (let j = 0; j <= 64; j++) {
          const ang = (j / 64) * Math.PI * 2;
          const [px, py] = proj(vev * Math.cos(ang), vev * Math.sin(ang), vMin * 0.72);
          if (j === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    };
    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [mode, mu2, lambda, yaw, vev, theme]);

  // 1-Loop RG Running Plot
  useEffect(() => {
    if (mode !== "rg") return;
    const canvas = rgRef.current;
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
      const padL = 52 * dpr, padR = 24 * dpr, padT = 24 * dpr, padB = 36 * dpr;
      const isDark = theme === "dark";
      ctx.clearRect(0, 0, w, h);

      const xMin = 2, xMax = 18; // log10(mu / GeV)
      const yMin = 0, yMax = 70;
      const toX = (lx: number) => padL + ((lx - xMin) / (xMax - xMin)) * (w - padL - padR);
      const toY = (val: number) => h - padB - ((val - yMin) / (yMax - yMin)) * (h - padT - padB);

      // Grid
      ctx.strokeStyle = isDark ? "rgba(148,163,184,0.14)" : "rgba(15,23,42,0.12)";
      ctx.lineWidth = dpr;
      for (let gx = 2; gx <= 18; gx += 4) {
        ctx.beginPath();
        ctx.moveTo(toX(gx), padT);
        ctx.lineTo(toX(gx), h - padB);
        ctx.stroke();
      }
      for (let gy = 0; gy <= 70; gy += 10) {
        ctx.beginPath();
        ctx.moveTo(padL, toY(gy));
        ctx.lineTo(w - padR, toY(gy));
        ctx.stroke();
      }

      const bVec = susy ? RG_BASELINE.mssmB(nf) : RG_BASELINE.smB(nf);
      const colors = ["#00d4ff", "#818cf8", "#e879f9"];
      const labels = ["α₁⁻¹ (U(1)_Y)", "α₂⁻¹ (SU(2)_L)", "α₃⁻¹ (SU(3)_c)"];

      bVec.forEach((b, idx) => {
        ctx.strokeStyle = colors[idx];
        ctx.lineWidth = 2.6 * dpr;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const lx = xMin + (i / 120) * (xMax - xMin);
          const lnRatio = (lx - RG_BASELINE.mzLog10) * Math.LN10;
          const val = RG_BASELINE.alphaInvMZ[idx] - (b / (2 * Math.PI)) * lnRatio;
          const px = toX(lx), py = toY(val);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.fillStyle = colors[idx];
        ctx.font = `600 ${Math.round(11 * dpr)}px "JetBrains Mono", monospace`;
        ctx.fillText(labels[idx], padL + 10 * dpr, padT + (16 + idx * 16) * dpr);
      });

      // Axes labels
      ctx.fillStyle = isDark ? "#9fb2dc" : "#475569";
      ctx.font = `${Math.round(10 * dpr)}px "JetBrains Mono", monospace`;
      ctx.fillText("log₁₀(μ / GeV) →   (GUT ≈ 10¹⁶ GeV)", w / 2 - 90 * dpr, h - 10 * dpr);
    };
    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [mode, susy, nf, theme]);

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 02 · Quantum Field Theory"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Symmetry Breaking <span className="sci-gradient-text">&amp; RG Flow</span>
          </h1>
        </div>
        <div className="flex gap-1.5 rounded-full border p-1" style={{ borderColor: "var(--sci-border)", background: "var(--sci-surface-alt)" }}>
          <button type="button" onClick={() => setMode("ssb")} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${mode === "ssb" ? "sci-pill-active" : ""}`}>
            Mexican-Hat SSB
          </button>
          <button type="button" onClick={() => setMode("rg")} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${mode === "rg" ? "sci-pill-active" : ""}`}>
            1-Loop RG Running
          </button>
        </div>
      </div>

      {mode === "ssb" ? (
        <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-6">
          <div className="sci-card rounded-2xl p-4 space-y-2">
            <div className="flex justify-between text-[11px] sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
              <span>Gold ring marks degenerate Goldstone vacuum manifold |ϕ| = v</span>
              <span style={{ color: mu2 < 0 ? "var(--sci-gold)" : "var(--sci-emerald)" }}>
                {mu2 < 0 ? "SSB Phase (U(1) broken)" : "Symmetric Phase"}
              </span>
            </div>
            <div className="sci-canvas-box h-[380px] sm:h-[420px]">
              <canvas ref={ssbRef} className="w-full h-full block" />
            </div>
          </div>

          <div className="sci-card rounded-2xl p-5 space-y-4 h-fit">
            <div className="sci-card-alt rounded-xl p-3 overflow-x-auto text-sm">
              <KatexMath tex={String.raw`V(\phi) = \mu^2 |\phi|^2 + \lambda |\phi|^4, \quad v = \sqrt{\frac{-\mu^2}{2\lambda}}`} displayMode />
            </div>
            <Param label="Mass Term μ²" value={mu2} min={-2.0} max={1.5} step={0.05} onChange={setMu2} />
            <Param label="Quartic Coupling λ" value={lambda} min={0.2} max={1.2} step={0.05} onChange={setLambda} />
            <Param label="Camera Azimuth" value={yaw} min={0} max={6.28} step={0.05} onChange={setYaw} />
            <div className="grid grid-cols-2 gap-3 text-xs sci-mono">
              <div className="sci-card-alt rounded-xl p-3">
                <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>Vacuum Expectation v</div>
                <div className="text-base font-bold mt-0.5" style={{ color: "var(--sci-gold)" }}>{vev.toFixed(3)}</div>
              </div>
              <div className="sci-card-alt rounded-xl p-3">
                <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>Radial Higgs Mass m_H</div>
                <div className="text-base font-bold mt-0.5" style={{ color: "var(--sci-cyan)" }}>{higgsMass.toFixed(3)}</div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-6">
          <div className="sci-card rounded-2xl p-4">
            <div className="sci-canvas-box h-[380px] sm:h-[420px]">
              <canvas ref={rgRef} className="w-full h-full block" />
            </div>
          </div>
          <div className="sci-card rounded-2xl p-5 space-y-4 h-fit">
            <div className="sci-card-alt rounded-xl p-3 overflow-x-auto text-sm">
              <KatexMath tex={String.raw`\alpha_i^{-1}(\mu) = \alpha_i^{-1}(M_Z) - \frac{b_i}{2\pi}\ln\!\left(\frac{\mu}{M_Z}\right)`} displayMode />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setSusy(false)} className={`flex-1 py-2 rounded-full text-xs font-semibold cursor-pointer ${!susy ? "sci-pill-active" : "sci-pill"}`}>
                Standard Model
              </button>
              <button type="button" onClick={() => setSusy(true)} className={`flex-1 py-2 rounded-full text-xs font-semibold cursor-pointer ${susy ? "sci-pill-active" : "sci-pill"}`}>
                MSSM (SUSY)
              </button>
            </div>
            <Param label="Active Quark Flavors N_f" value={nf} min={0} max={18} step={1} onChange={setNf} />
            <p className="text-xs leading-relaxed" style={{ color: "var(--sci-ink-muted)" }}>
              Toggle between the <strong>Standard Model</strong> and <strong>MSSM</strong> to see how
              superpartners bring the three gauge couplings α₁⁻¹, α₂⁻¹, α₃⁻¹ to a sharp unification
              point near μ ≈ 2×10¹⁶ GeV. Raising N_f past 16.5 breaks QCD asymptotic freedom!
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function Param({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="block space-y-1">
      <div className="flex justify-between text-xs">
        <span style={{ color: "var(--sci-ink-soft)" }}>{label}</span>
        <span className="sci-mono font-semibold" style={{ color: "var(--sci-cyan)" }}>{value.toFixed(step >= 1 ? 0 : 2)}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="sci-slider w-full" />
    </label>
  );
}
