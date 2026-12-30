"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { KatexMath } from "../../_shared/KatexMath";
import type { ScienceSuiteTheme } from "../../_shared/sciencePrefs";

interface HolographyAdSLabProps {
  theme: ScienceSuiteTheme;
}

export function HolographyAdSLab({ theme }: HolographyAdSLabProps) {
  const [deltaDeg, setDeltaDeg] = useState(125);
  const [horizonR, setHorizonR] = useState(0.28); // normalized radius inside Poincaré disk [0..0.55]
  const [centralCharge, setCentralCharge] = useState(12);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const deltaRad = (deltaDeg * Math.PI) / 180;
  // Critical angle where disconnected + horizon wrap becomes minimal
  const critAngle = useMemo(() => {
    if (horizonR < 0.02) return 2 * Math.PI;
    const beta = Math.max(0.4, 1.5 - horizonR * 2.2);
    return (Math.PI * 2) * (0.48 + 0.25 * (1 - Math.min(1, horizonR / 0.55))) * Math.min(1, beta);
  }, [horizonR]);

  const wrapped = horizonR > 0.02 && deltaRad > critAngle;

  const entropyVac = (centralCharge / 3) * Math.log(Math.max(0.05, Math.sin(deltaRad / 2) / 0.02));
  const btzArea = 2 * Math.PI * horizonR * centralCharge * 0.4;
  const entropyComp = (centralCharge / 3) * Math.log(Math.max(0.05, Math.sin((2 * Math.PI - deltaRad) / 2) / 0.02)) + btzArea;
  const sA = horizonR > 0.02 ? Math.min(entropyVac, entropyComp) : entropyVac;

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
      const R = Math.min(w, h) * 0.41;
      const isDark = theme === "dark";
      ctx.clearRect(0, 0, w, h);

      // Poincaré disk fill
      const bg = ctx.createRadialGradient(cx, cy, R * 0.05, cx, cy, R);
      bg.addColorStop(0, isDark ? "rgba(99,102,241,0.18)" : "rgba(79,70,229,0.08)");
      bg.addColorStop(1, isDark ? "rgba(4,7,22,0.92)" : "rgba(238,243,252,0.92)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      // Subtle hyperbolic radial tessellation arcs
      ctx.strokeStyle = isDark ? "rgba(99,132,255,0.14)" : "rgba(79,70,229,0.12)";
      ctx.lineWidth = dpr;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a));
        ctx.stroke();
      }

      // Conformal boundary circle
      ctx.strokeStyle = isDark ? "rgba(0,212,255,0.55)" : "rgba(2,132,199,0.6)";
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // Subsystem A arc on boundary centered at top (-pi/2)
      const th1 = -Math.PI / 2 - deltaRad / 2;
      const th2 = -Math.PI / 2 + deltaRad / 2;
      ctx.strokeStyle = "#00d4ff";
      ctx.lineWidth = 6 * dpr;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, R, th1, th2);
      ctx.stroke();

      // Draw exact orthogonal hyperbolic geodesic between th1 and th2
      const drawGeodesic = (ang1: number, ang2: number, color: string, lw: number, dashed = false) => {
        let diff = Math.abs(ang2 - ang1);
        if (diff > Math.PI) diff = 2 * Math.PI - diff;
        ctx.save();
        if (dashed) ctx.setLineDash([5 * dpr, 5 * dpr]);
        ctx.strokeStyle = color;
        ctx.lineWidth = lw * dpr;
        ctx.beginPath();
        if (Math.abs(diff - Math.PI) < 0.02) {
          ctx.moveTo(cx + R * Math.cos(ang1), cy + R * Math.sin(ang1));
          ctx.lineTo(cx + R * Math.cos(ang2), cy + R * Math.sin(ang2));
        } else {
          const mid = (ang1 + ang2) / 2;
          const distCenter = R / Math.cos(diff / 2);
          const geoR = R * Math.tan(diff / 2);
          const gcx = cx + distCenter * Math.cos(mid);
          const gcy = cy + distCenter * Math.sin(mid);
          const p1x = cx + R * Math.cos(ang1), p1y = cy + R * Math.sin(ang1);
          const p2x = cx + R * Math.cos(ang2), p2y = cy + R * Math.sin(ang2);
          const startA = Math.atan2(p1y - gcy, p1x - gcx);
          const endA = Math.atan2(p2y - gcy, p2x - gcx);
          // Choose shortest arc inside disk
          let da = endA - startA;
          while (da > Math.PI) da -= 2 * Math.PI;
          while (da < -Math.PI) da += 2 * Math.PI;
          ctx.arc(gcx, gcy, geoR, startA, endA, da < 0);
        }
        ctx.stroke();
        ctx.restore();
      };

      // Connected geodesic
      drawGeodesic(th1, th2, wrapped ? "rgba(148,163,184,0.35)" : "#e879f9", wrapped ? 1.8 : 3.2, wrapped);

      // Complement geodesic if horizon present
      if (horizonR > 0.02) {
        drawGeodesic(th2, th1 + Math.PI * 2, wrapped ? "#e879f9" : "rgba(148,163,184,0.35)", wrapped ? 3.2 : 1.5, !wrapped);
      }

      // BTZ Black Hole Horizon
      if (horizonR > 0.02) {
        const hr = horizonR * R;
        ctx.beginPath();
        ctx.arc(cx, cy, hr, 0, Math.PI * 2);
        ctx.fillStyle = "#020309";
        ctx.fill();
        ctx.strokeStyle = wrapped ? "#fbbf24" : "#a855f7";
        ctx.lineWidth = (wrapped ? 3.5 : 2.0) * dpr;
        ctx.stroke();
      }

      // Boundary endpoint dots
      [th1, th2].forEach((a) => {
        ctx.beginPath();
        ctx.arc(cx + R * Math.cos(a), cy + R * Math.sin(a), 6 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = "#00e5ff";
        ctx.fill();
      });
    };
    render();
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [deltaRad, horizonR, wrapped, theme]);

  return (
    <div className="space-y-6">
      <div className="sci-card rounded-2xl p-5 sm:p-6">
        <div className="text-[11px] sci-mono uppercase tracking-[0.18em]" style={{ color: "var(--sci-cyan)" }}>
          {"// Lab 03 · Gauge / Gravity Duality"}
        </div>
        <h1 className="sci-serif text-2xl sm:text-3xl font-bold mt-1">
          AdS₃ / CFT₂ <span className="sci-gradient-text">&amp; Ryu-Takayanagi Surface</span>
        </h1>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-6">
        <div className="sci-card rounded-2xl p-4 space-y-2">
          <div className="flex flex-wrap justify-between text-[11px] sci-mono" style={{ color: "var(--sci-ink-muted)" }}>
            <span>Poincaré Disk · Cyan = Boundary Region A · Magenta = Minimal γ_A</span>
            <span style={{ color: wrapped ? "var(--sci-gold)" : "var(--sci-cyan)" }}>
              {wrapped ? "Disconnected + Horizon Wrap" : "Connected Geodesic"}
            </span>
          </div>
          <div className="sci-canvas-box h-[380px] sm:h-[440px]">
            <canvas ref={canvasRef} className="w-full h-full block" />
          </div>
        </div>

        <div className="sci-card rounded-2xl p-5 space-y-4 h-fit">
          <div className="sci-card-alt rounded-xl p-3 overflow-x-auto text-sm">
            <KatexMath tex={String.raw`S_A = \frac{\operatorname{Area}(\gamma_A)}{4 G_N} = \frac{c}{3}\ln\!\left(\frac{\beta}{\pi\epsilon}\sinh\frac{\pi \ell_A}{\beta}\right)`} displayMode />
          </div>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs">
              <span style={{ color: "var(--sci-ink-soft)" }}>Boundary Interval Δθ</span>
              <span className="sci-mono font-semibold" style={{ color: "var(--sci-cyan)" }}>{deltaDeg}°</span>
            </div>
            <input type="range" min={15} max={345} step={1} value={deltaDeg} onChange={(e) => setDeltaDeg(parseInt(e.target.value, 10))} className="sci-slider w-full" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs">
              <span style={{ color: "var(--sci-ink-soft)" }}>BTZ Black Hole Horizon r₊</span>
              <span className="sci-mono font-semibold" style={{ color: "var(--sci-violet)" }}>{horizonR.toFixed(2)}</span>
            </div>
            <input type="range" min={0} max={0.52} step={0.01} value={horizonR} onChange={(e) => setHorizonR(parseFloat(e.target.value))} className="sci-slider w-full" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-xs">
              <span style={{ color: "var(--sci-ink-soft)" }}>CFT Central Charge c</span>
              <span className="sci-mono font-semibold" style={{ color: "var(--sci-gold)" }}>{centralCharge}</span>
            </div>
            <input type="range" min={1} max={36} step={1} value={centralCharge} onChange={(e) => setCentralCharge(parseInt(e.target.value, 10))} className="sci-slider w-full" />
          </label>

          <div className="grid grid-cols-2 gap-3 text-xs sci-mono">
            <div className="sci-card-alt rounded-xl p-3">
              <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>Entropy S_A</div>
              <div className="text-base font-bold mt-0.5" style={{ color: "var(--sci-cyan)" }}>{sA.toFixed(2)}</div>
            </div>
            <div className="sci-card-alt rounded-xl p-3">
              <div className="text-[10px]" style={{ color: "var(--sci-ink-muted)" }}>BTZ Horizon S_BH</div>
              <div className="text-base font-bold mt-0.5" style={{ color: "var(--sci-gold)" }}>{btzArea.toFixed(2)}</div>
            </div>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--sci-ink-muted)" }}>
            As subsystem A grows around a thermal BTZ black hole, the minimal bulk geodesic jumps
            across the horizon to obey the homology constraint — giving rise to the thermal volume
            law <span className="sci-mono">S_A ≠ S_Ā</span>.
          </p>
        </div>
      </div>
    </div>
  );
}
