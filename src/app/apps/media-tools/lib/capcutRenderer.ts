/**
 * CapCut Studio Canvas & Pixel DSP Rendering Helpers:
 * Masks, AI Smart Cutout / Chroma Key, Object Inpaint Eraser, Portrait Retouch,
 * Body/Motion Tracking Aura & Neon Edge, Motion Trail, Kaleidoscope, Beat Pulse,
 * 16 Categorized Transitions, Video PiP Overlays, and Styled Animated Captions.
 */

import type {
  CapCutBgRemovalConfig,
  CapCutEraseRegion,
  CapCutMaskConfig,
  CapCutMaskShape,
  CapCutRetouchConfig,
  CapCutVisualEffectKind,
  CaptionFontFamily,
  TitleAnimationKind,
  TransitionKind,
} from "./capcutTypes";

export interface CapCutFrameState {
  prevFrameSmall?: Uint8ClampedArray;
  trackCanvas?: HTMLCanvasElement;
  smoothTrackX: number; // 0..1
  smoothTrackY: number; // 0..1
  rollingLuma: number;
  prevOutputCanvas?: HTMLCanvasElement;
  fxCanvas?: HTMLCanvasElement;
}

export function createCapCutFrameState(): CapCutFrameState {
  return {
    smoothTrackX: 0.5,
    smoothTrackY: 0.48,
    rollingLuma: 0,
  };
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").padEnd(6, "0");
  const n = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0, 177, 64];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function updateMotionTracker(
  source: HTMLVideoElement | HTMLImageElement,
  state: CapCutFrameState
): void {
  if (!state.trackCanvas) {
    const c = document.createElement("canvas");
    c.width = 48;
    c.height = 27;
    state.trackCanvas = c;
  }
  const ctx = state.trackCanvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, 48, 27);
  const d = ctx.getImageData(0, 0, 48, 27).data;

  if (state.prevFrameSmall) {
    let wSum = 0;
    let xSum = 0;
    let ySum = 0;
    for (let y = 0; y < 27; y++) {
      for (let x = 0; x < 48; x++) {
        const idx = (y * 48 + x) * 4;
        const diff =
          Math.abs(d[idx] - state.prevFrameSmall[idx]) +
          Math.abs(d[idx + 1] - state.prevFrameSmall[idx + 1]) +
          Math.abs(d[idx + 2] - state.prevFrameSmall[idx + 2]);
        if (diff > 55) {
          wSum += diff;
          xSum += (x / 48) * diff;
          ySum += (y / 27) * diff;
        }
      }
    }
    if (wSum > 900) {
      const targetX = xSum / wSum;
      const targetY = ySum / wSum;
      state.smoothTrackX = state.smoothTrackX * 0.78 + targetX * 0.22;
      state.smoothTrackY = state.smoothTrackY * 0.78 + targetY * 0.22;
    }
  }
  state.prevFrameSmall = new Uint8ClampedArray(d);
}

export function traceMaskShape(
  ctx: CanvasRenderingContext2D,
  shape: CapCutMaskShape,
  cx: number,
  cy: number,
  size: number,
  outW: number,
  outH: number
): void {
  const half = size * 0.5;
  ctx.beginPath();

  if (shape === "circle") {
    ctx.arc(cx, cy, half, 0, Math.PI * 2);
  } else if (shape === "rectangle") {
    const rw = size * 1.35;
    const rh = size * 0.85;
    ctx.rect(cx - rw / 2, cy - rh / 2, rw, rh);
  } else if (shape === "rounded-rect") {
    const rw = size * 1.35;
    const rh = size * 0.85;
    ctx.roundRect(cx - rw / 2, cy - rh / 2, rw, rh, Math.min(rw, rh) * 0.18);
  } else if (shape === "split-horizontal") {
    ctx.rect(0, Math.max(0, cy - half * 0.7), outW, half * 1.4);
  } else if (shape === "split-vertical") {
    ctx.rect(Math.max(0, cx - half * 0.7), 0, half * 1.4, outH);
  } else if (shape === "filmstrip") {
    const h = size * 0.62;
    ctx.rect(0, cy - h / 2, outW, h);
  } else if (shape === "heart") {
    const s = half * 0.85;
    ctx.moveTo(cx, cy + s * 0.75);
    ctx.bezierCurveTo(cx - s * 1.25, cy - s * 0.05, cx - s * 0.8, cy - s * 1.15, cx, cy - s * 0.42);
    ctx.bezierCurveTo(cx + s * 0.8, cy - s * 1.15, cx + s * 1.25, cy - s * 0.05, cx, cy + s * 0.75);
  } else if (shape === "star") {
    const spikes = 5;
    const outer = half;
    const inner = half * 0.45;
    for (let i = 0; i < spikes * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / spikes;
      const r = i % 2 === 0 ? outer : inner;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
}

export function applyMaskPathClip(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  mask?: CapCutMaskConfig
): boolean {
  if (!mask || mask.shape === "none") return false;
  const cx = mask.x * outW;
  const cy = mask.y * outH;
  const size = Math.min(outW, outH) * Math.max(0.15, Math.min(1.5, mask.scale));

  traceMaskShape(ctx, mask.shape, cx, cy, size, outW, outH);
  if (mask.invert) {
    ctx.rect(0, 0, outW, outH);
    ctx.clip("evenodd");
  } else {
    ctx.clip();
  }
  return true;
}

export function applyBgRemovalPixels(
  fgCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bg: CapCutBgRemovalConfig
): void {
  const img = fgCtx.getImageData(0, 0, w, h);
  const d = img.data;

  if (bg.mode === "chroma-key") {
    const [kr, kg, kb] = hexToRgb(bg.keyColor);
    const sim = bg.similarity;
    const smooth = Math.max(1, bg.smoothness);
    const spill = bg.spill;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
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
  } else {
    // Smart Subject Cutout: sample 16 perimeter background palette points
    const samples: Array<[number, number, number]> = [];
    for (let s = 0; s < 5; s++) {
      const fx = Math.min(w - 1, Math.round((s / 4) * (w - 1)));
      const fy = Math.min(h - 1, Math.round((s / 4) * (h - 1)));
      const coords = [
        [fx, 2],
        [fx, Math.max(0, h - 3)],
        [2, fy],
        [Math.max(0, w - 3), fy],
      ];
      for (const [sx, sy] of coords) {
        const idx = (sy * w + sx) * 4;
        samples.push([d[idx], d[idx + 1], d[idx + 2]]);
      }
    }

    const sim = Math.max(25, bg.similarity * 0.9);
    const smooth = Math.max(8, bg.smoothness);
    for (let y = 0; y < h; y++) {
      const cyDist = Math.abs(y / h - 0.5) * 2;
      for (let x = 0; x < w; x++) {
        const cxDist = Math.abs(x / w - 0.5) * 2;
        const idx = (y * w + x) * 4;
        const r = d[idx];
        const g = d[idx + 1];
        const b = d[idx + 2];

        let minDist = 999;
        for (let k = 0; k < samples.length; k++) {
          const [sr, sg, sb] = samples[k];
          const dist = Math.hypot(r - sr, g - sg, b - sb);
          if (dist < minDist) minDist = dist;
        }
        // Center subject protection bias
        const centerProtect = Math.max(0, 1 - Math.hypot(cxDist, cyDist)) * 18;
        const effectiveSim = Math.max(15, sim - centerProtect);
        if (minDist < effectiveSim) {
          d[idx + 3] = 0;
        } else if (minDist < effectiveSim + smooth) {
          d[idx + 3] = Math.round(((minDist - effectiveSim) / smooth) * 255);
        }
      }
    }
  }

  fgCtx.putImageData(img, 0, 0);
}

export function drawBgReplacementLayer(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  outW: number,
  outH: number,
  bg: CapCutBgRemovalConfig
): void {
  if (bg.replacement === "transparent") return;
  ctx.save();
  if (bg.replacement === "blur") {
    ctx.filter = `blur(${Math.max(4, bg.bgBlur)}px) brightness(0.82)`;
    const s = Math.max(outW / Math.max(1, srcW), outH / Math.max(1, srcH)) * 1.1;
    ctx.drawImage(source, (outW - srcW * s) / 2, (outH - srcH * s) / 2, srcW * s, srcH * s);
  } else if (bg.replacement === "gradient") {
    const g = ctx.createLinearGradient(0, 0, outW, outH);
    g.addColorStop(0, bg.bgColorA);
    g.addColorStop(1, bg.bgColorB);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, outW, outH);
  } else {
    ctx.fillStyle = bg.bgColorA;
    ctx.fillRect(0, 0, outW, outH);
  }
  ctx.restore();
}

export function applyEraseRegions(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  outW: number,
  outH: number,
  regions?: CapCutEraseRegion[]
): void {
  if (!regions || regions.length === 0) return;

  for (const reg of regions) {
    const rw = Math.max(8, Math.round(reg.w * outW));
    const rh = Math.max(8, Math.round(reg.h * outH));
    const rx = Math.max(0, Math.min(outW - rw, Math.round(reg.x * outW - rw / 2)));
    const ry = Math.max(0, Math.min(outH - rh, Math.round(reg.y * outH - rh / 2)));

    if (reg.mode === "pixelate") {
      const tiny = document.createElement("canvas");
      tiny.width = Math.max(2, Math.round(rw / 12));
      tiny.height = Math.max(2, Math.round(rh / 12));
      tiny.getContext("2d")!.drawImage(sourceCanvas, rx, ry, rw, rh, 0, 0, tiny.width, tiny.height);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tiny, 0, 0, tiny.width, tiny.height, rx, ry, rw, rh);
      ctx.restore();
    } else if (reg.mode === "blur") {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 8);
      ctx.clip();
      ctx.filter = "blur(14px)";
      ctx.drawImage(sourceCanvas, 0, 0);
      ctx.restore();
    } else {
      // Smooth boundary inpaint diffusion
      const pad = 6;
      const sx = Math.max(0, rx - pad);
      const sy = Math.max(0, ry - pad);
      const sw = Math.min(outW - sx, rw + pad * 2);
      const sh = Math.min(outH - sy, rh + pad * 2);
      const img = ctx.getImageData(sx, sy, sw, sh);
      const d = img.data;
      const px0 = rx - sx;
      const py0 = ry - sy;
      for (let y = py0; y < py0 + rh; y++) {
        const vy = (y - py0) / Math.max(1, rh);
        for (let x = px0; x < px0 + rw; x++) {
          const ux = (x - px0) / Math.max(1, rw);
          const leftIdx = (y * sw + Math.max(0, px0 - 2)) * 4;
          const rightIdx = (y * sw + Math.min(sw - 1, px0 + rw + 1)) * 4;
          const topIdx = (Math.max(0, py0 - 2) * sw + x) * 4;
          const botIdx = (Math.min(sh - 1, py0 + rh + 1) * sw + x) * 4;
          const di = (y * sw + x) * 4;
          for (let c = 0; c < 3; c++) {
            const hBlend = d[leftIdx + c] * (1 - ux) + d[rightIdx + c] * ux;
            const vBlend = d[topIdx + c] * (1 - vy) + d[botIdx + c] * vy;
            d[di + c] = Math.round((hBlend + vBlend) * 0.5);
          }
        }
      }
      ctx.putImageData(img, sx, sy);
    }
  }
}

export function applyRetouchGlow(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  retouch?: CapCutRetouchConfig
): void {
  if (!retouch) return;
  if (retouch.smoothSkin > 0.02) {
    ctx.save();
    ctx.globalAlpha = retouch.smoothSkin * 0.35;
    ctx.filter = `blur(${(4 + retouch.smoothSkin * 6).toFixed(1)}px)`;
    ctx.globalCompositeOperation = "soft-light";
    ctx.drawImage(ctx.canvas, 0, 0);
    ctx.restore();
  }
  if (retouch.brightenFace > 0.02) {
    ctx.save();
    ctx.globalAlpha = retouch.brightenFace * 0.16;
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, outW, outH);
    ctx.restore();
  }
  if (retouch.warmGlow > 0.02) {
    ctx.save();
    ctx.globalAlpha = retouch.warmGlow * 0.14;
    ctx.globalCompositeOperation = "overlay";
    ctx.fillStyle = "#fb923c";
    ctx.fillRect(0, 0, outW, outH);
    ctx.restore();
  }
}

export function applyVisualPostEffect(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  relT: number,
  effect: CapCutVisualEffectKind | undefined,
  intensity: number,
  state?: CapCutFrameState,
  beatTimesSec?: number[]
): void {
  if (!effect || effect === "none" || intensity <= 0.01) return;
  const k = Math.max(0, Math.min(1, intensity));

  if (effect === "kaleidoscope") {
    const snap = document.createElement("canvas");
    snap.width = outW;
    snap.height = outH;
    snap.getContext("2d")!.drawImage(ctx.canvas, 0, 0);
    const hw = outW / 2;
    const hh = outH / 2;
    ctx.save();
    ctx.globalAlpha = 0.35 + k * 0.65;
    // Top-right mirrored
    ctx.save();
    ctx.translate(outW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(snap, 0, 0, hw, hh, 0, 0, hw, hh);
    ctx.restore();
    // Bottom-left mirrored
    ctx.save();
    ctx.translate(0, outH);
    ctx.scale(1, -1);
    ctx.drawImage(snap, 0, 0, hw, hh, 0, 0, hw, hh);
    ctx.restore();
    // Bottom-right mirrored
    ctx.save();
    ctx.translate(outW, outH);
    ctx.scale(-1, -1);
    ctx.drawImage(snap, 0, 0, hw, hh, 0, 0, hw, hh);
    ctx.restore();
    ctx.restore();
  } else if (effect === "neon-edge") {
    // Fast Sobel-lite glowing neon contour around subjects
    const sw = Math.min(320, outW);
    const sh = Math.max(1, Math.round((outH / outW) * sw));
    if (!state?.fxCanvas) {
      const c = document.createElement("canvas");
      c.width = sw;
      c.height = sh;
      if (state) state.fxCanvas = c;
    }
    const fx = state?.fxCanvas ?? document.createElement("canvas");
    fx.width = sw;
    fx.height = sh;
    const fCtx = fx.getContext("2d", { willReadFrequently: true })!;
    fCtx.drawImage(ctx.canvas, 0, 0, sw, sh);
    const src = fCtx.getImageData(0, 0, sw, sh);
    const out = fCtx.createImageData(sw, sh);
    const sd = src.data;
    const od = out.data;

    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const idx = (y * sw + x) * 4;
        const rIdx = idx + 4;
        const bIdx = ((y + 1) * sw + x) * 4;
        const lumC = sd[idx] * 0.3 + sd[idx + 1] * 0.59 + sd[idx + 2] * 0.11;
        const lumR = sd[rIdx] * 0.3 + sd[rIdx + 1] * 0.59 + sd[rIdx + 2] * 0.11;
        const lumB = sd[bIdx] * 0.3 + sd[bIdx + 1] * 0.59 + sd[bIdx + 2] * 0.11;
        const edge = Math.min(255, (Math.abs(lumC - lumR) + Math.abs(lumC - lumB)) * 2.2);
        if (edge > 34) {
          const hueShift = (x / sw + relT * 0.2) % 1;
          od[idx] = Math.round(edge * (0.2 + 0.8 * hueShift));
          od[idx + 1] = Math.round(edge * 0.9);
          od[idx + 2] = 255;
          od[idx + 3] = Math.min(255, Math.round(edge * 1.4));
        }
      }
    }
    fCtx.putImageData(out, 0, 0);
    ctx.save();
    ctx.fillStyle = `rgba(4, 6, 20, ${0.42 * k})`;
    ctx.fillRect(0, 0, outW, outH);
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = k;
    ctx.drawImage(fx, 0, 0, outW, outH);
    ctx.restore();
  } else if (effect === "sparkle-aura") {
    const cx = (state?.smoothTrackX ?? 0.5) * outW;
    const cy = (state?.smoothTrackY ?? 0.48) * outH;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const pulseR = Math.min(outW, outH) * (0.16 + 0.05 * Math.sin(relT * 5)) * (0.6 + k * 0.6);
    const rg = ctx.createRadialGradient(cx, cy, pulseR * 0.25, cx, cy, pulseR * 1.6);
    rg.addColorStop(0, `rgba(0, 195, 245, ${0.35 * k})`);
    rg.addColorStop(0.55, `rgba(168, 85, 247, ${0.28 * k})`);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, pulseR * 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting energy sparkles around tracked subject
    const count = 10;
    for (let i = 0; i < count; i++) {
      const a = relT * 2.2 + (i * Math.PI * 2) / count;
      const sx = cx + Math.cos(a) * pulseR * (0.85 + 0.25 * Math.sin(relT * 3 + i));
      const sy = cy + Math.sin(a) * pulseR * (0.85 + 0.25 * Math.cos(relT * 3 + i));
      ctx.fillStyle = i % 2 === 0 ? `rgba(34,211,238,${0.8 * k})` : `rgba(250,204,21,${0.8 * k})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 4 + (i % 3) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (effect === "motion-trail") {
    if (state?.prevOutputCanvas && state.prevOutputCanvas.width === outW && state.prevOutputCanvas.height === outH) {
      ctx.save();
      ctx.globalAlpha = 0.42 * k;
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(state.prevOutputCanvas, 0, 0);
      ctx.restore();
    }
    if (state) {
      if (!state.prevOutputCanvas) {
        state.prevOutputCanvas = document.createElement("canvas");
      }
      state.prevOutputCanvas.width = outW;
      state.prevOutputCanvas.height = outH;
      state.prevOutputCanvas.getContext("2d")!.drawImage(ctx.canvas, 0, 0);
    }
  } else if (effect === "light-leak") {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const x1 = outW * (0.2 + 0.25 * Math.sin(relT * 1.3));
    const rg = ctx.createRadialGradient(x1, outH * 0.2, 10, x1, outH * 0.2, outW * 0.65);
    rg.addColorStop(0, `rgba(251, 146, 60, ${0.48 * k})`);
    rg.addColorStop(0.5, `rgba(236, 72, 153, ${0.26 * k})`);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, outW, outH);
    ctx.restore();
  } else if (effect === "bokeh") {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 16; i++) {
      const bx = ((i * 0.19 + relT * 0.05) % 1.1) * outW;
      const by = ((i * 0.31 + Math.sin(relT + i) * 0.06) % 1) * outH;
      const r = 18 + (i % 4) * 14;
      ctx.fillStyle = i % 2 === 0 ? `rgba(253,224,71,${0.18 * k})` : `rgba(56,189,248,${0.18 * k})`;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (effect === "beat-pulse") {
    let beatEnergy = 0;
    if (beatTimesSec && beatTimesSec.length > 0) {
      for (const bt of beatTimesSec) {
        const d = relT - bt;
        if (d >= 0 && d < 0.22) {
          beatEnergy = Math.max(beatEnergy, 1 - d / 0.22);
        }
      }
    } else {
      const mod = (relT * 2) % 1;
      beatEnergy = Math.max(0, 1 - mod * 3);
    }
    if (beatEnergy > 0.05) {
      ctx.save();
      const s = 1 + beatEnergy * 0.07 * k;
      const snap = document.createElement("canvas");
      snap.width = outW;
      snap.height = outH;
      snap.getContext("2d")!.drawImage(ctx.canvas, 0, 0);
      ctx.translate(outW / 2, outH / 2);
      ctx.scale(s, s);
      ctx.drawImage(snap, -outW / 2, -outH / 2);
      ctx.restore();
    }
  } else if (effect === "camera-shake") {
    const snap = document.createElement("canvas");
    snap.width = outW;
    snap.height = outH;
    snap.getContext("2d")!.drawImage(ctx.canvas, 0, 0);
    const ox = Math.sin(relT * 37) * 14 * k;
    const oy = Math.cos(relT * 43) * 10 * k;
    ctx.save();
    ctx.translate(outW / 2 + ox, outH / 2 + oy);
    ctx.scale(1.06, 1.06);
    ctx.drawImage(snap, -outW / 2, -outH / 2);
    ctx.restore();
  } else if (effect === "crt") {
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${0.32 * k})`;
    for (let y = 0; y < outH; y += 3) ctx.fillRect(0, y, outW, 1.2);
    ctx.strokeStyle = `rgba(0, 255, 220, ${0.22 * k})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, outW - 10, outH - 10);
    ctx.restore();
  }
}

export function renderTransitionFrame(
  ctx: CanvasRenderingContext2D,
  prevSnap: HTMLCanvasElement,
  nextSnap: HTMLCanvasElement,
  outW: number,
  outH: number,
  transKind: TransitionKind,
  p: number
): void {
  const prog = Math.max(0, Math.min(1, p));
  ctx.drawImage(prevSnap, 0, 0);
  ctx.save();

  if (transKind === "cross-dissolve") {
    ctx.globalAlpha = prog;
    ctx.drawImage(nextSnap, 0, 0);
  } else if (transKind === "fade") {
    if (prog < 0.5) {
      ctx.fillStyle = `rgba(0,0,0,${prog * 2})`;
      ctx.fillRect(0, 0, outW, outH);
    } else {
      ctx.drawImage(nextSnap, 0, 0);
      ctx.fillStyle = `rgba(0,0,0,${(1 - prog) * 2})`;
      ctx.fillRect(0, 0, outW, outH);
    }
  } else if (transKind === "fade-white") {
    if (prog < 0.5) {
      ctx.fillStyle = `rgba(255,255,255,${prog * 2})`;
      ctx.fillRect(0, 0, outW, outH);
    } else {
      ctx.drawImage(nextSnap, 0, 0);
      ctx.fillStyle = `rgba(255,255,255,${(1 - prog) * 2})`;
      ctx.fillRect(0, 0, outW, outH);
    }
  } else if (transKind === "wipe-left") {
    ctx.beginPath();
    ctx.rect(0, 0, outW * prog, outH);
    ctx.clip();
    ctx.drawImage(nextSnap, 0, 0);
  } else if (transKind === "slide-left") {
    ctx.drawImage(prevSnap, -prog * outW, 0);
    ctx.drawImage(nextSnap, (1 - prog) * outW, 0);
  } else if (transKind === "slide-up") {
    ctx.drawImage(prevSnap, 0, -prog * outH);
    ctx.drawImage(nextSnap, 0, (1 - prog) * outH);
  } else if (transKind === "whip-pan") {
    ctx.filter = `blur(${Math.round(Math.sin(prog * Math.PI) * 14)}px)`;
    ctx.drawImage(prevSnap, -prog * outW, 0);
    ctx.drawImage(nextSnap, (1 - prog) * outW, 0);
  } else if (transKind === "zoom") {
    const s = 0.45 + 0.55 * prog;
    ctx.globalAlpha = prog;
    ctx.translate(outW / 2, outH / 2);
    ctx.scale(s, s);
    ctx.drawImage(nextSnap, -outW / 2, -outH / 2);
  } else if (transKind === "zoom-out") {
    const s = 1.6 - 0.6 * prog;
    ctx.globalAlpha = prog;
    ctx.translate(outW / 2, outH / 2);
    ctx.scale(s, s);
    ctx.drawImage(nextSnap, -outW / 2, -outH / 2);
  } else if (transKind === "spin") {
    ctx.globalAlpha = prog;
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((1 - prog) * Math.PI);
    const s = 0.4 + 0.6 * prog;
    ctx.scale(s, s);
    ctx.drawImage(nextSnap, -outW / 2, -outH / 2);
  } else if (transKind === "shake-cut") {
    const amp = (1 - prog) * 28;
    const base = prog < 0.45 ? prevSnap : nextSnap;
    ctx.drawImage(base, Math.sin(prog * 45) * amp, Math.cos(prog * 35) * amp);
  } else if (transKind === "split-doors") {
    const hw = outW / 2;
    const open = prog * hw;
    ctx.drawImage(nextSnap, 0, 0);
    ctx.drawImage(prevSnap, 0, 0, hw, outH, -open, 0, hw, outH);
    ctx.drawImage(prevSnap, hw, 0, hw, outH, hw + open, 0, hw, outH);
  } else if (transKind === "circle") {
    ctx.beginPath();
    ctx.arc(outW / 2, outH / 2, Math.hypot(outW, outH) * 0.6 * prog, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(nextSnap, 0, 0);
  } else if (transKind === "diamond") {
    const rad = Math.max(outW, outH) * 0.9 * prog;
    ctx.beginPath();
    ctx.moveTo(outW / 2, outH / 2 - rad);
    ctx.lineTo(outW / 2 + rad, outH / 2);
    ctx.lineTo(outW / 2, outH / 2 + rad);
    ctx.lineTo(outW / 2 - rad, outH / 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(nextSnap, 0, 0);
  } else if (transKind === "heart-mask") {
    traceMaskShape(ctx, "heart", outW / 2, outH / 2, Math.max(outW, outH) * 1.45 * prog, outW, outH);
    ctx.clip();
    ctx.drawImage(nextSnap, 0, 0);
  } else {
    // glitch
    ctx.drawImage(nextSnap, (Math.random() - 0.5) * 32 * (1 - prog), 0);
  }

  ctx.restore();
}

export function resolveFontFamilyCss(family?: CaptionFontFamily): string {
  switch (family) {
    case "serif":
      return "Georgia, 'Times New Roman', serif";
    case "mono":
      return "'Courier New', ui-monospace, monospace";
    case "impact":
      return "Impact, 'Arial Black', system-ui, sans-serif";
    case "handwritten":
      return "'Comic Sans MS', 'Segoe Print', cursive";
    default:
      return "system-ui, -apple-system, sans-serif";
  }
}

export function animateTitleTransform(
  anim: TitleAnimationKind,
  localElapsed: number,
  localSpan: number,
  text: string
): { alpha: number; yOff: number; scale: number; displayTxt: string; xJitter: number } {
  const localNorm = localElapsed / Math.max(0.2, localSpan);
  let alpha = 1;
  let yOff = 0;
  let scale = 1;
  let xJitter = 0;
  let displayTxt = text;

  if (anim === "fade") {
    alpha = Math.min(1, localElapsed / 0.35, Math.max(0, (localSpan - localElapsed) / 0.35));
  } else if (anim === "slide-up") {
    const ease = Math.min(1, localElapsed / 0.38);
    yOff = (1 - ease) * 32;
    alpha = ease;
  } else if (anim === "typewriter") {
    const chars = Math.max(1, Math.ceil(text.length * Math.min(1, localNorm * 1.35)));
    displayTxt = text.slice(0, chars);
  } else if (anim === "pop") {
    scale = Math.min(1.06, 0.55 + Math.min(1, localElapsed / 0.22) * 0.51);
  } else if (anim === "bounce") {
    yOff = -Math.abs(Math.sin(localElapsed * 6)) * 12;
  } else if (anim === "zoom-in") {
    scale = 0.85 + localNorm * 0.25;
  } else if (anim === "glitch-text") {
    xJitter = Math.sin(localElapsed * 55) > 0.72 ? (Math.random() - 0.5) * 10 : 0;
  }

  return { alpha, yOff, scale, displayTxt, xJitter };
}
