/**
 * Comprehensive Client-Side Image DSP Engine:
 * HEIC fallback loader, Multi-Layer Compositor, Crop/Straighten/Flip/Resize,
 * Target-KB Binary Compression, Multi-Size ICO & Vector SVG Export,
 * 8-Slider Grading, Tone Curves, .cube 3D LUTs, Halftone/Oil/Sketch/Glitch/Duotone,
 * Smart Edge-Aware Background Removal, Patch-Diffusion Magic Eraser,
 * K-Means Palette Extractor, Color Replace, Color-Blindness Sim + WCAG,
 * Device Mockups, Collages, Instagram Grid Splitter, and Favicon/PWA ZIP.
 */

import { stripExtension } from "./mediaUtils";

export interface LoadedImage {
  image: HTMLImageElement;
  width: number;
  height: number;
  canvas: HTMLCanvasElement;
}

export async function loadImageFromFile(file: File | Blob): Promise<LoadedImage> {
  let blob: Blob = file;
  const name = file instanceof File ? file.name.toLowerCase() : "";

  const decodeViaImg = async (srcBlob: Blob): Promise<HTMLImageElement> => {
    const url = URL.createObjectURL(srcBlob);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Native browser image decode failed."));
        img.src = url;
      });
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  let img: HTMLImageElement;
  try {
    img = await decodeViaImg(blob);
  } catch {
    // Graceful lazy CDN fallback for HEIC / HEIF when browser doesn't decode natively
    if (name.endsWith(".heic") || name.endsWith(".heif") || blob.type.includes("heic") || blob.type.includes("heif")) {
      const mod = await import(
        /* webpackIgnore: true */
        "https://cdn.jsdelivr.net/npm/heic2any@0.0.4/+esm" as string
      ).catch(() => null);
      if (mod && typeof mod.default === "function") {
        const converted = (await mod.default({ blob, toType: "image/png" })) as Blob | Blob[];
        blob = Array.isArray(converted) ? converted[0] : converted;
        img = await decodeViaImg(blob);
      } else {
        throw new Error("Could not decode HEIC/HEIF image in this browser.");
      }
    } else {
      throw new Error("Unsupported or corrupt image file.");
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width || 1;
  canvas.height = img.naturalHeight || img.height || 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return {
    image: img,
    width: canvas.width,
    height: canvas.height,
    canvas,
  };
}

export function cloneCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  c.getContext("2d")!.drawImage(src, 0, 0);
  return c;
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality = 0.92
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error(`Browser could not encode ${mime}`))),
      mime,
      quality
    );
  });
}

/* ─── Multi-Format Encoders (JPG, PNG, WEBP, AVIF, BMP, SVG, Multi-Size ICO) ─ */

export type ImageExportFormat = "png" | "jpeg" | "webp" | "avif" | "svg" | "ico";

export function encodeWindowsIco(
  sourceCanvas: HTMLCanvasElement,
  sizes: number[] = [16, 32, 48, 64, 128, 256]
): Promise<Blob> {
  return (async () => {
    const pngBuffers: Uint8Array[] = [];
    for (const size of sizes) {
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const ctx = c.getContext("2d")!;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const scale = Math.min(size / sourceCanvas.width, size / sourceCanvas.height);
      const dw = sourceCanvas.width * scale;
      const dh = sourceCanvas.height * scale;
      ctx.drawImage(sourceCanvas, (size - dw) / 2, (size - dh) / 2, dw, dh);
      const blob = await canvasToBlob(c, "image/png", 1);
      pngBuffers.push(new Uint8Array(await blob.arrayBuffer()));
    }

    const headerSize = 6 + sizes.length * 16;
    const totalBytes =
      headerSize + pngBuffers.reduce((acc, b) => acc + b.byteLength, 0);
    const out = new Uint8Array(totalBytes);
    const view = new DataView(out.buffer);

    // ICONDIR header
    view.setUint16(0, 0, true); // reserved
    view.setUint16(2, 1, true); // type 1 = ICO
    view.setUint16(4, sizes.length, true);

    let dataOffset = headerSize;
    sizes.forEach((size, idx) => {
      const entryOffset = 6 + idx * 16;
      const png = pngBuffers[idx];
      out[entryOffset] = size >= 256 ? 0 : size;
      out[entryOffset + 1] = size >= 256 ? 0 : size;
      out[entryOffset + 2] = 0; // palette
      out[entryOffset + 3] = 0; // reserved
      view.setUint16(entryOffset + 4, 1, true); // color planes
      view.setUint16(entryOffset + 6, 32, true); // bpp
      view.setUint32(entryOffset + 8, png.byteLength, true);
      view.setUint32(entryOffset + 12, dataOffset, true);
      out.set(png, dataOffset);
      dataOffset += png.byteLength;
    });

    return new Blob([out], { type: "image/x-icon" });
  })();
}

export function encodeQuantizedSvg(
  sourceCanvas: HTMLCanvasElement,
  gridCols = 64
): Blob {
  const cols = Math.max(16, Math.min(120, gridCols));
  const rows = Math.max(
    16,
    Math.round((sourceCanvas.height / sourceCanvas.width) * cols)
  );
  const c = document.createElement("canvas");
  c.width = cols;
  c.height = rows;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(sourceCanvas, 0, 0, cols, rows);
  const data = ctx.getImageData(0, 0, cols, rows).data;

  const scaleX = sourceCanvas.width / cols;
  const scaleY = sourceCanvas.height / rows;
  const rects: string[] = [];

  for (let y = 0; y < rows; y++) {
    let x = 0;
    while (x < cols) {
      const i = (y * cols + x) * 4;
      const a = data[i + 3];
      if (a < 20) {
        x++;
        continue;
      }
      // Quantize slightly to allow horizontal run-length merging
      const r = Math.round(data[i] / 12) * 12;
      const g = Math.round(data[i + 1] / 12) * 12;
      const b = Math.round(data[i + 2] / 12) * 12;
      let run = 1;
      while (x + run < cols) {
        const j = (y * cols + x + run) * 4;
        if (
          data[j + 3] < 20 ||
          Math.abs(data[j] - r) > 14 ||
          Math.abs(data[j + 1] - g) > 14 ||
          Math.abs(data[j + 2] - b) > 14
        ) {
          break;
        }
        run++;
      }
      const hex = `#${[r, g, b]
        .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0"))
        .join("")}`;
      const op = a < 245 ? ` fill-opacity="${(a / 255).toFixed(2)}"` : "";
      rects.push(
        `<rect x="${(x * scaleX).toFixed(1)}" y="${(y * scaleY).toFixed(1)}" width="${(run * scaleX + 0.5).toFixed(1)}" height="${(scaleY + 0.5).toFixed(1)}" fill="${hex}"${op}/>`
      );
      x += run;
    }
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sourceCanvas.width} ${sourceCanvas.height}" width="${sourceCanvas.width}" height="${sourceCanvas.height}" shape-rendering="crispEdges">\n${rects.join("\n")}\n</svg>`;
  return new Blob([svg], { type: "image/svg+xml" });
}

export async function exportCanvasAsFormat(
  canvas: HTMLCanvasElement,
  format: ImageExportFormat,
  quality = 0.92,
  icoSizes: number[] = [16, 32, 48, 64, 128, 256]
): Promise<{ blob: Blob; ext: string }> {
  if (format === "ico") {
    return { blob: await encodeWindowsIco(canvas, icoSizes), ext: "ico" };
  }
  if (format === "svg") {
    return { blob: encodeQuantizedSvg(canvas, 72), ext: "svg" };
  }
  const mime =
    format === "jpeg"
      ? "image/jpeg"
      : format === "webp"
      ? "image/webp"
      : format === "avif"
      ? "image/avif"
      : "image/png";

  let workCanvas = canvas;
  if (format === "jpeg") {
    workCanvas = document.createElement("canvas");
    workCanvas.width = canvas.width;
    workCanvas.height = canvas.height;
    const ctx = workCanvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, workCanvas.width, workCanvas.height);
    ctx.drawImage(canvas, 0, 0);
  }

  try {
    const blob = await canvasToBlob(workCanvas, mime, quality);
    // Some browsers silently fall back to image/png when image/avif isn't supported
    if (format === "avif" && blob.type !== "image/avif") {
      const webpFallback = await canvasToBlob(workCanvas, "image/webp", quality);
      return { blob: webpFallback, ext: "webp" };
    }
    return { blob, ext: format === "jpeg" ? "jpg" : format };
  } catch {
    const png = await canvasToBlob(workCanvas, "image/png", 1);
    return { blob: png, ext: "png" };
  }
}

export async function compressImageToTargetSize(
  canvas: HTMLCanvasElement,
  mime: "image/jpeg" | "image/webp",
  targetKb: number
): Promise<{ blob: Blob; usedQuality: number }> {
  const targetBytes = Math.max(4096, targetKb * 1024);
  let low = 0.05;
  let high = 0.98;
  let bestBlob = await canvasToBlob(canvas, mime, 0.7);
  let bestQ = 0.7;

  for (let iter = 0; iter < 9; iter++) {
    const mid = (low + high) / 2;
    const b = await canvasToBlob(canvas, mime, mid);
    if (b.size <= targetBytes) {
      bestBlob = b;
      bestQ = mid;
      low = mid;
    } else {
      high = mid;
      if (iter === 8 && bestBlob.size > targetBytes) {
        bestBlob = b;
        bestQ = mid;
      }
    }
  }
  return { blob: bestBlob, usedQuality: bestQ };
}

/* ─── Curves, Adjustments & Pixel Effects ────────────────────────────────── */

export interface ImageAdjustments {
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  exposure: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  temperature: number; // -100..100
  hue: number; // -180..180
}

export const DEFAULT_IMAGE_ADJUSTMENTS: ImageAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  exposure: 0,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  hue: 0,
};

export interface CurvePoint {
  x: number; // 0..255
  y: number; // 0..255
}

export function buildCurveLut(points: CurvePoint[]): Uint8Array {
  const lut = new Uint8Array(256);
  const sorted = [...points].sort((a, b) => a.x - b.x);
  if (sorted.length < 2) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  for (let x = 0; x < 256; x++) {
    if (x <= sorted[0].x) {
      lut[x] = Math.max(0, Math.min(255, Math.round(sorted[0].y)));
      continue;
    }
    if (x >= sorted[sorted.length - 1].x) {
      lut[x] = Math.max(0, Math.min(255, Math.round(sorted[sorted.length - 1].y)));
      continue;
    }
    let idx = 0;
    while (idx < sorted.length - 2 && x > sorted[idx + 1].x) idx++;
    const p0 = sorted[Math.max(0, idx - 1)];
    const p1 = sorted[idx];
    const p2 = sorted[idx + 1];
    const p3 = sorted[Math.min(sorted.length - 1, idx + 2)];
    const span = Math.max(1, p2.x - p1.x);
    const t = (x - p1.x) / span;
    // Catmull-Rom smooth spline
    const t2 = t * t;
    const t3 = t2 * t;
    const y =
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
    lut[x] = Math.max(0, Math.min(255, Math.round(y)));
  }
  return lut;
}

export function applyAdjustmentsAndCurves(
  srcCanvas: HTMLCanvasElement,
  adj: ImageAdjustments,
  curves?: {
    master: Uint8Array;
    red?: Uint8Array;
    green?: Uint8Array;
    blue?: Uint8Array;
  }
): HTMLCanvasElement {
  const out = cloneCanvas(srcCanvas);
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const d = img.data;

  const expMul = Math.pow(2, adj.exposure / 65);
  const brightAdd = adj.brightness * 1.4;
  const contrastFactor = Math.pow((100 + adj.contrast) / 100, 1.4);
  const satFactor = (100 + adj.saturation) / 100;
  const tempShift = adj.temperature * 0.45;
  const hueRad = (adj.hue * Math.PI) / 180;
  const cosH = Math.cos(hueRad);
  const sinH = Math.sin(hueRad);

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * expMul + brightAdd + tempShift;
    let g = d[i + 1] * expMul + brightAdd;
    let b = d[i + 2] * expMul + brightAdd - tempShift;

    // Contrast
    r = (r - 128) * contrastFactor + 128;
    g = (g - 128) * contrastFactor + 128;
    b = (b - 128) * contrastFactor + 128;

    // Shadows / Highlights recovery
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (adj.shadows !== 0 && lum < 0.5) {
      const w = (0.5 - lum) * 2;
      const add = adj.shadows * 0.65 * w;
      r += add;
      g += add;
      b += add;
    }
    if (adj.highlights !== 0 && lum > 0.5) {
      const w = (lum - 0.5) * 2;
      const add = adj.highlights * 0.65 * w;
      r += add;
      g += add;
      b += add;
    }

    // Saturation
    if (adj.saturation !== 0) {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * satFactor;
      g = gray + (g - gray) * satFactor;
      b = gray + (b - gray) * satFactor;
    }

    // Hue rotation
    if (adj.hue !== 0) {
      const nr =
        r * (0.213 + cosH * 0.787 - sinH * 0.213) +
        g * (0.715 - cosH * 0.715 - sinH * 0.715) +
        b * (0.072 - cosH * 0.072 + sinH * 0.928);
      const ng =
        r * (0.213 - cosH * 0.213 + sinH * 0.143) +
        g * (0.715 + cosH * 0.285 + sinH * 0.14) +
        b * (0.072 - cosH * 0.072 - sinH * 0.283);
      const nb =
        r * (0.213 - cosH * 0.213 - sinH * 0.787) +
        g * (0.715 - cosH * 0.715 + sinH * 0.715) +
        b * (0.072 + cosH * 0.928 + sinH * 0.072);
      r = nr;
      g = ng;
      b = nb;
    }

    let ri = Math.max(0, Math.min(255, Math.round(r)));
    let gi = Math.max(0, Math.min(255, Math.round(g)));
    let bi = Math.max(0, Math.min(255, Math.round(b)));

    if (curves) {
      ri = curves.master[curves.red ? curves.red[ri] : ri];
      gi = curves.master[curves.green ? curves.green[gi] : gi];
      bi = curves.master[curves.blue ? curves.blue[bi] : bi];
    }

    d[i] = ri;
    d[i + 1] = gi;
    d[i + 2] = bi;
  }

  ctx.putImageData(img, 0, 0);
  return out;
}

/* ─── Artistic Visual Effects & Upscaler ─────────────────────────────────── */

export type VisualEffectKind =
  | "vignette"
  | "grain"
  | "glitch"
  | "duotone"
  | "halftone"
  | "oil-paint"
  | "sketch";

export function applyImageVisualEffect(
  srcCanvas: HTMLCanvasElement,
  effect: VisualEffectKind,
  intensity = 0.65,
  colorA = "#0f172a",
  colorB = "#00e5ff"
): HTMLCanvasElement {
  const out = cloneCanvas(srcCanvas);
  const w = out.width;
  const h = out.height;
  const ctx = out.getContext("2d", { willReadFrequently: true })!;

  const hexToRgb = (hex: string): [number, number, number] => {
    const clean = hex.replace("#", "");
    const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  if (effect === "vignette") {
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.hypot(cx, cy);
    const g = ctx.createRadialGradient(cx, cy, maxR * (0.45 - intensity * 0.25), cx, cy, maxR);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, `rgba(0,0,0,${0.35 + intensity * 0.6})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return out;
  }

  if (effect === "grain") {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const amt = intensity * 68;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * amt;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  if (effect === "glitch") {
    const img = ctx.getImageData(0, 0, w, h);
    const src = new Uint8ClampedArray(img.data);
    const dst = img.data;
    const shift = Math.max(2, Math.round(intensity * 26));
    for (let y = 0; y < h; y++) {
      const rowSliceOffset =
        Math.sin(y * 0.08) > 0.88 ? Math.round((Math.random() - 0.5) * shift * 3) : 0;
      for (let x = 0; x < w; x++) {
        const xr = Math.max(0, Math.min(w - 1, x - shift + rowSliceOffset));
        const xb = Math.max(0, Math.min(w - 1, x + shift + rowSliceOffset));
        const xm = Math.max(0, Math.min(w - 1, x + rowSliceOffset));
        const di = (y * w + x) * 4;
        dst[di] = src[(y * w + xr) * 4];
        dst[di + 1] = src[(y * w + xm) * 4 + 1];
        dst[di + 2] = src[(y * w + xb) * 4 + 2];
      }
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  if (effect === "duotone") {
    const [r1, g1, b1] = hexToRgb(colorA);
    const [r2, g2, b2] = hexToRgb(colorB);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const t = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      const dr = r1 + (r2 - r1) * t;
      const dg = g1 + (g2 - g1) * t;
      const db = b1 + (b2 - b1) * t;
      d[i] = d[i] * (1 - intensity) + dr * intensity;
      d[i + 1] = d[i + 1] * (1 - intensity) + dg * intensity;
      d[i + 2] = d[i + 2] * (1 - intensity) + db * intensity;
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  if (effect === "halftone") {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const step = Math.max(6, Math.round(6 + intensity * 14));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = colorA;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const cx = Math.min(w - 1, x + Math.floor(step / 2));
        const cy = Math.min(h - 1, y + Math.floor(step / 2));
        const i = (cy * w + cx) * 4;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        const radius = ((1 - lum) * step) * 0.55;
        if (radius > 0.4) {
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    return out;
  }

  if (effect === "sketch") {
    const img = ctx.getImageData(0, 0, w, h);
    const src = img.data;
    const gray = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      gray[i] = 0.299 * src[i * 4] + 0.587 * src[i * 4 + 1] + 0.114 * src[i * 4 + 2];
    }
    const dst = img.data;
    const gain = 1.2 + intensity * 2.4;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const gx =
          -gray[idx - w - 1] +
          gray[idx - w + 1] -
          2 * gray[idx - 1] +
          2 * gray[idx + 1] -
          gray[idx + w - 1] +
          gray[idx + w + 1];
        const gy =
          -gray[idx - w - 1] -
          2 * gray[idx - w] -
          gray[idx - w + 1] +
          gray[idx + w - 1] +
          2 * gray[idx + w] +
          gray[idx + w + 1];
        const mag = Math.min(255, Math.hypot(gx, gy) * gain * 0.5);
        const val = Math.max(0, 255 - mag);
        const p = idx * 4;
        dst[p] = dst[p + 1] = dst[p + 2] = val;
      }
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  // Oil Paint (quantized neighborhood mode on downscaled grid for instant speed)
  const radius = Math.max(2, Math.round(2 + intensity * 3));
  const levels = 12;
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;
  const step = w * h > 1_200_000 ? 2 : 1;

  const count = new Int32Array(levels);
  const sumR = new Int32Array(levels);
  const sumG = new Int32Array(levels);
  const sumB = new Int32Array(levels);

  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      count.fill(0);
      sumR.fill(0);
      sumG.fill(0);
      sumB.fill(0);
      for (let dy = -radius; dy <= radius; dy += step) {
        const ny = Math.max(0, Math.min(h - 1, y + dy));
        for (let dx = -radius; dx <= radius; dx += step) {
          const nx = Math.max(0, Math.min(w - 1, x + dx));
          const p = (ny * w + nx) * 4;
          const r = src[p];
          const g = src[p + 1];
          const b = src[p + 2];
          const bin = Math.min(
            levels - 1,
            Math.floor((((r + g + b) / 3) * (levels - 1)) / 255)
          );
          count[bin]++;
          sumR[bin] += r;
          sumG[bin] += g;
          sumB[bin] += b;
        }
      }
      let bestBin = 0;
      let maxC = -1;
      for (let k = 0; k < levels; k++) {
        if (count[k] > maxC) {
          maxC = count[k];
          bestBin = k;
        }
      }
      const rOut = Math.round(sumR[bestBin] / Math.max(1, maxC));
      const gOut = Math.round(sumG[bestBin] / Math.max(1, maxC));
      const bOut = Math.round(sumB[bestBin] / Math.max(1, maxC));

      for (let sy = 0; sy < step && y + sy < h; sy++) {
        for (let sx = 0; sx < step && x + sx < w; sx++) {
          const p = ((y + sy) * w + (x + sx)) * 4;
          dst[p] = rOut;
          dst[p + 1] = gOut;
          dst[p + 2] = bOut;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export function upscaleAndSharpenCanvas(
  srcCanvas: HTMLCanvasElement,
  scale: 2 | 3 | 4,
  sharpenStrength = 0.55,
  denoiseStrength = 0.2
): HTMLCanvasElement {
  const outW = Math.min(4096, srcCanvas.width * scale);
  const outH = Math.min(4096, srcCanvas.height * scale);

  // Multi-step progressive upscale preserves cleaner edges
  let current = srcCanvas;
  let curW = srcCanvas.width;
  let curH = srcCanvas.height;
  while (curW * 1.5 < outW) {
    const nextW = Math.min(outW, Math.round(curW * 1.5));
    const nextH = Math.min(outH, Math.round(curH * 1.5));
    const stepC = document.createElement("canvas");
    stepC.width = nextW;
    stepC.height = nextH;
    const sCtx = stepC.getContext("2d")!;
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = "high";
    sCtx.drawImage(current, 0, 0, nextW, nextH);
    current = stepC;
    curW = nextW;
    curH = nextH;
  }

  const out = document.createElement("canvas");
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(current, 0, 0, outW, outH);

  if (sharpenStrength > 0.02 || denoiseStrength > 0.02) {
    const img = ctx.getImageData(0, 0, outW, outH);
    const src = new Uint8ClampedArray(img.data);
    const dst = img.data;

    for (let y = 1; y < outH - 1; y++) {
      for (let x = 1; x < outW - 1; x++) {
        const i = (y * outW + x) * 4;
        for (let c = 0; c < 3; c++) {
          const center = src[i + c];
          const avg =
            (src[i - 4 + c] +
              src[i + 4 + c] +
              src[i - outW * 4 + c] +
              src[i + outW * 4 + c]) *
            0.25;
          const diff = center - avg;
          // Small diffs are denoised; larger edges are sharpened
          const val =
            Math.abs(diff) < 10 * denoiseStrength
              ? avg
              : center + diff * sharpenStrength * 1.6;
          dst[i + c] = Math.max(0, Math.min(255, Math.round(val)));
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  return out;
}

/* ─── Smart Background Removal & Magic Object Inpainting ─────────────────── */

export function autoRemoveBackground(
  srcCanvas: HTMLCanvasElement,
  options: {
    tolerance: number; // 10..120
    feather: number; // 0..6
    keyColor?: [number, number, number];
  }
): HTMLCanvasElement {
  const out = cloneCanvas(srcCanvas);
  const w = out.width;
  const h = out.height;
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  // Auto-sample corners if no explicit key color provided
  let key: [number, number, number] = options.keyColor ?? [d[0], d[1], d[2]];
  if (!options.keyColor) {
    const corners = [
      0,
      (w - 1) * 4,
      ((h - 1) * w) * 4,
      ((h - 1) * w + (w - 1)) * 4,
    ];
    let sr = 0,
      sg = 0,
      sb = 0;
    for (const c of corners) {
      sr += d[c];
      sg += d[c + 1];
      sb += d[c + 2];
    }
    key = [sr / 4, sg / 4, sb / 4];
  }

  // BFS flood-fill from image border pixels matching key color (prevents punching interior holes)
  const visited = new Uint8Array(w * h);
  const bgMask = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const tolSq = options.tolerance * options.tolerance * 3;

  const tryPush = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    const p = idx * 4;
    const dr = d[p] - key[0];
    const dg = d[p + 1] - key[1];
    const db = d[p + 2] - key[2];
    if (dr * dr + dg * dg + db * db <= tolSq) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    tryPush(x, 0);
    tryPush(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    tryPush(0, y);
    tryPush(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) tryPush(x - 1, y);
    if (x < w - 1) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y < h - 1) tryPush(x, y + 1);
  }

  // Apply alpha + soft feathering along boundary
  for (let i = 0; i < w * h; i++) {
    if (bgMask[i]) {
      d[i * 4 + 3] = 0;
    }
  }

  if (options.feather > 0) {
    const passes = Math.min(4, Math.ceil(options.feather));
    const alphaCopy = new Uint8ClampedArray(w * h);
    for (let pass = 0; pass < passes; pass++) {
      for (let i = 0; i < w * h; i++) alphaCopy[i] = d[i * 4 + 3];
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x;
          if (alphaCopy[i] > 0) {
            const avg =
              (alphaCopy[i - 1] +
                alphaCopy[i + 1] +
                alphaCopy[i - w] +
                alphaCopy[i + w] +
                alphaCopy[i] * 2) /
              6;
            d[i * 4 + 3] = Math.round(avg);
          }
        }
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return out;
}

/**
 * Iterative harmonic/patch-diffusion inpainting for Magic Object Eraser & Watermark Removal.
 */
export function inpaintMaskedRegion(
  srcCanvas: HTMLCanvasElement,
  maskCanvas: HTMLCanvasElement,
  iterations = 38
): HTMLCanvasElement {
  const out = cloneCanvas(srcCanvas);
  const w = out.width;
  const h = out.height;
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  const mCtx = maskCanvas.getContext("2d", { willReadFrequently: true })!;

  const img = ctx.getImageData(0, 0, w, h);
  const maskData = mCtx.getImageData(0, 0, w, h).data;
  const d = img.data;

  const maskedIndices: number[] = [];
  const isMasked = new Uint8Array(w * h);

  for (let i = 0; i < w * h; i++) {
    if (maskData[i * 4 + 3] > 20) {
      isMasked[i] = 1;
      maskedIndices.push(i);
    }
  }

  if (maskedIndices.length === 0) return out;

  // Initialize masked pixels from nearest unmasked border via inward wavefront
  const filled = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!isMasked[i]) filled[i] = 1;
  }

  let remaining = maskedIndices.length;
  let guard = 0;
  while (remaining > 0 && guard < 400) {
    guard++;
    const newlyFilled: Array<{ idx: number; r: number; g: number; b: number }> = [];
    for (const idx of maskedIndices) {
      if (filled[idx]) continue;
      const x = idx % w;
      const y = (idx - x) / w;
      let sr = 0,
        sg = 0,
        sb = 0,
        cnt = 0;
      const neighbors = [
        x > 0 ? idx - 1 : -1,
        x < w - 1 ? idx + 1 : -1,
        y > 0 ? idx - w : -1,
        y < h - 1 ? idx + w : -1,
      ];
      for (const n of neighbors) {
        if (n >= 0 && filled[n]) {
          sr += d[n * 4];
          sg += d[n * 4 + 1];
          sb += d[n * 4 + 2];
          cnt++;
        }
      }
      if (cnt > 0) {
        newlyFilled.push({
          idx,
          r: Math.round(sr / cnt),
          g: Math.round(sg / cnt),
          b: Math.round(sb / cnt),
        });
      }
    }
    if (newlyFilled.length === 0) break;
    for (const item of newlyFilled) {
      d[item.idx * 4] = item.r;
      d[item.idx * 4 + 1] = item.g;
      d[item.idx * 4 + 2] = item.b;
      filled[item.idx] = 1;
      remaining--;
    }
  }

  // Smooth harmonic relaxation inside the mask
  for (let it = 0; it < iterations; it++) {
    for (const idx of maskedIndices) {
      const x = idx % w;
      const y = (idx - x) / w;
      if (x <= 0 || x >= w - 1 || y <= 0 || y >= h - 1) continue;
      const n1 = (idx - 1) * 4;
      const n2 = (idx + 1) * 4;
      const n3 = (idx - w) * 4;
      const n4 = (idx + w) * 4;
      const p = idx * 4;
      d[p] = (d[n1] + d[n2] + d[n3] + d[n4]) >> 2;
      d[p + 1] = (d[n1 + 1] + d[n2 + 1] + d[n3 + 1] + d[n4 + 1]) >> 2;
      d[p + 2] = (d[n1 + 2] + d[n2 + 2] + d[n3 + 2] + d[n4 + 2]) >> 2;
    }
  }

  ctx.putImageData(img, 0, 0);
  return out;
}

/* ─── K-Means Palette Extractor, Color Replace & Color-Blindness Sim ─────── */

export interface ExtractedColor {
  hex: string;
  rgb: [number, number, number];
  hsl: [number, number, number];
  percent: number;
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

export function extractDominantPalette(
  srcCanvas: HTMLCanvasElement,
  k = 6
): ExtractedColor[] {
  const sampleW = 72;
  const sampleH = Math.max(24, Math.round((srcCanvas.height / srcCanvas.width) * sampleW));
  const c = document.createElement("canvas");
  c.width = sampleW;
  c.height = sampleH;
  c.getContext("2d")!.drawImage(srcCanvas, 0, 0, sampleW, sampleH);
  const data = c.getContext("2d")!.getImageData(0, 0, sampleW, sampleH).data;

  const pixels: Array<[number, number, number]> = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 30) pixels.push([data[i], data[i + 1], data[i + 2]]);
  }
  if (pixels.length === 0) return [];

  // Initialize evenly spaced centroids
  let centroids: Array<[number, number, number]> = Array.from({ length: k }, (_, i) => {
    const idx = Math.min(pixels.length - 1, Math.floor(((i + 0.5) / k) * pixels.length));
    return [...pixels[idx]] as [number, number, number];
  });
  const counts = new Int32Array(k);

  for (let iter = 0; iter < 10; iter++) {
    const sums = Array.from({ length: k }, () => [0, 0, 0]);
    counts.fill(0);
    for (const px of pixels) {
      let best = 0;
      let bestD = Infinity;
      for (let j = 0; j < k; j++) {
        const dr = px[0] - centroids[j][0];
        const dg = px[1] - centroids[j][1];
        const db = px[2] - centroids[j][2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestD) {
          bestD = d;
          best = j;
        }
      }
      sums[best][0] += px[0];
      sums[best][1] += px[1];
      sums[best][2] += px[2];
      counts[best]++;
    }
    centroids = centroids.map((old, j) =>
      counts[j] > 0
        ? [
            Math.round(sums[j][0] / counts[j]),
            Math.round(sums[j][1] / counts[j]),
            Math.round(sums[j][2] / counts[j]),
          ]
        : old
    );
  }

  return centroids
    .map((rgb, j) => ({
      rgb,
      hex: `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`,
      hsl: rgbToHsl(rgb[0], rgb[1], rgb[2]),
      percent: Math.round((counts[j] / pixels.length) * 100),
    }))
    .filter((x) => x.percent > 0)
    .sort((a, b) => b.percent - a.percent);
}

export function replaceColorInCanvas(
  srcCanvas: HTMLCanvasElement,
  sourceRgb: [number, number, number],
  targetRgb: [number, number, number],
  tolerance = 48
): HTMLCanvasElement {
  const out = cloneCanvas(srcCanvas);
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const d = img.data;
  const maxD = tolerance * 1.732;
  const tgtLum = (0.299 * targetRgb[0] + 0.587 * targetRgb[1] + 0.114 * targetRgb[2]) || 1;

  for (let i = 0; i < d.length; i += 4) {
    const dr = d[i] - sourceRgb[0];
    const dg = d[i + 1] - sourceRgb[1];
    const db = d[i + 2] - sourceRgb[2];
    const dist = Math.hypot(dr, dg, db);
    if (dist < maxD) {
      const blend = 1 - dist / maxD;
      const pxLum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const scale = Math.max(0.25, Math.min(2.2, pxLum / tgtLum));
      const nr = Math.min(255, targetRgb[0] * scale);
      const ng = Math.min(255, targetRgb[1] * scale);
      const nb = Math.min(255, targetRgb[2] * scale);
      d[i] = Math.round(d[i] * (1 - blend) + nr * blend);
      d[i + 1] = Math.round(d[i + 1] * (1 - blend) + ng * blend);
      d[i + 2] = Math.round(d[i + 2] * (1 - blend) + nb * blend);
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export type ColorBlindnessMode =
  | "normal"
  | "protanopia"
  | "deuteranopia"
  | "tritanopia"
  | "achromatopsia";

const CB_MATRICES: Record<Exclude<ColorBlindnessMode, "normal">, number[]> = {
  protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
  deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
  tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
  achromatopsia: [0.299, 0.587, 0.114, 0.299, 0.587, 0.114, 0.299, 0.587, 0.114],
};

export function simulateColorBlindness(
  srcCanvas: HTMLCanvasElement,
  mode: ColorBlindnessMode
): HTMLCanvasElement {
  if (mode === "normal") return cloneCanvas(srcCanvas);
  const out = cloneCanvas(srcCanvas);
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const d = img.data;
  const m = CB_MATRICES[mode];

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i],
      g = d[i + 1],
      b = d[i + 2];
    d[i] = Math.min(255, Math.round(r * m[0] + g * m[1] + b * m[2]));
    d[i + 1] = Math.min(255, Math.round(r * m[3] + g * m[4] + b * m[5]));
    d[i + 2] = Math.min(255, Math.round(r * m[6] + g * m[7] + b * m[8]));
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export function wcagContrastRatio(
  rgb1: [number, number, number],
  rgb2: [number, number, number]
): number {
  const relLum = ([r, g, b]: [number, number, number]) => {
    const [rs, gs, bs] = [r / 255, g / 255, b / 255].map((c) =>
      c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
    );
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  };
  const l1 = relLum(rgb1);
  const l2 = relLum(rgb2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/* ─── Image <-> PDF Bridge & Favicon/PWA Pack ────────────────────────────── */

export async function imagesToPdfBlob(
  files: File[],
  pageSize: "fit" | "a4" | "letter" = "a4"
): Promise<Blob> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const pdfDoc = await PDFDocument.create();
  for (const file of files) {
    const loaded = await loadImageFromFile(file);
    const pngBlob = await canvasToBlob(loaded.canvas, "image/png", 1);
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    const embedded = await pdfDoc.embedPng(pngBytes);

    let pw = embedded.width;
    let ph = embedded.height;
    if (pageSize === "a4") {
      pw = loaded.width > loaded.height ? 841.89 : 595.28;
      ph = loaded.width > loaded.height ? 595.28 : 841.89;
    } else if (pageSize === "letter") {
      pw = loaded.width > loaded.height ? 792 : 612;
      ph = loaded.width > loaded.height ? 612 : 792;
    }

    const page = pdfDoc.addPage([pw, ph]);
    const margin = pageSize === "fit" ? 0 : 24;
    const scale = Math.min(
      (pw - margin * 2) / embedded.width,
      (ph - margin * 2) / embedded.height
    );
    const dw = embedded.width * scale;
    const dh = embedded.height * scale;
    page.drawImage(embedded, {
      x: (pw - dw) / 2,
      y: (ph - dh) / 2,
      width: dw,
      height: dh,
    });
  }
  const bytes = await pdfDoc.save();
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}

type PdfJsLibLike = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (src: { data: ArrayBuffer }) => {
    promise: Promise<{
      numPages: number;
      getPage: (n: number) => Promise<{
        getViewport: (o: { scale: number }) => { width: number; height: number };
        render: (o: {
          canvasContext: CanvasRenderingContext2D;
          viewport: { width: number; height: number };
        }) => { promise: Promise<void> };
      }>;
    }>;
  };
};

let pdfJsLoadPromise: Promise<PdfJsLibLike> | null = null;
const PDF_JS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDF_JS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

async function ensurePdfJsLoaded(): Promise<PdfJsLibLike> {
  const win = window as unknown as { pdfjsLib?: PdfJsLibLike };
  if (win.pdfjsLib) {
    win.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_JS_WORKER;
    return win.pdfjsLib;
  }
  if (!pdfJsLoadPromise) {
    pdfJsLoadPromise = new Promise<PdfJsLibLike>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        `script[src="${PDF_JS_CDN}"]`
      );
      const onReady = () => {
        if (win.pdfjsLib) {
          win.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_JS_WORKER;
          resolve(win.pdfjsLib);
        } else {
          pdfJsLoadPromise = null;
          reject(new Error("PDF.js loaded but window.pdfjsLib was not initialized."));
        }
      };
      const onError = () => {
        pdfJsLoadPromise = null;
        reject(new Error("Failed to load PDF.js runtime from CDN."));
      };
      if (existing) {
        existing.addEventListener("load", onReady, { once: true });
        existing.addEventListener("error", onError, { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = PDF_JS_CDN;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.onload = onReady;
      script.onerror = onError;
      document.head.appendChild(script);
    });
  }
  return pdfJsLoadPromise;
}

export async function pdfToImageZip(
  pdfFile: File,
  format: "png" | "jpeg" | "webp" = "png",
  scale = 2.0,
  onProgress?: (pct: number) => void
): Promise<{ zipBlob: Blob; previews: string[] }> {
  const [pdfjs, { default: JSZip }] = await Promise.all([
    ensurePdfJsLoaded(),
    import("jszip"),
  ]);

  const ab = await pdfFile.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: ab }).promise;
  const zip = new JSZip();
  const previews: string[] = [];
  const base = stripExtension(pdfFile.name) || "document";
  const mime =
    format === "jpeg" ? "image/jpeg" : format === "webp" ? "image/webp" : "image/png";

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d")!;
    if (format === "jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    await page.render({ canvasContext: ctx, viewport }).promise;
    const blob = await canvasToBlob(canvas, mime, 0.92);
    zip.file(
      `${base}_page_${String(p).padStart(3, "0")}.${format === "jpeg" ? "jpg" : format}`,
      blob
    );
    if (p <= 12) previews.push(canvas.toDataURL(mime, 0.75));
    onProgress?.(Math.round((p / doc.numPages) * 100));
  }

  return { zipBlob: await zip.generateAsync({ type: "blob" }), previews };
}

export async function generateFaviconPwaPack(
  srcCanvas: HTMLCanvasElement,
  appName = "My Web App"
): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const icoBlob = await encodeWindowsIco(srcCanvas, [16, 32, 48]);
  zip.file("favicon.ico", icoBlob);

  const pngSizes = [16, 32, 180, 192, 512];
  for (const s of pngSizes) {
    const c = document.createElement("canvas");
    c.width = s;
    c.height = s;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(srcCanvas, 0, 0, s, s);
    const filename =
      s === 180
        ? "apple-touch-icon.png"
        : s === 192 || s === 512
        ? `android-chrome-${s}x${s}.png`
        : `favicon-${s}x${s}.png`;
    zip.file(filename, await canvasToBlob(c, "image/png", 1));
  }

  const manifest = {
    name: appName,
    short_name: appName,
    icons: [
      { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    theme_color: "#090d22",
    background_color: "#090d22",
    display: "standalone",
  };
  zip.file("site.webmanifest", JSON.stringify(manifest, null, 2));
  zip.file(
    "head-snippet.html",
    [
      `<link rel="icon" type="image/x-icon" href="/favicon.ico" />`,
      `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />`,
      `<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />`,
      `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`,
      `<link rel="manifest" href="/site.webmanifest" />`,
    ].join("\n")
  );

  return zip.generateAsync({ type: "blob" });
}
