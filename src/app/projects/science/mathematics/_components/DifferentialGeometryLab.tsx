"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";

interface DifferentialGeometryLabProps {
  theme: ScienceSuiteTheme;
}

type SurfaceId = "bonnet" | "torus" | "saddle" | "mobius" | "enneper" | "pseudosphere";

function evalSurface(id: SurfaceId, u: number, v: number, bonnet: number): [number, number, number] {
  switch (id) {
    case "bonnet": {
      const c = Math.cos(bonnet), s = Math.sin(bonnet);
      const x = c * Math.sinh(v) * Math.sin(u) + s * Math.cosh(v) * Math.cos(u);
      const y = -c * Math.sinh(v) * Math.cos(u) + s * Math.cosh(v) * Math.sin(u);
      const z = u * c + v * s;
      return [x * 0.55, y * 0.55, z * 0.55];
    }
    case "torus": {
      const R = 1.35, r = 0.55;
      return [(R + r * Math.cos(v)) * Math.cos(u), (R + r * Math.cos(v)) * Math.sin(u), r * Math.sin(v)];
    }
    case "saddle":
      return [u, v, 0.55 * (u * u - v * v)];
    case "mobius":
      return [
        (1 + 0.5 * v * Math.cos(u / 2)) * Math.cos(u),
        (1 + 0.5 * v * Math.cos(u / 2)) * Math.sin(u),
        0.5 * v * Math.sin(u / 2),
      ];
    case "enneper":
      return [
        (u - (u * u * u) / 3 + u * v * v) * 0.42,
        (v - (v * v * v) / 3 + v * u * u) * 0.42,
        (u * u - v * v) * 0.42,
      ];
    case "pseudosphere": {
      const t = Math.max(0.25, Math.min(2.85, v));
      return [
        Math.sin(t) * Math.cos(u) * 1.3,
        Math.sin(t) * Math.sin(u) * 1.3,
        (Math.cos(t) + Math.log(Math.tan(t / 2))) * 0.72,
      ];
    }
  }
}

const SURFACES: Array<{ id: SurfaceId; label: string; uRange: [number, number]; vRange: [number, number]; euler: string; note: string }> = [
  { id: "bonnet", label: "Catenoid ↔ Helicoid", uRange: [-Math.PI, Math.PI], vRange: [-1.15, 1.15], euler: "H ≡ 0 (Minimal)", note: "Isometric Bonnet family preserves Gaussian curvature K and zero mean curvature H for all θ ∈ [0, π/2]." },
  { id: "torus", label: "Torus T²", uRange: [0, Math.PI * 2], vRange: [0, Math.PI * 2], euler: "χ = 0", note: "Positive K on the outer equator, negative K on the inner ring; ∫ K dA = 2πχ = 0 by Gauss-Bonnet." },
  { id: "saddle", label: "Hyperbolic Saddle", uRange: [-1.35, 1.35], vRange: [-1.35, 1.35], euler: "K < 0 everywhere", note: "Principal curvatures κ₁ and κ₂ have opposite signs at every point." },
  { id: "mobius", label: "Möbius Strip", uRange: [0, Math.PI * 2], vRange: [-0.9, 0.9], euler: "Non-orientable, χ = 0", note: "Classic single-sided manifold with boundary circle." },
  { id: "enneper", label: "Enneper Minimal", uRange: [-1.3, 1.3], vRange: [-1.3, 1.3], euler: "H ≡ 0 (Minimal)", note: "Self-intersecting complete minimal surface with polynomial Weierstrass data." },
  { id: "pseudosphere", label: "Pseudosphere", uRange: [0, Math.PI * 2], vRange: [0.35, 2.75], euler: "K = −1 constant", note: "Tractricoid surface of revolution modeling hyperbolic geometry locally." },
];

export function DifferentialGeometryLab({ theme }: DifferentialGeometryLabProps) {
  const [surfaceId, setSurfaceId] = useState<SurfaceId>("bonnet");
  const [bonnet, setBonnet] = useState(0.55);
  const [rot, setRot] = useState({ yaw: 0.7, pitch: 0.42 });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef({ active: false, lx: 0, ly: 0 });

  const meta = SURFACES.find((s) => s.id === surfaceId) ?? SURFACES[0];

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
      const scale = Math.min(w, h) * 0.27;
      const isDark = theme === "dark";
      ctx.clearRect(0, 0, w, h);

      const cosY = Math.cos(rot.yaw), sinY = Math.sin(rot.yaw);
      const cosP = Math.cos(rot.pitch), sinP = Math.sin(rot.pitch);

      const proj = (p: [number, number, number]): [number, number, number] => {
        const rx = p[0] * cosY - p[1] * sinY;
        const ry = p[0] * sinY + p[1] * cosY;
        const sy = p[2] * cosP - rx * sinP;
        const depth = rx * cosP + p[2] * sinP;
        const persp = 4.6 / (4.6 - Math.min(2.8, depth * 0.35));
        return [cx + ry * scale * persp, cy - sy * scale * persp, depth];
      };

      const nu = 28, nv = 18;
      const [u0, u1] = meta.uRange;
      const [v0, v1] = meta.vRange;

      interface Quad { pts: Array<[number, number]>; z: number; tint: number }
      const quads: Quad[] = [];
      for (let i = 0; i < nu; i++) {
        const ua = u0 + (i / nu) * (u1 - u0);
        const ub = u0 + ((i + 1) / nu) * (u1 - u0);
        for (let j = 0; j < nv; j++) {
          const va = v0 + (j / nv) * (v1 - v0);
          const vb = v0 + ((j + 1) / nv) * (v1 - v0);
          const p00 = proj(evalSurface(surfaceId, ua, va, bonnet));
          const p10 = proj(evalSurface(surfaceId, ub, va, bonnet));
          const p11 = proj(evalSurface(surfaceId, ub, vb, bonnet));
          const p01 = proj(evalSurface(surfaceId, ua, vb, bonnet));
          const avgZ = (p00[2] + p10[2] + p11[2] + p01[2]) / 4;
          quads.push({
            pts: [[p00[0], p00[1]], [p10[0], p10[1]], [p11[0], p11[1]], [p01[0], p01[1]]],
            z: avgZ,
            tint: (i / nu + j / nv) * 0.5,
          });
        }
      }
      quads.sort((a, b) => a.z - b.z);

      quads.forEach((q) => {
        ctx.beginPath();
        ctx.moveTo(q.pts[0][0], q.pts[0][1]);
        ctx.lineTo(q.pts[1][0], q.pts[1][1]);
        ctx.lineTo(q.pts[2][0], q.pts[2][1]);
        ctx.lineTo(q.pts[3][0], q.pts[3][1]);
        ctx.closePath();

        const r = Math.round(14 + 165 * q.tint);
        const g = Math.round(190 - 110 * q.tint);
        const b = 248;
        ctx.fillStyle = isDark
          ? `rgba(${r},${g},${b},0.34)`
          : `rgba(${Math.round(r * 0.85)},${Math.round(g * 0.8)},235,0.42)`;
        ctx.fill();
        ctx.strokeStyle = isDark ? `rgba(${r},${g},${b},0.55)` : `rgba(30,41,90,0.22)`;
        ctx.lineWidth = 0.8 * dpr;
        ctx.stroke();
      });
    };
    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [surfaceId, bonnet, rot, theme, meta]);

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
            {"// Lab 02 · Riemannian Surfaces & Curvature"}
          </div>
          <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
            Differential Geometry <span className="sci-gradient-text">3D Studio</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SURFACES.map((s) => (
            <button key={s.id} type="button" onClick={() => setSurfaceId(s.id)} className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${surfaceId === s.id ? "sci-pill-active" : "sci-pill"}`}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-6">
        <div className="sci-card rounded-2xl p-4 space-y-2">
          <div className="flex justify-between text-[11px] sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
            <span>Drag surface to rotate 3D projection</span>
            <span style={{ color: "var(--sci-cyan)" }}>{meta.euler}</span>
          </div>
          <div className="sci-canvas-box h-[400px] sm:h-[460px]">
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
                setRot((r) => ({ yaw: r.yaw + dx * 0.01, pitch: Math.max(-1.25, Math.min(1.25, r.pitch + dy * 0.01)) }));
              }}
              onPointerUp={() => { dragRef.current.active = false; }}
              className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
            />
          </div>
        </div>

        <div className="sci-card rounded-2xl p-5 space-y-4 h-fit">
          <h2 className="sci-serif text-xl font-bold">{meta.label}</h2>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--sci-ink-soft)" }}>
            {meta.note}
          </p>
          {surfaceId === "bonnet" && (
            <label className="block space-y-1.5 pt-1">
              <div className="flex justify-between text-xs">
                <span style={{ color: "var(--sci-ink-soft)" }}>Bonnet Isometric Angle θ</span>
                <span className="sci-mono font-semibold" style={{ color: "var(--sci-cyan)" }}>
                  {((bonnet * 180) / Math.PI).toFixed(0)}° ({bonnet < 0.15 ? "Helicoid" : bonnet > 1.4 ? "Catenoid" : "Minimal"})
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.PI / 2}
                step={0.02}
                value={bonnet}
                onChange={(e) => setBonnet(parseFloat(e.target.value))}
                className="sci-slider w-full"
              />
            </label>
          )}
          <div className="sci-card-alt rounded-xl p-4 text-xs sci-mono space-y-1.5" style={{ color: "var(--sci-ink-muted)" }}>
            <div>K = (eg − f²) / (EG − F²) = κ₁κ₂  (Gaussian Curvature)</div>
            <div>H = (eG − 2fF + gE) / 2(EG − F²) = (κ₁ + κ₂)/2  (Mean)</div>
            <div style={{ color: "var(--sci-violet)" }}>Gauss–Bonnet: ∫_M K dA + ∫_∂M κ_g ds = 2πχ(M)</div>
          </div>
        </div>
      </div>
    </div>
  );
}
