"use client";

import { useEffect, useRef, useCallback } from "react";
import { useTheme } from "next-themes";

/* ── Types ─────────────────────────────────────────────────────────────────── */
interface Star {
  x: number;
  y: number;
  radius: number;
  baseAlpha: number;
  alpha: number;
  twinkleSpeed: number;
  twinkleOffset: number;
  color: string;
  parallaxFactor: number;
  isBright: boolean;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
}

/* ── Blue-to-Violet Starlight Palette ──────────────────────────────────────── */
const STAR_COLORS_DARK = [
  "#ffffff",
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
  "#5467bb",
];

const SHOOTING_STAR_COLORS = ["#67e8f9", "#818cf8", "#c084fc", "#e0c3fc"];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface StarSprites {
  glow: Map<string, HTMLCanvasElement>;
  spike: Map<string, HTMLCanvasElement>;
}

function createStarSprites(colors: string[]): StarSprites {
  const glow = new Map<string, HTMLCanvasElement>();
  const spike = new Map<string, HTMLCanvasElement>();
  const uniqueColors = Array.from(new Set(colors));

  for (const color of uniqueColors) {
    // Soft radial halo sprite (20x20)
    const gCanvas = document.createElement("canvas");
    gCanvas.width = 20;
    gCanvas.height = 20;
    const gctx = gCanvas.getContext("2d");
    if (gctx) {
      const grad = gctx.createRadialGradient(10, 10, 0, 10, 10, 10);
      grad.addColorStop(0, hexToRgba(color, 0.92));
      grad.addColorStop(0.35, hexToRgba(color, 0.32));
      grad.addColorStop(1, hexToRgba(color, 0));
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, 20, 20);
    }
    glow.set(color, gCanvas);

    // 4-point diffraction spike sprite (32x32) for brightest ~8% jewel stars
    const sCanvas = document.createElement("canvas");
    sCanvas.width = 32;
    sCanvas.height = 32;
    const sctx = sCanvas.getContext("2d");
    if (sctx) {
      const cx = 16;
      const cy = 16;
      const grad = sctx.createRadialGradient(cx, cy, 0, cx, cy, 14);
      grad.addColorStop(0, "rgba(255,255,255,0.95)");
      grad.addColorStop(0.25, hexToRgba(color, 0.55));
      grad.addColorStop(1, hexToRgba(color, 0));
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 32, 32);

      sctx.fillStyle = hexToRgba(color, 0.72);
      sctx.beginPath();
      sctx.moveTo(2, cy);
      sctx.quadraticCurveTo(cx, cy - 1.1, 30, cy);
      sctx.quadraticCurveTo(cx, cy + 1.1, 2, cy);
      sctx.moveTo(cx, 2);
      sctx.quadraticCurveTo(cx + 1.1, cy, cx, 30);
      sctx.quadraticCurveTo(cx - 1.1, cy, cx, 2);
      sctx.fill();
    }
    spike.set(color, sCanvas);
  }

  return { glow, spike };
}

/* ── Component ─────────────────────────────────────────────────────────────── */
export function StarfieldCanvas({ starCount = 110 }: { starCount?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();
  const mouseTargetRef = useRef({ x: 0, y: 0 });

  const onMouse = useCallback((e: MouseEvent) => {
    mouseTargetRef.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseTargetRef.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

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

    const isDark = resolvedTheme !== "light";
    const starColors = isDark ? STAR_COLORS_DARK : STAR_COLORS_LIGHT;
    const sprites = createStarSprites(starColors);

    /* ── Resize (DPR capped at 1.5) ── */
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
    window.addEventListener("mousemove", onMouse, { passive: true });

    /* ── Create Stars ── */
    const stars: Star[] = [];
    const safeW = width || 1280;
    const safeH = height || 720;
    for (let i = 0; i < starCount; i++) {
      const layer = Math.random();
      const isBright = layer >= 0.92;
      stars.push({
        x: Math.random() * safeW,
        y: Math.random() * safeH,
        radius:
          layer < 0.62
            ? Math.random() * 0.8 + 0.35
            : layer < 0.92
            ? Math.random() * 1.1 + 0.75
            : Math.random() * 1.3 + 1.35,
        baseAlpha: layer < 0.62 ? 0.3 + Math.random() * 0.3 : 0.55 + Math.random() * 0.4,
        alpha: 0,
        twinkleSpeed: 0.012 + Math.random() * 0.032,
        twinkleOffset: Math.random() * Math.PI * 2,
        color: starColors[Math.floor(Math.random() * starColors.length)],
        parallaxFactor: 0.4 + layer * 1.4,
        isBright,
      });
    }

    /* ── Shooting Stars Pool ── */
    const shootingStars: ShootingStar[] = [];
    let nextShootingStarTime = 80 + Math.random() * 160;

    const spawnShootingStar = () => {
      if (width <= 0 || height <= 0) return;
      const angle = Math.PI / 4 + (Math.random() - 0.5) * 0.45;
      const speed = 7 + Math.random() * 7;
      shootingStars.push({
        x: Math.random() * width * 0.78,
        y: Math.random() * height * 0.28,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 50 + Math.random() * 80,
        alpha: 1,
        life: 0,
        maxLife: 24 + Math.random() * 18,
        color: SHOOTING_STAR_COLORS[Math.floor(Math.random() * SHOOTING_STAR_COLORS.length)],
      });
    };

    /* ── Draw Loop (~30fps) ── */
    const renderFrame = () => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      // Smooth damped parallax
      curMx += (mouseTargetRef.current.x - curMx) * 0.06;
      curMy += (mouseTargetRef.current.y - curMy) * 0.06;
      t++;

      /* ── Stars ── */
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const twinkle = Math.sin(t * s.twinkleSpeed + s.twinkleOffset);
        s.alpha = s.baseAlpha * (0.55 + twinkle * 0.45);

        const px = ((s.x + curMx * s.parallaxFactor * 3) % width + width) % width;
        const py = ((s.y + curMy * s.parallaxFactor * 3) % height + height) % height;

        if (s.isBright && isDark) {
          const sprite = sprites.spike.get(s.color);
          if (sprite) {
            const size = s.radius * 7.2 + twinkle * 1.6;
            ctx.globalAlpha = s.alpha * 0.85;
            ctx.drawImage(sprite, px - size * 0.5, py - size * 0.5, size, size);
          }
        } else if (s.radius > 1.2) {
          const sprite = sprites.glow.get(s.color);
          if (sprite) {
            const glowRadius = s.radius * 3.2 + twinkle * 0.9;
            ctx.globalAlpha = s.alpha * 0.65;
            ctx.drawImage(sprite, px - glowRadius, py - glowRadius, glowRadius * 2, glowRadius * 2);
          }
        }

        ctx.beginPath();
        ctx.arc(px, py, s.radius, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.globalAlpha = s.alpha;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      /* ── Shooting Stars ── */
      nextShootingStarTime--;
      if (nextShootingStarTime <= 0 && isDark) {
        spawnShootingStar();
        nextShootingStarTime = 120 + Math.random() * 220;
      }

      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const ss = shootingStars[i];
        ss.life++;
        ss.x += ss.vx;
        ss.y += ss.vy;

        const progress = ss.life / ss.maxLife;
        ss.alpha = progress < 0.15 ? progress / 0.15 : progress > 0.6 ? (1 - progress) / 0.4 : 1;

        const speedMag = Math.sqrt(ss.vx * ss.vx + ss.vy * ss.vy);
        const normX = ss.vx / speedMag;
        const normY = ss.vy / speedMag;
        const trailLen = ss.length;

        const grad = ctx.createLinearGradient(
          ss.x,
          ss.y,
          ss.x - normX * trailLen * 0.55,
          ss.y - normY * trailLen * 0.55
        );
        grad.addColorStop(0, ss.color);
        grad.addColorStop(1, "transparent");

        ctx.beginPath();
        ctx.moveTo(ss.x, ss.y);
        ctx.lineTo(ss.x - normX * trailLen, ss.y - normY * trailLen);
        ctx.strokeStyle = grad;

        ctx.lineWidth = 3.5;
        ctx.globalAlpha = ss.alpha * 0.22;
        ctx.stroke();

        ctx.lineWidth = 1.4;
        ctx.globalAlpha = ss.alpha * 0.85;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(ss.x, ss.y, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = ss.alpha;
        ctx.fill();

        if (ss.life >= ss.maxLife) {
          shootingStars.splice(i, 1);
        }
      }
      ctx.globalAlpha = 1;

      /* ── Faint Sacred Geometry (hexagon at center) ── */
      if (isDark) {
        const cx = width / 2;
        const cy = height / 2;
        const hexRadius = Math.min(width, height) * 0.24;
        const hexAlpha = 0.018 + Math.sin(t * 0.006) * 0.008;

        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i - Math.PI / 6;
          const hx = cx + hexRadius * Math.cos(angle) + curMx * 5;
          const hy = cy + hexRadius * Math.sin(angle) + curMy * 5;
          if (i === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.strokeStyle = `rgba(139, 92, 246, ${hexAlpha})`;
        ctx.lineWidth = 1;
        ctx.stroke();

        const innerR = hexRadius * 0.5;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i;
          const hx = cx + innerR * Math.cos(angle) + curMx * 3;
          const hy = cy + innerR * Math.sin(angle) + curMy * 3;
          if (i === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.strokeStyle = `rgba(56, 189, 248, ${hexAlpha * 0.75})`;
        ctx.lineWidth = 0.5;
        ctx.stroke();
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
  }, [starCount, resolvedTheme, onMouse]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none opacity-30 dark:opacity-90"
    />
  );
}
