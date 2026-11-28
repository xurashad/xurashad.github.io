"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

interface WaveConfig {
  amplitude: number;
  frequency: number;
  phase: number;
  speed: number;
  darkColor: string;
  lightColor: string;
  lineWidth: number;
  yOffset: number;
}

const WAVE_CONFIGS: WaveConfig[] = [
  {
    amplitude: 22,
    frequency: 0.012,
    phase: 0,
    speed: 0.028,
    darkColor: "rgba(0, 195, 245, 0.42)",
    lightColor: "rgba(2, 132, 199, 0.24)",
    lineWidth: 1.5,
    yOffset: 0.5,
  },
  {
    amplitude: 16,
    frequency: 0.015,
    phase: Math.PI * 0.65,
    speed: 0.022,
    darkColor: "rgba(59, 130, 246, 0.34)",
    lightColor: "rgba(37, 99, 235, 0.20)",
    lineWidth: 1.2,
    yOffset: 0.47,
  },
  {
    amplitude: 14,
    frequency: 0.019,
    phase: Math.PI * 1.15,
    speed: 0.036,
    darkColor: "rgba(99, 102, 241, 0.32)",
    lightColor: "rgba(79, 70, 229, 0.20)",
    lineWidth: 1.1,
    yOffset: 0.53,
  },
  {
    amplitude: 20,
    frequency: 0.01,
    phase: Math.PI * 0.3,
    speed: 0.019,
    darkColor: "rgba(168, 85, 247, 0.30)",
    lightColor: "rgba(124, 58, 237, 0.18)",
    lineWidth: 1.3,
    yOffset: 0.51,
  },
];

export function WaveCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = resolvedTheme !== "light";
    let animId = 0;
    let lastFrameTime = 0;
    let t = 0;
    let width = 0;
    let height = 0;
    let isVisible = true;
    let isTabActive = !document.hidden;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

    const renderFrame = () => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < WAVE_CONFIGS.length; i++) {
        const wave = WAVE_CONFIGS[i];
        const baseY = height * wave.yOffset;
        ctx.beginPath();

        for (let x = 0; x <= width; x += 6) {
          const y = baseY + wave.amplitude * Math.sin(x * wave.frequency + t * wave.speed + wave.phase);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        if (width % 6 !== 0) {
          ctx.lineTo(width, baseY + wave.amplitude * Math.sin(width * wave.frequency + t * wave.speed + wave.phase));
        }

        ctx.strokeStyle = isDark ? wave.darkColor : wave.lightColor;
        ctx.lineWidth = wave.lineWidth * 2.8;
        ctx.globalAlpha = 0.24;
        ctx.stroke();

        ctx.lineWidth = wave.lineWidth;
        ctx.globalAlpha = 0.9;
        ctx.stroke();
      }

      // Single delicate harmonic envelope
      const envBaseY = height * 0.5;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 6) {
        const y = envBaseY + 20 * Math.sin(x * 0.012 + t * 0.026);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = width; x >= 0; x -= 6) {
        const y = envBaseY - 20 * Math.sin(x * 0.012 + t * 0.026);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = isDark ? "rgba(99, 102, 241, 0.032)" : "rgba(79, 70, 229, 0.025)";
      ctx.globalAlpha = 1;
      ctx.fill();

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
    };
  }, [resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}
