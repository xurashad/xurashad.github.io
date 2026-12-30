"use client";

export interface PdfViewportLike {
  width: number;
  height: number;
}

export interface PdfRenderTaskLike {
  promise: Promise<void>;
  cancel: () => void;
}

export interface PdfPageLike {
  getViewport: (params: { scale: number }) => PdfViewportLike;
  render: (params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PdfViewportLike;
  }) => PdfRenderTaskLike;
}

export interface PdfDocumentLike {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPageLike>;
}

interface PdfLoadingTaskLike {
  promise: Promise<PdfDocumentLike>;
  onProgress?: (progress: { loaded: number; total?: number }) => void;
}

interface PdfJsLibLike {
  GlobalWorkerOptions: {
    workerSrc: string;
  };
  getDocument: (options: {
    url: string;
    rangeChunkSize?: number;
    disableAutoFetch?: boolean;
    disableStream?: boolean;
  }) => PdfLoadingTaskLike;
}

declare global {
  interface Window {
    pdfjsLib?: PdfJsLibLike;
  }
}

type ProgressListener = (loaded: number, total: number) => void;

const PDFJS_SCRIPT_SRC = "/vendor/pdfjs/pdf.min.js";
const PDFJS_WORKER_SRC = "/vendor/pdfjs/pdf.worker.min.js";

let scriptPromise: Promise<PdfJsLibLike> | null = null;
const docCache = new Map<string, Promise<PdfDocumentLike>>();
const progressListeners = new Map<string, Set<ProgressListener>>();

function loadLocalPdfJs(): Promise<PdfJsLibLike> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("PDF.js can only run in the browser."));
  }

  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_SRC;
    return Promise.resolve(window.pdfjsLib);
  }

  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise<PdfJsLibLike>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-local-pdfjs="true"]',
    );

    const onLoad = () => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_SRC;
        resolve(window.pdfjsLib);
      } else {
        scriptPromise = null;
        reject(new Error("PDF.js loaded without exposing window.pdfjsLib."));
      }
    };

    const onError = () => {
      scriptPromise = null;
      reject(new Error("Failed to load local PDF.js viewer script."));
    };

    if (existing) {
      existing.addEventListener("load", onLoad, { once: true });
      existing.addEventListener("error", onError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = PDFJS_SCRIPT_SRC;
    script.async = true;
    script.dataset.localPdfjs = "true";
    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export function loadPdfDocument(
  pdfUrl: string,
  onProgress?: ProgressListener,
): { promise: Promise<PdfDocumentLike>; unsubscribe: () => void } {
  let listeners = progressListeners.get(pdfUrl);
  if (!listeners) {
    listeners = new Set();
    progressListeners.set(pdfUrl, listeners);
  }

  if (onProgress) {
    listeners.add(onProgress);
  }

  let docPromise = docCache.get(pdfUrl);
  if (!docPromise) {
    docPromise = loadLocalPdfJs()
      .then((pdfjsLib) => {
        const loadingTask = pdfjsLib.getDocument({
          url: pdfUrl,
          rangeChunkSize: 65536,
          disableAutoFetch: true,
          disableStream: false,
        });

        loadingTask.onProgress = ({ loaded, total }) => {
          const activeListeners = progressListeners.get(pdfUrl);
          if (!activeListeners || activeListeners.size === 0) return;
          const safeTotal = typeof total === "number" && total > 0 ? total : 0;
          activeListeners.forEach((cb) => cb(loaded, safeTotal));
        };

        return loadingTask.promise;
      })
      .catch((err) => {
        docCache.delete(pdfUrl);
        throw err;
      });

    docCache.set(pdfUrl, docPromise);
  }

  const unsubscribe = () => {
    if (onProgress) {
      progressListeners.get(pdfUrl)?.delete(onProgress);
    }
  };

  return { promise: docPromise, unsubscribe };
}

export function evictPdfDocument(pdfUrl: string): void {
  docCache.delete(pdfUrl);
}
