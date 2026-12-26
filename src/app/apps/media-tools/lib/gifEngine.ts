/**
 * Client-side Animated GIF Decoder & Encoder engine powered by omggif + gifenc.
 */

import { stripExtension } from "./mediaUtils";
import { seekVideoSafely } from "./videoEngine";

export interface DecodedGifFrame {
  rgba: Uint8ClampedArray; // width * height * 4
  delayMs: number;
}

export interface DecodedGif {
  width: number;
  height: number;
  loopCount: number;
  frames: DecodedGifFrame[];
}

export async function decodeAnimatedGif(file: File | Blob): Promise<DecodedGif> {
  const { GifReader } = await import("omggif");
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const reader = new GifReader(bytes);
  const width = reader.width;
  const height = reader.height;
  const numFrames = reader.numFrames();

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.clearRect(0, 0, width, height);

  const frames: DecodedGifFrame[] = [];
  let prevBackup: ImageData | null = null;

  for (let i = 0; i < numFrames; i++) {
    const info = reader.frameInfo(i);
    if (info.disposal === 3) {
      prevBackup = ctx.getImageData(0, 0, width, height);
    }

    const patch = new Uint8ClampedArray(width * height * 4);
    reader.decodeAndBlitFrameRGBA(i, patch);

    const frameImg = ctx.getImageData(0, 0, width, height);
    const dst = frameImg.data;
    // Composite patch onto persistent canvas buffer (respecting transparent pixels)
    for (let p = 0; p < patch.length; p += 4) {
      const a = patch[p + 3];
      if (a > 0) {
        dst[p] = patch[p];
        dst[p + 1] = patch[p + 1];
        dst[p + 2] = patch[p + 2];
        dst[p + 3] = a;
      }
    }
    ctx.putImageData(frameImg, 0, 0);

    const composited = ctx.getImageData(0, 0, width, height);
    frames.push({
      rgba: new Uint8ClampedArray(composited.data),
      delayMs: Math.max(20, (info.delay || 10) * 10),
    });

    if (info.disposal === 2) {
      ctx.clearRect(info.x, info.y, info.width, info.height);
    } else if (info.disposal === 3 && prevBackup) {
      ctx.putImageData(prevBackup, 0, 0);
    }
  }

  return {
    width,
    height,
    loopCount: reader.loopCount(),
    frames,
  };
}

export interface GifEncodeOptions {
  width: number;
  height: number;
  maxColors?: number; // 16..256
  repeat?: number; // 0 = forever, -1 = once, >0 = repeat count
  onProgress?: (pct: number) => void;
}

export async function encodeAnimatedGif(
  frames: DecodedGifFrame[],
  options: GifEncodeOptions
): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const { width, height, maxColors = 192, repeat = 0, onProgress } = options;
  const encoder = GIFEncoder();
  const safeColors = Math.max(8, Math.min(256, maxColors));

  frames.forEach((frame, idx) => {
    const rgba = new Uint8Array(frame.rgba.buffer.slice(0));
    const hasTransparency = (() => {
      for (let i = 3; i < rgba.length; i += 4) {
        if (rgba[i] < 128) return true;
      }
      return false;
    })();

    const palette = quantize(rgba, safeColors, {
      format: hasTransparency ? "rgba4444" : "rgb565",
      oneBitAlpha: hasTransparency,
    });
    const indexed = applyPalette(
      rgba,
      palette,
      hasTransparency ? "rgba4444" : "rgb565"
    );

    const transparentIndex = hasTransparency
      ? palette.findIndex((c) => (c[3] ?? 255) < 128)
      : -1;

    encoder.writeFrame(indexed, width, height, {
      palette,
      delay: Math.max(20, Math.round(frame.delayMs)),
      repeat: idx === 0 ? repeat : undefined,
      transparent: transparentIndex >= 0,
      transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
    });

    onProgress?.(Math.round(((idx + 1) / frames.length) * 100));
  });

  encoder.finish();
  const bytes = new Uint8Array(encoder.bytes());
  return new Blob([bytes], { type: "image/gif" });
}

export async function videoToGif(
  file: File,
  options: {
    startSec?: number;
    endSec?: number;
    fps?: number;
    width?: number;
    maxColors?: number;
    reverse?: boolean;
    boomerang?: boolean;
    onProgress?: (pct: number) => void;
  } = {}
): Promise<{ blob: Blob; width: number; height: number; frameCount: number }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not decode video for GIF export."));
    });

    const duration = video.duration || 3;
    const startSec = Math.max(0, options.startSec ?? 0);
    const endSec = Math.min(duration, options.endSec ?? duration);
    const span = Math.max(0.2, endSec - startSec);
    const fps = Math.max(2, Math.min(24, options.fps ?? 12));
    const targetW = Math.max(64, Math.min(960, options.width ?? Math.min(480, video.videoWidth || 480)));
    const aspect = (video.videoHeight || 270) / (video.videoWidth || 480);
    const targetH = Math.max(64, Math.round(targetW * aspect));

    const totalFrames = Math.max(2, Math.min(180, Math.round(span * fps)));
    const delayMs = Math.round(1000 / fps);

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

    const captured: DecodedGifFrame[] = [];

    for (let i = 0; i < totalFrames; i++) {
      const t = startSec + (i / Math.max(1, totalFrames - 1)) * span;
      await seekVideoSafely(video, Math.min(duration - 0.01, Math.max(0, t)));
      ctx.drawImage(video, 0, 0, targetW, targetH);
      const data = ctx.getImageData(0, 0, targetW, targetH).data;
      captured.push({ rgba: new Uint8ClampedArray(data), delayMs });
      options.onProgress?.(Math.round(((i + 1) / totalFrames) * 65));
    }

    let ordered = options.reverse ? [...captured].reverse() : captured;
    if (options.boomerang && ordered.length > 2) {
      ordered = [...ordered, ...ordered.slice(1, -1).reverse()];
    }

    const blob = await encodeAnimatedGif(ordered, {
      width: targetW,
      height: targetH,
      maxColors: options.maxColors ?? 160,
      repeat: 0,
      onProgress: (p) => options.onProgress?.(65 + Math.round(p * 0.35)),
    });

    return { blob, width: targetW, height: targetH, frameCount: ordered.length };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function imagesToGif(
  files: Array<{ file: File; delayMs?: number }>,
  options: {
    width: number;
    height: number;
    fitMode?: "contain" | "cover";
    bgColor?: string;
    maxColors?: number;
    repeat?: number;
    boomerang?: boolean;
    onProgress?: (pct: number) => void;
  }
): Promise<Blob> {
  const { width, height, fitMode = "contain", bgColor = "#090d22" } = options;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  const frames: DecodedGifFrame[] = [];

  for (let i = 0; i < files.length; i++) {
    const item = files[i];
    const url = URL.createObjectURL(item.file);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error(`Could not load ${item.file.name}`));
        img.src = url;
      });

      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, width, height);

      const scale =
        fitMode === "cover"
          ? Math.max(width / img.naturalWidth, height / img.naturalHeight)
          : Math.min(width / img.naturalWidth, height / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);

      const rgba = ctx.getImageData(0, 0, width, height).data;
      frames.push({
        rgba: new Uint8ClampedArray(rgba),
        delayMs: item.delayMs ?? 350,
      });
      options.onProgress?.(Math.round(((i + 1) / files.length) * 50));
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  let ordered = frames;
  if (options.boomerang && ordered.length > 2) {
    ordered = [...ordered, ...ordered.slice(1, -1).reverse()];
  }

  return encodeAnimatedGif(ordered, {
    width,
    height,
    maxColors: options.maxColors ?? 192,
    repeat: options.repeat ?? 0,
    onProgress: (p) => options.onProgress?.(50 + Math.round(p * 0.5)),
  });
}

export interface GifTransformOptions {
  crop?: { x: number; y: number; w: number; h: number }; // normalized 0..1
  targetWidth?: number;
  rotateDeg?: 0 | 90 | 180 | 270;
  speedScale?: number; // 0.25 .. 4
  reverse?: boolean;
  boomerang?: boolean;
  repeat?: number; // 0 = infinite, -1 = once, >0 = count
  frameSkip?: number; // 1 = keep all, 2 = keep every 2nd, 3 = keep every 3rd
  maxColors?: number;
  overlayText?: string;
  textColor?: string;
  textPosition?: "top" | "center" | "bottom";
  textSize?: number;
  cssFilter?: string;
  onProgress?: (pct: number) => void;
}

export async function transformGifFrames(
  decoded: DecodedGif,
  opts: GifTransformOptions
): Promise<{ blob: Blob; width: number; height: number; frameCount: number }> {
  const skip = Math.max(1, opts.frameSkip ?? 1);
  let selected = decoded.frames.filter((_, idx) => idx % skip === 0);
  if (selected.length === 0 && decoded.frames.length > 0) {
    selected = [decoded.frames[0]];
  }
  if (opts.reverse) selected = [...selected].reverse();
  if (opts.boomerang && selected.length > 2) {
    selected = [...selected, ...selected.slice(1, -1).reverse()];
  }

  const crop = opts.crop ?? { x: 0, y: 0, w: 1, h: 1 };
  const sx = Math.round(crop.x * decoded.width);
  const sy = Math.round(crop.y * decoded.height);
  const sw = Math.max(8, Math.round(crop.w * decoded.width));
  const sh = Math.max(8, Math.round(crop.h * decoded.height));

  const rot = opts.rotateDeg ?? 0;
  const swapped = rot === 90 || rot === 270;
  const baseW = swapped ? sh : sw;
  const baseH = swapped ? sw : sh;

  const outW = Math.max(16, opts.targetWidth ?? baseW);
  const outH = Math.max(16, Math.round((outW / baseW) * baseH));

  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = decoded.width;
  srcCanvas.height = decoded.height;
  const srcCtx = srcCanvas.getContext("2d")!;

  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext("2d", { willReadFrequently: true })!;

  const speed = Math.max(0.2, opts.speedScale ?? 1);
  const transformed: DecodedGifFrame[] = [];

  for (let i = 0; i < selected.length; i++) {
    const f = selected[i];
    const imgData = new ImageData(new Uint8ClampedArray(f.rgba), decoded.width, decoded.height);
    srcCtx.putImageData(imgData, 0, 0);

    outCtx.clearRect(0, 0, outW, outH);
    outCtx.save();
    if (opts.cssFilter && opts.cssFilter !== "none") {
      outCtx.filter = opts.cssFilter;
    }
    outCtx.translate(outW / 2, outH / 2);
    outCtx.rotate((rot * Math.PI) / 180);
    const drawW = swapped ? outH : outW;
    const drawH = swapped ? outW : outH;
    outCtx.drawImage(srcCanvas, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
    outCtx.restore();

    if (opts.overlayText && opts.overlayText.trim()) {
      const fontSize = opts.textSize ?? Math.max(14, Math.round(outH * 0.1));
      outCtx.save();
      outCtx.font = `900 ${fontSize}px Impact, system-ui, sans-serif`;
      outCtx.textAlign = "center";
      outCtx.lineJoin = "round";
      outCtx.lineWidth = Math.max(3, Math.round(fontSize * 0.14));
      outCtx.strokeStyle = "#000000";
      outCtx.fillStyle = opts.textColor ?? "#ffffff";
      const ty =
        opts.textPosition === "top"
          ? fontSize + 10
          : opts.textPosition === "center"
          ? outH / 2 + fontSize / 3
          : outH - 14;
      outCtx.strokeText(opts.overlayText, outW / 2, ty, outW - 20);
      outCtx.fillText(opts.overlayText, outW / 2, ty, outW - 20);
      outCtx.restore();
    }

    const outRgba = outCtx.getImageData(0, 0, outW, outH).data;
    transformed.push({
      rgba: new Uint8ClampedArray(outRgba),
      delayMs: Math.max(20, Math.round((f.delayMs * skip) / speed)),
    });
    opts.onProgress?.(Math.round(((i + 1) / selected.length) * 50));
  }

  const blob = await encodeAnimatedGif(transformed, {
    width: outW,
    height: outH,
    maxColors: opts.maxColors ?? 192,
    repeat: opts.repeat ?? decoded.loopCount ?? 0,
    onProgress: (p) => opts.onProgress?.(50 + Math.round(p * 0.5)),
  });

  return { blob, width: outW, height: outH, frameCount: transformed.length };
}

export async function splitGifToPngZip(
  decoded: DecodedGif,
  baseName: string
): Promise<{ zipBlob: Blob; frameDataUrls: string[] }> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const canvas = document.createElement("canvas");
  canvas.width = decoded.width;
  canvas.height = decoded.height;
  const ctx = canvas.getContext("2d")!;
  const stem = stripExtension(baseName) || "gif";
  const frameDataUrls: string[] = [];

  for (let i = 0; i < decoded.frames.length; i++) {
    const f = decoded.frames[i];
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(f.rgba), decoded.width, decoded.height),
      0,
      0
    );
    const pngBlob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), "image/png")
    );
    zip.file(`${stem}_frame_${String(i + 1).padStart(3, "0")}.png`, pngBlob);
    frameDataUrls.push(canvas.toDataURL("image/png"));
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  return { zipBlob, frameDataUrls };
}
