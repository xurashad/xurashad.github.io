/**
 * Extended CapCut-Style Video Creation Studio Types, Curves, Presets & Math Helpers.
 */

export type TransitionCategory = "Basic" | "Camera" | "MG" | "Mask";

export type TransitionKind =
  | "none"
  | "fade"
  | "fade-white"
  | "cross-dissolve"
  | "zoom"
  | "zoom-out"
  | "whip-pan"
  | "spin"
  | "shake-cut"
  | "slide-left"
  | "slide-up"
  | "glitch"
  | "split-doors"
  | "wipe-left"
  | "circle"
  | "diamond"
  | "heart-mask";

export const TRANSITION_GROUPS: Array<{
  category: TransitionCategory;
  items: Array<{ id: TransitionKind; label: string }>;
}> = [
  {
    category: "Basic",
    items: [
      { id: "none", label: "Hard Cut" },
      { id: "cross-dissolve", label: "Cross-Dissolve" },
      { id: "fade", label: "Fade to Black" },
      { id: "fade-white", label: "Flash White" },
    ],
  },
  {
    category: "Camera",
    items: [
      { id: "zoom", label: "Zoom In Burst" },
      { id: "zoom-out", label: "Pull Out" },
      { id: "whip-pan", label: "Whip Pan Blur" },
      { id: "spin", label: "Spin Turn" },
      { id: "shake-cut", label: "Camera Shake" },
    ],
  },
  {
    category: "MG",
    items: [
      { id: "slide-left", label: "Slide Left" },
      { id: "slide-up", label: "Slide Up" },
      { id: "split-doors", label: "Split Doors" },
      { id: "glitch", label: "RGB Glitch Cut" },
    ],
  },
  {
    category: "Mask",
    items: [
      { id: "wipe-left", label: "Linear Wipe" },
      { id: "circle", label: "Iris Circle" },
      { id: "diamond", label: "Diamond Reveal" },
      { id: "heart-mask", label: "Heart Reveal" },
    ],
  },
];

export type KenBurnsMode =
  | "none"
  | "zoom-in"
  | "zoom-out"
  | "pan-left"
  | "pan-right";

export interface SpeedRampPoint {
  t: number; // normalized source time 0..1
  speed: number; // 0.25..4
}

export const SPEED_RAMP_PRESETS: Array<{
  id: string;
  label: string;
  points: SpeedRampPoint[] | null;
}> = [
  { id: "constant", label: "Constant", points: null },
  {
    id: "montage",
    label: "Montage",
    points: [
      { t: 0, speed: 0.65 },
      { t: 0.25, speed: 2.2 },
      { t: 0.5, speed: 0.45 },
      { t: 0.75, speed: 2.1 },
      { t: 1, speed: 0.7 },
    ],
  },
  {
    id: "hero",
    label: "Hero Moment",
    points: [
      { t: 0, speed: 1.8 },
      { t: 0.3, speed: 1.6 },
      { t: 0.48, speed: 0.35 },
      { t: 0.68, speed: 0.4 },
      { t: 1, speed: 1.9 },
    ],
  },
  {
    id: "bullet",
    label: "Bullet Time",
    points: [
      { t: 0, speed: 2.6 },
      { t: 0.25, speed: 0.45 },
      { t: 0.55, speed: 0.35 },
      { t: 0.8, speed: 0.5 },
      { t: 1, speed: 2.4 },
    ],
  },
  {
    id: "jump-cut",
    label: "Jump Cut Beat",
    points: [
      { t: 0, speed: 1.1 },
      { t: 0.33, speed: 2.8 },
      { t: 0.5, speed: 0.65 },
      { t: 0.78, speed: 2.6 },
      { t: 1, speed: 0.9 },
    ],
  },
  {
    id: "flash-in",
    label: "Flash In",
    points: [
      { t: 0, speed: 3.2 },
      { t: 0.22, speed: 1.6 },
      { t: 0.45, speed: 0.85 },
      { t: 0.75, speed: 1 },
      { t: 1, speed: 1 },
    ],
  },
  {
    id: "flash-out",
    label: "Flash Out",
    points: [
      { t: 0, speed: 1 },
      { t: 0.35, speed: 1 },
      { t: 0.65, speed: 0.8 },
      { t: 0.85, speed: 1.9 },
      { t: 1, speed: 3.2 },
    ],
  },
];

export function evaluateSpeedCurve(
  curve: SpeedRampPoint[] | undefined,
  fallbackSpeed: number,
  normSourceT: number
): number {
  const safeBase = Math.max(0.25, Math.min(4, fallbackSpeed || 1));
  if (!curve || curve.length < 2) return safeBase;
  const sorted = [...curve].sort((a, b) => a.t - b.t);
  const t = Math.max(0, Math.min(1, normSourceT));
  if (t <= sorted[0].t) return Math.max(0.25, Math.min(4, sorted[0].speed));
  if (t >= sorted[sorted.length - 1].t) {
    return Math.max(0.25, Math.min(4, sorted[sorted.length - 1].speed));
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = Math.max(1e-4, b.t - a.t);
      const frac = (t - a.t) / span;
      // smoothstep easing between ramp knots
      const ease = frac * frac * (3 - 2 * frac);
      return Math.max(0.25, Math.min(4, a.speed + (b.speed - a.speed) * ease));
    }
  }
  return safeBase;
}

export interface SpeedRampTiming {
  effectiveDuration: number;
  sourceOffsetForElapsed: (elapsedSec: number) => number;
  speedAtElapsed: (elapsedSec: number) => number;
}

/**
 * Integrates source-time -> wall-time across 32 slices so timeline layout,
 * live preview playback, and final export agree identically.
 */
export function computeSpeedRampTiming(
  rawDur: number,
  fallbackSpeed: number,
  curve?: SpeedRampPoint[]
): SpeedRampTiming {
  const safeRaw = Math.max(0.1, rawDur);
  const safeSpeed = Math.max(0.25, Math.min(4, fallbackSpeed || 1));

  if (!curve || curve.length < 2) {
    const eff = Math.max(0.2, safeRaw / safeSpeed);
    return {
      effectiveDuration: eff,
      sourceOffsetForElapsed: (el) =>
        Math.max(0, Math.min(safeRaw, el * safeSpeed)),
      speedAtElapsed: () => safeSpeed,
    };
  }

  const slices = 32;
  const dSource = safeRaw / slices;
  const cumWall = new Float64Array(slices + 1);
  const sliceSpeed = new Float64Array(slices);
  for (let i = 0; i < slices; i++) {
    const midNorm = (i + 0.5) / slices;
    const sp = evaluateSpeedCurve(curve, safeSpeed, midNorm);
    sliceSpeed[i] = sp;
    cumWall[i + 1] = cumWall[i] + dSource / sp;
  }

  const effectiveDuration = Math.max(0.2, cumWall[slices]);

  const findSlice = (elapsedSec: number) => {
    const el = Math.max(0, Math.min(effectiveDuration, elapsedSec));
    for (let i = 0; i < slices; i++) {
      if (el <= cumWall[i + 1] || i === slices - 1) {
        const dt = Math.max(1e-5, cumWall[i + 1] - cumWall[i]);
        const frac = Math.max(0, Math.min(1, (el - cumWall[i]) / dt));
        return { i, frac };
      }
    }
    return { i: slices - 1, frac: 1 };
  };

  return {
    effectiveDuration,
    sourceOffsetForElapsed: (elapsedSec: number) => {
      const { i, frac } = findSlice(elapsedSec);
      return Math.max(0, Math.min(safeRaw, (i + frac) * dSource));
    },
    speedAtElapsed: (elapsedSec: number) => {
      const { i } = findSlice(elapsedSec);
      return sliceSpeed[i];
    },
  };
}

export interface CapCutKeyframe {
  id: string;
  timeNorm: number; // 0..1 within clip
  x: number; // -0.5..0.5 offset fraction
  y: number; // -0.5..0.5 offset fraction
  scale: number; // 0.3..3
  rotate: number; // -180..180 deg
  opacity: number; // 0..1
  easing: "linear" | "ease-in-out" | "bounce";
}

function applyKfEasing(t: number, mode: CapCutKeyframe["easing"]): number {
  const c = Math.max(0, Math.min(1, t));
  if (mode === "ease-in-out") return c * c * (3 - 2 * c);
  if (mode === "bounce") {
    return Math.sin(c * Math.PI * 0.5) + Math.sin(c * Math.PI * 2) * 0.08 * (1 - c);
  }
  return c;
}

export function interpolateKeyframes(
  kfs: CapCutKeyframe[] | undefined,
  normProgress: number
): { x: number; y: number; scale: number; rotate: number; opacity: number } {
  if (!kfs || kfs.length === 0) {
    return { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 };
  }
  const sorted = [...kfs].sort((a, b) => a.timeNorm - b.timeNorm);
  const t = Math.max(0, Math.min(1, normProgress));
  if (t <= sorted[0].timeNorm) {
    const k = sorted[0];
    return { x: k.x, y: k.y, scale: k.scale, rotate: k.rotate, opacity: k.opacity };
  }
  const last = sorted[sorted.length - 1];
  if (t >= last.timeNorm) {
    return {
      x: last.x,
      y: last.y,
      scale: last.scale,
      rotate: last.rotate,
      opacity: last.opacity,
    };
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (t >= a.timeNorm && t <= b.timeNorm) {
      const rawFrac = (t - a.timeNorm) / Math.max(1e-4, b.timeNorm - a.timeNorm);
      const u = applyKfEasing(rawFrac, b.easing);
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        scale: a.scale + (b.scale - a.scale) * u,
        rotate: a.rotate + (b.rotate - a.rotate) * u,
        opacity: a.opacity + (b.opacity - a.opacity) * u,
      };
    }
  }
  return { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 };
}

export type CapCutMaskShape =
  | "none"
  | "circle"
  | "rectangle"
  | "rounded-rect"
  | "heart"
  | "star"
  | "split-horizontal"
  | "split-vertical"
  | "filmstrip";

export interface CapCutMaskConfig {
  shape: CapCutMaskShape;
  scale: number; // 0.2..1.4
  x: number; // 0..1 center
  y: number; // 0..1 center
  feather: number; // 0..24 px
  invert: boolean;
}

export function createDefaultMask(): CapCutMaskConfig {
  return {
    shape: "none",
    scale: 0.78,
    x: 0.5,
    y: 0.5,
    feather: 0,
    invert: false,
  };
}

export interface CapCutBgRemovalConfig {
  enabled: boolean;
  mode: "smart-cutout" | "chroma-key";
  keyColor: string;
  similarity: number; // 15..180
  smoothness: number; // 0..80
  spill: number; // 0..1
  replacement: "transparent" | "blur" | "color" | "gradient";
  bgColorA: string;
  bgColorB: string;
  bgBlur: number; // 4..36
}

export function createDefaultBgRemoval(): CapCutBgRemovalConfig {
  return {
    enabled: false,
    mode: "smart-cutout",
    keyColor: "#00b140",
    similarity: 72,
    smoothness: 24,
    spill: 0.65,
    replacement: "blur",
    bgColorA: "#090d24",
    bgColorB: "#1e1b4b",
    bgBlur: 20,
  };
}

export interface CapCutEraseRegion {
  id: string;
  x: number; // 0..1 center
  y: number; // 0..1 center
  w: number; // 0.04..0.7
  h: number; // 0.04..0.7
  mode: "inpaint" | "blur" | "pixelate";
}

export interface CapCutRetouchConfig {
  smoothSkin: number; // 0..1
  brightenFace: number; // 0..1
  warmGlow: number; // 0..1
  clarity: number; // 0..1
}

export function createDefaultRetouch(): CapCutRetouchConfig {
  return {
    smoothSkin: 0,
    brightenFace: 0,
    warmGlow: 0,
    clarity: 0,
  };
}

export interface CapCutColorWheels {
  lift: [number, number, number]; // Shadows R,G,B -0.35..0.35
  gamma: [number, number, number]; // Midtones R,G,B -0.35..0.35
  gain: [number, number, number]; // Highlights R,G,B -0.35..0.35
}

export function createDefaultColorWheels(): CapCutColorWheels {
  return {
    lift: [0, 0, 0],
    gamma: [0, 0, 0],
    gain: [0, 0, 0],
  };
}

export interface CapCutToneCurve {
  blacks: number; // -50..50
  shadows: number;
  midtones: number;
  highlights: number;
  whites: number;
}

export function createDefaultToneCurve(): CapCutToneCurve {
  return {
    blacks: 0,
    shadows: 0,
    midtones: 0,
    highlights: 0,
    whites: 0,
  };
}

export function hasNonZeroWheelsOrCurve(
  wheels?: CapCutColorWheels,
  curve?: CapCutToneCurve
): boolean {
  const hasWheels =
    Boolean(wheels) &&
    [...wheels!.lift, ...wheels!.gamma, ...wheels!.gain].some(
      (v) => Math.abs(v) > 0.008
    );
  const hasCurve =
    Boolean(curve) &&
    (Math.abs(curve!.blacks) > 0.5 ||
      Math.abs(curve!.shadows) > 0.5 ||
      Math.abs(curve!.midtones) > 0.5 ||
      Math.abs(curve!.highlights) > 0.5 ||
      Math.abs(curve!.whites) > 0.5);
  return hasWheels || hasCurve;
}

export function buildRgbGradeLuts(
  wheels?: CapCutColorWheels,
  curve?: CapCutToneCurve
): { r: Uint8ClampedArray; g: Uint8ClampedArray; b: Uint8ClampedArray } | null {
  if (!hasNonZeroWheelsOrCurve(wheels, curve)) return null;

  const w = wheels ?? createDefaultColorWheels();
  const c = curve ?? createDefaultToneCurve();

  const anchors: Array<[number, number]> = [
    [0, Math.max(0, Math.min(255, c.blacks * 1.4))],
    [0.25, Math.max(0, Math.min(255, 64 + c.shadows * 1.1))],
    [0.5, Math.max(0, Math.min(255, 128 + c.midtones * 1.1))],
    [0.75, Math.max(0, Math.min(255, 192 + c.highlights * 1.1))],
    [1, Math.max(0, Math.min(255, 255 + c.whites * 1.4))],
  ];

  const evalCurve = (u: number): number => {
    for (let i = 0; i < anchors.length - 1; i++) {
      const [x0, y0] = anchors[i];
      const [x1, y1] = anchors[i + 1];
      if (u >= x0 && u <= x1) {
        const f = (u - x0) / Math.max(1e-4, x1 - x0);
        const s = f * f * (3 - 2 * f);
        return (y0 + (y1 - y0) * s) / 255;
      }
    }
    return u;
  };

  const rLut = new Uint8ClampedArray(256);
  const gLut = new Uint8ClampedArray(256);
  const bLut = new Uint8ClampedArray(256);

  for (let i = 0; i < 256; i++) {
    const base = evalCurve(i / 255);
    const liftW = (1 - base) * (1 - base);
    const gammaW = 4 * base * (1 - base);
    const gainW = base * base;

    const rr = base + w.lift[0] * liftW + w.gamma[0] * gammaW + w.gain[0] * gainW;
    const gg = base + w.lift[1] * liftW + w.gamma[1] * gammaW + w.gain[1] * gainW;
    const bb = base + w.lift[2] * liftW + w.gamma[2] * gammaW + w.gain[2] * gainW;

    rLut[i] = Math.max(0, Math.min(255, Math.round(rr * 255)));
    gLut[i] = Math.max(0, Math.min(255, Math.round(gg * 255)));
    bLut[i] = Math.max(0, Math.min(255, Math.round(bb * 255)));
  }

  return { r: rLut, g: gLut, b: bLut };
}

export type CapCutLutId =
  | "none"
  | "teal-orange"
  | "kodak-portra"
  | "fuji-velvia"
  | "noir-silver"
  | "cyber-neon"
  | "warm-sunset"
  | "custom";

export type CapCutVisualEffectKind =
  | "none"
  | "neon-edge"
  | "motion-trail"
  | "sparkle-aura"
  | "light-leak"
  | "bokeh"
  | "camera-shake"
  | "kaleidoscope"
  | "beat-pulse"
  | "crt";

export const VISUAL_EFFECT_CATALOG: Array<{
  id: CapCutVisualEffectKind;
  label: string;
  group: "Body & Tracking" | "Light & Atmosphere" | "Retro & Stylize";
}> = [
  { id: "none", label: "None", group: "Body & Tracking" },
  { id: "neon-edge", label: "Neon Subject Edge", group: "Body & Tracking" },
  { id: "sparkle-aura", label: "Sparkle Aura Tracker", group: "Body & Tracking" },
  { id: "motion-trail", label: "Ghost Motion Trail", group: "Body & Tracking" },
  { id: "light-leak", label: "Prism Light Leaks", group: "Light & Atmosphere" },
  { id: "bokeh", label: "Floating Bokeh Orbs", group: "Light & Atmosphere" },
  { id: "beat-pulse", label: "Audio Beat Pulse", group: "Light & Atmosphere" },
  { id: "camera-shake", label: "Handheld Shake", group: "Retro & Stylize" },
  { id: "kaleidoscope", label: "Mirror Kaleidoscope", group: "Retro & Stylize" },
  { id: "crt", label: "CRT Phosphor Tube", group: "Retro & Stylize" },
];

export type CapCutVoiceFilter =
  | "none"
  | "podcast"
  | "chipmunk"
  | "deep"
  | "robot"
  | "radio"
  | "lofi"
  | "reverb"
  | "echo"
  | "8d-audio";

export interface BeatAnalysisResult {
  bpm: number;
  beatsSec: number[];
}

export type CaptionFontFamily =
  | "sans"
  | "serif"
  | "mono"
  | "impact"
  | "handwritten";

export type CaptionStylePreset =
  | "clean"
  | "tiktok-box"
  | "netflix"
  | "neon-glow"
  | "lower-third"
  | "cinematic"
  | "comic"
  | "glass";

export type TitleAnimationKind =
  | "none"
  | "fade"
  | "slide-up"
  | "typewriter"
  | "pop"
  | "lower-third"
  | "karaoke"
  | "bounce"
  | "glitch-text"
  | "zoom-in";

export interface TextTemplatePreset {
  id: string;
  label: string;
  fontFamily: CaptionFontFamily;
  stylePreset: CaptionStylePreset;
  animation: TitleAnimationKind;
  color: string;
  bgColor?: string;
  fontSize: number;
  uppercase?: boolean;
}

export const TEXT_TEMPLATES: TextTemplatePreset[] = [
  {
    id: "tiktok-karaoke",
    label: "TikTok Highlight",
    fontFamily: "impact",
    stylePreset: "tiktok-box",
    animation: "karaoke",
    color: "#ffffff",
    bgColor: "#00c3f5",
    fontSize: 46,
    uppercase: true,
  },
  {
    id: "netflix-sub",
    label: "Cinema Sub",
    fontFamily: "sans",
    stylePreset: "netflix",
    animation: "fade",
    color: "#fde047",
    bgColor: "rgba(0,0,0,0.68)",
    fontSize: 36,
  },
  {
    id: "neon-cyber",
    label: "Neon Cyber",
    fontFamily: "mono",
    stylePreset: "neon-glow",
    animation: "glitch-text",
    color: "#22d3ee",
    fontSize: 48,
    uppercase: true,
  },
  {
    id: "lower-third",
    label: "Lower Third",
    fontFamily: "sans",
    stylePreset: "lower-third",
    animation: "lower-third",
    color: "#ffffff",
    bgColor: "#0284c7",
    fontSize: 34,
  },
  {
    id: "cinematic-serif",
    label: "Editorial Title",
    fontFamily: "serif",
    stylePreset: "cinematic",
    animation: "zoom-in",
    color: "#f8fafc",
    fontSize: 54,
  },
  {
    id: "comic-pop",
    label: "Comic Burst",
    fontFamily: "impact",
    stylePreset: "comic",
    animation: "bounce",
    color: "#fde047",
    bgColor: "#ef4444",
    fontSize: 48,
    uppercase: true,
  },
  {
    id: "glass-pill",
    label: "Frosted Card",
    fontFamily: "sans",
    stylePreset: "glass",
    animation: "slide-up",
    color: "#ffffff",
    bgColor: "rgba(255,255,255,0.18)",
    fontSize: 38,
  },
  {
    id: "handwritten",
    label: "Vlog Script",
    fontFamily: "handwritten",
    stylePreset: "clean",
    animation: "pop",
    color: "#fcd34d",
    fontSize: 46,
  },
];
