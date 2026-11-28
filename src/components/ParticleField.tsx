"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color: string;
  life: number;
  maxLife: number;
}

const COLORS_DARK = [
  "#38bdf8",
  "#00c3f5",
  "#60a5fa",
  "#818cf8",
  "#6366f1",
  "#a855f7",
  "#c084fc",
  "#e0c3fc",
  "#f8fafc",
];

const COLORS_LIGHT = [
  "#0284c7",
  "#2563eb",
  "#4f46e5",
  "#7c3aed",
  "#9333ea",
];

const MAX_DIST = 145;
const MAX_DIST_SQ = MAX_DIST * MAX_DIST;

export function ParticleField({ count = 42 }: { count?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let lastFrameTime = 0;
    let width = 0;
    let height = 0;
    let isVisible = true;
    let isTabActive = !document.hidden;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const particles: Particle[] = [];
    const isDark = resolvedTheme !== "light";
    const colors = isDark ? COLORS_DARK : COLORS_LIGHT;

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
    window.addEventListener("resize", resize, { passive: true });

    const safeW = width || 1280;
    const safeH = height || 720;

    const spawn = (): Particle => ({
      x: Math.random() * (width || safeW),
      y: Math.random() * (height || safeH),
      vx: (Math.random() - 0.5) * 0.65,
      vy: (Math.random() - 0.5) * 0.65 - 0.25,
      radius: Math.random() * 2.1 + 0.65,
      alpha: 0,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0,
      maxLife: Math.random() * 180 + 120,
    });

    for (let i = 0; i < count; i++) {
      const p = spawn();
      p.life = Math.random() * p.maxLife;
      particles.push(p);
    }

    let mx = 0;
    let my = 0;
    const onMouse = (e: MouseEvent) => {
      mx = (e.clientX / window.innerWidth - 0.5) * 2;
      my = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("mousemove", onMouse, { passive: true });

    // Pre-allocated bucketed path segments for batched constellation strokes (no per-pair string allocation)
    const blueNear: number[] = [];
    const blueFar: number[] = [];
    const violetNear: number[] = [];
    const violetFar: number[] = [];

    const flushLineBucket = (coords: number[], strokeStyle: string, alpha: number) => {
      if (coords.length === 0) return;
      ctx.beginPath();
      for (let k = 0; k < coords.length; k += 4) {
        ctx.moveTo(coords[k], coords[k + 1]);
        ctx.lineTo(coords[k + 2], coords[k + 3]);
      }
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 0.6;
      ctx.globalAlpha = alpha;
      ctx.stroke();
      coords.length = 0;
    };

    const renderFrame = () => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life++;
        p.x += p.vx + mx * 0.08;
        p.y += p.vy + my * 0.08;

        const progress = p.life / p.maxLife;
        if (progress < 0.15) p.alpha = progress / 0.15;
        else if (progress > 0.8) p.alpha = (1 - progress) / 0.2;
        else p.alpha = 1;

        if (isDark && p.radius > 1.25) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 2.2, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.alpha * 0.18;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha * (isDark ? 0.72 : 0.45);
        ctx.fill();

        // Collect constellation pairs into 2 color x 2 distance buckets
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < MAX_DIST_SQ) {
            const isNear = distSq < MAX_DIST_SQ * 0.35;
            if ((i + j) % 2 === 0) {
              (isNear ? blueNear : blueFar).push(p.x, p.y, q.x, q.y);
            } else {
              (isNear ? violetNear : violetFar).push(p.x, p.y, q.x, q.y);
            }
          }
        }

        if (p.life >= p.maxLife) {
          particles[i] = spawn();
        }
      }

      const blueStroke = isDark ? "#38bdf8" : "#0284c7";
      const violetStroke = isDark ? "#a855f7" : "#7c3aed";
      flushLineBucket(blueNear, blueStroke, isDark ? 0.11 : 0.075);
      flushLineBucket(blueFar, blueStroke, isDark ? 0.045 : 0.03);
      flushLineBucket(violetNear, violetStroke, isDark ? 0.1 : 0.07);
      flushLineBucket(violetFar, violetStroke, isDark ? 0.04 : 0.028);

      ctx.globalAlpha = 1;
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
      if (prefersReducedMotion) {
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
      { threshold: 0.01 }
    );
    observer.observe(canvas);

    const onVisibilityChange = () => {
      isTabActive = !document.hidden;
      if (isVisible && isTabActive) startLoop();
      else stopLoop();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    startLoop();

    return () => {
      stopLoop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouse);
    };
  }, [count, resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none opacity-75"
    />
  );
}
