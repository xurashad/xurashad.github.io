"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { KatexMath } from "../../_shared/KatexMath";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";

interface SolitonWaveLabProps {
  theme: ScienceSuiteTheme;
}

type SolitonMode = "kdv2" | "kdv3" | "sg-kink" | "sg-kink-anti" | "sg-breather";

const SOLITON_MODES: Array<{ id: SolitonMode; label: string; tex: string }> = [
  {
    id: "kdv2",
    label: "KdV 2-Soliton",
    tex: String.raw`u(x,t) = 2\,\partial_x^2 \ln\tau, \quad \tau = 1 + e^{\eta_1} + e^{\eta_2} + A_{12} e^{\eta_1+\eta_2}`,
  },
  {
    id: "kdv3",
    label: "KdV 3-Soliton",
    tex: String.raw`u_t + 6 u u_x + u_{xxx} = 0, \quad A_{ij} = \left(\frac{k_i - k_j}{k_i + k_j}\right)^2`,
  },
  {
    id: "sg-kink",
    label: "SG Kink–Kink",
    tex: String.raw`\phi(x,t) = 4\arctan\!\left(\frac{v\sinh(\gamma x)}{\cosh(\gamma v t)}\right)`,
  },
  {
    id: "sg-kink-anti",
    label: "SG Kink–Antikink",
    tex: String.raw`\phi(x,t) = 4\arctan\!\left(\frac{\sinh(\gamma v t)}{v\cosh(\gamma x)}\right)`,
  },
  {
    id: "sg-breather",
    label: "SG Breather",
    tex: String.raw`\phi(x,t) = 4\arctan\!\left(\frac{\sqrt{1-\omega^2}}{\omega}\frac{\sin(\omega t)}{\cosh(\sqrt{1-\omega^2}\,x)}\right)`,
  },
];

function kdvTau(x: number, t: number, ks: number[], x0s: number[]): number {
  const etas = ks.map((k, i) => k * (x - x0s[i]) - k * k * k * t);
  const A = (i: number, j: number) => {
    const num = ks[i] - ks[j];
    const den = ks[i] + ks[j];
    return (num * num) / (den * den);
  };
  if (ks.length === 2) {
    const e1 = Math.exp(Math.max(-45, Math.min(45, etas[0])));
    const e2 = Math.exp(Math.max(-45, Math.min(45, etas[1])));
    return 1 + e1 + e2 + A(0, 1) * e1 * e2;
  }
  const e1 = Math.exp(Math.max(-40, Math.min(40, etas[0])));
  const e2 = Math.exp(Math.max(-40, Math.min(40, etas[1])));
  const e3 = Math.exp(Math.max(-40, Math.min(40, etas[2])));
  const a12 = A(0, 1), a13 = A(0, 2), a23 = A(1, 2);
  return (
    1 +
    e1 +
    e2 +
    e3 +
    a12 * e1 * e2 +
    a13 * e1 * e3 +
    a23 * e2 * e3 +
    a12 * a13 * a23 * e1 * e2 * e3
  );
}

function evalWave(mode: SolitonMode, x: number, t: number, k1: number, k2: number, vel: number): number {
  if (mode === "kdv2" || mode === "kdv3") {
    const ks = mode === "kdv2" ? [k1, k2] : [k1, k2, Math.max(0.45, k2 * 0.62)];
    const x0s = mode === "kdv2" ? [0, 0] : [-1.2, 0.4, 2.2];
    const h = 0.02;
    const tp = Math.log(kdvTau(x + h, t, ks, x0s));
    const t0 = Math.log(kdvTau(x, t, ks, x0s));
    const tm = Math.log(kdvTau(x - h, t, ks, x0s));
    return (2 * (tp - 2 * t0 + tm)) / (h * h);
  }
  if (mode === "sg-kink") {
    const v = Math.max(0.15, Math.min(0.92, vel));
    const g = 1 / Math.sqrt(1 - v * v);
    const num = v * Math.sinh(Math.max(-25, Math.min(25, g * x)));
    const den = Math.cosh(Math.max(-25, Math.min(25, g * v * t)));
    return 4 * Math.atan2(num, den);
  }
  if (mode === "sg-kink-anti") {
    const v = Math.max(0.15, Math.min(0.92, vel));
    const g = 1 / Math.sqrt(1 - v * v);
    const num = Math.sinh(Math.max(-25, Math.min(25, g * v * t)));
    const den = v * Math.cosh(Math.max(-25, Math.min(25, g * x)));
    return 4 * Math.atan2(num, den);
  }
  const w = Math.max(0.15, Math.min(0.92, vel));
  const sq = Math.sqrt(1 - w * w);
  const num = sq * Math.sin(w * t);
  const den = w * Math.cosh(Math.max(-25, Math.min(25, sq * x)));
  return 4 * Math.atan2(num, den);
}

export function SolitonWaveLab({ theme }: SolitonWaveLabProps) {
  const [mode, setMode] = useState<SolitonMode>("kdv2");
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(-4.0);
  const [speed, setSpeed] = useState(1.0);
  const [k1, setK1] = useState(1.35);
  const [k2, setK2] = useState(0.85);
  const [vel, setVel] = useState(0.58);

  const waveRef = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<HTMLCanvasElement>(null);
  const timeRef = useRef(time);

  useEffect(() => {
    timeRef.current = time;
  }, [time]);

  const activeDef = useMemo(
    () => SOLITON_MODES.find((m) => m.id === mode) ?? SOLITON_MODES[0],
    [mode],
  );

  const isKdV = mode === "kdv2" || mode === "kdv3";
  const phaseShift = useMemo(() => {
    const a12 = Math.pow((k1 - k2) / (k1 + k2), 2);
    return (-Math.log(Math.max(1e-6, a12)) / k1).toFixed(3);
  }, [k1, k2]);

  // Draw spacetime (x, t) heatmap whenever parameters or theme change
  useEffect(() => {
    const canvas = mapRef.current;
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

    const sw = Math.max(120, Math.round(w * 0.6));
    const sh = Math.max(70, Math.round(h * 0.6));
    const off = document.createElement("canvas");
    off.width = sw;
    off.height = sh;
    const octx = off.getContext("2d");
    if (!octx) return;
    const img = octx.createImageData(sw, sh);

    const xMin = -12, xMax = 12;
    const tMin = -10, tMax = 10;
    const isDark = theme === "dark";

    for (let py = 0; py < sh; py++) {
      const t = tMax - (py / (sh - 1)) * (tMax - tMin);
      for (let px = 0; px < sw; px++) {
        const x = xMin + (px / (sw - 1)) * (xMax - xMin);
        const val = evalWave(mode, x, t, k1, k2, vel);
        const norm = isKdV
          ? Math.max(0, Math.min(1, val / (k1 * k1 * 0.65)))
          : Math.max(0, Math.min(1, (val + Math.PI * 2) / (Math.PI * 4)));
        const idx = (py * sw + px) * 4;
        if (isDark) {
          img.data[idx] = Math.round(8 + 205 * Math.pow(norm, 1.4));
          img.data[idx + 1] = Math.round(14 + 195 * Math.sin(norm * Math.PI * 0.85));
          img.data[idx + 2] = Math.round(45 + 210 * Math.pow(norm, 0.7));
        } else {
          img.data[idx] = Math.round(238 - 140 * Math.pow(norm, 1.1));
          img.data[idx + 1] = Math.round(244 - 165 * Math.pow(norm, 0.9));
          img.data[idx + 2] = Math.round(252 - 55 * Math.pow(norm, 1.6));
        }
        img.data[idx + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    ctx.drawImage(off, 0, 0, w, h);
  }, [mode, k1, k2, vel, theme, isKdV]);

  // Animate wave profile
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (playing) {
        let next = timeRef.current + dt * 2.2 * speed;
        if (next > 10) next = -10;
        timeRef.current = next;
        setTime(next);
      }

      const canvas = waveRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 10 && rect.height > 10) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          canvas.width = Math.round(rect.width * dpr);
          canvas.height = Math.round(rect.height * dpr);
          const ctx = canvas.getContext("2d");
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            const isDark = theme === "dark";
            ctx.clearRect(0, 0, w, h);

            const xMin = -12, xMax = 12;
            const yMin = isKdV ? -0.25 : -7.0;
            const yMax = isKdV ? Math.max(1.2, k1 * k1 * 0.62) : 7.0;
            const padY = 22 * dpr;
            const mapY = (y: number) => h - padY - ((y - yMin) / (yMax - yMin)) * (h - 2 * padY);

            // Baseline
            ctx.strokeStyle = isDark ? "rgba(148,163,184,0.22)" : "rgba(15,23,42,0.18)";
            ctx.lineWidth = dpr;
            ctx.beginPath();
            ctx.moveTo(0, mapY(0));
            ctx.lineTo(w, mapY(0));
            ctx.stroke();

            // Wave curve with gradient stroke
            const grad = ctx.createLinearGradient(0, 0, w, 0);
            grad.addColorStop(0, "#00d4ff");
            grad.addColorStop(0.5, "#6366f1");
            grad.addColorStop(1, "#e879f9");

            ctx.beginPath();
            const steps = 280;
            for (let i = 0; i <= steps; i++) {
              const x = xMin + (i / steps) * (xMax - xMin);
              const y = evalWave(mode, x, timeRef.current, k1, k2, vel);
              const px = (i / steps) * w;
              const py = mapY(y);
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.strokeStyle = grad;
            ctx.lineWidth = 2.8 * dpr;
            ctx.stroke();

            // Fill under curve
            ctx.lineTo(w, mapY(0));
            ctx.lineTo(0, mapY(0));
            ctx.closePath();
            const fillGrad = ctx.createLinearGradient(0, 0, 0, h);
            fillGrad.addColorStop(0, "rgba(0,212,255,0.22)");
            fillGrad.addColorStop(1, "rgba(168,85,247,0.0)");
            ctx.fillStyle = fillGrad;
            ctx.fill();
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, k1, k2, vel, playing, speed, theme, isKdV]);

  const topologicalCharge =
    mode === "sg-kink" ? "Q = +2" : mode === "sg-kink-anti" ? "Q = 0" : mode === "sg-breather" ? "Q = 0 (bound)" : `Δx₁ ≈ ${phaseShift}`;

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
              {"// Lab 03 · Exact Nonlinear Waves"}
            </div>
            <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
              Soliton <span className="sci-gradient-text">Collision Studio</span>
            </h1>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SOLITON_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setTime(-5);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  mode === m.id ? "sci-pill-active" : "sci-pill"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
        <div className="sci-card-alt rounded-xl p-3 overflow-x-auto">
          <KatexMath tex={activeDef.tex} displayMode />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_330px] gap-6">
        <div className="space-y-4">
          <div className="sci-card rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="sci-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  {playing ? <Pause size={12} /> : <Play size={12} />}
                  {playing ? "Pause" : "Play"}
                </button>
                <button
                  type="button"
                  onClick={() => setTime(-6)}
                  className="sci-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw size={12} />
                  Rewind
                </button>
              </div>
              <span className="sci-mono text-xs" style={{ color: "var(--sci-cyan)" }}>
                t = {time.toFixed(2)} · {topologicalCharge}
              </span>
            </div>
            <div className="sci-canvas-box h-[250px] sm:h-[290px]">
              <canvas ref={waveRef} className="w-full h-full block" />
            </div>
          </div>

          <div className="sci-card rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between text-[11px] sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
              <span>Spacetime Diagram (x horizontal, t vertical)</span>
              <span>t ∈ [−10, +10]</span>
            </div>
            <div className="sci-canvas-box h-[180px] sm:h-[200px] relative">
              <canvas ref={mapRef} className="w-full h-full block" />
              <div
                className="pointer-events-none absolute inset-x-0 h-[2px]"
                style={{
                  top: `${((10 - time) / 20) * 100}%`,
                  background: "linear-gradient(90deg, #00d4ff, #fbbf24, #e879f9)",
                }}
              />
            </div>
          </div>
        </div>

        <div className="sci-card rounded-2xl p-5 space-y-4 h-fit">
          <h2 className="sci-serif text-lg font-bold">Wave Controls</h2>
          <label className="block space-y-1.5">
            <div className="flex justify-between text-xs">
              <span style={{ color: "var(--sci-ink-soft)" }}>Time Scrub t</span>
              <span className="sci-mono" style={{ color: "var(--sci-cyan)" }}>{time.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-10}
              max={10}
              step={0.05}
              value={time}
              onChange={(e) => {
                setPlaying(false);
                setTime(parseFloat(e.target.value));
              }}
              className="sci-slider w-full"
            />
          </label>
          <SliderField label="Playback Speed" value={speed} min={0.2} max={2.5} step={0.1} onChange={setSpeed} />
          {isKdV ? (
            <>
              <SliderField label="Wave Number k₁" value={k1} min={0.9} max={1.8} step={0.05} onChange={setK1} />
              <SliderField label="Wave Number k₂" value={k2} min={0.45} max={1.25} step={0.05} onChange={setK2} />
            </>
          ) : (
            <SliderField
              label={mode === "sg-breather" ? "Breather Frequency ω" : "Collision Velocity v/c"}
              value={vel}
              min={0.18}
              max={0.88}
              step={0.02}
              onChange={setVel}
            />
          )}
          <div className="sci-card-alt rounded-xl p-3.5 text-xs leading-relaxed" style={{ color: "var(--sci-ink-muted)" }}>
            Integrable solitons collide elastically: they emerge with unchanged amplitude and velocity,
            retaining only a calculable phase shift <strong className="sci-mono" style={{ color: "var(--sci-cyan)" }}>{topologicalCharge}</strong>.
          </div>
        </div>
      </div>
    </div>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <div className="flex justify-between text-xs">
        <span style={{ color: "var(--sci-ink-soft)" }}>{label}</span>
        <span className="sci-mono font-semibold" style={{ color: "var(--sci-cyan)" }}>
          {value.toFixed(2)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="sci-slider w-full"
      />
    </label>
  );
}
