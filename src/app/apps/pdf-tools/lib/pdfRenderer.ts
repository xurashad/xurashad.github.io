/**
 * PDF rendering & extraction utilities using pdfjs-dist (CDN global).
 * All functions must run in a browser context.
 */

import type { PdfPage, TextItemBox } from "./types";

const PDFJS_CDN_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDFJS_WORKER_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

export interface PdfViewport {
  width: number;
  height: number;
  transform: number[];
  convertToViewportPoint(x: number, y: number): [number, number];
}

interface PdfTextItem {
  str?: string;
  transform: number[];
  width: number;
  height: number;
  fontName?: string;
  hasEOL?: boolean;
}

interface PdfOperatorList {
  fnArray: number[];
  argsArray: unknown[][];
}

interface PdfPageObjects {
  get(name: string, callback?: (obj: unknown) => void): unknown;
  has?(name: string): boolean;
}

interface PdfPageProxy {
  rotate: number;
  getViewport(opts: { scale: number; rotation?: number }): PdfViewport;
  render(opts: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PdfViewport;
  }): { promise: Promise<void> };
  getTextContent(): Promise<{ items: PdfTextItem[] }>;
  getOperatorList(): Promise<PdfOperatorList>;
  objs: PdfPageObjects;
}

interface PdfDocumentProxy {
  numPages: number;
  getPage(pageNumber: number): Promise<PdfPageProxy>;
  destroy?: () => Promise<void> | void;
}

export interface PdfJsGlobal {
  GlobalWorkerOptions?: { workerSrc: string };
  OPS?: Record<string, number>;
  getDocument(opts: {
    data: ArrayBuffer | Uint8Array;
    password?: string;
    verbosity?: number;
  }): { promise: Promise<PdfDocumentProxy> };
}

let loadPromise: Promise<PdfJsGlobal> | null = null;

const MAX_CACHED_DOCS = 4;

interface CachedDocEntry {
  file: File;
  passwordKey: string;
  promise: Promise<PdfDocumentProxy>;
  doc: PdfDocumentProxy | null;
}

const fileDocCache = new WeakMap<File, CachedDocEntry>();
const lruEntries: CachedDocEntry[] = [];

function touchLru(entry: CachedDocEntry) {
  const idx = lruEntries.indexOf(entry);
  if (idx !== -1) lruEntries.splice(idx, 1);
  lruEntries.push(entry);
}

function destroyEntry(entry: CachedDocEntry) {
  const doc = entry.doc;
  entry.doc = null;
  if (doc?.destroy) {
    try {
      void Promise.resolve(doc.destroy()).catch(() => {});
    } catch {
      // Ignore cleanup errors on destroyed proxies
    }
  } else {
    void entry.promise
      .then((resolved) => {
        try {
          void Promise.resolve(resolved.destroy?.()).catch(() => {});
        } catch {
          // Ignore cleanup errors
        }
      })
      .catch(() => {});
  }
}

function enforceLruLimit() {
  while (lruEntries.length > MAX_CACHED_DOCS) {
    const oldest = lruEntries.shift();
    if (!oldest) break;
    if (fileDocCache.get(oldest.file) === oldest) {
      fileDocCache.delete(oldest.file);
    }
    destroyEntry(oldest);
  }
}

/**
 * Ensures window.pdfjsLib is loaded on demand and workerSrc is configured.
 * Avoids eager page-level script loading so the initial hub bundle stays fast.
 */
export async function ensurePdfJs(): Promise<PdfJsGlobal> {
  if (typeof window === "undefined") {
    throw new Error("PDF.js can only run in the browser.");
  }

  const win = window as Window & { pdfjsLib?: PdfJsGlobal };
  if (win.pdfjsLib) {
    if (win.pdfjsLib.GlobalWorkerOptions) {
      win.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
    }
    return win.pdfjsLib;
  }

  if (!loadPromise) {
    loadPromise = new Promise<PdfJsGlobal>((resolve, reject) => {
      const start = Date.now();
      let settled = false;
      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        loadPromise = null;
        reject(err);
      };
      const succeed = (lib: PdfJsGlobal) => {
        if (settled) return;
        settled = true;
        if (lib.GlobalWorkerOptions) {
          lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
        }
        resolve(lib);
      };

      const existing = document.querySelector<HTMLScriptElement>(
        `script[src*="pdf.min.js"]`
      );
      if (!existing) {
        const s = document.createElement("script");
        s.src = PDFJS_CDN_URL;
        s.async = true;
        s.crossOrigin = "anonymous";
        s.onload = () => {
          if (win.pdfjsLib) succeed(win.pdfjsLib);
        };
        s.onerror = () => fail(new Error("Failed to load PDF.js from CDN."));
        document.head.appendChild(s);
      }

      const poll = () => {
        if (settled) return;
        if (win.pdfjsLib) {
          succeed(win.pdfjsLib);
          return;
        }
        if (Date.now() - start > 15000) {
          fail(new Error("Timed out waiting for PDF.js to initialize."));
          return;
        }
        setTimeout(poll, 60);
      };
      poll();
    });
  }

  return loadPromise;
}

/**
 * Opens a fresh, uncached PDF.js document proxy.
 * Callers are responsible for calling `pdf.destroy?.()` when finished.
 */
export async function openPdfDocument(
  fileOrBytes: File | ArrayBuffer | Uint8Array,
  password?: string
): Promise<PdfDocumentProxy> {
  const pdfjsLib = await ensurePdfJs();
  const data =
    fileOrBytes instanceof File
      ? await fileOrBytes.arrayBuffer()
      : fileOrBytes;
  return pdfjsLib.getDocument({ data, password, verbosity: 0 }).promise;
}

/**
 * Returns a cached PDF.js document proxy for a File instance (bounded LRU).
 * Do NOT call `destroy()` directly on the returned proxy; use `evictCachedPdfDocument(file)` instead.
 */
export async function getCachedPdfDocument(
  file: File,
  password?: string
): Promise<PdfDocumentProxy> {
  const passwordKey = password ?? "";
  const existing = fileDocCache.get(file);
  if (existing && existing.passwordKey === passwordKey) {
    touchLru(existing);
    return existing.promise;
  }

  if (existing) {
    evictCachedPdfDocument(file);
  }

  const entry: CachedDocEntry = {
    file,
    passwordKey,
    doc: null,
    promise: Promise.resolve() as unknown as Promise<PdfDocumentProxy>,
  };

  entry.promise = (async () => {
    const pdfjsLib = await ensurePdfJs();
    const data = await file.arrayBuffer();
    const doc = await pdfjsLib.getDocument({ data, password, verbosity: 0 }).promise;
    // Only attach if this entry is still the active cache entry
    if (fileDocCache.get(file) === entry) {
      entry.doc = doc;
    } else {
      void Promise.resolve(doc.destroy?.()).catch(() => {});
    }
    return doc;
  })();

  // If loading fails, evict immediately so subsequent retries work
  entry.promise.catch(() => {
    if (fileDocCache.get(file) === entry) {
      fileDocCache.delete(file);
    }
    const idx = lruEntries.indexOf(entry);
    if (idx !== -1) lruEntries.splice(idx, 1);
  });

  fileDocCache.set(file, entry);
  lruEntries.push(entry);
  enforceLruLimit();

  return entry.promise;
}

/** Destroys and removes the cached PDF.js proxy for a specific File. */
export function evictCachedPdfDocument(file: File | null | undefined): void {
  if (!file) return;
  const entry = fileDocCache.get(file);
  if (!entry) return;
  fileDocCache.delete(file);
  const idx = lruEntries.indexOf(entry);
  if (idx !== -1) lruEntries.splice(idx, 1);
  destroyEntry(entry);
}

/** Destroys and clears all cached PDF.js document proxies. */
export function clearPdfDocumentCache(): void {
  while (lruEntries.length > 0) {
    const entry = lruEntries.pop();
    if (!entry) continue;
    if (fileDocCache.get(entry.file) === entry) {
      fileDocCache.delete(entry.file);
    }
    destroyEntry(entry);
  }
}

/** Safely revokes a Blob object URL if it starts with `blob:`. */
export function revokeBlobUrl(url: string | null | undefined): void {
  if (url && url.startsWith("blob:")) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore already-revoked URLs
    }
  }
}

export async function getPdfPageCount(
  file: File,
  password?: string
): Promise<number> {
  const pdf = await getCachedPdfDocument(file, password);
  return pdf.numPages;
}

/**
 * Returns base dimensions and existing rotation for all pages without rasterizing them.
 */
export async function getPdfPagesMetadata(
  file: File,
  password?: string
): Promise<Array<{ id: number; width: number; height: number; rotation: number }>> {
  const pdf = await getCachedPdfDocument(file, password);
  const out: Array<{ id: number; width: number; height: number; rotation: number }> = [];
  for (let i = 0; i < pdf.numPages; i++) {
    const page = await pdf.getPage(i + 1);
    const baseVp = page.getViewport({ scale: 1 });
    out.push({
      id: i,
      width: baseVp.width,
      height: baseVp.height,
      rotation: page.rotate ?? 0,
    });
  }
  return out;
}

export interface RenderThumbnailsOptions {
  scale?: number;
  password?: string;
  maxPages?: number;
  onProgress?: (pct: number) => void;
}

/** Renders a single page thumbnail into a revocable Blob URL (falls back to data URL). */
export async function renderPdfPageThumbnailUrl(
  file: File,
  pageIndex: number,
  scale = 0.4,
  password?: string
): Promise<{ url: string; width: number; height: number; rotation: number }> {
  const pdf = await getCachedPdfDocument(file, password);
  const page = await pdf.getPage(pageIndex + 1);
  const baseVp = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas context unavailable.");
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;

  const blob = await new Promise<Blob | null>((res) =>
    canvas.toBlob(res, "image/jpeg", 0.78)
  );
  const url = blob
    ? URL.createObjectURL(blob)
    : canvas.toDataURL("image/jpeg", 0.78);

  return {
    url,
    width: baseVp.width,
    height: baseVp.height,
    rotation: page.rotate ?? 0,
  };
}

/** Renders pages of a PDF to thumbnail data-URLs (default scale = 0.45). */
export async function renderPdfThumbnails(
  file: File,
  opts: RenderThumbnailsOptions = {}
): Promise<PdfPage[]> {
  const { scale = 0.45, password, maxPages, onProgress } = opts;
  const pdf = await getCachedPdfDocument(file, password);
  const total = maxPages ? Math.min(pdf.numPages, maxPages) : pdf.numPages;
  const pages: PdfPage[] = [];

  for (let i = 0; i < total; i++) {
    const page = await pdf.getPage(i + 1);
    const baseVp = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      pages.push({
        id: i,
        imageUrl: canvas.toDataURL("image/jpeg", 0.8),
        width: baseVp.width,
        height: baseVp.height,
        rotation: page.rotate ?? 0,
      });
    }
    onProgress?.(Math.round(((i + 1) / total) * 100));
  }
  return pages;
}

/** Renders a single PDF page onto a fresh HTMLCanvasElement (reuses cached document proxy). */
export async function renderPdfPageToCanvas(
  file: File,
  pageIndex: number,
  scale = 1.5,
  password?: string
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number; baseWidth: number; baseHeight: number }> {
  const pdf = await getCachedPdfDocument(file, password);
  const page = await pdf.getPage(pageIndex + 1);
  const baseVp = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return {
    canvas,
    width: canvas.width,
    height: canvas.height,
    baseWidth: baseVp.width,
    baseHeight: baseVp.height,
  };
}

export async function renderPdfPageToDataUrl(
  file: File,
  pageIndex: number,
  scale = 1.5,
  format: "image/jpeg" | "image/png" | "image/webp" = "image/jpeg",
  quality = 0.9,
  password?: string
): Promise<{ dataUrl: string; width: number; height: number; baseWidth: number; baseHeight: number }> {
  const { canvas, width, height, baseWidth, baseHeight } = await renderPdfPageToCanvas(
    file,
    pageIndex,
    scale,
    password
  );
  return {
    dataUrl: canvas.toDataURL(format, quality),
    width,
    height,
    baseWidth,
    baseHeight,
  };
}

/**
 * Extracts text items and normalized top-left bounding boxes for a single PDF page.
 */
export async function extractPageTextItems(
  file: File,
  pageIndex: number,
  password?: string
): Promise<{ width: number; height: number; items: TextItemBox[] }> {
  const pdf = await getCachedPdfDocument(file, password);
  const page = await pdf.getPage(pageIndex + 1);
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const items: TextItemBox[] = [];

  for (const raw of content.items) {
    if (typeof raw.str !== "string" || !raw.str) continue;
    const tr = raw.transform; // [a, b, c, d, tx, ty]
    const fontSize = Math.max(4, Math.hypot(tr[2], tr[3]) || Math.hypot(tr[0], tr[1]) || 10);
    const pdfW = Math.max(1, raw.width || fontSize * raw.str.length * 0.5);
    const pdfH = Math.max(fontSize, raw.height || fontSize);
    const [vx, vy] = viewport.convertToViewportPoint(tr[4], tr[5]);
    // In viewport coords, vy is the baseline; top is roughly vy - pdfH * 0.85
    const top = Math.max(0, vy - pdfH * 0.85);
    const left = Math.max(0, vx);

    items.push({
      str: raw.str,
      x: Math.min(1, Math.max(0, left / viewport.width)),
      y: Math.min(1, Math.max(0, top / viewport.height)),
      width: Math.min(1, Math.max(0.002, pdfW / viewport.width)),
      height: Math.min(1, Math.max(0.005, pdfH / viewport.height)),
      pdfX: tr[4],
      pdfY: tr[5],
      pdfWidth: pdfW,
      pdfHeight: pdfH,
      fontSize,
      fontName: raw.fontName ?? "Helvetica",
      hasEOL: Boolean(raw.hasEOL),
    });
  }

  return { width: viewport.width, height: viewport.height, items };
}

/** Extracts plain text for every page in the PDF. */
export async function extractAllPagesText(
  file: File,
  onProgress?: (pct: number) => void,
  password?: string
): Promise<Array<{ pageIndex: number; text: string; items: TextItemBox[]; width: number; height: number }>> {
  const pdf = await getCachedPdfDocument(file, password);
  const results: Array<{ pageIndex: number; text: string; items: TextItemBox[]; width: number; height: number }> = [];

  for (let i = 0; i < pdf.numPages; i++) {
    const page = await pdf.getPage(i + 1);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items: TextItemBox[] = [];
    const chunks: string[] = [];

    for (const raw of content.items) {
      if (typeof raw.str !== "string") continue;
      if (raw.str.length > 0) {
        const tr = raw.transform;
        const fontSize = Math.max(4, Math.hypot(tr[2], tr[3]) || Math.hypot(tr[0], tr[1]) || 10);
        const pdfW = Math.max(1, raw.width || fontSize * raw.str.length * 0.5);
        const pdfH = Math.max(fontSize, raw.height || fontSize);
        const [vx, vy] = viewport.convertToViewportPoint(tr[4], tr[5]);
        const top = Math.max(0, vy - pdfH * 0.85);
        const left = Math.max(0, vx);

        items.push({
          str: raw.str,
          x: Math.min(1, Math.max(0, left / viewport.width)),
          y: Math.min(1, Math.max(0, top / viewport.height)),
          width: Math.min(1, Math.max(0.002, pdfW / viewport.width)),
          height: Math.min(1, Math.max(0.005, pdfH / viewport.height)),
          pdfX: tr[4],
          pdfY: tr[5],
          pdfWidth: pdfW,
          pdfHeight: pdfH,
          fontSize,
          fontName: raw.fontName ?? "Helvetica",
          hasEOL: Boolean(raw.hasEOL),
        });
        chunks.push(raw.str);
      }
      chunks.push(raw.hasEOL ? "\n" : " ");
    }

    results.push({
      pageIndex: i,
      text: chunks.join("").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(),
      items,
      width: viewport.width,
      height: viewport.height,
    });
    onProgress?.(Math.round(((i + 1) / pdf.numPages) * 100));
  }

  return results;
}

export interface ExtractedEmbeddedImage {
  id: string;
  pageIndex: number;
  width: number;
  height: number;
  dataUrl: string;
  blob: Blob;
  ext: string;
}

/**
 * Scans PDF pages via PDF.js operator lists to extract embedded raster images.
 */
export async function extractEmbeddedImages(
  file: File,
  onProgress?: (pct: number) => void,
  password?: string
): Promise<ExtractedEmbeddedImage[]> {
  const pdfjsLib = await ensurePdfJs();
  const pdf = await getCachedPdfDocument(file, password);
  const extracted: ExtractedEmbeddedImage[] = [];
  const seenKeys = new Set<string>();

  const paintImageXObject = pdfjsLib.OPS?.paintImageXObject ?? 85;
  const paintInlineImageXObject = pdfjsLib.OPS?.paintInlineImageXObject ?? 86;
  const paintJpegXObject = pdfjsLib.OPS?.paintJpegXObject ?? 82;

  for (let i = 0; i < pdf.numPages; i++) {
      const page = await pdf.getPage(i + 1);
      // Render at tiny scale first so PDF.js populates page.objs reliably
      const vp = page.getViewport({ scale: 0.25 });
      const dummyCanvas = document.createElement("canvas");
      dummyCanvas.width = Math.max(1, Math.round(vp.width));
      dummyCanvas.height = Math.max(1, Math.round(vp.height));
      const dummyCtx = dummyCanvas.getContext("2d");
      if (dummyCtx) {
        await page.render({ canvasContext: dummyCtx, viewport: vp }).promise;
      }

      const opList = await page.getOperatorList();
      for (let j = 0; j < opList.fnArray.length; j++) {
        const fn = opList.fnArray[j];
        const args = opList.argsArray[j];
        if (!args || !args.length) continue;

        let imgObj: unknown = null;
        let objKey = "";

        if (fn === paintImageXObject || fn === paintJpegXObject) {
          const name = String(args[0]);
          objKey = `${i}:${name}`;
          if (seenKeys.has(objKey)) continue;
          try {
            if (page.objs.has ? page.objs.has(name) : true) {
              imgObj = await new Promise((resolve) => {
                let done = false;
                const timer = setTimeout(() => {
                  if (!done) {
                    done = true;
                    resolve(null);
                  }
                }, 400);
                try {
                  const immediate = page.objs.get(name, (resolved) => {
                    if (!done) {
                      done = true;
                      clearTimeout(timer);
                      resolve(resolved);
                    }
                  });
                  if (immediate && !done) {
                    done = true;
                    clearTimeout(timer);
                    resolve(immediate);
                  }
                } catch {
                  if (!done) {
                    done = true;
                    clearTimeout(timer);
                    resolve(null);
                  }
                }
              });
            }
          } catch {
            imgObj = null;
          }
        } else if (fn === paintInlineImageXObject) {
          imgObj = args[0];
          objKey = `${i}:inline-${j}`;
        }

        if (!imgObj || typeof imgObj !== "object") continue;
        const candidate = imgObj as {
          width?: number;
          height?: number;
          data?: Uint8ClampedArray | Uint8Array;
          bitmap?: ImageBitmap;
          kind?: number;
        };

        const w = candidate.width ?? candidate.bitmap?.width ?? 0;
        const h = candidate.height ?? candidate.bitmap?.height ?? 0;
        if (w < 16 || h < 16) continue;
        seenKeys.add(objKey);

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;

        if (candidate.bitmap) {
          ctx.drawImage(candidate.bitmap, 0, 0);
        } else if (candidate.data) {
          const rgba = new Uint8ClampedArray(w * h * 4);
          const src = candidate.data;
          if (src.length === w * h * 4) {
            rgba.set(src);
          } else if (src.length === w * h * 3) {
            for (let p = 0, q = 0; p < src.length; p += 3, q += 4) {
              rgba[q] = src[p];
              rgba[q + 1] = src[p + 1];
              rgba[q + 2] = src[p + 2];
              rgba[q + 3] = 255;
            }
          } else if (src.length === w * h) {
            for (let p = 0, q = 0; p < src.length; p++, q += 4) {
              rgba[q] = src[p];
              rgba[q + 1] = src[p];
              rgba[q + 2] = src[p];
              rgba[q + 3] = 255;
            }
          } else {
            continue;
          }
          ctx.putImageData(new ImageData(rgba, w, h), 0, 0);
        } else {
          continue;
        }

        const blob = await new Promise<Blob | null>((res) =>
          canvas.toBlob(res, "image/png", 0.95)
        );
        if (!blob) continue;

        extracted.push({
          id: `${objKey}-${extracted.length}`,
          pageIndex: i,
          width: w,
          height: h,
          dataUrl: canvas.toDataURL("image/png"),
          blob,
          ext: "png",
        });
      }

      onProgress?.(Math.round(((i + 1) / pdf.numPages) * 100));
  }

  return extracted;
}

/**
 * Simple bounded concurrency queue for progressive thumbnail rendering so
 * scrolling quickly through 100+ page PDFs never floods the PDF.js worker.
 */
const MAX_CONCURRENT_THUMBS = 3;
let activeThumbTasks = 0;
const thumbQueue: Array<() => void> = [];

export function enqueueThumbnailTask<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      activeThumbTasks++;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeThumbTasks--;
          const next = thumbQueue.shift();
          if (next) next();
        });
    };
    if (activeThumbTasks < MAX_CONCURRENT_THUMBS) {
      run();
    } else {
      thumbQueue.push(run);
    }
  });
}

export type ProgressCallback = (pct: number) => void;

export interface ExportImagesOptions {
  scale?: number;
  quality?: number;
}

/**
 * Converts specified pages of a PDF to images and zips them.
 * Returns a Blob of the ZIP archive.
 */
export async function exportPagesToZip(
  file: File,
  pageIndices: number[],
  format: string,
  onProgress: ProgressCallback,
  opts: ExportImagesOptions = {}
): Promise<Blob> {
  const { scale = 2.0, quality = 0.92 } = opts;
  const pdf = await getCachedPdfDocument(file);
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();

  const mimeType = `image/${format}`;
  const ext = format === "jpeg" ? "jpg" : format;

  for (let i = 0; i < pageIndices.length; i++) {
    const pageIndex = pageIndices[i];
    const page = await pdf.getPage(pageIndex + 1);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.height = Math.max(1, Math.round(viewport.height));
    canvas.width = Math.max(1, Math.round(viewport.width));
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, mimeType, quality)
    );
    if (blob) {
      zip.file(`page_${String(pageIndex + 1).padStart(3, "0")}.${ext}`, blob);
    }
    onProgress(Math.round(((i + 1) / pageIndices.length) * 100));
    await new Promise((r) => setTimeout(r, 0));
  }

  return zip.generateAsync({ type: "blob" });
}
