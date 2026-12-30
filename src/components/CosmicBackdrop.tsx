"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useCelestialQuality } from "@/lib/celestialPerformance";
import { isFocusModePath } from "@/lib/focusMode";

/* ── Route Exclusions ──────────────────────────────────────────────────────── */
const EXCLUDED_EXACT_PREFIXES = [
  "/apps/celestia",
  "/apps/stellarium",
  "/projects/palestine",
];

function isBackdropExcluded(pathname: string | null): boolean {
  if (!pathname) return false;
  if (isFocusModePath(pathname)) {
    return true;
  }
  return EXCLUDED_EXACT_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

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

/* ── WebGL Blue-to-Violet Fluid Nebula Shaders (GLSL ES 1.00 Safe) ─────────── */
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
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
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

vec3 sampleNebulaPalette(float t, float ceruleanHint, float lavenderHint, float darkMix) {
  float s = clamp(t, 0.0, 1.0);

  // Dark astronomical blue-to-violet fluorescence
  vec3 d0 = vec3(8.0, 34.0, 118.0) / 255.0;
  vec3 d1 = vec3(44.0, 58.0, 184.0) / 255.0;
  vec3 d2 = vec3(98.0, 38.0, 192.0) / 255.0;
  vec3 d3 = vec3(154.0, 68.0, 224.0) / 255.0;
  vec3 darkCol = s < 0.36
    ? mix(d0, d1, s / 0.36)
    : s < 0.70
      ? mix(d1, d2, (s - 0.36) / 0.34)
      : mix(d2, d3, (s - 0.70) / 0.30);

  vec3 ceruleanDark = vec3(0.0, 204.0, 248.0) / 255.0;
  vec3 lavenderDark = vec3(192.0, 132.0, 252.0) / 255.0;
  darkCol = mix(darkCol, ceruleanDark, clamp(ceruleanHint * 0.85, 0.0, 1.0));
  darkCol = mix(darkCol, lavenderDark, clamp(lavenderHint, 0.0, 1.0));

  // Light watercolor blue-to-violet fluorescence
  vec3 l0 = vec3(32.0, 146.0, 228.0) / 255.0;
  vec3 l1 = vec3(88.0, 104.0, 232.0) / 255.0;
  vec3 l2 = vec3(148.0, 78.0, 234.0) / 255.0;
  vec3 lightCol = s < 0.50
    ? mix(l0, l1, s / 0.50)
    : mix(l1, l2, (s - 0.50) / 0.50);
  vec3 ceruleanLight = vec3(14.0, 174.0, 228.0) / 255.0;
  lightCol = mix(lightCol, ceruleanLight, clamp(ceruleanHint, 0.0, 1.0));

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
      float fade = (1.0 - p) * (1.0 - p) * smoothstep(0.0, 0.05, p);

      vec2 delta = (vUv - rp.xy) * aspectVec;
      float d = length(delta);

      float ringR = p * 0.65;
      float bandW = 0.058 + p * 0.088;
      float packet = exp(-pow((d - ringR) / bandW, 2.0)) * fade;

      if (packet > 0.002) {
        vec2 rDir = d > 0.0001 ? delta / d : vec2(0.0);
        float wave = sin((d - ringR) * (58.0 - p * 18.0)) * packet;
        uvWarp += rDir * wave * 0.052;

        float crest = max(0.0, wave) * 1.05 + packet * 0.40;
        waveGlow += crest;
        waveAgeMix += crest * p;
        waveWeightSum += crest;
      }
    }
  }

  uvWarp = clamp(uvWarp, vec2(-0.24), vec2(0.24));

  // 2. Autonomous Continuous Domain-Warped Fluid Nebula + Scroll Advection
  vec2 pUv = vUv + uvWarp;
  vec2 flow = (pUv - 0.5) * aspectVec + 0.5;
  flow.y += uScrollOffset * 0.14;
  float tSlow = uTime * 0.068;
  float tDrift = uTime * 0.045;

  float rotAng = sin(uTime * 0.05) * 0.06;
  float cs = cos(rotAng);
  float sn = sin(rotAng);
  vec2 flowRot = mat2(cs, -sn, sn, cs) * (flow - 0.5) + 0.5;

  vec2 q = vec2(
    fbm4(flowRot * 2.25 + vec2(1.3 + tSlow * 0.65, 2.7 - tDrift * 0.45)),
    fbm4(flowRot * 2.25 + vec2(7.1 - tDrift * 0.55, 4.9 + tSlow * 0.50))
  );

  vec2 r = vec2(
    fbm4(flowRot * 3.05 + q * 1.55 + vec2(3.2 - tSlow * 0.42, 8.4 + tDrift * 0.62)),
    fbm4(flowRot * 3.05 + q * 1.55 + vec2(6.8 + tDrift * 0.58, 1.9 - tSlow * 0.38))
  );

  float baseNoise = fbm4(flowRot * 2.65 + r * 1.32 + vec2(tDrift * 0.25, -tDrift * 0.2));

  float ridgeRaw = fbm4(flowRot * 4.25 + r * 1.48 + vec2(11.2 + tSlow * 0.55, 5.6 - tSlow * 0.32));
  float ridge = 1.0 - abs(ridgeRaw * 2.0 - 1.0);
  float filament = ridge * ridge * ridge;

  float wispRaw = fbm4(flow * 3.6 + q * 1.35 + vec2(2.1 - tSlow * 0.72, 4.7 + tDrift * 0.68));
  float wispRidge = 1.0 - abs(wispRaw * 2.0 - 1.0);
  float wisp = wispRidge * wispRidge * wispRidge * wispRidge;

  float dustNoise = fbm4(flowRot * 5.0 - q.yx * 0.95 + vec2(14.3 + tDrift * 0.3, 9.1));
  float dust = smoothstep(0.47, 0.74, dustNoise);
  float dustAttenuation = mix(1.0, 1.0 - dust * 0.60, uDarkMix);

  float diagDist = abs((vUv.x - 0.14) * -0.68 + (vUv.y - 0.18) * 0.78) / 1.05;
  float diagBand = exp(-diagDist * diagDist * 4.4);
  float ulLobe = exp(-(pow(vUv.x - 0.14, 2.0) * 5.2 + pow(vUv.y - 0.82, 2.0) * 6.8)) * 0.76;
  float urLobe = exp(-(pow(vUv.x - 0.84, 2.0) * 4.6 + pow(vUv.y - 0.84, 2.0) * 6.4)) * 0.84;
  float llLobe = exp(-(pow(vUv.x - 0.16, 2.0) * 4.8 + pow(vUv.y - 0.16, 2.0) * 6.4)) * 0.78;
  float lrLobe = exp(-(pow(vUv.x - 0.82, 2.0) * 4.4 + pow(vUv.y - 0.20, 2.0) * 6.2)) * 0.86;
  float envelope = min(1.15, diagBand * 0.72 + ulLobe + urLobe + llLobe + lrLobe + 0.14);

  // Reading-zone calmness in dead center so typography & cards stay crisp
  float centerDistSq = dot(vUv - 0.5, vUv - 0.5);
  float centerCalm = 0.36 + 0.64 * smoothstep(0.015, 0.24, centerDistSq);

  float cloudBody = smoothstep(0.30, 0.74, baseNoise);
  float ridgeBoost = 1.0 + clamp(uScrollVel, 0.0, 1.0) * 0.42;
  float baseDensity = (cloudBody * 0.74 + filament * 0.48 * ridgeBoost + wisp * 0.30 * ridgeBoost) * envelope * centerCalm * dustAttenuation;

  float hueCoord = vUv.x * 0.54 + vUv.y * 0.26 + (r.x - 0.5) * 0.46 + sin(uTime * 0.08) * 0.04;
  float ceruleanPocket =
    exp(-(pow(vUv.x - 0.20, 2.0) * 4.6 + pow(vUv.y - 0.74, 2.0) * 5.4)) * 0.52 +
    exp(-(pow(vUv.x - 0.76, 2.0) * 5.4 + pow(vUv.y - 0.78, 2.0) * 6.0)) * 0.46;
  float ceruleanHint = min(0.58, ceruleanPocket * (0.38 + filament * 0.65) + waveGlow * 0.18);
  float lavenderHint = min(0.54, max(0.0, (filament - 0.35) * 0.95 + wisp * 0.42));

  vec3 col = sampleNebulaPalette(hueCoord, ceruleanHint, lavenderHint, uDarkMix);

  // Luminous blue-to-violet wave crest tint on click
  float waveClamped = clamp(waveGlow, 0.0, 1.4);
  float ageRatio = waveWeightSum > 0.001 ? clamp(waveAgeMix / waveWeightSum, 0.0, 1.0) : 0.0;
  vec3 waveCol = mix(vec3(0.0, 0.90, 1.0), vec3(0.76, 0.46, 1.0), ageRatio);
  float waveCrest = waveClamped * (0.60 + filament * 0.80 + wisp * 0.58);

  col = mix(col, waveCol, clamp(waveCrest * 0.65, 0.0, 0.85));

  float baseAlphaScale = mix(0.13, 0.19, uDarkMix);
  float waveAlphaBoost = waveCrest * mix(0.095, 0.145, uDarkMix);
  float maxAlpha = mix(0.24, 0.31, uDarkMix);
  float alpha = clamp(baseDensity * baseAlphaScale + waveAlphaBoost, 0.0, maxAlpha);

  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/* ── Static Calm Starfield Painter ─────────────────────────────────────────── */
const DARK_STAR_TINTS = [
  "#e2e8f0",
  "#e2e8f0",
  "#cbd5e1",
  "#bae6fd",
  "#93c5fd",
  "#c7d2fe",
  "#d8b4fe",
];

const LIGHT_STAR_TINTS = ["#4f46e5", "#6366f1", "#7c3aed", "#0284c7"];

function paintStaticStarfield(canvas: HTMLCanvasElement, isDark: boolean): void {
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

  const rand = mulberry32(isDark ? 918273 : 372819);
  const starCount = isDark ? 120 : 38;
  const tints = isDark ? DARK_STAR_TINTS : LIGHT_STAR_TINTS;

  for (let i = 0; i < starCount; i++) {
    let u = rand();
    let v = rand();
    if (isDark && i % 4 === 0) {
      const t = rand();
      const spread = (rand() - 0.5) * 0.42;
      u = Math.max(0.02, Math.min(0.98, lerp(0.08, 0.92, t) + spread));
      v = Math.max(0.02, Math.min(0.98, lerp(0.88, 0.12, t) + spread));
    }

    const x = u * width;
    const y = v * height;
    const tier = rand();
    const color = tints[Math.floor(rand() * tints.length)];

    if (!isDark) {
      const r = 0.45 + rand() * 0.7;
      ctx.globalAlpha = 0.05 + rand() * 0.07;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    if (tier < 0.78) {
      const r = 0.4 + rand() * 0.5;
      ctx.globalAlpha = 0.14 + rand() * 0.28;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (tier < 0.955) {
      const r = 0.85 + rand() * 0.4;
      const haloR = r * 3.4;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, haloR);
      grad.addColorStop(0, color);
      grad.addColorStop(0.35, `${color}3a`);
      grad.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.32 + rand() * 0.14;
      ctx.fillStyle = grad;
      ctx.fillRect(x - haloR, y - haloR, haloR * 2, haloR * 2);

      ctx.globalAlpha = 0.36 + rand() * 0.12;
      ctx.fillStyle = "#f1f5f9";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const r = 1.2 + rand() * 0.45;
      const haloR = r * 4.8;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, haloR);
      grad.addColorStop(0, "#f8fafc");
      grad.addColorStop(0.3, `${color}55`);
      grad.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.44;
      ctx.fillStyle = grad;
      ctx.fillRect(x - haloR, y - haloR, haloR * 2, haloR * 2);

      const arm = r * 4.2;
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - arm, y);
      ctx.quadraticCurveTo(x, y - 0.55, x + arm, y);
      ctx.quadraticCurveTo(x, y + 0.55, x - arm, y);
      ctx.moveTo(x, y - arm);
      ctx.quadraticCurveTo(x + 0.55, y, x, y + arm);
      ctx.quadraticCurveTo(x - 0.55, y, x, y - arm);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
}

function paintFallbackNebula2D(canvas: HTMLCanvasElement, isDark: boolean): void {
  const W = 384;
  const H = 216;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, W, H);

  const lobes = isDark
    ? [
        { x: 0.18, y: 0.22, r: 0.45, color: "rgba(56, 189, 248, 0.12)" },
        { x: 0.82, y: 0.24, r: 0.48, color: "rgba(99, 102, 241, 0.12)" },
        { x: 0.78, y: 0.80, r: 0.5, color: "rgba(147, 51, 234, 0.12)" },
      ]
    : [
        { x: 0.18, y: 0.22, r: 0.45, color: "rgba(56, 189, 248, 0.08)" },
        { x: 0.82, y: 0.24, r: 0.48, color: "rgba(99, 102, 241, 0.07)" },
        { x: 0.78, y: 0.80, r: 0.5, color: "rgba(168, 85, 247, 0.07)" },
      ];

  for (const lobe of lobes) {
    const rad = lobe.r * W;
    const gx = lobe.x * W;
    const gy = lobe.y * H;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, rad);
    g.addColorStop(0, lobe.color);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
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
  source: string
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

/* ── Global Autonomous + Click-Wave Cosmic Fluid Backdrop ──────────────────── */
export function CosmicBackdrop() {
  const pathname = usePathname();
  const { resolvedTheme } = useTheme();
  const { quality } = useCelestialQuality();
  const fluidRef = useRef<HTMLCanvasElement>(null);
  const starsRef = useRef<HTMLCanvasElement>(null);
  const targetDarkMixRef = useRef(resolvedTheme !== "light" ? 1 : 0);
  const qualityRef = useRef(quality);
  const redrawOnThemeRef = useRef<(() => void) | null>(null);

  const isExcluded = isBackdropExcluded(pathname);

  useEffect(() => {
    targetDarkMixRef.current = resolvedTheme !== "light" ? 1 : 0;
    redrawOnThemeRef.current?.();
  }, [resolvedTheme]);

  useEffect(() => {
    qualityRef.current = quality;
  }, [quality]);

  /* ── Full-DPR Static Starfield ── */
  useEffect(() => {
    if (isExcluded) return;
    const starsCanvas = starsRef.current;
    if (!starsCanvas) return;

    const isDark = resolvedTheme !== "light";
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;

    paintStaticStarfield(starsCanvas, isDark);
    starsCanvas.style.opacity = "1";

    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!cancelled && starsRef.current) {
          paintStaticStarfield(starsRef.current, isDark);
        }
      }, 200);
    };
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      cancelled = true;
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
    };
  }, [isExcluded, resolvedTheme]);

  /* ── Autonomous Real-Time WebGL Fluid Nebula + Click Wave Ripples ── */
  useEffect(() => {
    if (isExcluded) return;
    const canvas = fluidRef.current;
    if (!canvas) return;

    if (quality === "lite") {
      const paintLite = () => {
        paintFallbackNebula2D(canvas, targetDarkMixRef.current > 0.5);
      };
      redrawOnThemeRef.current = paintLite;
      paintLite();
      canvas.style.opacity = "1";
      return () => {
        if (redrawOnThemeRef.current === paintLite) {
          redrawOnThemeRef.current = null;
        }
      };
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
      const paintFallback = () => {
        paintFallbackNebula2D(canvas, targetDarkMixRef.current > 0.5);
      };
      redrawOnThemeRef.current = paintFallback;
      paintFallback();
      canvas.style.opacity = "1";
      return () => {
        if (redrawOnThemeRef.current === paintFallback) {
          redrawOnThemeRef.current = null;
        }
      };
    }

    const reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let prefersReducedMotion = reducedMotionMq.matches;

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
        gl.STATIC_DRAW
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
      const paintFallback = () => {
        paintFallbackNebula2D(canvas, targetDarkMixRef.current > 0.5);
      };
      redrawOnThemeRef.current = paintFallback;
      paintFallback();
      canvas.style.opacity = "1";
      return () => {
        if (redrawOnThemeRef.current === paintFallback) {
          redrawOnThemeRef.current = null;
        }
      };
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

    // Zero-GC pre-allocated ripple ring buffer
    const ripples: WaveRipple[] = Array.from({ length: MAX_RIPPLES }, () => ({
      x: 0.5,
      y: 0.5,
      age: 0,
      maxLife: 0,
    }));
    let rippleCursor = 0;
    const rippleArr = new Float32Array(MAX_RIPPLES * 4);

    const pushRipple = (x: number, y: number, maxLife = 2.2) => {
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
        ? (qualityRef.current === "balanced" ? 42 : 33)
        : (qualityRef.current === "balanced" ? 28 : 0);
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
      pushRipple(uvX, uvY, 2.2);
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
  }, [isExcluded, quality]);

  if (isExcluded) return null;

  return (
    <div
      aria-hidden="true"
      className="cosmic-backdrop fixed inset-0 -z-20 pointer-events-none overflow-hidden select-none"
    >
      {/* Layer 1: Calm base gradient */}
      <div className="cosmic-backdrop-base absolute inset-0" />

      {/* Layer 2: Autonomous real-time WebGL blue-to-violet fluid nebula with click waves */}
      <canvas
        key={quality === "lite" ? "fluid-2d" : "fluid-webgl"}
        ref={fluidRef}
        className="cosmic-fluid-canvas absolute inset-0 w-full h-full opacity-0 transition-opacity duration-700"
      />

      {/* Layer 3: Pin-sharp static starfield */}
      <canvas
        ref={starsRef}
        className="absolute inset-0 w-full h-full opacity-0 transition-opacity duration-500"
      />

      {/* Layer 4: Restful edge framing vignette */}
      <div className="cosmic-backdrop-vignette absolute inset-0" />
    </div>
  );
}
