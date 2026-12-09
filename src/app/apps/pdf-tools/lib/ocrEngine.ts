/**
 * Client-side OCR engine powered by Tesseract.js v7 + PDF.js + @cantoo/pdf-lib.
 * Produces both extracted Unicode text and a searchable PDF with an invisible text layer.
 */

import { openPdfDocument } from "./pdfRenderer";
import { toWinAnsiSafe } from "./pdfOperations";

export const OCR_LANGUAGES: Array<{ code: string; label: string }> = [
  { code: "eng", label: "English" },
  { code: "ara", label: "Arabic (العربية)" },
  { code: "fra", label: "French (Français)" },
  { code: "deu", label: "German (Deutsch)" },
  { code: "spa", label: "Spanish (Español)" },
  { code: "ita", label: "Italian (Italiano)" },
  { code: "por", label: "Portuguese (Português)" },
  { code: "rus", label: "Russian (Русский)" },
  { code: "tur", label: "Turkish (Türkçe)" },
  { code: "chi_sim", label: "Chinese Simplified (简体中文)" },
  { code: "jpn", label: "Japanese (日本語)" },
];

export interface OcrPageResult {
  pageIndex: number;
  text: string;
  confidence: number;
  wordCount: number;
}

export interface OcrRunResult {
  pdfBlob: Blob;
  fullText: string;
  pages: OcrPageResult[];
  avgConfidence: number;
}

export async function runPdfOcr(
  file: File,
  opts: { lang: string; pageIndices?: number[] },
  onProgress: (info: {
    page: number;
    total: number;
    status: string;
    pct: number;
  }) => void
): Promise<OcrRunResult> {
  const { createWorker } = await import("tesseract.js");
  const { PDFDocument, StandardFonts, rgb } = await import("@cantoo/pdf-lib");

  const pdf = await openPdfDocument(file);
  const totalPages = pdf.numPages;
  const targets =
    opts.pageIndices && opts.pageIndices.length > 0
      ? opts.pageIndices
      : Array.from({ length: totalPages }, (_, i) => i);

  const outDoc = await PDFDocument.create();
  const font = await outDoc.embedFont(StandardFonts.Helvetica);

  let activePageIdx = 0;
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;

  const pageResults: OcrPageResult[] = [];

  try {
    onProgress({
      page: 0,
      total: targets.length,
      status: "Loading OCR engine & language data…",
      pct: 4,
    });

    worker = await createWorker(opts.lang, 1, {
      logger: (m) => {
        if (typeof m.progress === "number") {
          const base = (activePageIdx / Math.max(1, targets.length)) * 100;
          const span = 100 / Math.max(1, targets.length);
          const pct = Math.min(99, Math.round(base + m.progress * span));
          onProgress({
            page: activePageIdx + 1,
            total: targets.length,
            status: m.status || "Recognizing text…",
            pct,
          });
        }
      },
    });

    const scale = 2.0;

    for (let i = 0; i < targets.length; i++) {
      activePageIdx = i;
      const pageIndex = targets[i];
      const page = await pdf.getPage(pageIndex + 1);
      const baseVp = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(vp.width));
      canvas.height = Math.max(1, Math.round(vp.height));
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;

      // Tesseract.js v7 requires { blocks: true } to populate word bounding boxes
      const { data } = await worker.recognize(canvas, {}, { blocks: true });

      const words = (data.blocks ?? []).flatMap((b) =>
        (b.paragraphs ?? []).flatMap((p) =>
          (p.lines ?? []).flatMap((l) => l.words ?? [])
        )
      );

      const jpgBlob = await new Promise<Blob | null>((res) =>
        canvas.toBlob(res, "image/jpeg", 0.9)
      );
      if (jpgBlob) {
        const img = await outDoc.embedJpg(await jpgBlob.arrayBuffer());
        const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
        outPage.drawImage(img, {
          x: 0,
          y: 0,
          width: baseVp.width,
          height: baseVp.height,
        });

        // Overlay invisible WinAnsi text layer aligned to word bboxes
        for (const word of words) {
          const txt = toWinAnsiSafe(word.text).trim();
          if (!txt) continue;
          const pdfX = word.bbox.x0 / scale;
          const wordH = Math.max(6, (word.bbox.y1 - word.bbox.y0) / scale);
          const pdfY = baseVp.height - word.bbox.y1 / scale;
          const fontSize = Math.max(5, Math.min(48, wordH * 0.88));
          try {
            outPage.drawText(txt, {
              x: pdfX,
              y: Math.max(0, pdfY),
              size: fontSize,
              font,
              color: rgb(0, 0, 0),
              opacity: 0,
            });
          } catch {
            // ignore unrenderable glyphs in hidden layer
          }
        }
      }

      pageResults.push({
        pageIndex,
        text: (data.text ?? "").trim(),
        confidence: Math.round(data.confidence ?? 0),
        wordCount: words.length,
      });

      onProgress({
        page: i + 1,
        total: targets.length,
        status: `Completed page ${pageIndex + 1}`,
        pct: Math.round(((i + 1) / targets.length) * 100),
      });
    }
  } finally {
    await pdf.destroy?.();
    if (worker) {
      await worker.terminate();
    }
  }

  const bytes = await outDoc.save();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const pdfBlob = new Blob([copy.buffer], { type: "application/pdf" });

  const fullText = pageResults
    .map((p) => `--- Page ${p.pageIndex + 1} ---\n${p.text}`)
    .join("\n\n");

  const avgConfidence =
    pageResults.length > 0
      ? Math.round(
          pageResults.reduce((acc, p) => acc + p.confidence, 0) /
            pageResults.length
        )
      : 0;

  return { pdfBlob, fullText, pages: pageResults, avgConfidence };
}
