"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { useCelestialQuality } from "@/lib/celestialPerformance";

export type QuantumEquationId =
  | "yang-baxter"
  | "lax"
  | "schrodinger"
  | "dirac"
  | "polyakov";

interface QuantumFluxManifold3DProps {
  equationId: QuantumEquationId;
}

function project3D(
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  cx: number,
  cy: number,
  scale: number
): [number, number, number] {
  const cyaw = Math.cos(yaw);
  const syaw = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  const rx = x * cyaw - z * syaw;
  const rz = x * syaw + z * cyaw;
  const ry = y * cp - rz * sp;
  const finalZ = y * sp + rz * cp;

  const persp = 3.6 / (3.6 - finalZ * 0.7);
  return [cx + rx * scale * persp, cy + ry * scale * persp, finalZ];
}

export function QuantumFluxManifold3D({ equationId }: QuantumFluxManifold3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();
  const { quality } = useCelestialQuality();
  const hoverTiltRef = useRef({ x: 0, y: 0 });
  const eqRef = useRef(equationId);

  useEffect(() => {
    eqRef.current = equationId;
  }, [equationId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = resolvedTheme !== "light";
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isStatic = prefersReducedMotion || quality === "lite";

    let animId = 0;
    let lastFrameTime = 0;
    let t = 0;
    let width = 0;
    let height = 0;
    let isVisible = true;
    let isTabActive = !document.hidden;

    const resize = () => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      if (w <= 0 || h <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = w;
      height = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const drawGlowingPolyline = (
      pts: [number, number][],
      stroke: string,
      glowAlpha: number,
      widthPx: number
    ) => {
      if (pts.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = widthPx * 3;
      ctx.globalAlpha = glowAlpha;
      ctx.stroke();

      ctx.lineWidth = widthPx;
      ctx.globalAlpha = 0.92;
      ctx.stroke();
      ctx.globalAlpha = 1;
    };

    const renderFrame = () => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const scale = Math.min(width * 0.24, height * 0.72);
      const yaw = t * 0.018 + hoverTiltRef.current.x * 0.45;
      const pitch = 0.36 + Math.sin(t * 0.012) * 0.14 + hoverTiltRef.current.y * 0.35;
      const activeId = eqRef.current;

      const cyan = isDark ? "#00e5ff" : "#0284c7";
      const indigo = isDark ? "#818cf8" : "#4f46e5";
      const violet = isDark ? "#c084fc" : "#7c3aed";
      const solar = isDark ? "#fcd34d" : "#d97706";

      if (activeId === "yang-baxter") {
        // 3 braided 3D worldlines + glowing R-matrix intersection nodes
        const strands = [
          { offset: 0, color: cyan },
          { offset: (Math.PI * 2) / 3, color: indigo },
          { offset: (Math.PI * 4) / 3, color: violet },
        ];
        const nodes: [number, number][] = [];
        for (const st of strands) {
          const pts: [number, number][] = [];
          for (let i = 0; i <= 54; i++) {
            const u = (i / 54) * 2 - 1;
            const ang = u * Math.PI * 1.4 + st.offset + t * 0.04;
            const px = u * 2.15;
            const py = Math.sin(ang) * 0.48;
            const pz = Math.cos(ang) * 0.48;
            const [sx, sy] = project3D(px, py, pz, yaw * 0.35, pitch, cx, cy, scale);
            pts.push([sx, sy]);
            if (i === 18 || i === 36) nodes.push([sx, sy]);
          }
          drawGlowingPolyline(pts, st.color, 0.2, 1.5);
        }
        for (let n = 0; n < nodes.length; n++) {
          ctx.beginPath();
          ctx.arc(nodes[n][0], nodes[n][1], 2.8, 0, Math.PI * 2);
          ctx.fillStyle = n % 2 === 0 ? solar : "#ffffff";
          ctx.globalAlpha = 0.85;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (activeId === "lax") {
        // Rotating 3D wireframe torus (S1 x S1) with traveling zero-curvature phase wave
        const R = 1.05;
        const r = 0.42;
        for (let u = 0; u < 10; u++) {
          const theta = (u / 10) * Math.PI * 2;
          const pts: [number, number][] = [];
          for (let v = 0; v <= 28; v++) {
            const phi = (v / 28) * Math.PI * 2;
            const x = (R + r * Math.cos(phi)) * Math.cos(theta);
            const y = r * Math.sin(phi);
            const z = (R + r * Math.cos(phi)) * Math.sin(theta);
            const [sx, sy] = project3D(x, y, z, yaw, pitch, cx, cy, scale * 0.92);
            pts.push([sx, sy]);
          }
          drawGlowingPolyline(pts, u % 2 === 0 ? cyan : violet, 0.14, 1.05);
        }
        const wavePts: [number, number][] = [];
        for (let i = 0; i <= 60; i++) {
          const s = (i / 60) * Math.PI * 2;
          const phi = s * 3 + t * 0.08;
          const x = (R + r * Math.cos(phi)) * Math.cos(s);
          const y = r * Math.sin(phi);
          const z = (R + r * Math.cos(phi)) * Math.sin(s);
          const [sx, sy] = project3D(x, y, z, yaw, pitch, cx, cy, scale * 0.92);
          wavePts.push([sx, sy]);
        }
        drawGlowingPolyline(wavePts, solar, 0.25, 1.6);
      } else if (activeId === "schrodinger") {
        // 3D complex helical wave packet (x, Re psi, Im psi)
        const helixPts: [number, number][] = [];
        const envTop: [number, number][] = [];
        const envBot: [number, number][] = [];
        const packetCenter = Math.sin(t * 0.03) * 0.65;
        for (let i = 0; i <= 72; i++) {
          const x = (i / 72) * 3.8 - 1.9;
          const dist = x - packetCenter;
          const env = Math.exp(-dist * dist * 1.45) * 0.78;
          const phase = x * 5.2 - t * 0.11;
          const re = env * Math.cos(phase);
          const im = env * Math.sin(phase);
          const [hx, hy] = project3D(x, re, im, yaw * 0.4, pitch, cx, cy, scale);
          const [ex1, ey1] = project3D(x, env, 0, yaw * 0.4, pitch, cx, cy, scale);
          const [ex2, ey2] = project3D(x, -env, 0, yaw * 0.4, pitch, cx, cy, scale);
          helixPts.push([hx, hy]);
          envTop.push([ex1, ey1]);
          envBot.push([ex2, ey2]);
        }
        drawGlowingPolyline(envTop, violet, 0.14, 0.9);
        drawGlowingPolyline(envBot, indigo, 0.14, 0.9);
        drawGlowingPolyline(helixPts, cyan, 0.24, 1.7);
      } else if (activeId === "dirac") {
        // Dual counter-rotating spinor ribbons with solar-gold mass-coupling rungs
        const strandA: [number, number][] = [];
        const strandB: [number, number][] = [];
        for (let i = 0; i <= 56; i++) {
          const x = (i / 56) * 3.8 - 1.9;
          const ang = x * 2.8 + t * 0.06;
          const [ax, ay] = project3D(x, Math.sin(ang) * 0.56, Math.cos(ang) * 0.56, yaw * 0.3, pitch, cx, cy, scale);
          const [bx, by] = project3D(x, -Math.sin(ang) * 0.56, -Math.cos(ang) * 0.56, yaw * 0.3, pitch, cx, cy, scale);
          strandA.push([ax, ay]);
          strandB.push([bx, by]);
          if (i % 7 === 0) {
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.strokeStyle = solar;
            ctx.lineWidth = 0.85;
            ctx.globalAlpha = 0.42;
            ctx.stroke();
          }
        }
        drawGlowingPolyline(strandA, cyan, 0.22, 1.6);
        drawGlowingPolyline(strandB, violet, 0.22, 1.6);
      } else {
        // Polyakov Action: undulating 3D worldsheet surface geodesics
        const rows = 5;
        for (let r = 0; r < rows; r++) {
          const v = (r / (rows - 1)) * 1.4 - 0.7;
          const pts: [number, number][] = [];
          for (let i = 0; i <= 40; i++) {
            const u = (i / 40) * 3.6 - 1.8;
            const y = 0.38 * Math.sin(u * 2.1 - t * 0.06) * Math.cos(v * 2.4) + 0.16 * (u * v);
            const [sx, sy] = project3D(u, y, v, yaw * 0.35, pitch + 0.12, cx, cy, scale);
            pts.push([sx, sy]);
          }
          drawGlowingPolyline(pts, r % 2 === 0 ? cyan : violet, 0.18, 1.25);
        }
        for (let c = 0; c < 7; c++) {
          const u = (c / 6) * 3.2 - 1.6;
          const pts: [number, number][] = [];
          for (let j = 0; j <= 16; j++) {
            const v = (j / 16) * 1.4 - 0.7;
            const y = 0.38 * Math.sin(u * 2.1 - t * 0.06) * Math.cos(v * 2.4) + 0.16 * (u * v);
            const [sx, sy] = project3D(u, y, v, yaw * 0.35, pitch + 0.12, cx, cy, scale);
            pts.push([sx, sy]);
          }
          drawGlowingPolyline(pts, indigo, 0.12, 0.95);
        }
      }

      t++;
    };

    const stopLoop = () => {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = 0;
      }
    };

    const loop = (now: number) => {
      if (!isVisible || !isTabActive) {
        animId = 0;
        return;
      }
      if (now - lastFrameTime >= 33) {
        lastFrameTime = now;
        renderFrame();
      }
      animId = requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (isStatic) {
        renderFrame();
        return;
      }
      if (!animId && isVisible && isTabActive) {
        lastFrameTime = 0;
        animId = requestAnimationFrame(loop);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
        if (isVisible && isTabActive) startLoop();
        else stopLoop();
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    const onVis = () => {
      isTabActive = !document.hidden;
      if (isVisible && isTabActive) startLoop();
      else stopLoop();
    };
    const onResize = () => {
      resize();
      if (isStatic) renderFrame();
    };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      hoverTiltRef.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      hoverTiltRef.current.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onLeave = () => {
      hoverTiltRef.current.x = 0;
      hoverTiltRef.current.y = 0;
    };

    canvas.addEventListener("pointermove", onMove, { passive: true });
    canvas.addEventListener("pointerleave", onLeave, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVis);

    startLoop();

    return () => {
      stopLoop();
      observer.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", onResize);
    };
  }, [resolvedTheme, quality, equationId]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={`3D projection for ${equationId}`}
      className="w-full h-full block"
    />
  );
}
