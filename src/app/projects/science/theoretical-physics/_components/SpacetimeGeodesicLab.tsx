"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { KatexMath } from "../../_shared/KatexMath";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";

interface SpacetimeGeodesicLabProps {
  theme: ScienceSuiteTheme;
}

type ParticleType = "null" | "timelike";

interface GeodesicPreset {
  id: string;
  label: string;
  type: ParticleType;
  r0: number;
  E: number;
  L: number;
  drSign: number;
}

const PRESETS: GeodesicPreset[] = [
  { id: "light-bend", label: "Light Bending", type: "null", r0: 14, E: 1.0, L: 3.1, drSign: -1 },
  { id: "photon-graze", label: "Photon Sphere", type: "null", r0: 13, E: 1.0, L: 2.61, drSign: -1 },
  { id: "precess", label: "Perihelion Precession", type: "timelike", r0: 9.5, E: 0.962, L: 1.98, drSign: 0 },
  { id: "zoom-whirl", label: "Zoom-Whirl", type: "timelike", r0: 10.5, E: 0.985, L: 2.04, drSign: -1 },
  { id: "isco", label: "ISCO (3 r_s)", type: "timelike", r0: 3.05, E: 0.9428, L: 1.732, drSign: 0 },
];

// Units: r_s = 1 (so M = 0.5, photon sphere r = 1.5, ISCO r = 3.0, critical photon b = 3*sqrt(3)/2 ≈ 2.598)
function vEff(r: number, L: number, type: ParticleType): number {
  const f = 1 - 1 / r;
  return type === "null"
    ? (f * L * L) / (r * r)
    : f * (1 + (L * L) / (r * r));
}

function integrateOrbit(
  r0: number,
  E: number,
  L: number,
  type: ParticleType,
  drSignInit: number,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  let r = r0;
  let phi = 0;
  let v2 = E * E - vEff(r, L, type);
  if (v2 < 0) v2 = 0;
  let dr = (drSignInit === 0 ? 1 : drSignInit) * Math.sqrt(v2);
  const dt = type === "null" ? 0.04 : 0.06;
  const maxSteps = 2200;

  // Radial acceleration: d²r/dλ² = -0.5 * dV_eff/dr
  const accel = (rad: number) => {
    const h = 1e-4;
    return -0.5 * (vEff(rad + h, L, type) - vEff(rad - h, L, type)) / (2 * h);
  };

  for (let i = 0; i < maxSteps; i++) {
    pts.push([r * Math.cos(phi), r * Math.sin(phi)]);
    if (r <= 1.03 || r > 22) break;

    const r1 = r, dr1 = dr, p1 = phi;
    const kr1 = dr1, kd1 = accel(r1), kp1 = L / (r1 * r1);

    const r2 = r1 + 0.5 * dt * kr1, dr2 = dr1 + 0.5 * dt * kd1;
    const kr2 = dr2, kd2 = accel(r2), kp2 = L / (r2 * r2);

    const r3 = r1 + 0.5 * dt * kr2, dr3 = dr1 + 0.5 * dt * kd2;
    const kr3 = dr3, kd3 = accel(r3), kp3 = L / (r3 * r3);

    const r4 = r1 + dt * kr3, dr4 = dr1 + dt * kd3;
    const kr4 = dr4, kd4 = accel(r4), kp4 = L / (r4 * r4);

    r += (dt / 6) * (kr1 + 2 * kr2 + 2 * kr3 + kr4);
    dr += (dt / 6) * (kd1 + 2 * kd2 + 2 * kd3 + kd4);
    phi = p1 + (dt / 6) * (kp1 + 2 * kp2 + 2 * kp3 + kp4);
  }
  return pts;
}

export function SpacetimeGeodesicLab({ theme }: SpacetimeGeodesicLabProps) {
  const [type, setType] = useState<ParticleType>("timelike");
  const [r0, setR0] = useState(9.5);
  const [E, setE] = useState(0.962);
  const [L, setL] = useState(1.98);
  const [drSign, setDrSign] = useState(0);

  const orbitRef = useRef<HTMLCanvasElement>(null);
  const potRef = useRef<HTMLCanvasElement>(null);

  const orbitPts = useMemo(() => integrateOrbit(r0, E, L, type, drSign), [r0, E, L, type, drSign]);
  const captured = orbitPts.length > 0 && Math.hypot(orbitPts[orbitPts.length - 1][0], orbitPts[orbitPts.length - 1][1]) < 1.1;
  const redshift = r0 > 1 ? Math.sqrt(1 - 1 / r0) : 0;

  useEffect(() => {
    const canvas = orbitRef.current;
    if (!canvas) return;
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const scale = Math.min(w, h) / 26;
      const isDark = theme === "dark";

      ctx.clearRect(0, 0, w, h);

      // Polar reference rings
      ctx.strokeStyle = isDark ? "rgba(99,132,255,0.12)" : "rgba(79,70,229,0.12)";
      ctx.lineWidth = dpr;
      [3, 6, 9, 12].forEach((rad) => {
        ctx.beginPath();
        ctx.arc(cx, cy, rad * scale, 0, Math.PI * 2);
        ctx.stroke();
      });

      // ISCO ring (r = 3 r_s)
      ctx.save();
      ctx.setLineDash([4 * dpr, 4 * dpr]);
      ctx.strokeStyle = "rgba(168,85,247,0.45)";
      ctx.beginPath();
      ctx.arc(cx, cy, 3 * scale, 0, Math.PI * 2);
      ctx.stroke();

      // Photon sphere (r = 1.5 r_s)
      ctx.strokeStyle = "rgba(251,191,36,0.55)";
      ctx.beginPath();
      ctx.arc(cx, cy, 1.5 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Event horizon + subtle lensing halo
      const halo = ctx.createRadialGradient(cx, cy, scale * 0.9, cx, cy, scale * 2.5);
      halo.addColorStop(0, "rgba(0,212,255,0.32)");
      halo.addColorStop(0.4, "rgba(99,102,241,0.14)");
      halo.addColorStop(1, "transparent");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, scale, 0, Math.PI * 2);
      ctx.fillStyle = "#020309";
      ctx.fill();
      ctx.strokeStyle = "#00d4ff";
      ctx.lineWidth = 1.6 * dpr;
      ctx.stroke();

      // Geodesic trail
      if (orbitPts.length > 1) {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, "#00d4ff");
        grad.addColorStop(0.55, "#818cf8");
        grad.addColorStop(1, type === "null" ? "#fbbf24" : "#e879f9");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.4 * dpr;
        ctx.beginPath();
        orbitPts.forEach(([x, y], i) => {
          const sx = cx + x * scale;
          const sy = cy - y * scale;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();

        // Start marker
        ctx.beginPath();
        ctx.arc(cx + orbitPts[0][0] * scale, cy - orbitPts[0][1] * scale, 5 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = "#34d399";
        ctx.fill();
      }
    };
    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [orbitPts, type, theme]);

  // Effective potential plot
  useEffect(() => {
    const canvas = potRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const pad = 26 * dpr;
    const rMin = 1.01, rMax = 12;
    const eSq = E * E;
    const yMin = type === "null" ? 0 : 0.78;
    const yMax = type === "null" ? Math.max(1.5, eSq * 1.45, (L * L) / 6.75 * 1.25) : 1.15;

    const toX = (r: number) => pad + ((r - rMin) / (rMax - rMin)) * (w - 2 * pad);
    const toY = (v: number) => h - pad - ((v - yMin) / (yMax - yMin)) * (h - 2 * pad);

    ctx.clearRect(0, 0, w, h);

    // Energy line E^2
    ctx.setLineDash([5 * dpr, 5 * dpr]);
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath();
    ctx.moveTo(pad, toY(eSq));
    ctx.lineTo(w - pad, toY(eSq));
    ctx.stroke();
    ctx.setLineDash([]);

    // V_eff curve
    ctx.strokeStyle = "#00d4ff";
    ctx.lineWidth = 2.4 * dpr;
    ctx.beginPath();
    for (let i = 0; i <= 200; i++) {
      const r = rMin + (i / 200) * (rMax - rMin);
      const v = Math.max(yMin, Math.min(yMax, vEff(r, L, type)));
      const x = toX(r), y = toY(v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Starting point marker
    ctx.beginPath();
    ctx.arc(toX(Math.min(rMax, r0)), toY(Math.max(yMin, Math.min(yMax, eSq))), 5 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = "#34d399";
    ctx.fill();

    ctx.fillStyle = theme === "dark" ? "#b8c7e8" : "#334155";
    ctx.font = `${Math.round(10 * dpr)}px "JetBrains Mono", monospace`;
    ctx.fillText(`E² = ${eSq.toFixed(3)}`, pad + 6 * dpr, Math.max(14 * dpr, toY(eSq) - 6 * dpr));
  }, [E, L, r0, type, theme]);

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 01 · General Relativity (r_s = 1)"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Schwarzschild <span className="sci-gradient-text">Geodesics</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setType(p.type);
                setR0(p.r0);
                setE(p.E);
                setL(p.L);
                setDrSign(p.drSign);
              }}
              className="sci-pill px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-6">
        <div className="sci-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap justify-between text-[11px] sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
            <span>Horizon r_s = 1 · Photon Sphere 1.5 r_s · ISCO 3 r_s</span>
            <span style={{ color: captured ? "var(--sci-rose)" : "var(--sci-emerald)" }}>
              {captured ? "Captured by Horizon" : "Scattering / Bound Orbit"}
            </span>
          </div>
          <div className="sci-canvas-box h-[380px] sm:h-[440px]">
            <canvas ref={orbitRef} className="w-full h-full block" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="sci-card rounded-2xl p-5 space-y-3">
            <div className="sci-card-alt rounded-xl p-3 overflow-x-auto text-xs">
              <KatexMath
                tex={
                  type === "null"
                    ? String.raw`V_{\text{eff}}(r) = \left(1 - \frac{r_s}{r}\right)\frac{L^2}{r^2}`
                    : String.raw`V_{\text{eff}}(r) = \left(1 - \frac{r_s}{r}\right)\left(1 + \frac{L^2}{r^2}\right)`
                }
                displayMode
              />
            </div>
            <div className="sci-canvas-box h-[155px]">
              <canvas ref={potRef} className="w-full h-full block" />
            </div>
          </div>

          <div className="sci-card rounded-2xl p-5 space-y-3.5">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { setType("null"); setE(1.0); setL(2.8); setR0(13); setDrSign(-1); }}
                className={`flex-1 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${type === "null" ? "sci-pill-active" : "sci-pill"}`}
              >
                Null (Photon)
              </button>
              <button
                type="button"
                onClick={() => { setType("timelike"); setE(0.962); setL(1.98); setR0(9.5); setDrSign(0); }}
                className={`flex-1 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${type === "timelike" ? "sci-pill-active" : "sci-pill"}`}
              >
                Timelike (Massive)
              </button>
            </div>
            <ParamSlider label="Initial Radius r₀ / r_s" value={r0} min={1.6} max={15} step={0.1} onChange={setR0} />
            <ParamSlider label="Energy E" value={E} min={0.85} max={1.35} step={0.005} onChange={setE} />
            <ParamSlider label="Angular Momentum L" value={L} min={1.2} max={4.2} step={0.02} onChange={setL} />
            <div className="sci-card-alt rounded-xl px-3.5 py-2.5 flex justify-between text-xs sci-mono">
              <span style={{ color: "var(--sci-ink-muted)" }}>Gravitational Redshift √(1 − r_s/r₀)</span>
              <span style={{ color: "var(--sci-gold)" }}>{redshift.toFixed(4)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ParamSlider({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="block space-y-1">
      <div className="flex justify-between text-xs">
        <span style={{ color: "var(--sci-ink-soft)" }}>{label}</span>
        <span className="sci-mono font-semibold" style={{ color: "var(--sci-cyan)" }}>{value.toFixed(3)}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="sci-slider w-full" />
    </label>
  );
}
