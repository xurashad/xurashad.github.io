/**
 * Client-Side Video Compositing, 3D LUT, Stabilization, Chroma Key,
 * Transitions, Timeline & 20-Effect Canvas + WebAudio + MediaRecorder Engine.
 */

import { parseTimecode, formatSrtTime, pickSupportedVideoMime } from "./mediaUtils";
import { changeAudioPitch, changeAudioSpeed } from "./audioEngine";
import {
  buildRgbGradeLuts,
  computeSpeedRampTiming,
  hasNonZeroWheelsOrCurve,
  interpolateKeyframes,
  type CapCutBgRemovalConfig,
  type CapCutColorWheels,
  type CapCutEraseRegion,
  type CapCutKeyframe,
  type CapCutLutId,
  type CapCutMaskConfig,
  type CapCutMaskShape,
  type CapCutRetouchConfig,
  type CapCutToneCurve,
  type CapCutVisualEffectKind,
  type CapCutVoiceFilter,
  type CaptionFontFamily,
  type CaptionStylePreset,
  type KenBurnsMode,
  type SpeedRampPoint,
  type TitleAnimationKind,
  type TransitionKind,
} from "./capcutTypes";
import {
  animateTitleTransform,
  applyBgRemovalPixels,
  applyEraseRegions,
  applyMaskPathClip,
  applyRetouchGlow,
  applyVisualPostEffect,
  createCapCutFrameState,
  drawBgReplacementLayer,
  hexToRgb,
  renderTransitionFrame,
  resolveFontFamilyCss,
  traceMaskShape,
  updateMotionTracker,
  type CapCutFrameState,
} from "./capcutRenderer";

export * from "./capcutTypes";
export { createCapCutFrameState, type CapCutFrameState } from "./capcutRenderer";

export interface VideoMetadata {
  duration: number;
  width: number;
  height: number;
}

/**
 * Safely seeks an HTMLVideoElement even when targetSec matches currentTime (e.g. 0),
 * preventing infinite waits on `seeked`.
 */
export async function seekVideoSafely(
  video: HTMLVideoElement,
  targetSec: number
): Promise<void> {
  if (video.readyState < 2) {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 1500);
      const done = () => {
        window.clearTimeout(timer);
        video.removeEventListener("loadeddata", done);
        video.removeEventListener("canplay", done);
        resolve();
      };
      video.addEventListener("loadeddata", done, { once: true });
      video.addEventListener("canplay", done, { once: true });
    });
  }
  const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
  const clamped = Math.max(0, Math.min(dur - 0.01, targetSec));
  if (Math.abs(video.currentTime - clamped) < 0.015) return;

  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(() => {
      video.removeEventListener("seeked", onSeeked);
      resolve();
    }, 1800);
    const onSeeked = () => {
      window.clearTimeout(timer);
      video.removeEventListener("seeked", onSeeked);
      resolve();
    };
    video.addEventListener("seeked", onSeeked);
    video.currentTime = clamped;
  });
}

/**
 * Attaches `onstop` BEFORE calling `stop()` so the final MediaRecorder chunk is never lost.
 */
export function finalizeRecorder(
  recorder: MediaRecorder,
  chunks: Blob[],
  mimeType: string
): Promise<Blob> {
  return new Promise<Blob>((resolve) => {
    if (recorder.state === "inactive") {
      resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
      return;
    }
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
    };
    try {
      recorder.requestData();
    } catch {
      // ignore if unsupported in this state
    }
    recorder.stop();
  });
}

/**
 * Mounts an offscreen 1x1 container in document.body so Chromium never throttles
 * video decoding or silences WebAudio MediaElementAudioSourceNode.
 */
export function mountOffscreenStage(): {
  append: (el: HTMLElement) => void;
  cleanup: () => void;
} {
  const container = document.createElement("div");
  container.style.cssText =
    "position:fixed;left:-9999px;top:-9999px;width:2px;height:2px;opacity:0.001;pointer-events:none;overflow:hidden;";
  document.body.appendChild(container);
  return {
    append: (el: HTMLElement) => container.appendChild(el),
    cleanup: () => {
      container.remove();
    },
  };
}

/**
 * Keeps the MediaStreamAudioDestinationNode clock continuously alive across silent
 * images, transitions, or video clips without audio tracks.
 */
export function attachAudioKeepalive(
  audioCtx: AudioContext,
  dest: MediaStreamAudioDestinationNode
): () => void {
  const osc = audioCtx.createConstantSource();
  osc.offset.value = 0.00001;
  const g = audioCtx.createGain();
  g.gain.value = 0.00001;
  osc.connect(g).connect(dest);
  osc.start();
  return () => {
    try {
      osc.stop();
    } catch {
      // ignore
    }
    osc.disconnect();
    g.disconnect();
  };
}

export async function probeVideoFile(file: File | Blob): Promise<VideoMetadata> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "metadata";
  video.playsInline = true;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not read video metadata."));
      video.src = url;
    });
    return {
      duration: Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 3,
      width: video.videoWidth || 640,
      height: video.videoHeight || 360,
    };
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

export async function extractVideoThumbnails(
  file: File | Blob,
  timestampsSec: number[],
  maxWidth = 320,
  onProgress?: (pct: number) => void
): Promise<Array<{ timeSec: number; dataUrl: string; blob: Blob }>> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not load video for frame extraction."));
    });
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 360;
    const w = Math.min(vw, maxWidth);
    const h = Math.max(1, Math.round((vh / vw) * w));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;

    const results: Array<{ timeSec: number; dataUrl: string; blob: Blob }> = [];
    for (let i = 0; i < timestampsSec.length; i++) {
      const t = Math.max(0, Math.min((video.duration || 3) - 0.02, timestampsSec[i]));
      await seekVideoSafely(video, t);
      ctx.drawImage(video, 0, 0, w, h);
      const blob = await new Promise<Blob>((res) =>
        canvas.toBlob((b) => res(b!), "image/png")
      );
      results.push({ timeSec: t, dataUrl: canvas.toDataURL("image/png"), blob });
      onProgress?.(Math.round(((i + 1) / timestampsSec.length) * 100));
    }
    return results;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

/* ─── 3D .cube LUT Parser & Studio Presets ───────────────────────────────── */

export interface CubeLut3D {
  title: string;
  size: number;
  data: Float32Array; // size^3 * 3 RGB floats 0..1
}

export function parseCubeLut(cubeText: string): CubeLut3D {
  const lines = cubeText.split(/\r?\n/);
  let title = "Custom LUT";
  let size = 0;
  const values: number[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.toUpperCase().startsWith("TITLE")) {
      title = line.slice(5).trim().replace(/^"|"$/g, "") || title;
      continue;
    }
    if (line.toUpperCase().startsWith("LUT_3D_SIZE")) {
      size = parseInt(line.split(/\s+/)[1] || "0", 10);
      continue;
    }
    if (/^(DOMAIN_MIN|DOMAIN_MAX|LUT_1D_SIZE)/i.test(line)) continue;
    const parts = line.split(/\s+/).map(Number);
    if (parts.length >= 3 && parts.every((n) => Number.isFinite(n))) {
      values.push(parts[0], parts[1], parts[2]);
    }
  }

  if (size <= 1 || values.length < size * size * size * 3) {
    throw new Error("Invalid .cube 3D LUT file (expected LUT_3D_SIZE and RGB triplets).");
  }

  return { title, size, data: new Float32Array(values.slice(0, size * size * size * 3)) };
}

export function createBuiltinCubeLut(
  kind: "teal-orange" | "kodak-portra" | "fuji-velvia" | "noir-silver" | "cyber-neon" | "warm-sunset"
): CubeLut3D {
  const size = 17;
  const data = new Float32Array(size * size * size * 3);
  let ptr = 0;
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const rn = r / (size - 1);
        const gn = g / (size - 1);
        const bn = b / (size - 1);
        const lum = 0.299 * rn + 0.587 * gn + 0.114 * bn;
        let ro = rn;
        let go = gn;
        let bo = bn;

        if (kind === "teal-orange") {
          const shadow = 1 - lum;
          ro = rn + lum * 0.14 - shadow * 0.08;
          go = gn + lum * 0.04;
          bo = bn + shadow * 0.18 - lum * 0.12;
        } else if (kind === "kodak-portra") {
          ro = Math.pow(rn, 0.94) * 1.04;
          go = Math.pow(gn, 0.98) * 1.01;
          bo = bn * 0.92 + 0.04;
        } else if (kind === "fuji-velvia") {
          const sat = 1.28;
          ro = lum + (rn - lum) * sat;
          go = lum + (gn - lum) * sat;
          bo = lum + (bn - lum) * sat * 1.08;
        } else if (kind === "noir-silver") {
          const c = Math.max(0, Math.min(1, (lum - 0.5) * 1.35 + 0.5));
          ro = c;
          go = c;
          bo = c * 1.03;
        } else if (kind === "cyber-neon") {
          ro = rn * 1.08 + (1 - gn) * 0.08;
          go = gn * 0.92 + bn * 0.08;
          bo = bn * 1.18 + 0.06;
        } else {
          // warm-sunset
          ro = rn * 1.12 + 0.04;
          go = gn * 1.01 + 0.01;
          bo = bn * 0.82;
        }

        data[ptr++] = Math.max(0, Math.min(1, ro));
        data[ptr++] = Math.max(0, Math.min(1, go));
        data[ptr++] = Math.max(0, Math.min(1, bo));
      }
    }
  }
  return { title: kind, size, data };
}

export function applyCubeLutToImageData(
  imgData: ImageData,
  lut: CubeLut3D,
  intensity = 1
): void {
  const d = imgData.data;
  const s = lut.size;
  const maxIdx = s - 1;
  const table = lut.data;
  const mix = Math.max(0, Math.min(1, intensity));

  for (let i = 0; i < d.length; i += 4) {
    const r = (d[i] / 255) * maxIdx;
    const g = (d[i + 1] / 255) * maxIdx;
    const b = (d[i + 2] / 255) * maxIdx;

    const r0 = Math.floor(r);
    const g0 = Math.floor(g);
    const b0 = Math.floor(b);
    const r1 = Math.min(maxIdx, r0 + 1);
    const g1 = Math.min(maxIdx, g0 + 1);
    const b1 = Math.min(maxIdx, b0 + 1);
    const fr = r - r0;
    const fg = g - g0;
    const fb = b - b0;

    const sample = (ri: number, gi: number, bi: number, ch: number) =>
      table[(bi * s * s + gi * s + ri) * 3 + ch];

    for (let ch = 0; ch < 3; ch++) {
      const c000 = sample(r0, g0, b0, ch);
      const c100 = sample(r1, g0, b0, ch);
      const c010 = sample(r0, g1, b0, ch);
      const c110 = sample(r1, g1, b0, ch);
      const c001 = sample(r0, g0, b1, ch);
      const c101 = sample(r1, g0, b1, ch);
      const c011 = sample(r0, g1, b1, ch);
      const c111 = sample(r1, g1, b1, ch);

      const c00 = c000 + (c100 - c000) * fr;
      const c10 = c010 + (c110 - c010) * fr;
      const c01 = c001 + (c101 - c001) * fr;
      const c11 = c011 + (c111 - c011) * fr;
      const c0 = c00 + (c10 - c00) * fg;
      const c1 = c01 + (c11 - c01) * fg;
      const outVal = (c0 + (c1 - c0) * fb) * 255;

      d[i + ch] = Math.max(0, Math.min(255, Math.round(d[i + ch] * (1 - mix) + outVal * mix)));
    }
  }
}

/* ─── SRT / VTT Subtitle Parser ──────────────────────────────────────────── */

export interface SubtitleCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export function parseSrtVtt(input: string): SubtitleCue[] {
  const clean = input.replace(/^WEBVTT.*?\n\n/i, "").trim();
  if (!clean) return [];
  const blocks = clean.split(/\r?\n\r?\n/);
  const cues: SubtitleCue[] = [];

  blocks.forEach((block, idx) => {
    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;
    const arrowLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (arrowLineIdx === -1) return;
    const [aRaw, bRaw] = lines[arrowLineIdx].split("-->").map((s) => s.trim().split(/\s+/)[0]);
    const startSec = parseTimecode(aRaw);
    const endSec = Math.max(startSec + 0.2, parseTimecode(bRaw));
    const text = lines.slice(arrowLineIdx + 1).join("\n");
    if (text) {
      cues.push({ id: `cue-${idx + 1}`, startSec, endSec, text });
    }
  });

  return cues;
}

export function exportCuesToSrt(cues: SubtitleCue[]): string {
  return cues
    .map(
      (c, i) =>
        `${i + 1}\n${formatSrtTime(c.startSec)} --> ${formatSrtTime(c.endSec)}\n${c.text}`
    )
    .join("\n\n");
}

/* ─── Video Color Grading Presets & Pipeline Config ──────────────────────── */

export interface VideoColorSettings {
  preset: string;
  brightness: number; // -50..50
  contrast: number; // -50..50
  saturation: number; // -100..100
  exposure: number; // -50..50
  highlights: number; // -50..50
  shadows: number; // -50..50
  temperature: number; // -50..50
  hue: number; // -180..180
}

export const DEFAULT_VIDEO_COLOR: VideoColorSettings = {
  preset: "none",
  brightness: 0,
  contrast: 0,
  saturation: 0,
  exposure: 0,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  hue: 0,
};

export const VIDEO_GRADING_PRESETS: Array<{
  id: string;
  label: string;
  filter: string;
}> = [
  { id: "none", label: "Original", filter: "none" },
  { id: "cinematic", label: "Cinematic", filter: "contrast(1.16) saturate(1.12) brightness(0.96)" },
  { id: "vintage", label: "Vintage 70s", filter: "sepia(0.35) contrast(1.08) saturate(0.85) brightness(1.03)" },
  { id: "retro", label: "Retro Fade", filter: "contrast(0.88) brightness(1.06) sepia(0.22) saturate(1.18)" },
  { id: "warm", label: "Golden Warm", filter: "sepia(0.25) saturate(1.25) brightness(1.04) hue-rotate(-8deg)" },
  { id: "cool", label: "Arctic Cool", filter: "saturate(0.9) brightness(1.02) hue-rotate(18deg) contrast(1.08)" },
  { id: "cyberpunk", label: "Cyberpunk", filter: "saturate(1.65) contrast(1.25) hue-rotate(-25deg)" },
  { id: "noir", label: "Film Noir", filter: "grayscale(1) contrast(1.4) brightness(0.95)" },
  { id: "vivid", label: "Vivid Pop", filter: "saturate(1.45) contrast(1.14) brightness(1.03)" },
  { id: "pastel", label: "Soft Pastel", filter: "saturate(0.75) brightness(1.12) contrast(0.9)" },
];

export function buildVideoCssFilter(c: VideoColorSettings): string {
  const parts: string[] = [];
  const presetObj = VIDEO_GRADING_PRESETS.find((p) => p.id === c.preset);
  if (presetObj && presetObj.filter !== "none") parts.push(presetObj.filter);

  const b = 1 + (c.brightness + c.exposure * 0.8) / 100;
  const ct = 1 + (c.contrast + (c.highlights - c.shadows) * 0.25) / 100;
  const s = 1 + c.saturation / 100;
  if (Math.abs(b - 1) > 0.01) parts.push(`brightness(${Math.max(0.2, b).toFixed(2)})`);
  if (Math.abs(ct - 1) > 0.01) parts.push(`contrast(${Math.max(0.2, ct).toFixed(2)})`);
  if (Math.abs(s - 1) > 0.01) parts.push(`saturate(${Math.max(0, s).toFixed(2)})`);
  if (Math.abs(c.temperature) > 1) {
    if (c.temperature > 0) parts.push(`sepia(${(c.temperature / 140).toFixed(2)})`);
    else parts.push(`hue-rotate(${Math.round(c.temperature * 0.6)}deg)`);
  }
  if (Math.abs(c.hue) > 1) parts.push(`hue-rotate(${c.hue}deg)`);

  return parts.length > 0 ? parts.join(" ") : "none";
}

export interface PrivacyBlurBox {
  x: number; // 0..1
  y: number;
  w: number;
  h: number;
  mode: "pixelate" | "blur" | "blackout";
  strength: number; // 4..40
  startSec?: number;
  endSec?: number;
}

export interface VideoTitleOverlay {
  id?: string;
  text: string;
  startSec: number;
  endSec: number;
  x: number; // 0..1
  y: number; // 0..1
  fontSize: number;
  color: string;
  bgColor?: string;
  animation: TitleAnimationKind;
  fontFamily?: CaptionFontFamily;
  stylePreset?: CaptionStylePreset;
  uppercase?: boolean;
  strokeColor?: string;
  shadow?: boolean;
  isCaption?: boolean;
  layer?: number;
}

export interface VideoLogoOverlayConfig {
  image: HTMLImageElement;
  x: number; // 0..1 center
  y: number; // 0..1 center
  widthFrac: number; // 0.05..0.5
  opacity: number; // 0..1
  startSec?: number;
  endSec?: number;
}

export interface VideoRenderPipelineConfig {
  trimStartSec?: number;
  trimEndSec?: number;
  cutMiddle?: { startSec: number; endSec: number };
  speed?: number; // 0.25..4
  speedRamp?: Array<{ timeNorm: number; speed: number }>;
  crop?: { x: number; y: number; w: number; h: number }; // 0..1
  targetWidth?: number;
  targetHeight?: number;
  fitMode?: "contain" | "cover" | "blur-bg";
  bgColor?: string;
  rotateDeg?: number;
  flipH?: boolean;
  flipV?: boolean;
  volume?: number; // 0..4
  mute?: boolean;
  muteRange?: { startSec: number; endSec: number };
  extraAudioFile?: File | Blob;
  extraAudioVolume?: number;
  extraAudioOffsetSec?: number;
  fadeInSec?: number;
  fadeOutSec?: number;
  fadeColor?: string;
  color?: VideoColorSettings;
  lut?: CubeLut3D;
  lutIntensity?: number;
  bwDuotone?: {
    mode: "none" | "bw" | "sepia" | "duotone";
    colorA?: string;
    colorB?: string;
  };
  blur?: { mode: "none" | "gaussian" | "radial"; amount: number };
  privacyBoxes?: PrivacyBlurBox[];
  delogoBoxes?: Array<{ x: number; y: number; w: number; h: number }>;
  vignette?: number; // 0..1
  grain?: number; // 0..1
  dust?: boolean;
  vhs?: { enabled: boolean; tracking: number; scanlines: number; showRecHud: boolean };
  glitch?: { enabled: boolean; intensity: number };
  sharpen?: number; // 0..1
  stabilize?: { enabled: boolean; smoothing: number; zoom: number };
  motionFx?: {
    kenBurns?: { startZoom: number; endZoom: number; panX: number; panY: number };
    shake?: number; // 0..1
    echoTrail?: number; // 0..0.85
  };
  kaleidoscope?: { mode: "none" | "mirror-h" | "mirror-v" | "quad" | "kaleido-6" | "kaleido-8" };
  lightLeaks?: { leakIntensity: number; bokehCount: number; lensFlare: boolean; color: string };
  stickers?: Array<{ emoji: string; x: number; y: number; size: number; bounce: boolean }>;
  progressBar?: { enabled: boolean; color: string; heightPx: number; position: "top" | "bottom" };
  borderFrame?: {
    style: "none" | "rounded" | "polaroid" | "cinema" | "neon" | "phone";
    radiusPx: number;
    borderPx: number;
    borderColor: string;
  };
  titles?: VideoTitleOverlay[];
  subtitles?: {
    cues: SubtitleCue[];
    fontSize: number;
    color: string;
    bgColor: string;
    yNorm: number;
  };
  logoOverlay?: VideoLogoOverlayConfig;
  fps?: number;
  videoBitsPerSecond?: number;
  preferMp4?: boolean;
}

export async function renderVideoPipeline(
  file: File | Blob,
  config: VideoRenderPipelineConfig,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; ext: string; mimeType: string }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";
  video.src = url;

  let extraAudioEl: HTMLAudioElement | null = null;
  let extraAudioUrl: string | null = null;
  let audioCtx: AudioContext | null = null;
  const stage = mountOffscreenStage();
  let stopKeepalive: (() => void) | null = null;
  stage.append(video);

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not decode source video."));
    });

    const duration = video.duration || 3;
    const trimStart = Math.max(0, config.trimStartSec ?? 0);
    const trimEnd = Math.min(duration, config.trimEndSec ?? duration);
    const crop = config.crop ?? { x: 0, y: 0, w: 1, h: 1 };

    const srcCropW = Math.max(16, Math.round(crop.w * (video.videoWidth || 640)));
    const srcCropH = Math.max(16, Math.round(crop.h * (video.videoHeight || 360)));

    const rotRad = ((config.rotateDeg ?? 0) * Math.PI) / 180;
    const is90 = Math.abs((config.rotateDeg ?? 0) % 180) === 90;
    const naturalOutW = is90 ? srcCropH : srcCropW;
    const naturalOutH = is90 ? srcCropW : srcCropH;

    const outW = Math.min(1920, config.targetWidth ?? naturalOutW);
    const outH = Math.min(1920, config.targetHeight ?? naturalOutH);

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

    const echoCanvas = document.createElement("canvas");
    echoCanvas.width = outW;
    echoCanvas.height = outH;
    const echoCtx = echoCanvas.getContext("2d")!;

    // Set up silent AudioContext routing (never plays to speakers during export)
    audioCtx = new AudioContext();
    const dest = audioCtx.createMediaStreamDestination();
    stopKeepalive = attachAudioKeepalive(audioCtx, dest);

    const mainSrc = audioCtx.createMediaElementSource(video);
    const mainGain = audioCtx.createGain();
    mainGain.gain.value = config.mute ? 0 : (config.volume ?? 1);
    mainSrc.connect(mainGain).connect(dest);

    if (config.extraAudioFile) {
      extraAudioUrl = URL.createObjectURL(config.extraAudioFile);
      extraAudioEl = document.createElement("audio");
      extraAudioEl.src = extraAudioUrl;
      extraAudioEl.loop = true;
      stage.append(extraAudioEl);
      await new Promise<void>((res) => {
        const timer = window.setTimeout(res, 1500);
        extraAudioEl!.oncanplay = () => {
          window.clearTimeout(timer);
          res();
        };
        extraAudioEl!.onerror = () => {
          window.clearTimeout(timer);
          res();
        };
      });
      const extraSrc = audioCtx.createMediaElementSource(extraAudioEl);
      const extraGain = audioCtx.createGain();
      extraGain.gain.value = config.extraAudioVolume ?? 0.8;
      extraSrc.connect(extraGain).connect(dest);
    }

    const fps = config.fps ?? 30;
    const canvasStream = canvas.captureStream(fps);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
    if (!config.mute || config.extraAudioFile) {
      tracks.push(...dest.stream.getAudioTracks());
    }
    const combined = new MediaStream(tracks);

    const { mimeType, ext } = pickSupportedVideoMime(Boolean(config.preferMp4));
    const recorder = mimeType
      ? new MediaRecorder(combined, {
          mimeType,
          videoBitsPerSecond: config.videoBitsPerSecond ?? 3_200_000,
        })
      : new MediaRecorder(combined);

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const evalSpeedAt = (normT: number): number => {
      if (config.speedRamp && config.speedRamp.length >= 2) {
        const pts = [...config.speedRamp].sort((a, b) => a.timeNorm - b.timeNorm);
        if (normT <= pts[0].timeNorm) return pts[0].speed;
        if (normT >= pts[pts.length - 1].timeNorm) return pts[pts.length - 1].speed;
        for (let i = 0; i < pts.length - 1; i++) {
          if (normT >= pts[i].timeNorm && normT <= pts[i + 1].timeNorm) {
            const u = (normT - pts[i].timeNorm) / Math.max(0.001, pts[i + 1].timeNorm - pts[i].timeNorm);
            return pts[i].speed + (pts[i + 1].speed - pts[i].speed) * u;
          }
        }
      }
      return config.speed ?? 1;
    };

    await seekVideoSafely(video, trimStart);

    const totalSpan = Math.max(0.2, trimEnd - trimStart);
    let skippedMiddle = false;

    recorder.start(150);
    await audioCtx.resume().catch(() => {});
    video.playbackRate = evalSpeedAt(0);
    await video.play();
    if (extraAudioEl) {
      extraAudioEl.currentTime = Math.max(0, config.extraAudioOffsetSec ?? 0);
      await extraAudioEl.play().catch(() => {});
    }

    const cssFilter = config.color ? buildVideoCssFilter(config.color) : "none";
    const bokehSeeds = Array.from({ length: config.lightLeaks?.bokehCount ?? 0 }, (_, i) => ({
      x: ((i * 193) % 100) / 100,
      y: ((i * 317) % 100) / 100,
      r: 16 + (i % 5) * 14,
      speed: 0.3 + (i % 4) * 0.25,
    }));

    let prevMotionX = 0;
    let prevMotionY = 0;
    let frameCount = 0;

    await new Promise<void>((resolve) => {
      const drawTick = () => {
        if (video.paused || video.ended || video.currentTime >= trimEnd) {
          video.pause();
          extraAudioEl?.pause();
          onProgress?.(100);
          resolve();
          return;
        }

        // Skip cut-middle segment if configured
        if (
          config.cutMiddle &&
          !skippedMiddle &&
          video.currentTime >= config.cutMiddle.startSec &&
          video.currentTime < config.cutMiddle.endSec
        ) {
          skippedMiddle = true;
          video.currentTime = Math.min(trimEnd, config.cutMiddle.endSec);
        }

        const curT = video.currentTime;
        const relT = Math.max(0, curT - trimStart);
        const normT = Math.max(0, Math.min(1, relT / totalSpan));
        frameCount++;

        const desiredRate = Math.max(0.25, Math.min(4, evalSpeedAt(normT)));
        if (Math.abs(video.playbackRate - desiredRate) > 0.08) {
          video.playbackRate = desiredRate;
        }

        // Mute range or audio fade envelope
        let dynVol = config.mute ? 0 : (config.volume ?? 1);
        if (
          config.muteRange &&
          curT >= config.muteRange.startSec &&
          curT <= config.muteRange.endSec
        ) {
          dynVol = 0;
        }
        if (config.fadeInSec && relT < config.fadeInSec) {
          dynVol *= relT / config.fadeInSec;
        }
        if (config.fadeOutSec && trimEnd - curT < config.fadeOutSec) {
          dynVol *= Math.max(0, (trimEnd - curT) / config.fadeOutSec);
        }
        mainGain.gain.setTargetAtTime(dynVol, audioCtx!.currentTime, 0.02);

        // Background fill (solid or blurred video)
        ctx.save();
        if (config.fitMode === "blur-bg") {
          ctx.filter = "blur(24px) brightness(0.65)";
          const bgScale = Math.max(outW / srcCropW, outH / srcCropH) * 1.1;
          ctx.drawImage(
            video,
            crop.x * video.videoWidth,
            crop.y * video.videoHeight,
            srcCropW,
            srcCropH,
            (outW - srcCropW * bgScale) / 2,
            (outH - srcCropH * bgScale) / 2,
            srcCropW * bgScale,
            srcCropH * bgScale
          );
          ctx.filter = "none";
        } else {
          ctx.fillStyle = config.bgColor ?? "#060814";
          ctx.fillRect(0, 0, outW, outH);
        }
        ctx.restore();

        // Motion & stabilization transforms
        let zoomMul = 1;
        let panOffsetX = 0;
        let panOffsetY = 0;
        if (config.motionFx?.kenBurns) {
          const kb = config.motionFx.kenBurns;
          zoomMul *= kb.startZoom + (kb.endZoom - kb.startZoom) * normT;
          panOffsetX += kb.panX * normT * outW * 0.15;
          panOffsetY += kb.panY * normT * outH * 0.15;
        }
        if (config.motionFx?.shake && config.motionFx.shake > 0) {
          const amp = config.motionFx.shake * 18;
          panOffsetX += Math.sin(relT * 37) * amp;
          panOffsetY += Math.cos(relT * 43) * amp;
        }
        if (config.stabilize?.enabled) {
          zoomMul *= config.stabilize.zoom;
          const maxShift = (config.stabilize.zoom - 1) * outW * 0.4;
          const targetX = Math.sin(relT * 1.3) * 4 * config.stabilize.smoothing;
          const targetY = Math.cos(relT * 1.1) * 4 * config.stabilize.smoothing;
          prevMotionX = prevMotionX * 0.85 + targetX * 0.15;
          prevMotionY = prevMotionY * 0.85 + targetY * 0.15;
          panOffsetX += Math.max(-maxShift, Math.min(maxShift, prevMotionX));
          panOffsetY += Math.max(-maxShift, Math.min(maxShift, prevMotionY));
        }

        // Border / rounded frame clip
        const borderCfg = config.borderFrame;
        if (borderCfg && borderCfg.style !== "none") {
          const rad = borderCfg.radiusPx;
          if (rad > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(0, 0, outW, outH, rad);
            ctx.clip();
          }
        }

        // Compose main video frame
        ctx.save();
        const combinedFilters: string[] = [];
        if (cssFilter !== "none") combinedFilters.push(cssFilter);
        if (config.bwDuotone?.mode === "bw") combinedFilters.push("grayscale(1)");
        if (config.bwDuotone?.mode === "sepia") combinedFilters.push("sepia(1)");
        if (config.blur?.mode === "gaussian" && config.blur.amount > 0) {
          combinedFilters.push(`blur(${config.blur.amount}px)`);
        }
        if (combinedFilters.length > 0) ctx.filter = combinedFilters.join(" ");

        ctx.translate(outW / 2 + panOffsetX, outH / 2 + panOffsetY);
        if (rotRad !== 0) ctx.rotate(rotRad);
        ctx.scale(
          (config.flipH ? -1 : 1) * zoomMul,
          (config.flipV ? -1 : 1) * zoomMul
        );

        const fitScale =
          config.fitMode === "cover"
            ? Math.max(outW / naturalOutW, outH / naturalOutH)
            : Math.min(outW / naturalOutW, outH / naturalOutH);
        const drawW = srcCropW * fitScale;
        const drawH = srcCropH * fitScale;

        ctx.drawImage(
          video,
          crop.x * video.videoWidth,
          crop.y * video.videoHeight,
          srcCropW,
          srcCropH,
          -drawW / 2,
          -drawH / 2,
          drawW,
          drawH
        );
        ctx.restore();

        // Echo / Motion trail blend
        if (config.motionFx?.echoTrail && config.motionFx.echoTrail > 0.05) {
          ctx.save();
          ctx.globalAlpha = config.motionFx.echoTrail;
          ctx.drawImage(echoCanvas, 0, 0);
          ctx.restore();
          echoCtx.clearRect(0, 0, outW, outH);
          echoCtx.drawImage(canvas, 0, 0);
        }

        // Mirror / Kaleidoscope
        if (config.kaleidoscope && config.kaleidoscope.mode !== "none") {
          const snap = document.createElement("canvas");
          snap.width = outW;
          snap.height = outH;
          snap.getContext("2d")!.drawImage(canvas, 0, 0);
          const m = config.kaleidoscope.mode;
          if (m === "mirror-h" || m === "quad") {
            ctx.save();
            ctx.translate(outW, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(snap, 0, 0, outW / 2, outH, 0, 0, outW / 2, outH);
            ctx.restore();
          }
          if (m === "mirror-v" || m === "quad") {
            const halfSnap = document.createElement("canvas");
            halfSnap.width = outW;
            halfSnap.height = outH;
            halfSnap.getContext("2d")!.drawImage(canvas, 0, 0);
            ctx.save();
            ctx.translate(0, outH);
            ctx.scale(1, -1);
            ctx.drawImage(halfSnap, 0, 0, outW, outH / 2, 0, 0, outW, outH / 2);
            ctx.restore();
          }
          if (m === "kaleido-6" || m === "kaleido-8") {
            const slices = m === "kaleido-6" ? 6 : 8;
            const angle = (Math.PI * 2) / slices;
            ctx.clearRect(0, 0, outW, outH);
            const rMax = Math.hypot(outW, outH);
            for (let s = 0; s < slices; s++) {
              ctx.save();
              ctx.translate(outW / 2, outH / 2);
              ctx.rotate(s * angle + relT * 0.35);
              if (s % 2 === 1) ctx.scale(1, -1);
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.arc(0, 0, rMax, -angle / 2, angle / 2);
              ctx.closePath();
              ctx.clip();
              ctx.drawImage(snap, -outW / 2, -outH / 2);
              ctx.restore();
            }
          }
        }

        // Pixel-level passes: 3D LUT, Duotone, Glitch RGB, Sharpen
        if (
          config.lut ||
          config.bwDuotone?.mode === "duotone" ||
          config.glitch?.enabled ||
          (config.sharpen && config.sharpen > 0.05)
        ) {
          const img = ctx.getImageData(0, 0, outW, outH);
          if (config.lut) {
            applyCubeLutToImageData(img, config.lut, config.lutIntensity ?? 1);
          }
          if (config.bwDuotone?.mode === "duotone") {
            const parseHex = (h: string): [number, number, number] => {
              const c = parseInt(h.replace("#", ""), 16);
              return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
            };
            const c1 = parseHex(config.bwDuotone.colorA ?? "#0f172a");
            const c2 = parseHex(config.bwDuotone.colorB ?? "#00e5ff");
            const d = img.data;
            for (let i = 0; i < d.length; i += 4) {
              const t = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
              d[i] = Math.round(c1[0] + (c2[0] - c1[0]) * t);
              d[i + 1] = Math.round(c1[1] + (c2[1] - c1[1]) * t);
              d[i + 2] = Math.round(c1[2] + (c2[2] - c1[2]) * t);
            }
          }
          if (config.glitch?.enabled) {
            const d = img.data;
            const copy = new Uint8ClampedArray(d);
            const shift = Math.max(2, Math.round(config.glitch.intensity * 20));
            const pulse = Math.sin(relT * 18) > 0.35 ? 1 : 0.35;
            const pxShift = Math.round(shift * pulse);
            for (let y = 0; y < outH; y++) {
              const slice = (y + frameCount * 7) % 64 < 6 ? Math.round((Math.random() - 0.5) * pxShift * 2) : 0;
              for (let x = 0; x < outW; x++) {
                const xr = Math.max(0, Math.min(outW - 1, x - pxShift + slice));
                const xb = Math.max(0, Math.min(outW - 1, x + pxShift + slice));
                const di = (y * outW + x) * 4;
                d[di] = copy[(y * outW + xr) * 4];
                d[di + 2] = copy[(y * outW + xb) * 4 + 2];
              }
            }
          }
          ctx.putImageData(img, 0, 0);
        }

        // Privacy Blur / Pixelate / Blackout Boxes & Delogo Watermark Removal
        const allMasks: Array<PrivacyBlurBox & { isDelogo?: boolean }> = [
          ...(config.privacyBoxes ?? []),
          ...(config.delogoBoxes ?? []).map((b) => ({
            ...b,
            mode: "blur" as const,
            strength: 18,
            isDelogo: true,
          })),
        ];
        for (const box of allMasks) {
          if (box.startSec !== undefined && curT < box.startSec) continue;
          if (box.endSec !== undefined && curT > box.endSec) continue;
          const bx = Math.round(box.x * outW);
          const by = Math.round(box.y * outH);
          const bw = Math.max(8, Math.round(box.w * outW));
          const bh = Math.max(8, Math.round(box.h * outH));
          if (box.mode === "blackout") {
            ctx.fillStyle = "#000000";
            ctx.fillRect(bx, by, bw, bh);
          } else if (box.mode === "pixelate") {
            const pxSize = Math.max(4, Math.round(box.strength));
            const sw = Math.max(1, Math.round(bw / pxSize));
            const sh = Math.max(1, Math.round(bh / pxSize));
            const tmp = document.createElement("canvas");
            tmp.width = sw;
            tmp.height = sh;
            tmp.getContext("2d")!.drawImage(canvas, bx, by, bw, bh, 0, 0, sw, sh);
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(tmp, 0, 0, sw, sh, bx, by, bw, bh);
            ctx.restore();
          } else {
            ctx.save();
            ctx.beginPath();
            ctx.rect(bx, by, bw, bh);
            ctx.clip();
            ctx.filter = `blur(${Math.max(6, box.strength)}px)`;
            ctx.drawImage(canvas, 0, 0);
            ctx.restore();
          }
        }

        // VHS / CRT Scanlines & REC HUD
        if (config.vhs?.enabled) {
          ctx.save();
          ctx.fillStyle = `rgba(0,0,0,${0.12 + config.vhs.scanlines * 0.35})`;
          for (let y = 0; y < outH; y += 4) {
            ctx.fillRect(0, y, outW, 1.5);
          }
          if (config.vhs.tracking > 0.1) {
            const bandY = ((relT * 140) % outH);
            ctx.fillStyle = "rgba(255,255,255,0.16)";
            ctx.fillRect(0, bandY, outW, 6 * config.vhs.tracking);
          }
          if (config.vhs.showRecHud) {
            ctx.font = `bold ${Math.max(14, Math.round(outH * 0.042))}px monospace`;
            ctx.fillStyle = "#ef4444";
            if (Math.floor(relT * 2) % 2 === 0) {
              ctx.beginPath();
              ctx.arc(28, 30, 7, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = "#ffffff";
            ctx.fillText("REC", 42, 36);
            ctx.fillText(formatSrtTime(curT).replace(",", "."), 24, outH - 22);
          }
          ctx.restore();
        }

        // Light Leaks, Bokeh & Lens Flare
        if (config.lightLeaks && (config.lightLeaks.leakIntensity > 0 || bokehSeeds.length > 0 || config.lightLeaks.lensFlare)) {
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          if (config.lightLeaks.leakIntensity > 0) {
            const lx = outW * (0.15 + Math.sin(relT * 1.2) * 0.25);
            const g = ctx.createRadialGradient(lx, outH * 0.2, 10, lx, outH * 0.2, outW * 0.65);
            g.addColorStop(0, config.lightLeaks.color);
            g.addColorStop(1, "rgba(0,0,0,0)");
            ctx.globalAlpha = config.lightLeaks.leakIntensity * 0.7;
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, outW, outH);
          }
          ctx.globalAlpha = 0.35;
          for (const b of bokehSeeds) {
            const bx = ((b.x + relT * 0.05 * b.speed) % 1) * outW;
            const by = ((b.y + Math.sin(relT * b.speed) * 0.06 + 1) % 1) * outH;
            ctx.fillStyle = config.lightLeaks.color;
            ctx.beginPath();
            ctx.arc(bx, by, b.r, 0, Math.PI * 2);
            ctx.fill();
          }
          if (config.lightLeaks.lensFlare) {
            const fx = outW * (0.2 + normT * 0.6);
            const fy = outH * 0.22;
            ctx.fillStyle = "rgba(186, 230, 253, 0.45)";
            ctx.fillRect(0, fy - 2, outW, 4);
            ctx.beginPath();
            ctx.arc(fx, fy, 26, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Vignette, Film Grain & Dust
        if ((config.vignette ?? 0) > 0.02) {
          const g = ctx.createRadialGradient(
            outW / 2,
            outH / 2,
            Math.min(outW, outH) * 0.25,
            outW / 2,
            outH / 2,
            Math.hypot(outW, outH) * 0.55
          );
          g.addColorStop(0, "rgba(0,0,0,0)");
          g.addColorStop(1, `rgba(0,0,0,${(config.vignette ?? 0) * 0.85})`);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, outW, outH);
        }
        if ((config.grain ?? 0) > 0.02) {
          ctx.save();
          ctx.fillStyle = `rgba(255,255,255,${(config.grain ?? 0) * 0.14})`;
          const specks = Math.round((config.grain ?? 0) * 350);
          for (let s = 0; s < specks; s++) {
            ctx.fillRect(Math.random() * outW, Math.random() * outH, 1.5, 1.5);
          }
          if (config.dust && Math.random() > 0.65) {
            ctx.strokeStyle = "rgba(255,255,255,0.22)";
            ctx.lineWidth = 1;
            const sx = Math.random() * outW;
            ctx.beginPath();
            ctx.moveTo(sx, Math.random() * outH);
            ctx.lineTo(sx + (Math.random() - 0.5) * 14, Math.random() * outH);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Borders / Cinema bars
        if (borderCfg && borderCfg.style !== "none") {
          if (borderCfg.radiusPx > 0) ctx.restore();
          if (borderCfg.style === "cinema") {
            const barH = Math.round(outH * 0.11);
            ctx.fillStyle = "#000000";
            ctx.fillRect(0, 0, outW, barH);
            ctx.fillRect(0, outH - barH, outW, barH);
          } else if (borderCfg.borderPx > 0) {
            ctx.strokeStyle = borderCfg.borderColor;
            ctx.lineWidth = borderCfg.borderPx * 2;
            ctx.strokeRect(0, 0, outW, outH);
          }
        }

        // Logo Overlay
        if (config.logoOverlay) {
          const lo = config.logoOverlay;
          const okStart = lo.startSec === undefined || curT >= lo.startSec;
          const okEnd = lo.endSec === undefined || curT <= lo.endSec;
          if (okStart && okEnd) {
            const lw = outW * lo.widthFrac;
            const lh = lw * (lo.image.naturalHeight / Math.max(1, lo.image.naturalWidth));
            ctx.save();
            ctx.globalAlpha = lo.opacity;
            ctx.drawImage(lo.image, lo.x * outW - lw / 2, lo.y * outH - lh / 2, lw, lh);
            ctx.restore();
          }
        }

        // Animated Stickers
        for (const st of config.stickers ?? []) {
          const bounceY = st.bounce ? Math.sin(relT * 6) * 8 : 0;
          ctx.save();
          ctx.font = `${st.size}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(st.emoji, st.x * outW, st.y * outH + bounceY);
          ctx.restore();
        }

        // Animated Titles
        for (const t of config.titles ?? []) {
          if (curT < t.startSec || curT > t.endSec) continue;
          const localElapsed = curT - t.startSec;
          const localSpan = Math.max(0.2, t.endSec - t.startSec);
          const localNorm = localElapsed / localSpan;
          let alpha = 1;
          let yOff = 0;
          let scale = 1;
          let displayTxt = t.text;

          if (t.animation === "fade") {
            alpha = Math.min(1, localElapsed / 0.35, (t.endSec - curT) / 0.35);
          } else if (t.animation === "slide-up") {
            const ease = Math.min(1, localElapsed / 0.4);
            yOff = (1 - ease) * 32;
            alpha = ease;
          } else if (t.animation === "typewriter") {
            const chars = Math.max(1, Math.ceil(t.text.length * Math.min(1, localNorm * 1.4)));
            displayTxt = t.text.slice(0, chars);
          } else if (t.animation === "pop") {
            scale = Math.min(1.06, 0.6 + Math.min(1, localElapsed / 0.22) * 0.46);
          }

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.translate(t.x * outW, t.y * outH + yOff);
          ctx.scale(scale, scale);
          ctx.font = `bold ${t.fontSize}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          if (t.bgColor || t.animation === "lower-third") {
            const metrics = ctx.measureText(displayTxt);
            const padX = 18;
            const padY = 10;
            ctx.fillStyle = t.bgColor || "rgba(0, 195, 245, 0.85)";
            ctx.beginPath();
            ctx.roundRect(
              -metrics.width / 2 - padX,
              -t.fontSize / 2 - padY,
              metrics.width + padX * 2,
              t.fontSize + padY * 2,
              10
            );
            ctx.fill();
          }
          ctx.lineWidth = Math.max(3, t.fontSize * 0.1);
          ctx.strokeStyle = "rgba(0,0,0,0.85)";
          ctx.strokeText(displayTxt, 0, 0);
          ctx.fillStyle = t.color;
          ctx.fillText(displayTxt, 0, 0);
          ctx.restore();
        }

        // Burned Subtitles / Captions
        if (config.subtitles && config.subtitles.cues.length > 0) {
          const activeCue = config.subtitles.cues.find(
            (c) => curT >= c.startSec && curT <= c.endSec
          );
          if (activeCue) {
            const sub = config.subtitles;
            ctx.save();
            ctx.font = `bold ${sub.fontSize}px system-ui, sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            const lines = activeCue.text.split("\n");
            const lineH = sub.fontSize * 1.25;
            const startY = sub.yNorm * outH - ((lines.length - 1) * lineH) / 2;
            lines.forEach((line, idx) => {
              const ly = startY + idx * lineH;
              const tw = ctx.measureText(line).width;
              ctx.fillStyle = sub.bgColor;
              ctx.beginPath();
              ctx.roundRect(outW / 2 - tw / 2 - 14, ly - lineH / 2, tw + 28, lineH, 8);
              ctx.fill();
              ctx.fillStyle = sub.color;
              ctx.fillText(line, outW / 2, ly);
            });
            ctx.restore();
          }
        }

        // Viral Progress Bar Overlay
        if (config.progressBar?.enabled) {
          ctx.fillStyle = "rgba(255,255,255,0.2)";
          const py = config.progressBar.position === "top" ? 0 : outH - config.progressBar.heightPx;
          ctx.fillRect(0, py, outW, config.progressBar.heightPx);
          ctx.fillStyle = config.progressBar.color;
          ctx.fillRect(0, py, outW * normT, config.progressBar.heightPx);
        }

        // Video Fade In / Fade Out
        let fadeOverlayAlpha = 0;
        if (config.fadeInSec && relT < config.fadeInSec) {
          fadeOverlayAlpha = Math.max(fadeOverlayAlpha, 1 - relT / config.fadeInSec);
        }
        if (config.fadeOutSec && trimEnd - curT < config.fadeOutSec) {
          fadeOverlayAlpha = Math.max(fadeOverlayAlpha, 1 - Math.max(0, trimEnd - curT) / config.fadeOutSec);
        }
        if (fadeOverlayAlpha > 0.01) {
          ctx.save();
          ctx.globalAlpha = fadeOverlayAlpha;
          ctx.fillStyle = config.fadeColor ?? "#000000";
          ctx.fillRect(0, 0, outW, outH);
          ctx.restore();
        }

        onProgress?.(Math.min(99, Math.round(normT * 100)));
        requestAnimationFrame(drawTick);
      };
      requestAnimationFrame(drawTick);
    });

    const blob = await finalizeRecorder(recorder, chunks, mimeType);

    combined.getTracks().forEach((tr) => tr.stop());
    return { blob, ext, mimeType: mimeType || "video/webm" };
  } finally {
    stopKeepalive?.();
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (extraAudioEl) {
      extraAudioEl.pause();
      extraAudioEl.removeAttribute("src");
      extraAudioEl.load();
    }
    stage.cleanup();
    URL.revokeObjectURL(url);
    if (extraAudioUrl) URL.revokeObjectURL(extraAudioUrl);
    await audioCtx?.close().catch(() => {});
  }
}

/* ─── Reverse / Boomerang / Loop / Freeze / Multi-Clip Compositors ────────── */

export async function renderReverseOrBoomerangVideo(
  file: File,
  mode: "reverse" | "boomerang" | "loop",
  options: {
    loopCount?: number;
    speed?: number;
    maxFps?: number;
    maxWidth?: number;
    onProgress?: (pct: number) => void;
  } = {}
): Promise<{ blob: Blob; ext: string }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not decode video."));
    });
    const dur = Math.min(18, video.duration || 3);
    const fps = options.maxFps ?? 20;
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 360;
    const outW = Math.min(options.maxWidth ?? 854, vw);
    const outH = Math.max(16, Math.round((vh / vw) * outW));

    const totalSamples = Math.max(8, Math.min(220, Math.round(dur * fps)));
    const frames: ImageBitmap[] = [];

    const capCanvas = document.createElement("canvas");
    capCanvas.width = outW;
    capCanvas.height = outH;
    const capCtx = capCanvas.getContext("2d")!;

    for (let i = 0; i < totalSamples; i++) {
      const t = (i / Math.max(1, totalSamples - 1)) * (dur - 0.02);
      await seekVideoSafely(video, t);
      capCtx.drawImage(video, 0, 0, outW, outH);
      frames.push(await createImageBitmap(capCanvas));
      options.onProgress?.(Math.round(((i + 1) / totalSamples) * 50));
    }

    let sequence: ImageBitmap[] = [];
    if (mode === "reverse") {
      sequence = [...frames].reverse();
    } else if (mode === "boomerang") {
      const fwdPlusRev = [...frames, ...frames.slice(1, -1).reverse()];
      const repeats = Math.max(1, options.loopCount ?? 2);
      for (let r = 0; r < repeats; r++) sequence.push(...fwdPlusRev);
    } else {
      const repeats = Math.max(2, options.loopCount ?? 3);
      for (let r = 0; r < repeats; r++) sequence.push(...frames);
    }

    const outCanvas = document.createElement("canvas");
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext("2d")!;
    const stream = outCanvas.captureStream(fps);
    const { mimeType, ext } = pickSupportedVideoMime(false);
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_800_000 })
      : new MediaRecorder(stream);

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.start(100);

    const frameDelay = Math.max(18, Math.round(1000 / (fps * (options.speed ?? 1))));
    for (let i = 0; i < sequence.length; i++) {
      outCtx.drawImage(sequence[i], 0, 0, outW, outH);
      options.onProgress?.(50 + Math.round(((i + 1) / sequence.length) * 50));
      await new Promise((r) => setTimeout(r, frameDelay));
    }

    const blob = await finalizeRecorder(recorder, chunks, mimeType);

    stream.getTracks().forEach((tr) => tr.stop());
    frames.forEach((bmp) => bmp.close());
    return { blob, ext };
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

export async function renderChromaKeyVideo(
  fgFile: File,
  options: {
    keyRgb: [number, number, number];
    similarity: number; // 20..160
    smoothness: number; // 5..60
    spillSuppression: number; // 0..1
    bgMode: "solid" | "gradient" | "image" | "video";
    bgColorA?: string;
    bgColorB?: string;
    bgImage?: HTMLImageElement;
    bgVideoFile?: File;
    onProgress?: (pct: number) => void;
  }
): Promise<{ blob: Blob; ext: string }> {
  const fgUrl = URL.createObjectURL(fgFile);
  const fgVideo = document.createElement("video");
  fgVideo.playsInline = true;
  fgVideo.preload = "auto";
  fgVideo.src = fgUrl;

  let bgVideo: HTMLVideoElement | null = null;
  let bgUrl: string | null = null;
  const audioCtx = new AudioContext();
  const stage = mountOffscreenStage();
  let stopKeepalive: (() => void) | null = null;
  stage.append(fgVideo);

  try {
    await new Promise<void>((res, rej) => {
      fgVideo.onloadedmetadata = () => res();
      fgVideo.onerror = () => rej(new Error("Could not decode foreground video."));
    });
    if (options.bgMode === "video" && options.bgVideoFile) {
      bgUrl = URL.createObjectURL(options.bgVideoFile);
      bgVideo = document.createElement("video");
      bgVideo.muted = true;
      bgVideo.loop = true;
      bgVideo.playsInline = true;
      bgVideo.src = bgUrl;
      stage.append(bgVideo);
      await new Promise<void>((res) => {
        bgVideo!.onloadedmetadata = () => res();
        bgVideo!.onerror = () => res();
      });
    }

    const outW = Math.min(1280, fgVideo.videoWidth || 640);
    const outH = Math.max(16, Math.round(((fgVideo.videoHeight || 360) / (fgVideo.videoWidth || 640)) * outW));
    const fgCanvas = document.createElement("canvas");
    fgCanvas.width = outW;
    fgCanvas.height = outH;
    const fgCtx = fgCanvas.getContext("2d", { willReadFrequently: true })!;

    const outCanvas = document.createElement("canvas");
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext("2d")!;

    const dest = audioCtx.createMediaStreamDestination();
    stopKeepalive = attachAudioKeepalive(audioCtx, dest);
    const srcNode = audioCtx.createMediaElementSource(fgVideo);
    srcNode.connect(dest);

    const stream = new MediaStream([
      ...outCanvas.captureStream(30).getVideoTracks(),
      ...dest.stream.getAudioTracks(),
    ]);
    const { mimeType, ext } = pickSupportedVideoMime(false);
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_000_000 })
      : new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const [kr, kg, kb] = options.keyRgb;
    const dur = fgVideo.duration || 3;

    recorder.start(150);
    await audioCtx.resume().catch(() => {});
    await fgVideo.play();
    await bgVideo?.play().catch(() => {});

    await new Promise<void>((resolve) => {
      const tick = () => {
        if (fgVideo.paused || fgVideo.ended) {
          bgVideo?.pause();
          options.onProgress?.(100);
          resolve();
          return;
        }

        // Draw background
        if (options.bgMode === "video" && bgVideo && bgVideo.readyState >= 2) {
          outCtx.drawImage(bgVideo, 0, 0, outW, outH);
        } else if (options.bgMode === "image" && options.bgImage) {
          outCtx.drawImage(options.bgImage, 0, 0, outW, outH);
        } else if (options.bgMode === "gradient") {
          const g = outCtx.createLinearGradient(0, 0, outW, outH);
          g.addColorStop(0, options.bgColorA ?? "#090d22");
          g.addColorStop(1, options.bgColorB ?? "#1e1b4b");
          outCtx.fillStyle = g;
          outCtx.fillRect(0, 0, outW, outH);
        } else {
          outCtx.fillStyle = options.bgColorA ?? "#0f172a";
          outCtx.fillRect(0, 0, outW, outH);
        }

        // Key foreground
        fgCtx.drawImage(fgVideo, 0, 0, outW, outH);
        const img = fgCtx.getImageData(0, 0, outW, outH);
        const d = img.data;
        const sim = options.similarity;
        const smooth = options.smoothness;
        const spill = options.spillSuppression;

        for (let i = 0; i < d.length; i += 4) {
          const r = d[i],
            g = d[i + 1],
            b = d[i + 2];
          const dist = Math.hypot(r - kr, g - kg, b - kb);
          if (dist < sim) {
            d[i + 3] = 0;
          } else if (dist < sim + smooth) {
            d[i + 3] = Math.round(((dist - sim) / smooth) * 255);
          }
          if (spill > 0 && d[i + 3] > 0 && kg >= kr && kg >= kb) {
            const maxRB = Math.max(r, b);
            if (g > maxRB) d[i + 1] = Math.round(g - (g - maxRB) * spill);
          }
        }
        fgCtx.putImageData(img, 0, 0);
        outCtx.drawImage(fgCanvas, 0, 0);

        options.onProgress?.(Math.min(99, Math.round((fgVideo.currentTime / dur) * 100)));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    const blob = await finalizeRecorder(recorder, chunks, mimeType);
    stream.getTracks().forEach((tr) => tr.stop());
    return { blob, ext };
  } finally {
    stopKeepalive?.();
    fgVideo.pause();
    fgVideo.removeAttribute("src");
    fgVideo.load();
    if (bgVideo) {
      bgVideo.pause();
      bgVideo.removeAttribute("src");
      bgVideo.load();
    }
    stage.cleanup();
    URL.revokeObjectURL(fgUrl);
    if (bgUrl) URL.revokeObjectURL(bgUrl);
    await audioCtx.close().catch(() => {});
  }
}

const LUT_CACHE = new Map<string, CubeLut3D>();
function getCachedBuiltinLut(id: CapCutLutId): CubeLut3D | null {
  if (!id || id === "none" || id === "custom") return null;
  let lut = LUT_CACHE.get(id);
  if (!lut) {
    lut = createBuiltinCubeLut(id);
    LUT_CACHE.set(id, lut);
  }
  return lut;
}

export interface CapCutVisualClip {
  id: string;
  kind: "video" | "image";
  file: File;
  name: string;
  trimStartSec: number;
  trimEndSec: number;
  durationSec: number; // used for images; videos use speed/curve integration
  speed: number; // 0.25..4
  volume: number; // 0..2
  muted: boolean;
  rotateDeg: number;
  flipH: boolean;
  flipV: boolean;
  fitMode: "contain" | "cover" | "blur-bg";
  kenBurns: KenBurnsMode;
  filterPreset: string;
  colorAdjust: VideoColorSettings;
  vignette: number; // 0..1
  grain: number; // 0..1
  vhs: boolean;
  glitch: number; // 0..1
  blur: number; // 0..12
  transition: TransitionKind;
  transitionDurSec: number;
  reversed?: boolean;
  speedCurve?: SpeedRampPoint[];
  keyframes?: CapCutKeyframe[];
  stabilization?: number; // 0..1
  cameraTrack?: "off" | "auto-motion" | "follow-point";
  reframeX?: number; // -0.4..0.4
  reframeY?: number; // -0.4..0.4
  mask?: CapCutMaskConfig;
  bgRemoval?: CapCutBgRemovalConfig;
  eraseRegions?: CapCutEraseRegion[];
  retouch?: CapCutRetouchConfig;
  lutPreset?: CapCutLutId;
  customLut?: CubeLut3D | null;
  lutIntensity?: number; // 0..1
  colorWheels?: CapCutColorWheels;
  toneCurve?: CapCutToneCurve;
  deflicker?: number; // 0..1
  visualEffect?: CapCutVisualEffectKind;
  visualEffectIntensity?: number; // 0..1
  scaleX?: number; // 0.2..2.5 independent horizontal stretch
  scaleY?: number; // 0.2..2.5 independent vertical stretch
  offsetX?: number; // -0.5..0.5 canvas shift
  offsetY?: number; // -0.5..0.5 canvas shift
}

export interface CapCutAudioTrack {
  id: string;
  file: File;
  name: string;
  startSec: number;
  trimStartSec: number;
  durationSec: number;
  volume: number; // 0..2
  muted: boolean;
  fadeInSec: number;
  fadeOutSec: number;
  loop: boolean;
  speed?: number; // 0.5..2
  pitchSemitones?: number; // -12..12
  voiceFilter?: CapCutVoiceFilter;
  lane?: number; // 0..2
  solo?: boolean;
  peaks?: number[];
  beatsSec?: number[];
  bpm?: number;
  sourceDurationSec?: number;
}

export interface CapCutOverlayItem {
  id: string;
  kind: "video" | "image" | "sticker" | "banner";
  name: string;
  file?: File;
  emoji?: string;
  startSec: number;
  endSec: number;
  x: number; // 0..1
  y: number; // 0..1
  scale: number; // 0.05..1
  opacity: number; // 0..1
  bounce?: boolean;
  volume?: number; // 0..2 for video PiP
  muted?: boolean;
  borderRadius?: number; // 0..50 %
  mask?: CapCutMaskShape;
  chromaKeyColor?: string;
  chromaKeySim?: number;
  trackMotion?: boolean;
  layer?: number;
  trimStartSec?: number;
  sourceDurationSec?: number;
  scaleX?: number;
  scaleY?: number;
  rotateDeg?: number;
  flipH?: boolean;
  flipV?: boolean;
}

export interface CapCutGlobalFilter {
  enabled: boolean;
  filterPreset: string;
  colorAdjust: VideoColorSettings;
  vignette: number;
  grain: number;
  vhs: boolean;
  glitch: number;
  blur: number;
  lutPreset?: CapCutLutId;
  customLut?: CubeLut3D | null;
  lutIntensity?: number;
  colorWheels?: CapCutColorWheels;
  toneCurve?: CapCutToneCurve;
  deflicker?: number;
  visualEffect?: CapCutVisualEffectKind;
  visualEffectIntensity?: number;
}

export interface CapCutProjectSpec {
  width: number;
  height: number;
  fps?: number;
  bgColor?: string;
  clips: CapCutVisualClip[];
  audioTracks?: CapCutAudioTrack[];
  overlays?: CapCutOverlayItem[];
  titles?: VideoTitleOverlay[];
  globalFilter?: CapCutGlobalFilter;
  beatTimesSec?: number[];
  monitorAudio?: boolean;
  videoBitsPerSecond?: number;
  signal?: AbortSignal;
}

export function buildCombinedClipFilter(
  clip: Pick<CapCutVisualClip, "filterPreset" | "colorAdjust" | "blur">,
  globalFilter?: CapCutGlobalFilter
): string {
  const parts: string[] = [];
  const f1 = buildVideoCssFilter({ ...clip.colorAdjust, preset: clip.filterPreset });
  if (f1 !== "none") parts.push(f1);
  if (clip.blur > 0.2) parts.push(`blur(${clip.blur.toFixed(1)}px)`);

  if (globalFilter?.enabled) {
    const f2 = buildVideoCssFilter({
      ...globalFilter.colorAdjust,
      preset: globalFilter.filterPreset,
    });
    if (f2 !== "none") parts.push(f2);
    if (globalFilter.blur > 0.2) parts.push(`blur(${globalFilter.blur.toFixed(1)}px)`);
  }
  return parts.length > 0 ? parts.join(" ") : "none";
}

export function drawCapCutVisualFrame(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  outW: number,
  outH: number,
  clip: CapCutVisualClip,
  normProgress: number,
  bgColor: string,
  globalFilter?: CapCutGlobalFilter,
  frameState?: CapCutFrameState
): void {
  const cssFilter = buildCombinedClipFilter(clip, globalFilter);
  const needsTrack =
    (clip.cameraTrack && clip.cameraTrack !== "off") ||
    clip.visualEffect === "sparkle-aura" ||
    globalFilter?.visualEffect === "sparkle-aura";
  if (needsTrack && frameState) {
    updateMotionTracker(source, frameState);
  }

  // Background fill / blurred backdrop
  ctx.save();
  if (clip.bgRemoval?.enabled) {
    drawBgReplacementLayer(ctx, source, srcW, srcH, outW, outH, clip.bgRemoval);
  } else if (clip.fitMode === "blur-bg") {
    ctx.filter = "blur(26px) brightness(0.6)";
    const bgScale = Math.max(outW / Math.max(1, srcW), outH / Math.max(1, srcH)) * 1.12;
    ctx.drawImage(
      source,
      (outW - srcW * bgScale) / 2,
      (outH - srcH * bgScale) / 2,
      srcW * bgScale,
      srcH * bgScale
    );
    ctx.filter = "none";
  } else {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, outW, outH);
  }
  ctx.restore();

  // Ken Burns motion
  let kbZoom = 1;
  let kbPanX = 0;
  const kbPanY = 0;
  if (clip.kenBurns === "zoom-in") {
    kbZoom = 1 + 0.16 * normProgress;
  } else if (clip.kenBurns === "zoom-out") {
    kbZoom = 1.16 - 0.16 * normProgress;
  } else if (clip.kenBurns === "pan-left") {
    kbZoom = 1.12;
    kbPanX = (0.5 - normProgress) * outW * 0.08;
  } else if (clip.kenBurns === "pan-right") {
    kbZoom = 1.12;
    kbPanX = (normProgress - 0.5) * outW * 0.08;
  }

  const kf = interpolateKeyframes(clip.keyframes, normProgress);
  const stabZoom = 1 + (clip.stabilization ?? 0) * 0.14;
  const trackPanX =
    clip.cameraTrack === "auto-motion" && frameState
      ? (0.5 - frameState.smoothTrackX) * outW * 0.16
      : 0;
  const trackPanY =
    clip.cameraTrack === "auto-motion" && frameState
      ? (0.5 - frameState.smoothTrackY) * outH * 0.16
      : 0;
  const reframePanX = (clip.reframeX ?? 0) * outW;
  const reframePanY = (clip.reframeY ?? 0) * outH;

  const is90 = Math.abs(clip.rotateDeg % 180) === 90;
  const effW = is90 ? srcH : srcW;
  const effH = is90 ? srcW : srcH;
  const fitScale =
    clip.fitMode === "cover"
      ? Math.max(outW / Math.max(1, effW), outH / Math.max(1, effH))
      : Math.min(outW / Math.max(1, effW), outH / Math.max(1, effH));

  const drawW = srcW * fitScale;
  const drawH = srcH * fitScale;

  const drawTransformed = (targetCtx: CanvasRenderingContext2D) => {
    targetCtx.save();
    applyMaskPathClip(targetCtx, outW, outH, clip.mask);
    targetCtx.globalAlpha = Math.max(0, Math.min(1, kf.opacity));
    if (cssFilter !== "none") targetCtx.filter = cssFilter;
    const ox = (clip.offsetX ?? 0) * outW;
    const oy = (clip.offsetY ?? 0) * outH;
    targetCtx.translate(
      outW / 2 + ox + kbPanX + kf.x * outW + trackPanX + reframePanX,
      outH / 2 + oy + kbPanY + kf.y * outH + trackPanY + reframePanY
    );
    const totalRot = clip.rotateDeg + kf.rotate;
    if (totalRot !== 0) targetCtx.rotate((totalRot * Math.PI) / 180);
    const totalZoom = kbZoom * kf.scale * stabZoom * (clip.cameraTrack === "auto-motion" ? 1.12 : 1);
    const sx = clip.scaleX ?? 1;
    const sy = clip.scaleY ?? 1;
    targetCtx.scale(
      (clip.flipH ? -1 : 1) * totalZoom * sx,
      (clip.flipV ? -1 : 1) * totalZoom * sy
    );
    targetCtx.drawImage(source, -drawW / 2, -drawH / 2, drawW, drawH);
    targetCtx.restore();
  };

  if (clip.bgRemoval?.enabled) {
    const fgC = document.createElement("canvas");
    fgC.width = outW;
    fgC.height = outH;
    const fgCtx = fgC.getContext("2d", { willReadFrequently: true })!;
    drawTransformed(fgCtx);
    applyBgRemovalPixels(fgCtx, outW, outH, clip.bgRemoval);
    ctx.drawImage(fgC, 0, 0);
  } else {
    drawTransformed(ctx);
  }

  if (clip.eraseRegions && clip.eraseRegions.length > 0) {
    applyEraseRegions(ctx, ctx.canvas, outW, outH, clip.eraseRegions);
  }

  applyRetouchGlow(ctx, outW, outH, clip.retouch);

  const gf = globalFilter?.enabled ? globalFilter : null;
  const activeLut =
    (gf?.lutPreset && gf.lutPreset !== "none"
      ? gf.lutPreset === "custom"
        ? gf.customLut
        : getCachedBuiltinLut(gf.lutPreset)
      : null) ??
    (clip.lutPreset && clip.lutPreset !== "none"
      ? clip.lutPreset === "custom"
        ? clip.customLut
        : getCachedBuiltinLut(clip.lutPreset)
      : null);
  const activeLutInt = gf?.lutPreset && gf.lutPreset !== "none" ? gf.lutIntensity ?? 0.85 : clip.lutIntensity ?? 0.85;

  const wheelsToUse =
    gf && hasNonZeroWheelsOrCurve(gf.colorWheels, gf.toneCurve)
      ? gf.colorWheels
      : clip.colorWheels;
  const curveToUse =
    gf && hasNonZeroWheelsOrCurve(gf.colorWheels, gf.toneCurve)
      ? gf.toneCurve
      : clip.toneCurve;
  const gradeLuts = buildRgbGradeLuts(wheelsToUse, curveToUse);
  const deflicker = Math.max(clip.deflicker ?? 0, gf?.deflicker ?? 0);

  if (activeLut || gradeLuts || deflicker > 0.05) {
    const imgData = ctx.getImageData(0, 0, outW, outH);
    const d = imgData.data;

    if (activeLut) {
      applyCubeLutToImageData(imgData, activeLut, activeLutInt);
    }

    if (gradeLuts) {
      const { r, g, b } = gradeLuts;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = r[d[i]];
        d[i + 1] = g[d[i + 1]];
        d[i + 2] = b[d[i + 2]];
      }
    }

    if (deflicker > 0.05 && frameState) {
      let lumSum = 0;
      const step = 16;
      let cnt = 0;
      for (let i = 0; i < d.length; i += 4 * step) {
        lumSum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
        cnt++;
      }
      const curLum = lumSum / Math.max(1, cnt);
      frameState.rollingLuma =
        frameState.rollingLuma <= 0
          ? curLum
          : frameState.rollingLuma * 0.82 + curLum * 0.18;
      const ratio = 1 + ((frameState.rollingLuma / Math.max(12, curLum)) - 1) * deflicker * 0.85;
      const gain = Math.max(0.75, Math.min(1.3, ratio));
      if (Math.abs(gain - 1) > 0.01) {
        for (let i = 0; i < d.length; i += 4) {
          d[i] = Math.min(255, Math.round(d[i] * gain));
          d[i + 1] = Math.min(255, Math.round(d[i + 1] * gain));
          d[i + 2] = Math.min(255, Math.round(d[i + 2] * gain));
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }
}

export function drawCapCutPostEffects(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  relT: number,
  vignette: number,
  grain: number,
  vhs: boolean,
  glitch: number,
  visualEffect?: CapCutVisualEffectKind,
  visualEffectIntensity = 0.75,
  frameState?: CapCutFrameState,
  beatTimesSec?: number[]
): void {
  applyVisualPostEffect(
    ctx,
    outW,
    outH,
    relT,
    visualEffect,
    visualEffectIntensity,
    frameState,
    beatTimesSec
  );

  if (glitch > 0.04) {
    const img = ctx.getImageData(0, 0, outW, outH);
    const d = img.data;
    const copy = new Uint8ClampedArray(d);
    const shift = Math.max(2, Math.round(glitch * 18));
    for (let y = 0; y < outH; y++) {
      const slice = (y + Math.floor(relT * 24) * 7) % 56 < 5 ? Math.round((Math.random() - 0.5) * shift * 2) : 0;
      for (let x = 0; x < outW; x++) {
        const xr = Math.max(0, Math.min(outW - 1, x - shift + slice));
        const xb = Math.max(0, Math.min(outW - 1, x + shift + slice));
        const di = (y * outW + x) * 4;
        d[di] = copy[(y * outW + xr) * 4];
        d[di + 2] = copy[(y * outW + xb) * 4 + 2];
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  if (vhs) {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    for (let y = 0; y < outH; y += 4) ctx.fillRect(0, y, outW, 1.5);
    const bandY = (relT * 130) % outH;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(0, bandY, outW, 4);
    ctx.restore();
  }

  if (vignette > 0.02) {
    const g = ctx.createRadialGradient(
      outW / 2,
      outH / 2,
      Math.min(outW, outH) * 0.25,
      outW / 2,
      outH / 2,
      Math.hypot(outW, outH) * 0.55
    );
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, `rgba(0,0,0,${vignette * 0.85})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, outW, outH);
  }

  if (grain > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(255,255,255,${grain * 0.14})`;
    const specks = Math.round(grain * 320);
    for (let i = 0; i < specks; i++) {
      ctx.fillRect(Math.random() * outW, Math.random() * outH, 1.5, 1.5);
    }
    ctx.restore();
  }
}

export function drawCapCutOverlayAndTitles(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  curT: number,
  overlays: Array<{
    item: CapCutOverlayItem;
    img?: HTMLImageElement;
    video?: HTMLVideoElement;
  }>,
  titles: VideoTitleOverlay[],
  frameState?: CapCutFrameState
): void {
  const orderedOverlays =
    overlays.length > 1
      ? [...overlays].sort((a, b) => (a.item.layer ?? 0) - (b.item.layer ?? 0))
      : overlays;
  for (const { item, img, video } of orderedOverlays) {
    if (curT < item.startSec || curT > item.endSec) continue;
    ctx.save();
    ctx.globalAlpha = item.opacity;
    const bounceY = item.bounce ? Math.sin(curT * 6) * 8 : 0;
    const trackDX =
      item.trackMotion && frameState ? (frameState.smoothTrackX - 0.5) * outW * 0.65 : 0;
    const trackDY =
      item.trackMotion && frameState ? (frameState.smoothTrackY - 0.5) * outH * 0.65 : 0;
    const cx = item.x * outW + trackDX;
    const cy = item.y * outH + bounceY + trackDY;

    if (item.kind === "sticker" && item.emoji) {
      const sz = Math.max(24, Math.round(outH * item.scale));
      ctx.translate(cx, cy);
      if (item.rotateDeg) ctx.rotate((item.rotateDeg * Math.PI) / 180);
      ctx.scale((item.flipH ? -1 : 1) * (item.scaleX ?? 1), (item.flipV ? -1 : 1) * (item.scaleY ?? 1));
      ctx.font = `${sz}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(item.emoji, 0, 0);
    } else if (
      (item.kind === "image" || item.kind === "banner" || item.kind === "video") &&
      (img || (video && video.readyState >= 2))
    ) {
      const srcEl = video ?? img!;
      const natW = video ? video.videoWidth || outW : img!.naturalWidth || outW;
      const natH = video ? video.videoHeight || outH : img!.naturalHeight || outH;
      const fitScale = Math.min(outW / Math.max(1, natW), outH / Math.max(1, natH));
      const iw = natW * fitScale * item.scale * (item.scaleX ?? 1);
      const ih = natH * fitScale * item.scale * (item.scaleY ?? 1);

      ctx.translate(cx, cy);
      if (item.rotateDeg) ctx.rotate((item.rotateDeg * Math.PI) / 180);
      if (item.flipH || item.flipV) {
        ctx.scale(item.flipH ? -1 : 1, item.flipV ? -1 : 1);
      }

      if (item.mask && item.mask !== "none") {
        traceMaskShape(ctx, item.mask, 0, 0, Math.min(iw, ih), outW, outH);
        ctx.clip();
      } else if ((item.borderRadius ?? 0) > 0) {
        const rad = (Math.min(iw, ih) * (item.borderRadius ?? 0)) / 100;
        ctx.beginPath();
        ctx.roundRect(-iw / 2, -ih / 2, iw, ih, rad);
        ctx.clip();
      }

      if (item.chromaKeyColor) {
        const tmp = document.createElement("canvas");
        tmp.width = Math.max(8, Math.round(iw));
        tmp.height = Math.max(8, Math.round(ih));
        const tCtx = tmp.getContext("2d", { willReadFrequently: true })!;
        tCtx.drawImage(srcEl, 0, 0, tmp.width, tmp.height);
        const [kr, kg, kb] = hexToRgb(item.chromaKeyColor);
        const sim = item.chromaKeySim ?? 70;
        const pImg = tCtx.getImageData(0, 0, tmp.width, tmp.height);
        const pd = pImg.data;
        for (let i = 0; i < pd.length; i += 4) {
          if (Math.hypot(pd[i] - kr, pd[i + 1] - kg, pd[i + 2] - kb) < sim) {
            pd[i + 3] = 0;
          }
        }
        tCtx.putImageData(pImg, 0, 0);
        ctx.drawImage(tmp, -iw / 2, -ih / 2, iw, ih);
      } else {
        ctx.drawImage(srcEl, -iw / 2, -ih / 2, iw, ih);
      }
    }
    ctx.restore();
  }

  const orderedTitles =
    titles.length > 1
      ? [...titles].sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0))
      : titles;
  for (const t of orderedTitles) {
    if (curT < t.startSec || curT > t.endSec) continue;
    const localElapsed = curT - t.startSec;
    const localSpan = Math.max(0.2, t.endSec - t.startSec);
    const rawTxt = t.uppercase ? t.text.toUpperCase() : t.text;
    const { alpha, yOff, scale, displayTxt, xJitter } = animateTitleTransform(
      t.animation,
      localElapsed,
      localSpan,
      rawTxt
    );

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(t.x * outW + xJitter, t.y * outH + yOff);
    ctx.scale(scale, scale);

    const fontCss = resolveFontFamilyCss(t.fontFamily);
    ctx.font = `bold ${t.fontSize}px ${fontCss}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const preset = t.stylePreset ?? (t.animation === "lower-third" ? "lower-third" : "clean");
    const metrics = ctx.measureText(displayTxt);
    const padX = 18;
    const padY = 10;

    if (
      t.bgColor ||
      preset === "lower-third" ||
      preset === "tiktok-box" ||
      preset === "netflix" ||
      preset === "comic" ||
      preset === "glass"
    ) {
      ctx.fillStyle =
        t.bgColor ||
        (preset === "netflix"
          ? "rgba(0,0,0,0.72)"
          : preset === "comic"
          ? "#ef4444"
          : preset === "glass"
          ? "rgba(255,255,255,0.18)"
          : "rgba(0, 195, 245, 0.88)");
      ctx.beginPath();
      ctx.roundRect(
        -metrics.width / 2 - padX,
        -t.fontSize / 2 - padY,
        metrics.width + padX * 2,
        t.fontSize + padY * 2,
        preset === "glass" ? 18 : 10
      );
      ctx.fill();
      if (preset === "glass" || preset === "comic") {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = preset === "comic" ? "#ffffff" : "rgba(255,255,255,0.45)";
        ctx.stroke();
      }
    }

    if (preset === "neon-glow") {
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 18;
    } else if (t.shadow) {
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
    }

    if (t.animation === "karaoke") {
      const words = displayTxt.split(/\s+/).filter(Boolean);
      const totalW = metrics.width;
      const activeIdx = Math.min(
        words.length - 1,
        Math.floor((localElapsed / localSpan) * words.length)
      );
      let curX = -totalW / 2;
      const spaceW = ctx.measureText(" ").width;
      words.forEach((word, wi) => {
        const ww = ctx.measureText(word).width;
        const wx = curX + ww / 2;
        ctx.lineWidth = Math.max(3, t.fontSize * 0.1);
        ctx.strokeStyle = t.strokeColor ?? "rgba(0,0,0,0.9)";
        ctx.strokeText(word, wx, 0);
        ctx.fillStyle = wi <= activeIdx ? "#facc15" : t.color;
        ctx.fillText(word, wx, 0);
        curX += ww + spaceW;
      });
    } else {
      ctx.lineWidth = Math.max(3, t.fontSize * 0.1);
      ctx.strokeStyle = t.strokeColor ?? "rgba(0,0,0,0.88)";
      ctx.strokeText(displayTxt, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(displayTxt, 0, 0);
    }

    ctx.restore();
  }
}

export async function renderCapCutProject(
  project: CapCutProjectSpec,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; ext: string; mimeType: string }> {
  const hasOverlaysOrTitles =
    (project.overlays?.length ?? 0) > 0 || (project.titles?.length ?? 0) > 0;
  if (project.clips.length === 0 && !hasOverlaysOrTitles) {
    throw new Error("Add at least one clip, overlay image, or title before exporting.");
  }

  const outW = project.width;
  const outH = project.height;
  const fps = project.fps ?? 30;
  const bgColor = project.bgColor ?? "#050714";

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  const prevSnap = document.createElement("canvas");
  prevSnap.width = outW;
  prevSnap.height = outH;
  const prevCtx = prevSnap.getContext("2d")!;

  const clipCanvas = document.createElement("canvas");
  clipCanvas.width = outW;
  clipCanvas.height = outH;
  const clipCtx = clipCanvas.getContext("2d")!;

  const stage = mountOffscreenStage();
  const objectUrls: string[] = [];
  const audioCtx = new AudioContext();
  const dest = audioCtx.createMediaStreamDestination();
  const masterGain = audioCtx.createGain();
  masterGain.gain.value = 1;
  masterGain.connect(dest);
  if (project.monitorAudio) {
    masterGain.connect(audioCtx.destination);
  }
  const stopKeepalive = attachAudioKeepalive(audioCtx, dest);
  const scheduledSources: AudioBufferSourceNode[] = [];

  try {
    const frameState = createCapCutFrameState();

    // 1. Preload all visual clips & overlay images
    interface LoadedVisual {
      clip: CapCutVisualClip;
      timelineStart: number;
      timelineEnd: number;
      span: number;
      rampTiming?: ReturnType<typeof computeSpeedRampTiming>;
      video?: HTMLVideoElement;
      image?: HTMLImageElement;
      audioBuffer?: AudioBuffer | null;
      fallbackMediaGain?: GainNode;
    }

    const loadedVisuals: LoadedVisual[] = [];
    let cursor = 0;

    for (const clip of project.clips) {
      if (project.signal?.aborted) throw new Error("Export cancelled.");
      const u = URL.createObjectURL(clip.file);
      objectUrls.push(u);

      if (clip.kind === "image") {
        const img = new Image();
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej(new Error(`Could not load image ${clip.name}`));
          img.src = u;
        });
        const span = Math.max(0.3, clip.durationSec);
        loadedVisuals.push({
          clip,
          timelineStart: cursor,
          timelineEnd: cursor + span,
          span,
          image: img,
        });
        cursor += span;
      } else {
        const v = document.createElement("video");
        v.playsInline = true;
        v.preload = "auto";
        v.muted = true; // default mute element; audio comes from decoded buffer or fallback node
        v.src = u;
        stage.append(v);

        await new Promise<void>((res, rej) => {
          v.onloadedmetadata = () => res();
          v.onerror = () => rej(new Error(`Could not decode video ${clip.name}`));
        });

        const rawStart = Math.max(0, clip.trimStartSec);
        const rawEnd = Math.min(v.duration || 3, clip.trimEndSec || (v.duration || 3));
        const rawSpan = Math.max(0.2, rawEnd - rawStart);
        const rampTiming = computeSpeedRampTiming(rawSpan, clip.speed || 1, clip.speedCurve);
        const span = rampTiming.effectiveDuration;

        let decodedAudio: AudioBuffer | null = null;
        if (!clip.muted && clip.volume > 0) {
          try {
            const ab = await clip.file.arrayBuffer();
            decodedAudio = await audioCtx.decodeAudioData(ab.slice(0));
          } catch {
            // Fallback to MediaElementSource if container codec isn't supported by decodeAudioData
            try {
              v.muted = false;
              const srcNode = audioCtx.createMediaElementSource(v);
              const g = audioCtx.createGain();
              g.gain.value = 0;
              srcNode.connect(g).connect(masterGain);
              loadedVisuals.push({
                clip,
                timelineStart: cursor,
                timelineEnd: cursor + span,
                span,
                rampTiming,
                video: v,
                audioBuffer: null,
                fallbackMediaGain: g,
              });
              cursor += span;
              continue;
            } catch {
              decodedAudio = null;
            }
          }
        }

        loadedVisuals.push({
          clip,
          timelineStart: cursor,
          timelineEnd: cursor + span,
          span,
          rampTiming,
          video: v,
          audioBuffer: decodedAudio,
        });
        cursor += span;
      }
    }

    const maxOverlayEnd = (project.overlays ?? []).reduce(
      (mx, o) => Math.max(mx, o.endSec),
      0
    );
    const maxTitleEnd = (project.titles ?? []).reduce(
      (mx, t) => Math.max(mx, t.endSec),
      0
    );
    const totalDuration = Math.max(0.5, cursor, maxOverlayEnd, maxTitleEnd);

    // 2. Preload overlays (Video PiP, Images, Banners, Stickers)
    interface LoadedOverlay {
      item: CapCutOverlayItem;
      img?: HTMLImageElement;
      video?: HTMLVideoElement;
      audioBuffer?: AudioBuffer | null;
      started?: boolean;
    }
    const loadedOverlays: LoadedOverlay[] = [];
    for (const ov of project.overlays ?? []) {
      if (ov.kind === "video" && ov.file) {
        const u = URL.createObjectURL(ov.file);
        objectUrls.push(u);
        const v = document.createElement("video");
        v.playsInline = true;
        v.preload = "auto";
        v.muted = true;
        v.src = u;
        stage.append(v);
        await new Promise<void>((res) => {
          v.onloadedmetadata = () => res();
          v.onerror = () => res();
        });
        let ovAudio: AudioBuffer | null = null;
        if (!ov.muted && (ov.volume ?? 1) > 0) {
          try {
            const ab = await ov.file.arrayBuffer();
            ovAudio = await audioCtx.decodeAudioData(ab.slice(0));
          } catch {
            ovAudio = null;
          }
        }
        loadedOverlays.push({ item: ov, video: v, audioBuffer: ovAudio, started: false });
      } else if ((ov.kind === "image" || ov.kind === "banner") && ov.file) {
        const u = URL.createObjectURL(ov.file);
        objectUrls.push(u);
        const img = new Image();
        await new Promise<void>((res) => {
          img.onload = () => res();
          img.onerror = () => res();
          img.src = u;
        });
        loadedOverlays.push({ item: ov, img });
      } else {
        loadedOverlays.push({ item: ov });
      }
    }

    // 3. Pre-decode all A1 audio tracks (honoring Solo, Speed, Pitch)
    const anySolo = (project.audioTracks ?? []).some((t) => Boolean(t.solo));
    const decodedAudioTracks: Array<{
      track: CapCutAudioTrack;
      buffer: AudioBuffer;
    }> = [];
    for (const tr of project.audioTracks ?? []) {
      if (tr.muted || tr.volume <= 0 || (anySolo && !tr.solo)) continue;
      try {
        const ab = await tr.file.arrayBuffer();
        let buf = await audioCtx.decodeAudioData(ab.slice(0));
        if (tr.pitchSemitones && Math.abs(tr.pitchSemitones) > 0.1) {
          buf = changeAudioPitch(buf, tr.pitchSemitones);
        }
        if (tr.speed && Math.abs(tr.speed - 1) > 0.02) {
          buf = changeAudioSpeed(buf, tr.speed, true);
        }
        decodedAudioTracks.push({ track: tr, buffer: buf });
      } catch {
        // skip undecodable audio track
      }
    }

    // 4. Start MediaRecorder
    const stream = new MediaStream([
      ...canvas.captureStream(fps).getVideoTracks(),
      ...dest.stream.getAudioTracks(),
    ]);
    const { mimeType, ext } = pickSupportedVideoMime(false);
    const recorder = mimeType
      ? new MediaRecorder(stream, {
          mimeType,
          videoBitsPerSecond: project.videoBitsPerSecond ?? 3_400_000,
        })
      : new MediaRecorder(stream);

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    await audioCtx.resume().catch(() => {});
    recorder.start(150);

    // 5. Schedule all sample-accurate audio sources on AudioContext timeline
    const baseAudioTime = audioCtx.currentTime + 0.05;

    for (const lv of loadedVisuals) {
      if (lv.clip.kind === "video" && lv.audioBuffer && !lv.clip.muted && lv.clip.volume > 0) {
        const src = audioCtx.createBufferSource();
        src.buffer = lv.audioBuffer;
        if (lv.clip.speedCurve && lv.clip.speedCurve.length >= 2 && lv.rampTiming) {
          src.playbackRate.setValueAtTime(
            lv.rampTiming.speedAtElapsed(0),
            baseAudioTime + lv.timelineStart
          );
          for (let s = 1; s < 16; s++) {
            const el = (s / 16) * lv.span;
            src.playbackRate.linearRampToValueAtTime(
              lv.rampTiming.speedAtElapsed(el),
              baseAudioTime + lv.timelineStart + el
            );
          }
        } else {
          src.playbackRate.value = Math.max(0.25, Math.min(4, lv.clip.speed || 1));
        }
        const g = audioCtx.createGain();
        g.gain.value = lv.clip.volume;
        src.connect(g).connect(masterGain);
        const offset = Math.max(0, Math.min(lv.audioBuffer.duration - 0.05, lv.clip.trimStartSec));
        const rawDur = Math.max(0.1, lv.clip.trimEndSec - lv.clip.trimStartSec);
        src.start(baseAudioTime + lv.timelineStart, offset, rawDur);
        scheduledSources.push(src);
      }
    }

    for (const lo of loadedOverlays) {
      if (lo.item.kind === "video" && lo.audioBuffer && !lo.item.muted && (lo.item.volume ?? 1) > 0) {
        const startAt = Math.max(0, lo.item.startSec);
        const playSpan = Math.max(0.1, Math.min(totalDuration - startAt, lo.item.endSec - startAt));
        const trimOffset = Math.max(
          0,
          Math.min(lo.audioBuffer.duration - 0.05, lo.item.trimStartSec ?? 0)
        );
        if (startAt < totalDuration && playSpan > 0.05) {
          const src = audioCtx.createBufferSource();
          src.buffer = lo.audioBuffer;
          const g = audioCtx.createGain();
          g.gain.value = lo.item.volume ?? 1;
          src.connect(g).connect(masterGain);
          src.start(
            baseAudioTime + startAt,
            trimOffset,
            Math.max(0.05, Math.min(lo.audioBuffer.duration - trimOffset, playSpan))
          );
          scheduledSources.push(src);
        }
      }
    }

    for (const { track, buffer } of decodedAudioTracks) {
      const startAt = Math.max(0, track.startSec);
      if (startAt >= totalDuration) continue;
      const playSpan = Math.min(track.durationSec, totalDuration - startAt);
      if (playSpan <= 0.05) continue;

      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.loop = track.loop;
      const g = audioCtx.createGain();
      const targetVol = track.volume;
      const absStart = baseAudioTime + startAt;
      const absEnd = absStart + playSpan;

      if (track.fadeInSec > 0.02) {
        g.gain.setValueAtTime(0, absStart);
        g.gain.linearRampToValueAtTime(targetVol, Math.min(absEnd, absStart + track.fadeInSec));
      } else {
        g.gain.setValueAtTime(targetVol, absStart);
      }
      if (track.fadeOutSec > 0.02) {
        const fadeStart = Math.max(absStart, absEnd - track.fadeOutSec);
        g.gain.setValueAtTime(targetVol, fadeStart);
        g.gain.linearRampToValueAtTime(0, absEnd);
      }

      src.connect(g).connect(masterGain);
      const offset = Math.max(0, Math.min(buffer.duration - 0.05, track.trimStartSec));
      src.start(absStart, offset, playSpan);
      scheduledSources.push(src);
    }

    // 6. Real-time Canvas Frame Compositor synced to timeline wall clock
    let activeClipIndex = -1;
    let activeVideo: HTMLVideoElement | null = null;
    const startPerfMs = performance.now() + 50;

    await new Promise<void>((resolve, reject) => {
      const step = async () => {
        if (project.signal?.aborted) {
          activeVideo?.pause();
          loadedOverlays.forEach((lo) => lo.video?.pause());
          reject(new Error("Export cancelled."));
          return;
        }

        const t = Math.max(0, (performance.now() - startPerfMs) / 1000);
        if (t >= totalDuration) {
          activeVideo?.pause();
          loadedOverlays.forEach((lo) => lo.video?.pause());
          onProgress?.(100);
          resolve();
          return;
        }

        const idx = loadedVisuals.findIndex(
          (lv) => t >= lv.timelineStart && t < lv.timelineEnd
        );
        const lv = idx >= 0 ? loadedVisuals[idx] : undefined;

        if (lv && idx !== activeClipIndex) {
          if (activeClipIndex >= 0) {
            prevCtx.drawImage(canvas, 0, 0);
            const prevLv = loadedVisuals[activeClipIndex];
            if (prevLv?.video) {
              prevLv.video.pause();
              if (prevLv.fallbackMediaGain) {
                prevLv.fallbackMediaGain.gain.value = 0;
              }
            }
          }
          activeClipIndex = idx;
          activeVideo = lv.video ?? null;
          if (activeVideo) {
            await seekVideoSafely(activeVideo, lv.clip.trimStartSec);
            activeVideo.playbackRate = Math.max(
              0.25,
              Math.min(4, lv.rampTiming?.speedAtElapsed(0) ?? (lv.clip.speed || 1))
            );
            if (lv.fallbackMediaGain) {
              lv.fallbackMediaGain.gain.value = lv.clip.muted ? 0 : lv.clip.volume;
            }
            await activeVideo.play().catch(() => {});
          }
        } else if (!lv && activeVideo && !activeVideo.paused) {
          activeVideo.pause();
        }

        // Sync Video PiP overlays
        for (const lo of loadedOverlays) {
          if (lo.item.kind === "video" && lo.video) {
            const inside = t >= lo.item.startSec && t <= lo.item.endSec;
            if (inside && !lo.started) {
              lo.started = true;
              await seekVideoSafely(
                lo.video,
                Math.max(0, (lo.item.trimStartSec ?? 0) + (t - lo.item.startSec))
              );
              await lo.video.play().catch(() => {});
            } else if (!inside && !lo.video.paused) {
              lo.video.pause();
            }
          }
        }

        const gf = project.globalFilter?.enabled ? project.globalFilter : null;

        if (lv) {
          const localElapsed = Math.max(0, t - lv.timelineStart);
          if (activeVideo && lv.rampTiming && lv.clip.speedCurve && lv.clip.speedCurve.length >= 2) {
            const curSpeed = Math.max(0.25, Math.min(4, lv.rampTiming.speedAtElapsed(localElapsed)));
            if (Math.abs(activeVideo.playbackRate - curSpeed) > 0.05) {
              activeVideo.playbackRate = curSpeed;
            }
          }

          const normProgress = Math.max(0, Math.min(1, localElapsed / lv.span));
          const sourceEl = lv.video ?? lv.image!;
          const srcW = lv.video ? lv.video.videoWidth || outW : lv.image!.naturalWidth || outW;
          const srcH = lv.video ? lv.video.videoHeight || outH : lv.image!.naturalHeight || outH;

          const transKind = idx > 0 ? lv.clip.transition : "none";
          const transDur = Math.min(lv.span * 0.6, lv.clip.transitionDurSec || 0.55);

          if (transKind !== "none" && localElapsed < transDur) {
            drawCapCutVisualFrame(
              clipCtx,
              sourceEl,
              srcW,
              srcH,
              outW,
              outH,
              lv.clip,
              normProgress,
              bgColor,
              project.globalFilter,
              frameState
            );
            const p = Math.max(0, Math.min(1, localElapsed / Math.max(0.05, transDur)));
            renderTransitionFrame(ctx, prevSnap, clipCanvas, outW, outH, transKind, p);
          } else {
            drawCapCutVisualFrame(
              ctx,
              sourceEl,
              srcW,
              srcH,
              outW,
              outH,
              lv.clip,
              normProgress,
              bgColor,
              project.globalFilter,
              frameState
            );
          }

          drawCapCutPostEffects(
            ctx,
            outW,
            outH,
            t,
            Math.max(lv.clip.vignette, gf?.vignette ?? 0),
            Math.max(lv.clip.grain, gf?.grain ?? 0),
            lv.clip.vhs || Boolean(gf?.vhs),
            Math.max(lv.clip.glitch, gf?.glitch ?? 0),
            gf?.visualEffect && gf.visualEffect !== "none" ? gf.visualEffect : lv.clip.visualEffect,
            gf?.visualEffect && gf.visualEffect !== "none"
              ? gf.visualEffectIntensity ?? 0.75
              : lv.clip.visualEffectIntensity ?? 0.75,
            frameState,
            project.beatTimesSec
          );
        } else {
          ctx.fillStyle = bgColor;
          ctx.fillRect(0, 0, outW, outH);
          if (gf) {
            drawCapCutPostEffects(
              ctx,
              outW,
              outH,
              t,
              gf.vignette ?? 0,
              gf.grain ?? 0,
              Boolean(gf.vhs),
              gf.glitch ?? 0,
              gf.visualEffect ?? "none",
              gf.visualEffectIntensity ?? 0.75,
              frameState,
              project.beatTimesSec
            );
          }
        }

        // Overlays (Video PiP, Images, Banners, Stickers) & Titles
        drawCapCutOverlayAndTitles(
          ctx,
          outW,
          outH,
          t,
          loadedOverlays,
          project.titles ?? [],
          frameState
        );

        onProgress?.(Math.min(99, Math.round((t / totalDuration) * 100)));
        requestAnimationFrame(() => void step());
      };
      requestAnimationFrame(() => void step());
    });

    const blob = await finalizeRecorder(recorder, chunks, mimeType);
    stream.getTracks().forEach((tr) => tr.stop());
    return { blob, ext, mimeType: mimeType || "video/webm" };
  } finally {
    scheduledSources.forEach((s) => {
      try {
        s.stop();
      } catch {
        // ignore
      }
    });
    stopKeepalive();
    stage.cleanup();
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
    await audioCtx.close().catch(() => {});
  }
}

export interface SequentialClipSpec {
  file: File;
  trimStartSec?: number;
  trimEndSec?: number;
  cssFilter?: string;
  transition?: TransitionKind;
  transitionDurSec?: number;
  volume?: number;
  muted?: boolean;
}

export async function renderMultiClipSequence(
  clips: SequentialClipSpec[],
  options: {
    width?: number;
    height?: number;
    fps?: number;
    onProgress?: (pct: number) => void;
  } = {}
): Promise<{ blob: Blob; ext: string }> {
  if (clips.length === 0) throw new Error("No video clips provided.");
  const firstMeta = await probeVideoFile(clips[0].file);
  const outW = options.width ?? Math.min(1280, firstMeta.width);
  const outH = options.height ?? Math.min(720, firstMeta.height);

  const visualClips: CapCutVisualClip[] = await Promise.all(
    clips.map(async (c, i) => {
      const m = i === 0 ? firstMeta : await probeVideoFile(c.file);
      return {
        id: `seq-${i}`,
        kind: "video" as const,
        file: c.file,
        name: c.file.name,
        trimStartSec: c.trimStartSec ?? 0,
        trimEndSec: c.trimEndSec ?? m.duration,
        durationSec: (c.trimEndSec ?? m.duration) - (c.trimStartSec ?? 0),
        speed: 1,
        volume: c.volume ?? 1,
        muted: Boolean(c.muted),
        rotateDeg: 0,
        flipH: false,
        flipV: false,
        fitMode: "contain" as const,
        kenBurns: "none" as const,
        filterPreset: "none",
        colorAdjust: DEFAULT_VIDEO_COLOR,
        vignette: 0,
        grain: 0,
        vhs: false,
        glitch: 0,
        blur: 0,
        transition: i > 0 ? c.transition ?? "none" : "none",
        transitionDurSec: c.transitionDurSec ?? 0.6,
      };
    })
  );

  return renderCapCutProject(
    {
      width: outW,
      height: outH,
      fps: options.fps ?? 30,
      clips: visualClips,
    },
    options.onProgress
  );
}
