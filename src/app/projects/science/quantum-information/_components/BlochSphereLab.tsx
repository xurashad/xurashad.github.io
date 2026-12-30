"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { KatexMath } from "../../_shared/KatexMath";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";
import {
  applyMat2ToState,
  c,
  cAbs,
  cArg,
  getGateMatrix,
  sampleShots,
  stateToBlochWithNoise,
  type Gate1Name,
} from "../_lib/quantumEngine";

interface BlochSphereLabProps {
  theme: ScienceSuiteTheme;
}

const GATES: Gate1Name[] = ["H", "X", "Y", "Z", "S", "T", "Rx", "Ry", "Rz"];

export function BlochSphereLab({ theme }: BlochSphereLabProps) {
  const [theta, setTheta] = useState(Math.PI / 3);
  const [phi, setPhi] = useState(Math.PI / 4);
  const [depol, setDepol] = useState(0);
  const [dephase, setDephase] = useState(0);
  const [ampDamp, setAmpDamp] = useState(0);
  const [shots, setShots] = useState<[number, number] | null>(null);
  const [rot, setRot] = useState({ yaw: 0.65, pitch: 0.36 });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ active: boolean; lx: number; ly: number }>({
    active: false,
    lx: 0,
    ly: 0,
  });

  const info = useMemo(
    () => stateToBlochWithNoise(theta, phi, depol, dephase, ampDamp),
    [theta, phi, depol, dephase, ampDamp],
  );

  const p0 = 0.5 * (1 + info.z);
  const p1 = 0.5 * (1 - info.z);

  const applyGate = (gate: Gate1Name) => {
    const a = c(Math.cos(theta / 2), 0);
    const b = c(Math.sin(theta / 2) * Math.cos(phi), Math.sin(theta / 2) * Math.sin(phi));
    const [na, nb] = applyMat2ToState([a, b], getGateMatrix(gate, Math.PI / 4));
    // Remove global phase of na if non-zero
    const phaseA = cAbs(na) > 1e-8 ? cArg(na) : 0;
    const bAlignedRe = nb.re * Math.cos(-phaseA) - nb.im * Math.sin(-phaseA);
    const bAlignedIm = nb.re * Math.sin(-phaseA) + nb.im * Math.cos(-phaseA);
    const newTheta = 2 * Math.acos(Math.max(-1, Math.min(1, cAbs(na))));
    const newPhi = (Math.atan2(bAlignedIm, bAlignedRe) + Math.PI * 2) % (Math.PI * 2);
    setTheta(newTheta);
    setPhi(cAbs(nb) > 1e-6 ? newPhi : 0);
    setShots(null);
  };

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

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) * 0.36;
      const isDark = theme === "dark";

      ctx.clearRect(0, 0, w, h);

      const cosY = Math.cos(rot.yaw);
      const sinY = Math.sin(rot.yaw);
      const cosP = Math.cos(rot.pitch);
      const sinP = Math.sin(rot.pitch);

      const proj = (x: number, y: number, z: number): [number, number, number] => {
        // Bloch (x forward-right, y right, z up) -> 3D screen
        const rx = x * cosY - y * sinY;
        const ry = x * sinY + y * cosY;
        const sy = z * cosP - rx * sinP;
        const depth = rx * cosP + z * sinP;
        return [cx + ry * R, cy - sy * R, depth];
      };

      // Subtle sphere glow
      const glow = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.15);
      glow.addColorStop(0, isDark ? "rgba(0,212,255,0.12)" : "rgba(2,132,199,0.08)");
      glow.addColorStop(0.7, isDark ? "rgba(99,102,241,0.08)" : "rgba(99,102,241,0.04)");
      glow.addColorStop(1, "transparent");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Outer rim
      ctx.strokeStyle = isDark ? "rgba(129,140,248,0.42)" : "rgba(79,70,229,0.38)";
      ctx.lineWidth = 1.6 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // Latitude & longitude rings
      const drawRing = (pts: Array<[number, number, number]>, color: string, dashed = false) => {
        ctx.save();
        if (dashed) ctx.setLineDash([4 * dpr, 4 * dpr]);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.1 * dpr;
        ctx.beginPath();
        pts.forEach(([x, y, z], i) => {
          const [sx, sy] = proj(x, y, z);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
        ctx.restore();
      };

      const eqPts = Array.from({ length: 73 }, (_, i) => {
        const a = (i / 72) * Math.PI * 2;
        return [Math.cos(a), Math.sin(a), 0] as [number, number, number];
      });
      drawRing(eqPts, isDark ? "rgba(0,212,255,0.34)" : "rgba(2,132,199,0.32)");

      const m1Pts = Array.from({ length: 73 }, (_, i) => {
        const a = (i / 72) * Math.PI * 2;
        return [Math.cos(a), 0, Math.sin(a)] as [number, number, number];
      });
      drawRing(m1Pts, isDark ? "rgba(168,85,247,0.22)" : "rgba(124,58,237,0.22)", true);

      const m2Pts = Array.from({ length: 73 }, (_, i) => {
        const a = (i / 72) * Math.PI * 2;
        return [0, Math.cos(a), Math.sin(a)] as [number, number, number];
      });
      drawRing(m2Pts, isDark ? "rgba(168,85,247,0.22)" : "rgba(124,58,237,0.22)", true);

      // Axes & basis labels
      const axes: Array<{ v: [number, number, number]; lbl: string; color: string }> = [
        { v: [0, 0, 1], lbl: "|0⟩", color: "#00d4ff" },
        { v: [0, 0, -1], lbl: "|1⟩", color: "#e879f9" },
        { v: [1, 0, 0], lbl: "|+⟩", color: "#818cf8" },
        { v: [-1, 0, 0], lbl: "|−⟩", color: "#818cf8" },
        { v: [0, 1, 0], lbl: "|+i⟩", color: "#a855f7" },
        { v: [0, -1, 0], lbl: "|−i⟩", color: "#a855f7" },
      ];

      ctx.font = `600 ${Math.round(12 * dpr)}px "JetBrains Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      axes.forEach((ax) => {
        const [x1, y1] = proj(0, 0, 0);
        const [x2, y2] = proj(ax.v[0], ax.v[1], ax.v[2]);
        ctx.strokeStyle = isDark ? "rgba(184,199,232,0.24)" : "rgba(51,65,85,0.22)";
        ctx.lineWidth = dpr;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        const [lx, ly] = proj(ax.v[0] * 1.18, ax.v[1] * 1.18, ax.v[2] * 1.18);
        ctx.fillStyle = ax.color;
        ctx.fillText(ax.lbl, lx, ly);
      });

      // Projection helper onto equator
      const [bx, by] = proj(info.x, info.y, info.z);
      const [ex, ey] = proj(info.x, info.y, 0);
      ctx.setLineDash([4 * dpr, 4 * dpr]);
      ctx.strokeStyle = isDark ? "rgba(0,212,255,0.38)" : "rgba(2,132,199,0.42)";
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);

      // State vector arrow
      const vecGrad = ctx.createLinearGradient(cx, cy, bx, by);
      vecGrad.addColorStop(0, "#6366f1");
      vecGrad.addColorStop(1, info.r > 0.99 ? "#00d4ff" : "#fbbf24");
      ctx.strokeStyle = vecGrad;
      ctx.lineWidth = 3.6 * dpr;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Tip sphere
      ctx.beginPath();
      ctx.arc(bx, by, 7 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = info.r > 0.99 ? "#00e5ff" : "#fbbf24";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6 * dpr;
      ctx.stroke();
    };

    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [info, rot, theme]);

  const stateTex = useMemo(() => {
    const a = Math.cos(theta / 2).toFixed(2);
    const b = Math.sin(theta / 2).toFixed(2);
    const ph = (phi / Math.PI).toFixed(2);
    return String.raw`|\psi\rangle = ${a}|0\rangle + ${b}\,e^{i\,${ph}\pi}|1\rangle`;
  }, [theta, phi]);

  const rhoTex = useMemo(() => {
    const [[r00, r01], [r10, r11]] = info.rho;
    const fmt = (z: { re: number; im: number }) =>
      Math.abs(z.im) < 0.005
        ? z.re.toFixed(2)
        : `${z.re.toFixed(2)}${z.im >= 0 ? "+" : "-"}${Math.abs(z.im).toFixed(2)}i`;
    return String.raw`\rho = \begin{pmatrix} ${fmt(r00)} & ${fmt(r01)} \\ ${fmt(r10)} & ${fmt(r11)} \end{pmatrix}`;
  }, [info.rho]);

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 01 · Single-Qubit Geometry & Open Systems"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Bloch Sphere <span className="sci-gradient-text">&amp; Decoherence</span>
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setTheta(0);
            setPhi(0);
            setDepol(0);
            setDephase(0);
            setAmpDamp(0);
            setShots(null);
          }}
          className="sci-pill inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
        >
          <RotateCcw size={13} />
          Reset to |0⟩
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_1fr] gap-6">
        <div className="sci-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-[11px] sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
            <span>Drag sphere to orbit · r = {info.r.toFixed(3)}</span>
            <span style={{ color: info.purity > 0.99 ? "var(--sci-emerald)" : "var(--sci-gold)" }}>
              {info.purity > 0.99 ? "Pure State" : "Mixed State"}
            </span>
          </div>
          <div className="sci-canvas-box h-[380px] sm:h-[430px]">
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                dragRef.current = { active: true, lx: e.clientX, ly: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return;
                const dx = e.clientX - dragRef.current.lx;
                const dy = e.clientY - dragRef.current.ly;
                dragRef.current.lx = e.clientX;
                dragRef.current.ly = e.clientY;
                setRot((r) => ({
                  yaw: r.yaw + dx * 0.01,
                  pitch: Math.max(-1.2, Math.min(1.2, r.pitch + dy * 0.01)),
                }));
              }}
              onPointerUp={() => {
                dragRef.current.active = false;
              }}
              className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
            />
          </div>

          {/* Gate Buttons */}
          <div className="space-y-2">
            <div className="text-[11px] sci-mono uppercase tracking-wider" style={{ color: "var(--sci-ink-muted)" }}>
              Apply Single-Qubit Gate (Rx/Ry/Rz use π/4)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {GATES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => applyGate(g)}
                  className="sci-pill px-3.5 py-1.5 text-xs sci-mono font-semibold cursor-pointer"
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="sci-card rounded-2xl p-5 space-y-3">
            <div className="sci-card-alt rounded-xl p-3 overflow-x-auto text-sm">
              <KatexMath tex={stateTex} displayMode />
            </div>
            <div className="sci-card-alt rounded-xl p-3 overflow-x-auto text-xs">
              <KatexMath tex={rhoTex} displayMode />
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-center text-xs sci-mono">
              <div className="sci-card-alt rounded-xl p-2.5">
                <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>Purity Tr(ρ²)</div>
                <div className="text-sm font-bold mt-0.5" style={{ color: "var(--sci-cyan)" }}>{info.purity.toFixed(3)}</div>
              </div>
              <div className="sci-card-alt rounded-xl p-2.5">
                <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>Entropy S(ρ)</div>
                <div className="text-sm font-bold mt-0.5" style={{ color: "var(--sci-violet)" }}>{info.entropyBits.toFixed(3)} b</div>
              </div>
              <div className="sci-card-alt rounded-xl p-2.5">
                <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>Radius |r|</div>
                <div className="text-sm font-bold mt-0.5" style={{ color: "var(--sci-gold)" }}>{info.r.toFixed(3)}</div>
              </div>
            </div>
          </div>

          <div className="sci-card rounded-2xl p-5 space-y-3.5">
            <h2 className="sci-serif text-lg font-bold">Coordinates &amp; Noise Channels</h2>
            <Slider label="Polar θ (rad)" value={theta} min={0} max={Math.PI} step={0.02} onChange={setTheta} />
            <Slider label="Azimuth φ (rad)" value={phi} min={0} max={2 * Math.PI} step={0.02} onChange={setPhi} />
            <div className="h-px my-1" style={{ background: "var(--sci-border)" }} />
            <Slider label="Depolarizing p" value={depol} min={0} max={1} step={0.02} onChange={setDepol} />
            <Slider label="Phase Damping γ_φ" value={dephase} min={0} max={1} step={0.02} onChange={setDephase} />
            <Slider label="Amplitude Damping γ₁" value={ampDamp} min={0} max={1} step={0.02} onChange={setAmpDamp} />
          </div>

          <div className="sci-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="sci-serif text-base font-bold">Z-Basis Measurement</h2>
              <button
                type="button"
                onClick={() => {
                  const res = sampleShots([p0, p1], 1000);
                  setShots([res[0], res[1]]);
                }}
                className="sci-pill inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold cursor-pointer"
              >
                <Sparkles size={12} />
                Sample 1,000 Shots
              </button>
            </div>
            {[
              { label: "|0⟩", prob: p0, count: shots?.[0], color: "#00d4ff" },
              { label: "|1⟩", prob: p1, count: shots?.[1], color: "#a855f7" },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between text-xs sci-mono">
                  <span>{row.label}</span>
                  <span>
                    {(row.prob * 100).toFixed(1)}%
                    {row.count !== undefined ? ` · ${row.count}/1000 shots` : ""}
                  </span>
                </div>
                <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "var(--sci-surface-alt)" }}>
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${row.prob * 100}%`, background: row.color }}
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

function Slider({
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
    <label className="block space-y-1">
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
