"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { useCelestialQuality } from "@/lib/celestialPerformance";

interface Star {
  x: number;
  y: number;
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinkleOffset: number;
  color: string;
  parallaxFactor: number;
  isBright: boolean;
}

interface FluxMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  color: string;
}

const STAR_COLORS_DARK = [
  "#ffffff",
  "#bae6fd",
  "#93c5fd",
  "#c7d2fe",
  "#c084fc",
  "#e0c3fc",
];

const STAR_COLORS_LIGHT = [
  "#0284c7",
  "#4f46e5",
  "#6366f1",
  "#7c3aed",
];

const SHOOT_COLORS = ["#00e5ff", "#818cf8", "#c084fc", "#fcd34d"];
const MAX_DIST_SQ = 140 * 140;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function createStarSprites(colors: string[]) {
  const glow = new Map<string, HTMLCanvasElement>();
  const spike = new Map<string, HTMLCanvasElement>();
  const unique = Array.from(new Set(colors));

  for (const color of unique) {
    const gc = document.createElement("canvas");
    gc.width = 20;
    gc.height = 20;
    const gctx = gc.getContext("2d");
    if (gctx) {
      const grad = gctx.createRadialGradient(10, 10, 0, 10, 10, 10);
      grad.addColorStop(0, hexToRgba(color, 0.92));
      grad.addColorStop(0.35, hexToRgba(color, 0.32));
      grad.addColorStop(1, hexToRgba(color, 0));
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, 20, 20);
    }
    glow.set(color, gc);

    const sc = document.createElement("canvas");
    sc.width = 32;
    sc.height = 32;
    const sctx = sc.getContext("2d");
    if (sctx) {
      const grad = sctx.createRadialGradient(16, 16, 0, 16, 16, 14);
      grad.addColorStop(0, "rgba(255,255,255,0.95)");
      grad.addColorStop(0.25, hexToRgba(color, 0.55));
      grad.addColorStop(1, hexToRgba(color, 0));
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 32, 32);

      sctx.fillStyle = hexToRgba(color, 0.72);
      sctx.beginPath();
      sctx.moveTo(2, 16);
      sctx.quadraticCurveTo(16, 14.9, 30, 16);
      sctx.quadraticCurveTo(16, 17.1, 2, 16);
      sctx.moveTo(16, 2);
      sctx.quadraticCurveTo(17.1, 16, 16, 30);
      sctx.quadraticCurveTo(14.9, 16, 16, 2);
      sctx.fill();
    }
    spike.set(color, sc);
  }

  return { glow, spike };
}

export function CelestialHeroField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();
  const { quality } = useCelestialQuality();
  const mouseTargetRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = resolvedTheme !== "light";
    const starCount = quality === "high" ? 105 : quality === "balanced" ? 72 : 48;
    const moteCount = quality === "high" ? 36 : quality === "balanced" ? 22 : 0;
    const starColors = isDark ? STAR_COLORS_DARK : STAR_COLORS_LIGHT;
    const sprites = createStarSprites(starColors);

    let animId = 0;
    let lastFrameTime = 0;
    let t = 0;
    let curMx = 0;
    let curMy = 0;
    let width = 0;
    let height = 0;
    let isVisible = true;
    let isTabActive = !document.hidden;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isLite = quality === "lite" || prefersReducedMotion;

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

    const safeW = width || 1280;
    const safeH = height || 720;

    const stars: Star[] = Array.from({ length: starCount }, () => {
      const layer = Math.random();
      return {
        x: Math.random() * safeW,
        y: Math.random() * safeH,
        radius:
          layer < 0.62
            ? Math.random() * 0.8 + 0.35
            : layer < 0.92
            ? Math.random() * 1.1 + 0.75
            : Math.random() * 1.3 + 1.3,
        baseAlpha: layer < 0.62 ? 0.3 + Math.random() * 0.3 : 0.55 + Math.random() * 0.4,
        twinkleSpeed: 0.012 + Math.random() * 0.032,
        twinkleOffset: Math.random() * Math.PI * 2,
        color: starColors[Math.floor(Math.random() * starColors.length)],
        parallaxFactor: 0.4 + layer * 1.3,
        isBright: layer >= 0.92,
      };
    });

    const spawnMote = (): FluxMote => ({
      x: Math.random() * (width || safeW),
      y: Math.random() * (height || safeH),
      vx: (Math.random() - 0.5) * 0.55,
      vy: (Math.random() - 0.5) * 0.55 - 0.18,
      radius: Math.random() * 1.9 + 0.65,
      color: starColors[Math.floor(Math.random() * starColors.length)],
      life: 0,
      maxLife: Math.random() * 180 + 130,
    });

    const motes: FluxMote[] = Array.from({ length: moteCount }, () => {
      const m = spawnMote();
      m.life = Math.random() * m.maxLife;
      return m;
    });

    const shootingStars: ShootingStar[] = [];
    let nextShoot = 90 + Math.random() * 160;

    const blueCoords: number[] = [];
    const violetCoords: number[] = [];

    const flushLines = (coords: number[], color: string, alpha: number) => {
      if (coords.length === 0) return;
      ctx.beginPath();
      for (let k = 0; k < coords.length; k += 4) {
        ctx.moveTo(coords[k], coords[k + 1]);
        ctx.lineTo(coords[k + 2], coords[k + 3]);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.6;
      ctx.globalAlpha = alpha;
      ctx.stroke();
      coords.length = 0;
    };

    const renderFrame = () => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      curMx += (mouseTargetRef.current.x - curMx) * 0.06;
      curMy += (mouseTargetRef.current.y - curMy) * 0.06;
      t++;

      // 1. Stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const twinkle = isLite ? 0 : Math.sin(t * s.twinkleSpeed + s.twinkleOffset);
        const alpha = s.baseAlpha * (0.58 + twinkle * 0.42);
        const px = ((s.x + curMx * s.parallaxFactor * 3) % width + width) % width;
        const py = ((s.y + curMy * s.parallaxFactor * 3) % height + height) % height;

        if (s.isBright && isDark) {
          const sp = sprites.spike.get(s.color);
          if (sp) {
            const size = s.radius * 7 + twinkle * 1.4;
            ctx.globalAlpha = alpha * 0.85;
            ctx.drawImage(sp, px - size * 0.5, py - size * 0.5, size, size);
          }
        } else if (s.radius > 1.2) {
          const gl = sprites.glow.get(s.color);
          if (gl) {
            const gr = s.radius * 3 + twinkle * 0.8;
            ctx.globalAlpha = alpha * 0.62;
            ctx.drawImage(gl, px - gr, py - gr, gr * 2, gr * 2);
          }
        }

        ctx.beginPath();
        ctx.arc(px, py, s.radius, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.globalAlpha = alpha;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2. Two graceful fluorescent flux ribbons across hero
      const waves = [
        { amp: 20, freq: 0.011, speed: 0.024, yOff: 0.52, col: isDark ? "rgba(0,229,255,0.34)" : "rgba(2,132,199,0.22)" },
        { amp: 16, freq: 0.015, speed: -0.019, yOff: 0.49, col: isDark ? "rgba(192,132,252,0.28)" : "rgba(124,58,237,0.18)" },
      ];
      for (let w = 0; w < waves.length; w++) {
        const wv = waves[w];
        const baseY = height * wv.yOff + curMy * 8;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 8) {
          const y = baseY + wv.amp * Math.sin(x * wv.freq + t * wv.speed + curMx * 0.8);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = wv.col;
        ctx.lineWidth = 1.3;
        ctx.globalAlpha = 0.85;
        ctx.stroke();
      }

      // 3. Constellation flux motes + batched edges
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.life++;
        m.x += m.vx + curMx * 0.06;
        m.y += m.vy + curMy * 0.06;

        const prog = m.life / m.maxLife;
        const mAlpha = prog < 0.15 ? prog / 0.15 : prog > 0.8 ? (1 - prog) / 0.2 : 1;

        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fillStyle = m.color;
        ctx.globalAlpha = mAlpha * (isDark ? 0.68 : 0.42);
        ctx.fill();

        for (let j = i + 1; j < motes.length; j++) {
          const q = motes[j];
          const dx = q.x - m.x;
          const dy = q.y - m.y;
          if (dx * dx + dy * dy < MAX_DIST_SQ) {
            if ((i + j) % 2 === 0) blueCoords.push(m.x, m.y, q.x, q.y);
            else violetCoords.push(m.x, m.y, q.x, q.y);
          }
        }

        if (m.life >= m.maxLife) motes[i] = spawnMote();
      }

      flushLines(blueCoords, isDark ? "#38bdf8" : "#0284c7", isDark ? 0.095 : 0.06);
      flushLines(violetCoords, isDark ? "#c084fc" : "#7c3aed", isDark ? 0.09 : 0.055);
      ctx.globalAlpha = 1;

      // 4. Shooting Stars (dark mode, animated tiers)
      if (!isLite && isDark) {
        nextShoot--;
        if (nextShoot <= 0) {
          const ang = Math.PI / 4 + (Math.random() - 0.5) * 0.45;
          const spd = 7 + Math.random() * 6;
          shootingStars.push({
            x: Math.random() * width * 0.78,
            y: Math.random() * height * 0.28,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            length: 55 + Math.random() * 75,
            life: 0,
            maxLife: 24 + Math.random() * 16,
            color: SHOOT_COLORS[Math.floor(Math.random() * SHOOT_COLORS.length)],
          });
          nextShoot = 130 + Math.random() * 210;
        }

        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const ss = shootingStars[i];
          ss.life++;
          ss.x += ss.vx;
          ss.y += ss.vy;
          const p = ss.life / ss.maxLife;
          const alpha = p < 0.15 ? p / 0.15 : p > 0.6 ? (1 - p) / 0.4 : 1;
          const mag = Math.hypot(ss.vx, ss.vy) || 1;
          const nx = ss.vx / mag;
          const ny = ss.vy / mag;

          const grad = ctx.createLinearGradient(ss.x, ss.y, ss.x - nx * ss.length * 0.6, ss.y - ny * ss.length * 0.6);
          grad.addColorStop(0, ss.color);
          grad.addColorStop(1, "transparent");

          ctx.beginPath();
          ctx.moveTo(ss.x, ss.y);
          ctx.lineTo(ss.x - nx * ss.length, ss.y - ny * ss.length);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.globalAlpha = alpha * 0.85;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(ss.x, ss.y, 1.7, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.globalAlpha = alpha;
          ctx.fill();

          if (ss.life >= ss.maxLife) shootingStars.splice(i, 1);
        }
        ctx.globalAlpha = 1;
      }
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
      if (isLite) {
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

    const onMouse = (e: MouseEvent) => {
      mouseTargetRef.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseTargetRef.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const onVis = () => {
      isTabActive = !document.hidden;
      if (isVisible && isTabActive) startLoop();
      else stopLoop();
    };
    const onResize = () => {
      resize();
      if (isLite) renderFrame();
    };

    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("mousemove", onMouse, { passive: true });
    document.addEventListener("visibilitychange", onVis);

    startLoop();

    return () => {
      stopLoop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMouse);
    };
  }, [resolvedTheme, quality]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none opacity-65 dark:opacity-95"
    />
  );
}
