/**
 * Comprehensive client-side PDF manipulation engine powered by @cantoo/pdf-lib & PDF.js.
 */

import type {
  EditAnnotation,
  ImageFileItem,
  MarginSize,
  Orientation,
  OrganizerPageItem,
  PageSize,
  PdfACheckItem,
  RedactionRect,
  RepairDiagnostic,
  SignaturePlacement,
} from "./types";
import { openPdfDocument, renderPdfPageToCanvas } from "./pdfRenderer";

/* ─── Formatting & Download Helpers ──────────────────────────────────────── */

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function blobToFile(blob: Blob, filename: string): File {
  return new File([blob], filename, {
    type: blob.type || "application/pdf",
    lastModified: Date.now(),
  });
}

export async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const hash = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return "unavailable-in-insecure-context";
}

/* ─── Range Parsing ──────────────────────────────────────────────────────── */

export function parsePageRanges(input: string, totalPages: number): number[] {
  if (!input.trim()) return [];
  const set = new Set<number>();
  for (const rawPart of input.split(",")) {
    const part = rawPart.trim().toLowerCase();
    if (!part) continue;
    if (part.includes("-")) {
      const [aRaw, bRaw] = part.split("-").map((s) => s.trim());
      const a = Number(aRaw);
      const b = bRaw === "end" ? totalPages : Number(bRaw);
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      const start = Math.max(1, Math.min(a, b));
      const end = Math.min(totalPages, Math.max(a, b));
      for (let i = start; i <= end; i++) set.add(i - 1);
    } else {
      const n = part === "end" ? totalPages : Number(part);
      if (Number.isFinite(n) && n >= 1 && n <= totalPages) set.add(n - 1);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function parseSplitRangeGroups(
  input: string,
  totalPages: number
): number[][] {
  const groups: number[][] = [];
  for (const rawPart of input.split(",")) {
    const part = rawPart.trim().toLowerCase();
    if (!part) continue;
    if (part.includes("-")) {
      const [aRaw, bRaw] = part.split("-").map((s) => s.trim());
      const a = Number(aRaw);
      const b = bRaw === "end" ? totalPages : Number(bRaw);
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      const start = Math.max(1, Math.min(a, b));
      const end = Math.min(totalPages, Math.max(a, b));
      const group: number[] = [];
      for (let i = start; i <= end; i++) group.push(i - 1);
      if (group.length) groups.push(group);
    } else {
      const n = part === "end" ? totalPages : Number(part);
      if (Number.isFinite(n) && n >= 1 && n <= totalPages) {
        groups.push([n - 1]);
      }
    }
  }
  return groups;
}

/* ─── Color & WinAnsi Helpers ────────────────────────────────────────────── */

export function hexToRgbTuple(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return { r: 0, g: 0, b: 0 };
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
  };
}

export function isWinAnsiCompatible(str: string): boolean {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code === 10 || code === 13 || code === 9) continue;
    if (code < 0x20 || (code > 0x7e && code < 0xa0) || code > 0xff) {
      return false;
    }
  }
  return true;
}

export function toWinAnsiSafe(str: string): string {
  if (!str) return "";
  return str
    .replace(/[—–]/g, "-")
    .replace(/[‘’‚]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/•/g, "*")
    .replace(/…/g, "...")
    .replace(/\u00a0/g, " ")
    .replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, " ");
}

export async function renderUnicodeTextToPng(
  text: string,
  opts: {
    fontFamily?: string;
    fontSize: number;
    color: string;
    bold?: boolean;
    italic?: boolean;
    opacity?: number;
    padding?: number;
  }
): Promise<{ pngBytes: ArrayBuffer; width: number; height: number }> {
  const scale = 2;
  const padding = opts.padding ?? 8;
  const fontSize = Math.max(8, opts.fontSize);
  const weight = opts.bold ? "700" : "400";
  const style = opts.italic ? "italic" : "normal";
  const family =
    opts.fontFamily === "TimesRoman"
      ? "Georgia, 'Times New Roman', serif"
      : opts.fontFamily === "Courier"
        ? "'Courier New', monospace"
        : "Inter, system-ui, -apple-system, sans-serif";

  const lines = text.split(/\r?\n/);
  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  if (!mctx) throw new Error("Canvas context unavailable.");
  mctx.font = `${style} ${weight} ${fontSize}px ${family}`;

  let maxWidth = 10;
  for (const line of lines) {
    maxWidth = Math.max(maxWidth, mctx.measureText(line || " ").width);
  }
  const lineHeight = fontSize * 1.28;
  const cssW = Math.ceil(maxWidth + padding * 2);
  const cssH = Math.ceil(lines.length * lineHeight + padding * 2);

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, cssW * scale);
  canvas.height = Math.max(1, cssH * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  ctx.scale(scale, scale);
  ctx.globalAlpha = opts.opacity ?? 1;
  ctx.font = `${style} ${weight} ${fontSize}px ${family}`;
  ctx.fillStyle = opts.color;
  ctx.textBaseline = "top";

  lines.forEach((line, idx) => {
    ctx.fillText(line, padding, padding + idx * lineHeight);
  });

  const blob = await new Promise<Blob | null>((res) =>
    canvas.toBlob(res, "image/png")
  );
  if (!blob) throw new Error("Failed to render text overlay.");
  return {
    pngBytes: await blob.arrayBuffer(),
    width: cssW,
    height: cssH,
  };
}

function uint8ToBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}

/* ─── Organize Operations ────────────────────────────────────────────────── */

export async function extractPages(
  file: File,
  pageIndices: number[],
  mode: "single" | "separate" = "single",
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; isZip: boolean }> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const sorted = [...pageIndices].sort((a, b) => a - b);
  const pdfDoc = await PDFDocument.load(await file.arrayBuffer());

  if (mode === "single") {
    const newDoc = await PDFDocument.create();
    const copiedPages = await newDoc.copyPages(pdfDoc, sorted);
    copiedPages.forEach((p) => newDoc.addPage(p));
    onProgress?.(100);
    return { blob: uint8ToBlob(await newDoc.save()), isZip: false };
  }

  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const base = file.name.replace(/\.pdf$/i, "");
  for (let i = 0; i < sorted.length; i++) {
    const idx = sorted[i];
    const single = await PDFDocument.create();
    const [p] = await single.copyPages(pdfDoc, [idx]);
    single.addPage(p);
    zip.file(`${base}_page_${String(idx + 1).padStart(3, "0")}.pdf`, await single.save());
    onProgress?.(Math.round(((i + 1) / sorted.length) * 100));
  }
  return { blob: await zip.generateAsync({ type: "blob" }), isZip: true };
}

export async function removePages(
  file: File,
  indicesToRemove: number[]
): Promise<Blob> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const removeSet = new Set(indicesToRemove);
  const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
  const keep = pdfDoc.getPageIndices().filter((i) => !removeSet.has(i));
  if (!keep.length) throw new Error("Cannot remove every page from the PDF.");
  const newDoc = await PDFDocument.create();
  const copied = await newDoc.copyPages(pdfDoc, keep);
  copied.forEach((p) => newDoc.addPage(p));
  return uint8ToBlob(await newDoc.save());
}

export async function splitPdf(
  file: File,
  mode: "ranges" | "fixed" | "every-page",
  opts: { rangesText?: string; everyN?: number; mergeRanges?: boolean },
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string; count: number; isZip: boolean }> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const srcDoc = await PDFDocument.load(await file.arrayBuffer());
  const total = srcDoc.getPageCount();
  const base = file.name.replace(/\.pdf$/i, "");

  let groups: number[][] = [];
  if (mode === "every-page") {
    groups = Array.from({ length: total }, (_, i) => [i]);
  } else if (mode === "fixed") {
    const n = Math.max(1, opts.everyN ?? 1);
    for (let i = 0; i < total; i += n) {
      const g: number[] = [];
      for (let j = i; j < Math.min(total, i + n); j++) g.push(j);
      groups.push(g);
    }
  } else {
    groups = parseSplitRangeGroups(opts.rangesText ?? "", total);
    if (!groups.length) {
      throw new Error("Enter at least one valid page range (e.g. 1-3, 4-6).");
    }
  }

  if (mode === "ranges" && opts.mergeRanges) {
    const flat = groups.flat();
    const out = await PDFDocument.create();
    const pages = await out.copyPages(srcDoc, flat);
    pages.forEach((p) => out.addPage(p));
    onProgress?.(100);
    return {
      blob: uint8ToBlob(await out.save()),
      filename: `${base}_split_merged.pdf`,
      count: 1,
      isZip: false,
    };
  }

  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    const partDoc = await PDFDocument.create();
    const copied = await partDoc.copyPages(srcDoc, g);
    copied.forEach((p) => partDoc.addPage(p));
    const first = g[0] + 1;
    const last = g[g.length - 1] + 1;
    const label = first === last ? `p${first}` : `p${first}-${last}`;
    zip.file(
      `${base}_part${String(i + 1).padStart(2, "0")}_${label}.pdf`,
      await partDoc.save()
    );
    onProgress?.(Math.round(((i + 1) / groups.length) * 100));
  }

  return {
    blob: await zip.generateAsync({ type: "blob" }),
    filename: `${base}_split_${groups.length}_files.zip`,
    count: groups.length,
    isZip: true,
  };
}

export async function organizePdf(
  sourceFiles: Map<string, File>,
  items: OrganizerPageItem[],
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const { PDFDocument, PageSizes, degrees } = await import("@cantoo/pdf-lib");
  const outDoc = await PDFDocument.create();
  const loadedDocs = new Map<string, Awaited<ReturnType<typeof PDFDocument.load>>>();

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.isBlank || item.sourceFileId === "BLANK") {
      const page = outDoc.addPage(PageSizes.A4);
      if (item.rotationDelta % 360 !== 0) {
        page.setRotation(degrees(item.rotationDelta % 360));
      }
    } else {
      let srcDoc = loadedDocs.get(item.sourceFileId);
      if (!srcDoc) {
        const file = sourceFiles.get(item.sourceFileId);
        if (!file) throw new Error("Missing source PDF file.");
        srcDoc = await PDFDocument.load(await file.arrayBuffer());
        loadedDocs.set(item.sourceFileId, srcDoc);
      }
      const [copied] = await outDoc.copyPages(srcDoc, [item.sourcePageIndex]);
      const existingAngle = copied.getRotation().angle;
      if (item.rotationDelta % 360 !== 0) {
        copied.setRotation(degrees((existingAngle + item.rotationDelta) % 360));
      }
      outDoc.addPage(copied);
    }
    onProgress?.(Math.round(((i + 1) / items.length) * 100));
  }

  return uint8ToBlob(await outDoc.save());
}

export async function mergePdfs(
  files: File[],
  onProgress: (pct: number) => void
): Promise<Blob> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const merged = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    const bytes = await files[i].arrayBuffer();
    const doc = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
    onProgress(Math.round(((i + 1) / files.length) * 100));
    await new Promise((r) => setTimeout(r, 0));
  }
  return uint8ToBlob(await merged.save());
}

/* ─── Convert Images to PDF ──────────────────────────────────────────────── */

const MARGIN_MAP: Record<MarginSize, number> = {
  none: 0,
  small: 36,
  big: 72,
};

export async function imagesToPdf(
  imageItems: ImageFileItem[],
  pageSize: PageSize,
  orientation: Orientation,
  margin: MarginSize,
  onProgress: (pct: number) => void
): Promise<Blob> {
  const { PDFDocument, PageSizes } = await import("@cantoo/pdf-lib");
  const pdfDoc = await PDFDocument.create();
  const selectedMargin = pageSize === "fit" ? 0 : MARGIN_MAP[margin];

  let paperDims: [number, number] | undefined;
  if (pageSize === "a4") paperDims = PageSizes.A4;
  if (pageSize === "letter") paperDims = PageSizes.Letter;
  if (pageSize === "legal") paperDims = PageSizes.Legal;

  for (let i = 0; i < imageItems.length; i++) {
    const { file, previewUrl, rotation = 0 } = imageItems[i];

    try {
      let imageEmbed;
      if (rotation === 0 && file.type === "image/jpeg") {
        imageEmbed = await pdfDoc.embedJpg(await file.arrayBuffer());
      } else if (rotation === 0 && file.type === "image/png") {
        imageEmbed = await pdfDoc.embedPng(await file.arrayBuffer());
      } else {
        const pngBuffer = await convertAndRotateToPng(previewUrl, rotation);
        imageEmbed = await pdfDoc.embedPng(pngBuffer);
      }

      if (pageSize === "fit") {
        const page = pdfDoc.addPage([imageEmbed.width, imageEmbed.height]);
        page.drawImage(imageEmbed, {
          x: 0,
          y: 0,
          width: imageEmbed.width,
          height: imageEmbed.height,
        });
      } else if (paperDims) {
        const useLandscape =
          orientation === "auto"
            ? imageEmbed.width > imageEmbed.height
            : orientation === "landscape";
        const dims: [number, number] = useLandscape
          ? [paperDims[1], paperDims[0]]
          : [...paperDims];
        const page = pdfDoc.addPage(dims);
        const { width: pw, height: ph } = page.getSize();
        const drawW = pw - 2 * selectedMargin;
        const drawH = ph - 2 * selectedMargin;
        const scaled = imageEmbed.scaleToFit(drawW, drawH);
        page.drawImage(imageEmbed, {
          x: selectedMargin + (drawW - scaled.width) / 2,
          y: selectedMargin + (drawH - scaled.height) / 2,
          width: scaled.width,
          height: scaled.height,
        });
      }
    } catch (err) {
      console.warn(`Skipping ${file.name}:`, err);
    }

    onProgress(Math.round(((i + 1) / imageItems.length) * 100));
    await new Promise((r) => setTimeout(r, 0));
  }

  return uint8ToBlob(await pdfDoc.save());
}

async function convertAndRotateToPng(
  src: string,
  rotation: number
): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const swap = rotation % 180 !== 0;
      const canvas = document.createElement("canvas");
      canvas.width = swap ? img.naturalHeight : img.naturalWidth;
      canvas.height = swap ? img.naturalWidth : img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas context unavailable"));
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      canvas.toBlob(async (blob) => {
        if (blob) resolve(await blob.arrayBuffer());
        else reject(new Error("Canvas toBlob failed"));
      }, "image/png");
    };
    img.onerror = reject;
    img.src = src;
  });
}

/* ─── Optimize: Compress & Repair ────────────────────────────────────────── */

export type CompressionLevel = "lossless" | "recommended" | "high" | "extreme";

export async function compressPdf(
  file: File,
  opts: { level: CompressionLevel; grayscale: boolean; stripMetadata: boolean },
  onProgress?: (pct: number) => void
): Promise<{
  blob: Blob;
  originalSize: number;
  compressedSize: number;
  savingsPct: number;
  note: string;
}> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const originalSize = file.size;

  if (opts.level === "lossless" && !opts.grayscale) {
    const doc = await PDFDocument.load(await file.arrayBuffer(), {
      ignoreEncryption: true,
    });
    if (opts.stripMetadata) {
      doc.setTitle("");
      doc.setAuthor("");
      doc.setSubject("");
      doc.setKeywords([]);
      doc.setProducer("PDF & Image Toolkit");
      doc.setCreator("");
    }
    const bytes = await doc.save({ useObjectStreams: true });
    const blob = uint8ToBlob(bytes);
    onProgress?.(100);
    const savingsPct = Math.round(((originalSize - blob.size) / originalSize) * 100);
    return {
      blob,
      originalSize,
      compressedSize: blob.size,
      savingsPct,
      note:
        savingsPct > 0
          ? "Recompressed PDF object streams without altering page content."
          : "Document was already compact; try Recommended or High compression for image downsampling.",
    };
  }

  const preset =
    opts.level === "recommended"
      ? { scale: 150 / 72, quality: 0.78 }
      : opts.level === "high"
        ? { scale: 115 / 72, quality: 0.6 }
        : { scale: 82 / 72, quality: 0.42 };

  const pdf = await openPdfDocument(file);
  const outDoc = await PDFDocument.create();
  if (!opts.stripMetadata) {
    outDoc.setProducer("PDF & Image Toolkit");
  }

  try {
    for (let i = 0; i < pdf.numPages; i++) {
      const page = await pdf.getPage(i + 1);
      const baseVp = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: preset.scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(vp.width));
      canvas.height = Math.max(1, Math.round(vp.height));
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;

      if (opts.grayscale) {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        for (let p = 0; p < d.length; p += 4) {
          const g = Math.round(d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114);
          d[p] = d[p + 1] = d[p + 2] = g;
        }
        ctx.putImageData(imgData, 0, 0);
      }

      const jpgBlob = await new Promise<Blob | null>((res) =>
        canvas.toBlob(res, "image/jpeg", preset.quality)
      );
      if (jpgBlob) {
        const jpgImg = await outDoc.embedJpg(await jpgBlob.arrayBuffer());
        const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
        outPage.drawImage(jpgImg, {
          x: 0,
          y: 0,
          width: baseVp.width,
          height: baseVp.height,
        });
      }
      onProgress?.(Math.round(((i + 1) / pdf.numPages) * 100));
    }
  } finally {
    await pdf.destroy?.();
  }

  const blob = uint8ToBlob(await outDoc.save({ useObjectStreams: true }));
  const savingsPct = Math.round(((originalSize - blob.size) / originalSize) * 100);
  return {
    blob,
    originalSize,
    compressedSize: blob.size,
    savingsPct,
    note:
      savingsPct > 0
        ? `Optimized ${pdf.numPages} page(s) at ${Math.round(preset.scale * 72)} DPI (${Math.round(preset.quality * 100)}% JPEG).`
        : "Original vector PDF was already smaller than rasterized output; consider Lossless mode.",
  };
}

export async function repairPdf(
  file: File,
  opts: { deepVisualRebuild: boolean },
  onProgress?: (pct: number) => void
): Promise<{
  blob: Blob;
  recoveredPages: number;
  diagnostics: RepairDiagnostic[];
}> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const diagnostics: RepairDiagnostic[] = [];
  const rawBytes = new Uint8Array(await file.arrayBuffer());

  // 1. Scan for %PDF- header offset
  const signature = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
  let headerIdx = -1;
  for (let i = 0; i <= Math.min(rawBytes.length - 5, 4096); i++) {
    if (
      rawBytes[i] === signature[0] &&
      rawBytes[i + 1] === signature[1] &&
      rawBytes[i + 2] === signature[2] &&
      rawBytes[i + 3] === signature[3] &&
      rawBytes[i + 4] === signature[4]
    ) {
      headerIdx = i;
      break;
    }
  }

  let workingBytes = rawBytes;
  if (headerIdx < 0) {
    diagnostics.push({
      step: "Header Scan",
      status: "warn",
      detail: "Missing standard %PDF- header in first 4 KB; attempting forgiving stream parse.",
    });
  } else if (headerIdx > 0) {
    workingBytes = rawBytes.slice(headerIdx);
    diagnostics.push({
      step: "Header Alignment",
      status: "fixed",
      detail: `Stripped ${headerIdx} stray leading byte(s) before %PDF- header.`,
    });
  } else {
    diagnostics.push({
      step: "Header Check",
      status: "ok",
      detail: "Valid %PDF- header found at byte offset 0.",
    });
  }

  onProgress?.(25);

  if (!opts.deepVisualRebuild) {
    try {
      const doc = await PDFDocument.load(workingBytes, {
        ignoreEncryption: true,
        throwOnInvalidObject: false,
        warnOnInvalidObjects: true,
      });
      const out = await PDFDocument.create();
      const count = doc.getPageCount();
      const copied = await out.copyPages(doc, doc.getPageIndices());
      copied.forEach((p) => out.addPage(p));
      const repairedBytes = await out.save({ useObjectStreams: true });
      diagnostics.push({
        step: "XRef & Object Table Rebuild",
        status: "fixed",
        detail: `Reconstructed clean cross-reference table and catalog across ${count} page(s).`,
      });
      onProgress?.(100);
      return {
        blob: uint8ToBlob(repairedBytes),
        recoveredPages: count,
        diagnostics,
      };
    } catch (err) {
      diagnostics.push({
        step: "Structural Parser",
        status: "warn",
        detail: `Standard parser hit structural damage (${err instanceof Error ? err.message : "unknown error"}). Falling back to forgiving page recovery.`,
      });
    }
  }

  // Deep visual recovery via PDF.js
  const pdf = await openPdfDocument(workingBytes);
  const outDoc = await PDFDocument.create();
  let recovered = 0;

  try {
    for (let i = 0; i < pdf.numPages; i++) {
      try {
        const page = await pdf.getPage(i + 1);
        const baseVp = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(vp.width));
        canvas.height = Math.max(1, Math.round(vp.height));
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        const pngBlob = await new Promise<Blob | null>((res) =>
          canvas.toBlob(res, "image/png")
        );
        if (pngBlob) {
          const img = await outDoc.embedPng(await pngBlob.arrayBuffer());
          const p = outDoc.addPage([baseVp.width, baseVp.height]);
          p.drawImage(img, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
          recovered++;
        }
      } catch {
        diagnostics.push({
          step: `Page ${i + 1} Recovery`,
          status: "warn",
          detail: `Page ${i + 1} had unrecoverable stream corruption and was skipped.`,
        });
      }
      onProgress?.(25 + Math.round(((i + 1) / pdf.numPages) * 75));
    }
  } finally {
    await pdf.destroy?.();
  }

  if (recovered === 0) {
    throw new Error("Unable to recover any readable pages from this file.");
  }

  diagnostics.push({
    step: "Deep Visual Rebuild",
    status: "fixed",
    detail: `Recovered ${recovered} of ${pdf.numPages} page(s) into a clean PDF container.`,
  });

  return {
    blob: uint8ToBlob(await outDoc.save()),
    recoveredPages: recovered,
    diagnostics,
  };
}

/* ─── Edit Operations: Rotate, Page Numbers, Watermark, Crop, Annotate ───── */

export async function rotatePdf(
  file: File,
  pageRotations: Record<number, number>
): Promise<Blob> {
  const { PDFDocument, degrees } = await import("@cantoo/pdf-lib");
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const pages = doc.getPages();
  pages.forEach((p, idx) => {
    const delta = pageRotations[idx] ?? 0;
    if (delta % 360 !== 0) {
      const current = p.getRotation().angle;
      p.setRotation(degrees((current + delta) % 360));
    }
  });
  return uint8ToBlob(await doc.save());
}

export async function rotateMultiplePdfs(
  entries: Array<{ file: File; delta: number }>,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (let i = 0; i < entries.length; i++) {
    const { file, delta } = entries[i];
    const { PDFDocument, degrees } = await import("@cantoo/pdf-lib");
    const doc = await PDFDocument.load(await file.arrayBuffer());
    doc.getPages().forEach((p) => {
      p.setRotation(degrees((p.getRotation().angle + delta) % 360));
    });
    const outName = file.name.replace(/\.pdf$/i, "") + "_rotated.pdf";
    zip.file(outName, await doc.save());
    onProgress?.(Math.round(((i + 1) / entries.length) * 100));
  }
  return zip.generateAsync({ type: "blob" });
}

export type PageNumberPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export type PageNumberFormat =
  | "n"
  | "page-n"
  | "n-of-total"
  | "page-n-of-total"
  | "dash-n-dash"
  | "roman";

export interface PageNumberOptions {
  position: PageNumberPosition;
  facingMirror: boolean;
  format: PageNumberFormat;
  startNumber: number;
  rangeInput: string;
  fontFamily: "Helvetica" | "TimesRoman" | "Courier";
  bold: boolean;
  fontSize: number;
  color: string;
  opacity: number;
  marginPt: number;
}

function toRoman(num: number): string {
  const vals = [
    [1000, "m"], [900, "cm"], [500, "d"], [400, "cd"],
    [100, "c"], [90, "xc"], [50, "l"], [40, "xl"],
    [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"],
  ] as const;
  let n = Math.max(1, num);
  let out = "";
  for (const [v, s] of vals) {
    while (n >= v) {
      out += s;
      n -= v;
    }
  }
  return out;
}

export function formatPageNumberLabel(
  displayNum: number,
  displayTotal: number,
  format: PageNumberFormat
): string {
  switch (format) {
    case "n":
      return `${displayNum}`;
    case "page-n":
      return `Page ${displayNum}`;
    case "n-of-total":
      return `${displayNum} / ${displayTotal}`;
    case "page-n-of-total":
      return `Page ${displayNum} of ${displayTotal}`;
    case "dash-n-dash":
      return `- ${displayNum} -`;
    case "roman":
      return toRoman(displayNum);
  }
}

export async function addPageNumbers(
  file: File,
  opts: PageNumberOptions,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import("@cantoo/pdf-lib");
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const pages = doc.getPages();
  const total = pages.length;

  const fontKey =
    opts.fontFamily === "TimesRoman"
      ? opts.bold
        ? StandardFonts.TimesRomanBold
        : StandardFonts.TimesRoman
      : opts.fontFamily === "Courier"
        ? opts.bold
          ? StandardFonts.CourierBold
          : StandardFonts.Courier
        : opts.bold
          ? StandardFonts.HelveticaBold
          : StandardFonts.Helvetica;
  const font = await doc.embedFont(fontKey);
  const { r, g, b } = hexToRgbTuple(opts.color);

  const targetIndices = opts.rangeInput.trim()
    ? new Set(parsePageRanges(opts.rangeInput, total))
    : new Set(pages.map((_, i) => i));

  for (let i = 0; i < total; i++) {
    if (!targetIndices.has(i)) continue;
    const page = pages[i];
    const { width, height } = page.getSize();
    const displayNum = opts.startNumber + i;
    const displayTotal = opts.startNumber + total - 1;
    const text = formatPageNumberLabel(displayNum, displayTotal, opts.format);
    const textWidth = font.widthOfTextAtSize(text, opts.fontSize);

    let effectivePos = opts.position;
    if (opts.facingMirror && i % 2 === 1) {
      if (effectivePos.endsWith("-left")) {
        effectivePos = effectivePos.replace("-left", "-right") as PageNumberPosition;
      } else if (effectivePos.endsWith("-right")) {
        effectivePos = effectivePos.replace("-right", "-left") as PageNumberPosition;
      }
    }

    const isTop = effectivePos.startsWith("top");
    const y = isTop
      ? height - opts.marginPt - opts.fontSize
      : opts.marginPt;

    let x = (width - textWidth) / 2;
    if (effectivePos.endsWith("-left")) x = opts.marginPt;
    if (effectivePos.endsWith("-right")) x = width - opts.marginPt - textWidth;

    page.drawText(toWinAnsiSafe(text), {
      x,
      y,
      size: opts.fontSize,
      font,
      color: rgb(r, g, b),
      opacity: opts.opacity,
    });
    onProgress?.(Math.round(((i + 1) / total) * 100));
  }

  return uint8ToBlob(await doc.save());
}

export type WatermarkPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "middle-left"
  | "center"
  | "middle-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right"
  | "tiled";

export interface WatermarkOptions {
  kind: "text" | "image";
  text: string;
  fontFamily: "Helvetica" | "TimesRoman" | "Courier";
  bold: boolean;
  fontSize: number;
  color: string;
  imageDataUrl?: string;
  imageScale: number; // 0.1..1.0
  position: WatermarkPosition;
  rotation: number;   // -180..180
  opacity: number;    // 0.05..1
  rangeInput: string;
}

export async function addWatermark(
  file: File,
  opts: WatermarkOptions,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb, degrees } = await import("@cantoo/pdf-lib");
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const pages = doc.getPages();
  const total = pages.length;

  const targetIndices = opts.rangeInput.trim()
    ? new Set(parsePageRanges(opts.rangeInput, total))
    : new Set(pages.map((_, i) => i));

  let embeddedImg: Awaited<ReturnType<typeof doc.embedPng>> | null = null;
  let useUnicodePng = false;

  if (opts.kind === "image" && opts.imageDataUrl) {
    const resp = await fetch(opts.imageDataUrl);
    const buf = await resp.arrayBuffer();
    if (opts.imageDataUrl.includes("image/jpeg") || opts.imageDataUrl.includes("image/jpg")) {
      embeddedImg = await doc.embedJpg(buf);
    } else {
      embeddedImg = await doc.embedPng(buf);
    }
  } else if (opts.kind === "text" && !isWinAnsiCompatible(opts.text)) {
    useUnicodePng = true;
    const rendered = await renderUnicodeTextToPng(opts.text, {
      fontFamily: opts.fontFamily,
      fontSize: opts.fontSize,
      color: opts.color,
      bold: opts.bold,
      opacity: 1,
    });
    embeddedImg = await doc.embedPng(rendered.pngBytes);
  }

  const fontKey =
    opts.fontFamily === "TimesRoman"
      ? opts.bold
        ? StandardFonts.TimesRomanBold
        : StandardFonts.TimesRoman
      : opts.fontFamily === "Courier"
        ? opts.bold
          ? StandardFonts.CourierBold
          : StandardFonts.Courier
        : opts.bold
          ? StandardFonts.HelveticaBold
          : StandardFonts.Helvetica;
  const font = await doc.embedFont(fontKey);
  const { r, g, b } = hexToRgbTuple(opts.color);

  const computeAnchor = (
    pw: number,
    ph: number,
    itemW: number,
    itemH: number,
    pos: WatermarkPosition
  ): { x: number; y: number } => {
    const margin = 36;
    let cx = pw / 2;
    let cy = ph / 2;
    if (pos.includes("left")) cx = margin + itemW / 2;
    if (pos.includes("right")) cx = pw - margin - itemW / 2;
    if (pos.startsWith("top")) cy = ph - margin - itemH / 2;
    if (pos.startsWith("bottom")) cy = margin + itemH / 2;
    return { x: cx - itemW / 2, y: cy - itemH / 2 };
  };

  for (let i = 0; i < total; i++) {
    if (!targetIndices.has(i)) continue;
    const page = pages[i];
    const { width, height } = page.getSize();

    if (embeddedImg) {
      const targetW =
        useUnicodePng
          ? embeddedImg.width
          : width * Math.max(0.08, Math.min(0.95, opts.imageScale));
      const scaleFactor = targetW / embeddedImg.width;
      const drawW = embeddedImg.width * scaleFactor;
      const drawH = embeddedImg.height * scaleFactor;

      if (opts.position === "tiled") {
        const stepX = Math.max(120, drawW + 80);
        const stepY = Math.max(100, drawH + 80);
        for (let y = 20; y < height; y += stepY) {
          for (let x = 20; x < width; x += stepX) {
            page.drawImage(embeddedImg, {
              x,
              y,
              width: drawW,
              height: drawH,
              rotate: degrees(opts.rotation),
              opacity: opts.opacity,
            });
          }
        }
      } else {
        const { x, y } = computeAnchor(width, height, drawW, drawH, opts.position);
        page.drawImage(embeddedImg, {
          x,
          y,
          width: drawW,
          height: drawH,
          rotate: degrees(opts.rotation),
          opacity: opts.opacity,
        });
      }
    } else {
      const safeText = toWinAnsiSafe(opts.text || "CONFIDENTIAL");
      const tw = font.widthOfTextAtSize(safeText, opts.fontSize);
      const th = opts.fontSize;

      if (opts.position === "tiled") {
        const stepX = Math.max(140, tw + 70);
        const stepY = Math.max(100, th + 90);
        for (let y = 30; y < height; y += stepY) {
          for (let x = 30; x < width; x += stepX) {
            page.drawText(safeText, {
              x,
              y,
              size: opts.fontSize,
              font,
              color: rgb(r, g, b),
              rotate: degrees(opts.rotation),
              opacity: opts.opacity,
            });
          }
        }
      } else {
        const { x, y } = computeAnchor(width, height, tw, th, opts.position);
        page.drawText(safeText, {
          x,
          y,
          size: opts.fontSize,
          font,
          color: rgb(r, g, b),
          rotate: degrees(opts.rotation),
          opacity: opts.opacity,
        });
      }
    }

    onProgress?.(Math.round(((i + 1) / total) * 100));
  }

  return uint8ToBlob(await doc.save());
}

export interface NormalizedCropMargins {
  top: number;    // 0..0.45
  right: number;  // 0..0.45
  bottom: number; // 0..0.45
  left: number;   // 0..0.45
}

export async function cropPdf(
  file: File,
  cropByPage: Record<number, NormalizedCropMargins>,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const pages = doc.getPages();

  for (let i = 0; i < pages.length; i++) {
    const margins = cropByPage[i];
    if (margins) {
      const page = pages[i];
      const box = page.getCropBox() ?? page.getMediaBox();
      const newX = box.x + box.width * margins.left;
      const newY = box.y + box.height * margins.bottom;
      const newW = Math.max(20, box.width * (1 - margins.left - margins.right));
      const newH = Math.max(20, box.height * (1 - margins.top - margins.bottom));
      page.setCropBox(newX, newY, newW, newH);
      page.setMediaBox(newX, newY, newW, newH);
    }
    onProgress?.(Math.round(((i + 1) / pages.length) * 100));
  }

  return uint8ToBlob(await doc.save());
}

export function detectWhitespaceCrop(
  canvas: HTMLCanvasElement,
  threshold = 244
): NormalizedCropMargins {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { top: 0, right: 0, bottom: 0, left: 0 };
  const { width: w, height: h } = canvas;
  const data = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const idx = (y * w + x) * 4;
      if (data[idx] < threshold || data[idx + 1] < threshold || data[idx + 2] < threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }

  const pad = 8;
  const left = Math.max(0, (minX - pad) / w);
  const top = Math.max(0, (minY - pad) / h);
  const right = Math.max(0, (w - Math.min(w, maxX + pad)) / w);
  const bottom = Math.max(0, (h - Math.min(h, maxY + pad)) / h);

  return {
    top: Math.min(0.42, Number(top.toFixed(3))),
    right: Math.min(0.42, Number(right.toFixed(3))),
    bottom: Math.min(0.42, Number(bottom.toFixed(3))),
    left: Math.min(0.42, Number(left.toFixed(3))),
  };
}

export async function applyEditAnnotations(
  file: File,
  annotations: EditAnnotation[],
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import("@cantoo/pdf-lib");
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const pages = doc.getPages();

  const fontCache = new Map<string, Awaited<ReturnType<typeof doc.embedFont>>>();
  const getFont = async (
    family: EditAnnotation["fontFamily"] = "Helvetica",
    bold?: boolean,
    italic?: boolean
  ) => {
    const key = `${family}-${Boolean(bold)}-${Boolean(italic)}`;
    const cached = fontCache.get(key);
    if (cached) return cached;
    let sf = StandardFonts.Helvetica;
    if (family === "Helvetica") {
      if (bold && italic) sf = StandardFonts.HelveticaBoldOblique;
      else if (bold) sf = StandardFonts.HelveticaBold;
      else if (italic) sf = StandardFonts.HelveticaOblique;
    } else if (family === "TimesRoman") {
      if (bold && italic) sf = StandardFonts.TimesRomanBoldItalic;
      else if (bold) sf = StandardFonts.TimesRomanBold;
      else if (italic) sf = StandardFonts.TimesRomanItalic;
      else sf = StandardFonts.TimesRoman;
    } else if (family === "Courier") {
      if (bold && italic) sf = StandardFonts.CourierBoldOblique;
      else if (bold) sf = StandardFonts.CourierBold;
      else if (italic) sf = StandardFonts.CourierOblique;
      else sf = StandardFonts.Courier;
    }
    const embedded = await doc.embedFont(sf);
    fontCache.set(key, embedded);
    return embedded;
  };

  for (let i = 0; i < annotations.length; i++) {
    const ann = annotations[i];
    const page = pages[ann.pageIndex];
    if (!page) continue;

    const { width: pw, height: ph } = page.getSize();
    const { r, g, b } = hexToRgbTuple(ann.color || "#000000");
    const strokeCol = rgb(r, g, b);
    const fillCol = ann.fillColor ? hexToRgbTuple(ann.fillColor) : null;

    const x = ann.x * pw;
    const w = ann.width * pw;
    const h = ann.height * ph;
    const y = ph - ann.y * ph - h;

    if (ann.kind === "text" && ann.text) {
      const size = ann.fontSize ?? 16;
      if (isWinAnsiCompatible(ann.text)) {
        const font = await getFont(ann.fontFamily, ann.bold, ann.italic);
        const lines = ann.text.split(/\r?\n/);
        lines.forEach((line, li) => {
          page.drawText(line, {
            x,
            y: ph - ann.y * ph - size - li * (size * 1.25),
            size,
            font,
            color: strokeCol,
            opacity: ann.opacity,
          });
        });
      } else {
        const rendered = await renderUnicodeTextToPng(ann.text, {
          fontFamily: ann.fontFamily,
          fontSize: size,
          color: ann.color,
          bold: ann.bold,
          italic: ann.italic,
          opacity: 1,
          padding: 2,
        });
        const img = await doc.embedPng(rendered.pngBytes);
        page.drawImage(img, {
          x,
          y: ph - ann.y * ph - rendered.height,
          width: rendered.width,
          height: rendered.height,
          opacity: ann.opacity,
        });
      }
    } else if (ann.kind === "image" && ann.imageDataUrl) {
      const resp = await fetch(ann.imageDataUrl);
      const buf = await resp.arrayBuffer();
      const img =
        ann.imageDataUrl.includes("image/jpeg") || ann.imageDataUrl.includes("image/jpg")
          ? await doc.embedJpg(buf)
          : await doc.embedPng(buf);
      page.drawImage(img, { x, y, width: w, height: h, opacity: ann.opacity });
    } else if (ann.kind === "rect" || ann.kind === "highlight") {
      page.drawRectangle({
        x,
        y,
        width: w,
        height: h,
        color:
          ann.kind === "highlight"
            ? strokeCol
            : fillCol
              ? rgb(fillCol.r, fillCol.g, fillCol.b)
              : undefined,
        borderColor: ann.kind === "highlight" ? undefined : strokeCol,
        borderWidth: ann.kind === "highlight" ? 0 : ann.strokeWidth,
        opacity: ann.kind === "highlight" ? Math.min(0.45, ann.opacity) : ann.opacity,
        borderOpacity: ann.opacity,
      });
    } else if (ann.kind === "ellipse") {
      page.drawEllipse({
        x: x + w / 2,
        y: y + h / 2,
        xScale: w / 2,
        yScale: h / 2,
        color: fillCol ? rgb(fillCol.r, fillCol.g, fillCol.b) : undefined,
        borderColor: strokeCol,
        borderWidth: ann.strokeWidth,
        opacity: ann.opacity,
        borderOpacity: ann.opacity,
      });
    } else if ((ann.kind === "line" || ann.kind === "arrow") && ann.x2 !== undefined && ann.y2 !== undefined) {
      const x1 = ann.x * pw;
      const y1 = ph - ann.y * ph;
      const x2 = ann.x2 * pw;
      const y2 = ph - ann.y2 * ph;
      page.drawLine({
        start: { x: x1, y: y1 },
        end: { x: x2, y: y2 },
        thickness: ann.strokeWidth,
        color: strokeCol,
        opacity: ann.opacity,
      });
      if (ann.kind === "arrow") {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const headLen = Math.max(10, ann.strokeWidth * 4);
        for (const offset of [Math.PI / 6, -Math.PI / 6]) {
          page.drawLine({
            start: { x: x2, y: y2 },
            end: {
              x: x2 - headLen * Math.cos(angle + offset),
              y: y2 - headLen * Math.sin(angle + offset),
            },
            thickness: ann.strokeWidth,
            color: strokeCol,
            opacity: ann.opacity,
          });
        }
      }
    } else if (ann.kind === "freehand" && ann.points && ann.points.length > 1) {
      for (let p = 1; p < ann.points.length; p++) {
        const prev = ann.points[p - 1];
        const curr = ann.points[p];
        page.drawLine({
          start: { x: prev.x * pw, y: ph - prev.y * ph },
          end: { x: curr.x * pw, y: ph - curr.y * ph },
          thickness: ann.strokeWidth,
          color: strokeCol,
          opacity: ann.opacity,
        });
      }
    }

    onProgress?.(Math.round(((i + 1) / annotations.length) * 100));
  }

  return uint8ToBlob(await doc.save());
}

/* ─── Security: Protect, Unlock, Sign, Redact, PDF/A ─────────────────────── */

export interface ProtectPdfOptions {
  userPassword: string;
  ownerPassword?: string;
  algorithm: "AES-256" | "AES-128" | "RC4-128";
  permissions: {
    printing: "none" | "lowResolution" | "highResolution";
    modifying: boolean;
    copying: boolean;
    annotating: boolean;
    fillingForms: boolean;
  };
}

export async function protectPdf(
  file: File,
  opts: ProtectPdfOptions
): Promise<Blob> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const doc = await PDFDocument.load(await file.arrayBuffer());
  doc.encrypt({
    userPassword: opts.userPassword,
    ownerPassword: opts.ownerPassword || opts.userPassword,
    algorithm: opts.algorithm,
    allowWeakCryptography: opts.algorithm === "RC4-128",
    permissions: {
      printing:
        opts.permissions.printing === "none" ? false : opts.permissions.printing,
      modifying: opts.permissions.modifying,
      copying: opts.permissions.copying,
      annotating: opts.permissions.annotating,
      fillingForms: opts.permissions.fillingForms,
      contentAccessibility: true,
      documentAssembly: opts.permissions.modifying,
    },
  });
  return uint8ToBlob(await doc.save());
}

export async function unlockPdf(
  file: File,
  password: string
): Promise<{ blob: Blob; method: "native" | "rebuilt"; note?: string }> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const bytes = await file.arrayBuffer();

  try {
    const doc = await PDFDocument.load(bytes, { password });
    const out = await PDFDocument.create();
    const copied = await out.copyPages(doc, doc.getPageIndices());
    copied.forEach((p) => out.addPage(p));
    return { blob: uint8ToBlob(await out.save()), method: "native" };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // If wrong password, fail clearly right away unless PDF.js can open it
    try {
      const pdf = await openPdfDocument(bytes, password);
      const out = await PDFDocument.create();
      try {
        for (let i = 0; i < pdf.numPages; i++) {
          const page = await pdf.getPage(i + 1);
          const baseVp = page.getViewport({ scale: 1 });
          const vp = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(vp.width));
          canvas.height = Math.max(1, Math.round(vp.height));
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          const pngBlob = await new Promise<Blob | null>((res) =>
            canvas.toBlob(res, "image/png")
          );
          if (pngBlob) {
            const img = await out.embedPng(await pngBlob.arrayBuffer());
            const p = out.addPage([baseVp.width, baseVp.height]);
            p.drawImage(img, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
          }
        }
      } finally {
        await pdf.destroy?.();
      }
      return {
        blob: uint8ToBlob(await out.save()),
        method: "rebuilt",
        note: "Unlocked using PDF.js decryption and rebuilt as clean unencrypted pages.",
      };
    } catch {
      if (msg.toLowerCase().includes("password")) {
        throw new Error("Incorrect password. Please check the password and try again.");
      }
      throw new Error("Incorrect password or unsupported PDF encryption cipher.");
    }
  }
}

export interface SignatureAuditInfo {
  signerName: string;
  signerEmail: string;
  reason?: string;
}

export async function applySignatures(
  file: File,
  placements: SignaturePlacement[],
  auditInfo?: SignatureAuditInfo | null,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const { PDFDocument, StandardFonts, PageSizes, rgb } = await import("@cantoo/pdf-lib");
  const origBytes = await file.arrayBuffer();
  const origHash = await sha256Hex(origBytes);
  const doc = await PDFDocument.load(origBytes);
  const pages = doc.getPages();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

  for (let i = 0; i < placements.length; i++) {
    const pl = placements[i];
    const page = pages[pl.pageIndex];
    if (!page) continue;
    const { width: pw, height: ph } = page.getSize();
    const x = pl.x * pw;
    const w = pl.width * pw;
    const h = pl.height * ph;
    const y = ph - pl.y * ph - h;

    if (pl.kind === "placeholder") {
      page.drawRectangle({
        x,
        y,
        width: w,
        height: h,
        borderColor: rgb(0, 0.55, 0.78),
        borderWidth: 1.5,
        color: rgb(0.92, 0.98, 1),
        opacity: 0.7,
      });
      const label = toWinAnsiSafe(`Sign Here: ${pl.signerLabel || "Recipient"}`);
      page.drawText(label, {
        x: x + 6,
        y: y + h / 2 - 4,
        size: 9,
        font: boldFont,
        color: rgb(0, 0.45, 0.68),
      });
      const form = doc.getForm();
      const field = form.createTextField(`Signature_${i + 1}_${Date.now()}`);
      field.addToPage(page, { x, y, width: w, height: h });
    } else if (pl.imageDataUrl) {
      const resp = await fetch(pl.imageDataUrl);
      const buf = await resp.arrayBuffer();
      const img =
        pl.imageDataUrl.includes("image/jpeg") || pl.imageDataUrl.includes("image/jpg")
          ? await doc.embedJpg(buf)
          : await doc.embedPng(buf);
      page.drawImage(img, { x, y, width: w, height: h });
    } else if (pl.text) {
      const color = hexToRgbTuple(pl.color || "#0f172a");
      const size = Math.max(9, Math.min(22, h * 0.55));
      if (isWinAnsiCompatible(pl.text)) {
        page.drawText(pl.text, {
          x: x + 2,
          y: y + (h - size) / 2,
          size,
          font,
          color: rgb(color.r, color.g, color.b),
        });
      } else {
        const rendered = await renderUnicodeTextToPng(pl.text, {
          fontSize: size,
          color: pl.color || "#0f172a",
          padding: 2,
        });
        const img = await doc.embedPng(rendered.pngBytes);
        page.drawImage(img, { x, y, width: w, height: h });
      }
    }

    onProgress?.(Math.round(((i + 1) / Math.max(1, placements.length)) * 85));
  }

  if (auditInfo) {
    const certPage = doc.addPage(PageSizes.A4);
    const { width: cw, height: ch } = certPage.getSize();
    certPage.drawRectangle({
      x: 42,
      y: 42,
      width: cw - 84,
      height: ch - 84,
      borderColor: rgb(0, 0.52, 0.72),
      borderWidth: 1.5,
      color: rgb(0.97, 0.99, 1),
    });
    certPage.drawText("DIGITAL SIGNATURE AUDIT CERTIFICATE", {
      x: 68,
      y: ch - 95,
      size: 16,
      font: boldFont,
      color: rgb(0, 0.45, 0.65),
    });
    const rows: [string, string][] = [
      ["Document", toWinAnsiSafe(file.name)],
      ["Signer Name", toWinAnsiSafe(auditInfo.signerName || "Self-Signed")],
      ["Signer Email", toWinAnsiSafe(auditInfo.signerEmail || "N/A")],
      ["Reason", toWinAnsiSafe(auditInfo.reason || "Document approval")],
      ["Signed At (UTC)", new Date().toISOString()],
      ["Applied Stamps", `${placements.length} placement(s)`],
      ["Original SHA-256", origHash],
      ["Processing", "100% Client-Side Browser Execution"],
    ];
    let cy = ch - 145;
    for (const [k, v] of rows) {
      certPage.drawText(`${k}:`, {
        x: 68,
        y: cy,
        size: 10,
        font: boldFont,
        color: rgb(0.2, 0.25, 0.35),
      });
      certPage.drawText(v, {
        x: 195,
        y: cy,
        size: 9.5,
        font,
        color: rgb(0.08, 0.1, 0.15),
        maxWidth: cw - 260,
      });
      cy -= 28;
    }
  }

  onProgress?.(100);
  return uint8ToBlob(await doc.save());
}

/**
 * Permanently destroys underlying text & graphics on redacted pages by rendering
 * at 220 DPI, painting opaque redaction boxes onto the pixel buffer, and rebuilding.
 */
export async function applyPermanentRedactions(
  file: File,
  redactions: RedactionRect[],
  opts: {
    color: string;
    label?: string;
    flattenAllPages: boolean;
    stripMetadata: boolean;
  },
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const srcDoc = await PDFDocument.load(await file.arrayBuffer());
  const outDoc = await PDFDocument.create();
  const total = srcDoc.getPageCount();

  const byPage = new Map<number, RedactionRect[]>();
  for (const r of redactions) {
    const list = byPage.get(r.pageIndex) ?? [];
    list.push(r);
    byPage.set(r.pageIndex, list);
  }

  for (let i = 0; i < total; i++) {
    const pageRects = byPage.get(i) ?? [];
    if (pageRects.length === 0 && !opts.flattenAllPages) {
      const [copied] = await outDoc.copyPages(srcDoc, [i]);
      outDoc.addPage(copied);
    } else {
      const { canvas, width, height, baseWidth, baseHeight } =
        await renderPdfPageToCanvas(file, i, 220 / 72);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");

      for (const rect of pageRects) {
        const rx = rect.x * width;
        const ry = rect.y * height;
        const rw = rect.width * width;
        const rh = rect.height * height;
        ctx.fillStyle = opts.color || "#000000";
        ctx.fillRect(rx, ry, rw, rh);

        if (opts.label?.trim()) {
          ctx.fillStyle = opts.color.toLowerCase() === "#ffffff" ? "#000000" : "#ffffff";
          const fontSize = Math.max(10, Math.min(24, rh * 0.48));
          ctx.font = `700 ${fontSize}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(opts.label.trim(), rx + rw / 2, ry + rh / 2, Math.max(10, rw - 8));
        }
      }

      const jpgBlob = await new Promise<Blob | null>((res) =>
        canvas.toBlob(res, "image/jpeg", 0.92)
      );
      if (jpgBlob) {
        const img = await outDoc.embedJpg(await jpgBlob.arrayBuffer());
        const newPage = outDoc.addPage([baseWidth, baseHeight]);
        newPage.drawImage(img, { x: 0, y: 0, width: baseWidth, height: baseHeight });
      }
    }
    onProgress?.(Math.round(((i + 1) / total) * 100));
  }

  if (opts.stripMetadata) {
    outDoc.setTitle("");
    outDoc.setAuthor("");
    outDoc.setSubject("");
    outDoc.setKeywords([]);
    outDoc.setCreator("PDF & Image Toolkit (Redacted)");
    outDoc.setProducer("PDF & Image Toolkit");
  }

  return uint8ToBlob(await outDoc.save());
}

export async function convertToPdfA(
  file: File,
  opts: {
    conformance: "1B" | "2B" | "3B";
    flattenForArchival: boolean;
    title?: string;
    author?: string;
  },
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; checks: PdfACheckItem[] }> {
  const { PDFDocument, PDFName, PDFDict } = await import("@cantoo/pdf-lib");
  const checks: PdfACheckItem[] = [];

  let doc: Awaited<ReturnType<typeof PDFDocument.load>>;
  if (opts.flattenForArchival) {
    const pdf = await openPdfDocument(file);
    doc = await PDFDocument.create();
    try {
      for (let i = 0; i < pdf.numPages; i++) {
        const page = await pdf.getPage(i + 1);
        const baseVp = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: 200 / 72 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(vp.width));
        canvas.height = Math.max(1, Math.round(vp.height));
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        const jpgBlob = await new Promise<Blob | null>((res) =>
          canvas.toBlob(res, "image/jpeg", 0.94)
        );
        if (jpgBlob) {
          const img = await doc.embedJpg(await jpgBlob.arrayBuffer());
          const p = doc.addPage([baseVp.width, baseVp.height]);
          p.drawImage(img, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
        }
        onProgress?.(Math.round(((i + 1) / pdf.numPages) * 80));
      }
    } finally {
      await pdf.destroy?.();
    }
    checks.push({
      label: "Transparency & Font Flattening",
      status: "pass",
      detail: "Rasterized pages onto opaque sRGB backing so no unembedded fonts or alpha transparency remain.",
    });
  } else {
    doc = await PDFDocument.load(await file.arrayBuffer());
    onProgress?.(50);
    checks.push({
      label: "Vector Content Preserved",
      status: "note",
      detail: "Existing fonts and vector graphics were kept intact; enable flattening if source PDF lacks embedded fonts.",
    });
  }

  // Strip disallowed interactive catalog actions
  try {
    doc.catalog.delete(PDFName.of("OpenAction"));
    const names = doc.catalog.get(PDFName.of("Names"));
    if (names instanceof PDFDict) {
      names.delete(PDFName.of("JavaScript"));
    }
    checks.push({
      label: "Disallowed Actions Removed",
      status: "pass",
      detail: "Cleared catalog /OpenAction and /JavaScript entries.",
    });
  } catch {
    // ignore if catalog has no such entries
  }

  if (opts.title?.trim()) doc.setTitle(opts.title.trim());
  if (opts.author?.trim()) doc.setAuthor(opts.author.trim());
  doc.setProducer("PDF & Image Toolkit (ISO 19005)");
  doc.setCreator("PDF & Image Toolkit");

  doc.convertToPDFA({ conformance: opts.conformance });
  checks.push({
    label: "OutputIntent & sRGB ICC Profile",
    status: "pass",
    detail: "Embedded sRGB IEC61966-2.1 ICC profile and catalog /OutputIntents.",
  });
  checks.push({
    label: `XMP Metadata (PDF/A-${opts.conformance})`,
    status: "pass",
    detail: `Injected synchronized /Metadata XMP packet with pdfaid conformance ${opts.conformance} and trailer /ID.`,
  });

  const bytes = await doc.save();
  onProgress?.(100);
  return { blob: uint8ToBlob(bytes), checks };
}
