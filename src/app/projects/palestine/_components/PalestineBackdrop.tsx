"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { useCelestialQuality } from "@/lib/celestialPerformance";

/* ── Deterministic PRNG & Math Helpers ─────────────────────────────────────── */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/* ── WebGL Palestinian Silk Fluid & Click-Wave Shaders (GLSL ES 1.00 Safe) ── */
const VERT_SHADER = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SHADER = `
precision highp float;

varying vec2 vUv;

uniform float uTime;
uniform vec2 uResolution;
uniform float uDarkMix;
uniform float uScrollOffset;
uniform float uScrollVel;
uniform float uHasRipples;
uniform vec4 uRipples[12];

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.56);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm4(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    sum += amp * vnoise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return sum / 0.9375;
}

float sq(float v) {
  return v * v;
}

vec3 sampleHeritagePalette(float t, float oliveHint, float goldHint, float darkMix) {
  float s = clamp(t, 0.0, 1.0);

  // Dark obsidian: Ramallah Crimson -> Bethlehem Gold -> Olive Grove
  vec3 d0 = vec3(142.0, 23.0, 34.0) / 255.0;   // #8E1722 deep crimson
  vec3 d1 = vec3(200.0, 35.0, 48.0) / 255.0;   // #C82330 Ramallah crimson
  vec3 d2 = vec3(224.0, 69.0, 80.0) / 255.0;   // #E04550 luminous ruby
  vec3 dGold = vec3(224.0, 180.0, 90.0) / 255.0;   // #E0B45A Bethlehem gold
  vec3 dOlive = vec3(94.0, 132.0, 74.0) / 255.0;   // #5E844A olive grove

  vec3 darkCol = s < 0.45
    ? mix(d0, d1, s / 0.45)
    : mix(d1, d2, (s - 0.45) / 0.55);
  darkCol = mix(darkCol, dOlive, clamp(oliveHint * 0.85, 0.0, 1.0));
  darkCol = mix(darkCol, dGold, clamp(goldHint * 0.92, 0.0, 1.0));

  // Light warm linen: softer woven crimson, sage olive & antique gold
  vec3 l0 = vec3(168.0, 32.0, 42.0) / 255.0;
  vec3 l1 = vec3(196.0, 62.0, 66.0) / 255.0;
  vec3 lGold = vec3(184.0, 132.0, 36.0) / 255.0;
  vec3 lOlive = vec3(74.0, 93.0, 63.0) / 255.0;

  vec3 lightCol = mix(l0, l1, s);
  lightCol = mix(lightCol, lOlive, clamp(oliveHint * 0.82, 0.0, 1.0));
  lightCol = mix(lightCol, lGold, clamp(goldHint * 0.78, 0.0, 1.0));

  return mix(lightCol, darkCol, darkMix);
}

void main() {
  vec2 aspectVec = uResolution / max(1.0, min(uResolution.x, uResolution.y));

  // 1. Expanding Liquid Wave-Packet Ripples on Click
  vec2 uvWarp = vec2(0.0);
  float waveGlow = 0.0;
  float waveAgeMix = 0.0;
  float waveWeightSum = 0.0;

  if (uHasRipples > 0.5) {
    for (int i = 0; i < 12; i++) {
      vec4 rp = uRipples[i];
      float maxLife = rp.w;
      if (maxLife <= 0.0) continue;

      float age = rp.z;
      if (age >= maxLife) continue;

      float p = clamp(age / maxLife, 0.0, 1.0);
      float fade = sq(1.0 - p) * smoothstep(0.0, 0.045, p);

      vec2 delta = (vUv - rp.xy) * aspectVec;
      float d = length(delta);

      float ringR = p * 0.68;
      float bandW = 0.056 + p * 0.085;
      float dr = (d - ringR) / bandW;
      float packet = exp(-(dr * dr)) * fade;

      if (packet > 0.002) {
        vec2 rDir = d > 0.0001 ? delta / d : vec2(0.0);
        float wave = sin((d - ringR) * (58.0 - p * 18.0)) * packet;
        uvWarp += rDir * wave * 0.055;

        float crest = max(0.0, wave) * 1.12 + packet * 0.44;
        waveGlow += crest;
        waveAgeMix += crest * p;
        waveWeightSum += crest;
      }
    }
  }

  uvWarp = clamp(uvWarp, vec2(-0.24), vec2(0.24));

  // 2. Continuous Domain-Warped Heritage Silk Flow + Scroll Advection
  vec2 pUv = vUv + uvWarp;
  vec2 flow = (pUv - 0.5) * aspectVec + 0.5;
  flow.y += uScrollOffset * 0.14;
  float tSlow = uTime * 0.062;
  float tDrift = uTime * 0.042;

  float rotAng = sin(uTime * 0.048) * 0.055;
  float cs = cos(rotAng);
  float sn = sin(rotAng);
  vec2 flowRot = mat2(cs, -sn, sn, cs) * (flow - 0.5) + 0.5;

  vec2 q = vec2(
    fbm4(flowRot * 2.2 + vec2(1.4 + tSlow * 0.6, 2.8 - tDrift * 0.42)),
    fbm4(flowRot * 2.2 + vec2(6.9 - tDrift * 0.5, 4.7 + tSlow * 0.48))
  );

  vec2 r = vec2(
    fbm4(flowRot * 2.95 + q * 1.5 + vec2(3.1 - tSlow * 0.4, 8.2 + tDrift * 0.58)),
    fbm4(flowRot * 2.95 + q * 1.5 + vec2(6.5 + tDrift * 0.55, 1.8 - tSlow * 0.36))
  );

  float baseNoise = fbm4(flowRot * 2.55 + r * 1.28 + vec2(tDrift * 0.24, -tDrift * 0.18));

  float ridgeRaw = fbm4(flowRot * 4.1 + r * 1.44 + vec2(10.8 + tSlow * 0.5, 5.2 - tSlow * 0.3));
  float ridge = 1.0 - abs(ridgeRaw * 2.0 - 1.0);
  float filament = ridge * ridge * ridge;

  float wispRaw = fbm4(flow * 3.5 + q * 1.3 + vec2(2.3 - tSlow * 0.68, 4.9 + tDrift * 0.64));
  float wispRidge = 1.0 - abs(wispRaw * 2.0 - 1.0);
  float wisp = wispRidge * wispRidge * wispRidge * wispRidge;

  float diagDist = abs((vUv.x - 0.14) * -0.68 + (vUv.y - 0.18) * 0.78) / 1.05;
  float diagBand = exp(-diagDist * diagDist * 4.2);
  float ulLobe = exp(-(sq(vUv.x - 0.12) * 5.0 + sq(vUv.y - 0.84) * 6.4)) * 0.82;
  float urLobe = exp(-(sq(vUv.x - 0.86) * 4.8 + sq(vUv.y - 0.82) * 6.2)) * 0.86;
  float llLobe = exp(-(sq(vUv.x - 0.14) * 4.8 + sq(vUv.y - 0.16) * 6.2)) * 0.76;
  float lrLobe = exp(-(sq(vUv.x - 0.84) * 4.4 + sq(vUv.y - 0.18) * 6.0)) * 0.84;
  float envelope = min(1.18, diagBand * 0.7 + ulLobe + urLobe + llLobe + lrLobe + 0.14);

  // Calm reading zone in center
  float centerDistSq = dot(vUv - 0.5, vUv - 0.5);
  float centerCalm = 0.36 + 0.64 * smoothstep(0.015, 0.24, centerDistSq);

  float cloudBody = smoothstep(0.28, 0.74, baseNoise);
  float ridgeBoost = 1.0 + clamp(uScrollVel, 0.0, 1.0) * 0.42;
  float baseDensity = (cloudBody * 0.76 + filament * 0.50 * ridgeBoost + wisp * 0.30 * ridgeBoost) * envelope * centerCalm;

  float hueCoord = vUv.x * 0.52 + vUv.y * 0.24 + (r.x - 0.5) * 0.44 + sin(uTime * 0.075) * 0.04;
  float olivePocket =
    exp(-(sq(vUv.x - 0.82) * 4.2 + sq(vUv.y - 0.74) * 5.2)) * 0.62 +
    exp(-(sq(vUv.x - 0.18) * 4.8 + sq(vUv.y - 0.22) * 5.6)) * 0.54;
  float oliveHint = min(0.68, olivePocket * (0.45 + filament * 0.55));
  float goldHint = min(0.62, max(0.0, (filament - 0.32) * 0.95 + wisp * 0.45));

  vec3 col = sampleHeritagePalette(hueCoord, oliveHint, goldHint, uDarkMix);

  // Luminous Bethlehem Gold -> Ramallah Crimson -> Olive-Gold click wave crest
  float waveClamped = clamp(waveGlow, 0.0, 1.5);
  float ageRatio = waveWeightSum > 0.001 ? clamp(waveAgeMix / waveWeightSum, 0.0, 1.0) : 0.0;
  vec3 wGold = vec3(0.96, 0.80, 0.44);
  vec3 wCrimson = vec3(0.90, 0.25, 0.30);
  vec3 wOliveGold = vec3(0.52, 0.68, 0.42);
  vec3 waveCol = ageRatio < 0.5
    ? mix(wGold, wCrimson, ageRatio * 2.0)
    : mix(wCrimson, wOliveGold, (ageRatio - 0.5) * 2.0);
  float waveCrest = waveClamped * (0.64 + filament * 0.82 + wisp * 0.60);

  col = mix(col, waveCol, clamp(waveCrest * 0.72, 0.0, 0.90));

  float baseAlphaScale = mix(0.14, 0.21, uDarkMix);
  float waveAlphaBoost = waveCrest * mix(0.13, 0.18, uDarkMix);
  float maxAlpha = mix(0.28, 0.36, uDarkMix);
  float alpha = clamp(baseDensity * baseAlphaScale + waveAlphaBoost, 0.0, maxAlpha);

  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/* ── Subtle Tatreez Diamonds & Gold Motes Static Layer ─────────────────────── */
const DARK_MOTE_TINTS = ["#f2cc78", "#e0b45a", "#e04550", "#7ca064", "#f5efe6"];
const LIGHT_MOTE_TINTS = ["#a8202a", "#8f6214", "#4a5d3f", "#c49238"];

function paintTatreezMotes(canvas: HTMLCanvasElement, isDark: boolean): void {
  const width = canvas.offsetWidth;
  const height = canvas.offsetHeight;
  if (width <= 0 || height <= 0) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const rand = mulberry32(isDark ? 194819 : 481919);
  const count = isDark ? 88 : 52;
  const tints = isDark ? DARK_MOTE_TINTS : LIGHT_MOTE_TINTS;

  for (let i = 0; i < count; i++) {
    let u = rand();
    const v = rand();
    // Gently frame the outer edges while keeping the center calm
    if (u > 0.24 && u < 0.76 && v > 0.22 && v < 0.78 && rand() < 0.65) {
      u = u < 0.5 ? lerp(0.03, 0.24, rand()) : lerp(0.76, 0.97, rand());
    }
    const x = u * width;
    const y = v * height;
    const color = tints[Math.floor(rand() * tints.length)];
    const kind = rand();

    if (kind < 0.58) {
      // Soft glowing gold/crimson mote
      const r = isDark ? 0.6 + rand() * 0.9 : 0.6 + rand() * 0.8;
      ctx.globalAlpha = isDark ? 0.16 + rand() * 0.28 : 0.08 + rand() * 0.11;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind < 0.82) {
      // Miniature stitched Tatreez diamond (◆)
      const s = 2.4 + rand() * 2.8;
      ctx.globalAlpha = isDark ? 0.16 + rand() * 0.22 : 0.1 + rand() * 0.14;
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s, y);
      ctx.lineTo(x, y + s);
      ctx.lineTo(x - s, y);
      ctx.closePath();
      ctx.stroke();
    } else {
      // Delicate cross-stitch (×)
      const s = 2.2 + rand() * 1.8;
      ctx.globalAlpha = isDark ? 0.16 + rand() * 0.2 : 0.09 + rand() * 0.12;
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(x - s, y - s);
      ctx.lineTo(x + s, y + s);
      ctx.moveTo(x + s, y - s);
      ctx.lineTo(x - s, y + s);
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 1;
}

/* ── 2D Lite / No-WebGL Fallback with Interactive Click Wave Rings ─────────── */
interface FallbackWave {
  x: number;
  y: number;
  age: number;
  maxLife: number;
}

function paintFallbackBase(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  isDark: boolean,
): void {
  ctx.clearRect(0, 0, width, height);
  const lobes = isDark
    ? [
        { x: 0.14, y: 0.18, r: 0.44, color: "rgba(168, 32, 42, 0.15)" },
        { x: 0.86, y: 0.2, r: 0.46, color: "rgba(74, 93, 63, 0.14)" },
        { x: 0.55, y: 0.88, r: 0.48, color: "rgba(224, 180, 90, 0.11)" },
      ]
    : [
        { x: 0.14, y: 0.18, r: 0.44, color: "rgba(168, 32, 42, 0.08)" },
        { x: 0.86, y: 0.2, r: 0.46, color: "rgba(74, 93, 63, 0.08)" },
        { x: 0.55, y: 0.88, r: 0.48, color: "rgba(196, 146, 56, 0.08)" },
      ];

  for (const lobe of lobes) {
    const rad = lobe.r * Math.max(width, height);
    const gx = lobe.x * width;
    const gy = lobe.y * height;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, rad);
    g.addColorStop(0, lobe.color);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
}

/* ── Click Wave Ripple Pool (Zero GC) ──────────────────────────────────────── */
const MAX_RIPPLES = 12;

interface WaveRipple {
  x: number;
  y: number;
  age: number;
  maxLife: number;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/* ── Interactive Palestinian Heritage Fluid & Click-Wave Backdrop ─────────── */
export function PalestineBackdrop() {
  const { resolvedTheme } = useTheme();
  const { quality } = useCelestialQuality();
  const fluidRef = useRef<HTMLCanvasElement>(null);
  const motesRef = useRef<HTMLCanvasElement>(null);
  const targetDarkMixRef = useRef(resolvedTheme !== "light" ? 1 : 0);
  const qualityRef = useRef(quality);
  const redrawOnThemeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    targetDarkMixRef.current = resolvedTheme !== "light" ? 1 : 0;
    redrawOnThemeRef.current?.();
  }, [resolvedTheme]);

  useEffect(() => {
    qualityRef.current = quality;
  }, [quality]);

  /* ── Static Tatreez Diamond & Cross-Stitch Motes ── */
  useEffect(() => {
    const motesCanvas = motesRef.current;
    if (!motesCanvas) return;

    const isDark = resolvedTheme !== "light";
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;

    paintTatreezMotes(motesCanvas, isDark);
    motesCanvas.style.opacity = "1";

    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!cancelled && motesRef.current) {
          paintTatreezMotes(motesRef.current, isDark);
        }
      }, 200);
    };
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      cancelled = true;
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
    };
  }, [resolvedTheme]);

  /* ── Real-Time WebGL Silk Fluid + Click Wave Ripples (with 2D Fallback) ── */
  useEffect(() => {
    const canvas = fluidRef.current;
    if (!canvas) return;

    const reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let prefersReducedMotion = reducedMotionMq.matches;

    const setupFallback2D = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return () => {};

      const waves: FallbackWave[] = [];
      let rafId = 0;
      let lastAt = performance.now();

      const resize2D = () => {
        const vw = window.innerWidth || 1280;
        const vh = window.innerHeight || 720;
        canvas.width = Math.max(320, Math.round(vw * 0.5));
        canvas.height = Math.max(240, Math.round(vh * 0.5));
      };

      const draw = (now: number) => {
        const dt = Math.min((now - lastAt) / 1000, 0.05);
        lastAt = now;
        const isDark = targetDarkMixRef.current > 0.5;
        paintFallbackBase(ctx, canvas.width, canvas.height, isDark);

        for (let i = waves.length - 1; i >= 0; i--) {
          const w = waves[i];
          w.age += dt;
          if (w.age >= w.maxLife) {
            waves.splice(i, 1);
            continue;
          }
          const p = w.age / w.maxLife;
          const alpha = (1 - p) * (1 - p) * (isDark ? 0.55 : 0.4);
          const maxR = Math.hypot(canvas.width, canvas.height) * 0.36;
          const r1 = p * maxR;
          const cx = w.x * canvas.width;
          const cy = w.y * canvas.height;

          ctx.lineWidth = 2.2 - p * 1.2;
          ctx.strokeStyle =
            p < 0.45
              ? `rgba(224, 180, 90, ${alpha.toFixed(3)})`
              : `rgba(217, 48, 62, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(2, r1), 0, Math.PI * 2);
          ctx.stroke();

          if (p > 0.08) {
            const p2 = p - 0.08;
            const alpha2 = (1 - p2) * (1 - p2) * (isDark ? 0.36 : 0.25);
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = `rgba(124, 160, 100, ${alpha2.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(2, p2 * maxR), 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        if (waves.length > 0 && !document.hidden && !prefersReducedMotion) {
          rafId = requestAnimationFrame(draw);
        } else {
          rafId = 0;
        }
      };

      const redrawTheme = () => {
        paintFallbackBase(ctx, canvas.width, canvas.height, targetDarkMixRef.current > 0.5);
      };

      const onPointerDown2D = (e: PointerEvent) => {
        if (prefersReducedMotion) return;
        const vw = window.innerWidth || 1280;
        const vh = window.innerHeight || 720;
        waves.push({
          x: Math.max(0, Math.min(1, e.clientX / vw)),
          y: Math.max(0, Math.min(1, e.clientY / vh)),
          age: 0,
          maxLife: 1.9,
        });
        if (waves.length > MAX_RIPPLES) waves.shift();
        if (rafId === 0) {
          lastAt = performance.now();
          rafId = requestAnimationFrame(draw);
        }
      };

      const onReduce2D = () => {
        prefersReducedMotion = reducedMotionMq.matches;
        if (prefersReducedMotion && rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
          waves.length = 0;
          redrawTheme();
        }
      };

      resize2D();
      redrawTheme();
      canvas.style.opacity = "1";
      redrawOnThemeRef.current = redrawTheme;

      window.addEventListener("pointerdown", onPointerDown2D, { passive: true });
      window.addEventListener("resize", resize2D, { passive: true });
      reducedMotionMq.addEventListener("change", onReduce2D);

      return () => {
        if (redrawOnThemeRef.current === redrawTheme) {
          redrawOnThemeRef.current = null;
        }
        if (rafId !== 0) cancelAnimationFrame(rafId);
        window.removeEventListener("pointerdown", onPointerDown2D);
        window.removeEventListener("resize", resize2D);
        reducedMotionMq.removeEventListener("change", onReduce2D);
      };
    };

    if (quality === "lite") {
      return setupFallback2D();
    }

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });

    if (!gl) {
      return setupFallback2D();
    }

    let program: WebGLProgram | null = null;
    let vbo: WebGLBuffer | null = null;
    let uTimeLoc: WebGLUniformLocation | null = null;
    let uResLoc: WebGLUniformLocation | null = null;
    let uDarkLoc: WebGLUniformLocation | null = null;
    let uScrollOffsetLoc: WebGLUniformLocation | null = null;
    let uScrollVelLoc: WebGLUniformLocation | null = null;
    let uHasRipplesLoc: WebGLUniformLocation | null = null;
    let uRipplesLoc: WebGLUniformLocation | null = null;

    const initGL = (): boolean => {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SHADER);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SHADER);
      if (!vs || !fs) {
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
        return false;
      }

      const prog = gl.createProgram();
      if (!prog) {
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        return false;
      }
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        return false;
      }

      const buf = gl.createBuffer();
      if (!buf) {
        gl.deleteProgram(prog);
        return false;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW,
      );

      const aPos = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      program = prog;
      vbo = buf;
      uTimeLoc = gl.getUniformLocation(prog, "uTime");
      uResLoc = gl.getUniformLocation(prog, "uResolution");
      uDarkLoc = gl.getUniformLocation(prog, "uDarkMix");
      uScrollOffsetLoc = gl.getUniformLocation(prog, "uScrollOffset");
      uScrollVelLoc = gl.getUniformLocation(prog, "uScrollVel");
      uHasRipplesLoc = gl.getUniformLocation(prog, "uHasRipples");
      uRipplesLoc = gl.getUniformLocation(prog, "uRipples");

      gl.useProgram(prog);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      return true;
    };

    if (!initGL()) {
      return setupFallback2D();
    }

    const syncSize = () => {
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const isBalanced = qualityRef.current === "balanced";
      const maxDim = isBalanced ? 720 : 960;
      const maxScale = isBalanced ? 0.42 : 0.58;
      const scale = Math.min(maxScale, maxDim / Math.max(vw, vh));
      const targetW = Math.max(180, Math.round(vw * scale));
      const targetH = Math.max(180, Math.round(vh * scale));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    syncSize();
    canvas.style.opacity = "1";

    const ripples: WaveRipple[] = Array.from({ length: MAX_RIPPLES }, () => ({
      x: 0.5,
      y: 0.5,
      age: 0,
      maxLife: 0,
    }));
    let rippleCursor = 0;
    const rippleArr = new Float32Array(MAX_RIPPLES * 4);

    const pushRipple = (x: number, y: number, maxLife = 2.3) => {
      const slot = ripples[rippleCursor];
      rippleCursor = (rippleCursor + 1) % MAX_RIPPLES;
      slot.x = x;
      slot.y = y;
      slot.age = 0;
      slot.maxLife = maxLife;
    };

    let simTime = 0;
    let darkMix = targetDarkMixRef.current;
    let scrollOffset = 0;
    let targetScrollOffset = window.scrollY / Math.max(1, window.innerHeight);
    let scrollVel = 0;
    let lastScrollY = window.scrollY;
    let rafId = 0;
    let lastFrameAt = performance.now();
    let lastDrawnAt = 0;
    let contextLost = false;
    let hasActiveRipples = false;

    const renderFrame = (dt: number) => {
      if (contextLost || !program) return;

      simTime += dt;
      darkMix += (targetDarkMixRef.current - darkMix) * Math.min(1, dt * 6);
      scrollOffset += (targetScrollOffset - scrollOffset) * Math.min(1, dt * 4.5);
      scrollVel *= Math.exp(-dt * 3.8);

      let activeRipples = false;
      for (let i = 0; i < MAX_RIPPLES; i++) {
        const rp = ripples[i];
        if (rp.maxLife > 0) {
          rp.age += dt;
          if (rp.age >= rp.maxLife) {
            rp.maxLife = 0;
          } else {
            activeRipples = true;
          }
        }
        const o = i * 4;
        rippleArr[o] = rp.x;
        rippleArr[o + 1] = rp.y;
        rippleArr[o + 2] = rp.age;
        rippleArr[o + 3] = rp.maxLife;
      }
      hasActiveRipples = activeRipples;

      gl.useProgram(program);
      gl.uniform1f(uTimeLoc, simTime);
      gl.uniform2f(uResLoc, canvas.width, canvas.height);
      gl.uniform1f(uDarkLoc, darkMix);
      gl.uniform1f(uScrollOffsetLoc, scrollOffset);
      gl.uniform1f(uScrollVelLoc, scrollVel);
      gl.uniform1f(uHasRipplesLoc, activeRipples ? 1 : 0);
      gl.uniform4fv(uRipplesLoc, rippleArr);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const tick = (now: number) => {
      if (document.hidden || prefersReducedMotion) {
        rafId = 0;
        return;
      }
      const isThemeTransitioning = Math.abs(targetDarkMixRef.current - darkMix) > 0.002;
      const isIdle = !hasActiveRipples && !isThemeTransitioning && scrollVel < 0.015;
      const minInterval = isIdle
        ? qualityRef.current === "balanced"
          ? 42
          : 33
        : qualityRef.current === "balanced"
          ? 28
          : 0;
      if (minInterval > 0 && now - lastDrawnAt < minInterval) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastDrawnAt = now;
      const dt = Math.min((now - lastFrameAt) / 1000, 0.05);
      lastFrameAt = now;
      renderFrame(dt);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (prefersReducedMotion || document.hidden || rafId !== 0) return;
      lastFrameAt = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const uvX = Math.max(0, Math.min(1, e.clientX / vw));
      const uvY = Math.max(0, Math.min(1, 1 - e.clientY / vh));
      pushRipple(uvX, uvY, 2.3);
    };

    const onScroll = () => {
      const sy = window.scrollY;
      const dy = Math.abs(sy - lastScrollY);
      lastScrollY = sy;
      targetScrollOffset = sy / Math.max(1, window.innerHeight);
      scrollVel = Math.min(1, scrollVel + dy / 450);
    };

    const onVisibilityChange = () => {
      if (!document.hidden) {
        startLoop();
      }
    };

    const onResize = () => {
      syncSize();
      if (prefersReducedMotion) {
        renderFrame(0);
      }
    };

    const onReduceChange = () => {
      prefersReducedMotion = reducedMotionMq.matches;
      if (prefersReducedMotion) {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        renderFrame(0);
      } else {
        startLoop();
      }
    };

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onContextRestored = () => {
      contextLost = false;
      if (initGL()) {
        syncSize();
        startLoop();
      }
    };

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("resize", onResize, { passive: true });
    reducedMotionMq.addEventListener("change", onReduceChange);
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    const redrawOnTheme = () => {
      if (prefersReducedMotion) {
        darkMix = targetDarkMixRef.current;
        renderFrame(0);
      }
    };
    redrawOnThemeRef.current = redrawOnTheme;

    if (prefersReducedMotion) {
      renderFrame(0);
    } else {
      startLoop();
    }

    return () => {
      if (redrawOnThemeRef.current === redrawOnTheme) {
        redrawOnThemeRef.current = null;
      }
      if (rafId !== 0) cancelAnimationFrame(rafId);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", onResize);
      reducedMotionMq.removeEventListener("change", onReduceChange);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      if (vbo) gl.deleteBuffer(vbo);
      if (program) gl.deleteProgram(program);
    };
  }, [quality]);

  const isDark = resolvedTheme !== "light";

  return (
    <div
      aria-hidden="true"
      className="palestine-backdrop fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* Layer 1: Autonomous real-time Palestinian crimson/olive/gold fluid silk with click waves */}
      <canvas
        key={quality === "lite" ? "pal-fluid-2d" : "pal-fluid-webgl"}
        ref={fluidRef}
        className="absolute inset-0 w-full h-full opacity-0 transition-opacity duration-700"
      />

      {/* Layer 2: Subtle stitched Tatreez diamonds, cross-stitch marks & warm gold motes */}
      <canvas
        ref={motesRef}
        className="absolute inset-0 w-full h-full opacity-0 transition-opacity duration-500"
      />

      {/* Layer 3: Warm heritage framing vignette */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? "radial-gradient(ellipse 85% 75% at 50% 50%, transparent 40%, rgba(11, 8, 7, 0.55) 100%)"
            : "radial-gradient(ellipse 85% 75% at 50% 50%, transparent 48%, rgba(218, 204, 182, 0.34) 100%)",
        }}
      />
    </div>
  );
}
