/**
 * Client-side Office & HTML <-> PDF conversion utilities:
 * - HTML to PDF (isolated iframe + html2canvas-pro + @cantoo/pdf-lib)
 * - Word (.docx/.doc) <-> PDF (mammoth + docx)
 * - Excel (.xlsx/.xls/.csv) <-> PDF (xlsx + spatial table clustering)
 * - PowerPoint (.pptx/.ppt) <-> PDF (jszip OpenXML slide parser/builder)
 */

import type { MarginSize, Orientation, PageSize } from "./types";
import { extractAllPagesText, renderPdfPageToDataUrl } from "./pdfRenderer";

/* ─── Paper & HTML -> PDF ────────────────────────────────────────────────── */

export interface HtmlToPdfOptions {
  pageSize: Exclude<PageSize, "fit">;
  orientation: Exclude<Orientation, "auto">;
  margin: MarginSize;
  viewportWidthPx: number;
}

const PAPER_PT: Record<Exclude<PageSize, "fit">, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  legal: [612, 1008],
};

const MARGIN_PT: Record<MarginSize, number> = {
  none: 0,
  small: 28,
  big: 56,
};

export async function htmlToPdf(
  htmlContent: string,
  opts: HtmlToPdfOptions,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const html2canvas = (await import("html2canvas-pro")).default;
  const { PDFDocument } = await import("@cantoo/pdf-lib");

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.left = "-10000px";
  iframe.style.top = "0";
  iframe.style.width = `${opts.viewportWidthPx}px`;
  iframe.style.height = "1200px";
  iframe.style.border = "none";
  iframe.style.visibility = "hidden";
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument;
    if (!doc) throw new Error("Unable to initialize HTML rendering frame.");

    const isFullHtml = /<html[\s>]/i.test(htmlContent);
    const wrappedHtml = isFullHtml
      ? htmlContent
      : `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #0f172a;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Georgia, sans-serif;
    line-height: 1.55;
    font-size: 14px;
  }
  body { padding: 28px 34px; }
  h1, h2, h3, h4 { color: #0f172a; margin-top: 1.1em; margin-bottom: 0.45em; line-height: 1.25; }
  p { margin: 0 0 0.75em; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 9px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 600; }
  img { max-width: 100%; height: auto; }
  pre, code { background: #f1f5f9; border-radius: 4px; padding: 2px 5px; font-family: monospace; font-size: 0.9em; }
  pre { padding: 10px 12px; overflow-x: auto; }
  blockquote { border-left: 3px solid #94a3b8; margin: 10px 0; padding: 4px 12px; color: #334155; }
</style>
</head>
<body>${htmlContent}</body>
</html>`;

    doc.open();
    doc.write(wrappedHtml);
    doc.close();

    // Wait for fonts/images inside iframe
    await new Promise<void>((resolve) => {
      const imgs = Array.from(doc.images);
      if (!imgs.length) {
        setTimeout(resolve, 180);
        return;
      }
      let settled = 0;
      const done = () => {
        settled++;
        if (settled >= imgs.length) setTimeout(resolve, 120);
      };
      imgs.forEach((img) => {
        if (img.complete) done();
        else {
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        }
      });
      setTimeout(resolve, 2500);
    });

    onProgress?.(35);

    const bodyEl = doc.body;
    const contentHeight = Math.max(400, bodyEl.scrollHeight);
    iframe.style.height = `${contentHeight + 40}px`;

    const fullCanvas = await html2canvas(bodyEl, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
      logging: false,
      width: opts.viewportWidthPx,
      windowWidth: opts.viewportWidthPx,
    });

    onProgress?.(70);

    const baseDims = PAPER_PT[opts.pageSize];
    const pageW = opts.orientation === "landscape" ? baseDims[1] : baseDims[0];
    const pageH = opts.orientation === "landscape" ? baseDims[0] : baseDims[1];
    const margin = MARGIN_PT[opts.margin];
    const drawW = pageW - margin * 2;
    const drawH = pageH - margin * 2;

    const pxPerPt = fullCanvas.width / drawW;
    const sliceHeightPx = Math.max(100, Math.floor(drawH * pxPerPt));

    const pdfDoc = await PDFDocument.create();
    let offsetY = 0;
    const totalSlices = Math.max(1, Math.ceil(fullCanvas.height / sliceHeightPx));
    let sliceIdx = 0;

    while (offsetY < fullCanvas.height) {
      const hPx = Math.min(sliceHeightPx, fullCanvas.height - offsetY);
      const sliceCanvas = document.createElement("canvas");
      sliceCanvas.width = fullCanvas.width;
      sliceCanvas.height = hPx;
      const sctx = sliceCanvas.getContext("2d");
      if (sctx) {
        sctx.fillStyle = "#ffffff";
        sctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
        sctx.drawImage(
          fullCanvas,
          0,
          offsetY,
          fullCanvas.width,
          hPx,
          0,
          0,
          fullCanvas.width,
          hPx
        );
        const pngBlob = await new Promise<Blob | null>((res) =>
          sliceCanvas.toBlob(res, "image/png")
        );
        if (pngBlob) {
          const img = await pdfDoc.embedPng(await pngBlob.arrayBuffer());
          const page = pdfDoc.addPage([pageW, pageH]);
          const actualDrawH = hPx / pxPerPt;
          page.drawImage(img, {
            x: margin,
            y: pageH - margin - actualDrawH,
            width: drawW,
            height: actualDrawH,
          });
        }
      }
      offsetY += hPx;
      sliceIdx++;
      onProgress?.(70 + Math.round((sliceIdx / totalSlices) * 30));
    }

    const bytes = await pdfDoc.save();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return new Blob([copy.buffer], { type: "application/pdf" });
  } finally {
    iframe.remove();
  }
}

/* ─── Word (.docx/.doc) -> PDF ───────────────────────────────────────────── */

export async function wordToHtmlPreview(
  file: File
): Promise<{ html: string; warnings: string[]; isLegacyDoc: boolean }> {
  const isLegacy = /\.doc$/i.test(file.name);
  if (!isLegacy) {
    const mammoth = await import("mammoth");
    const result = await mammoth.convertToHtml({
      arrayBuffer: await file.arrayBuffer(),
    });
    return {
      html: result.value || "<p><em>Document appears empty.</em></p>",
      warnings: result.messages.map((m) => m.message),
      isLegacyDoc: false,
    };
  }

  // Legacy binary .doc fallback: extract readable ASCII/UTF-16 strings
  const bytes = new Uint8Array(await file.arrayBuffer());
  const asciiMatches = new TextDecoder("latin1")
    .decode(bytes)
    .match(/[\x20-\x7e]{6,}/g) ?? [];
  const filtered = asciiMatches
    .filter((s) => !/^(Root Entry|WordDocument|Microsoft|Normal|Times New Roman)/i.test(s))
    .slice(0, 400);

  const escaped = filtered
    .map((line) =>
      `<p>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`
    )
    .join("\n");

  return {
    html:
      escaped ||
      "<p><em>Legacy binary .doc files have limited formatting support in browser; please save as .docx for full fidelity.</em></p>",
    warnings: [
      "Legacy binary .doc detected — extracted readable text blocks. Re-saving as .docx preserves full styles, tables, and images.",
    ],
    isLegacyDoc: true,
  };
}

export async function wordToPdf(
  html: string,
  opts: Omit<HtmlToPdfOptions, "viewportWidthPx">,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const styled = `
    <article style="max-width:100%;font-family:Georgia,'Times New Roman',serif;color:#0f172a;">
      ${html}
    </article>`;
  return htmlToPdf(styled, { ...opts, viewportWidthPx: 794 }, onProgress);
}

/* ─── Excel (.xlsx/.xls/.csv) -> PDF ─────────────────────────────────────── */

export interface ParsedWorkbook {
  sheetNames: string[];
  sheets: Record<string, string[][]>;
}

export async function parseExcelWorkbook(file: File): Promise<ParsedWorkbook> {
  const XLSX = await import("xlsx");
  const data = await file.arrayBuffer();
  const wb = XLSX.read(data, { type: "array" });
  const sheets: Record<string, string[][]> = {};
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: "",
      raw: false,
    });
    sheets[name] = rows.map((row) =>
      (Array.isArray(row) ? row : []).map((cell) => String(cell ?? ""))
    );
  }
  return { sheetNames: wb.SheetNames, sheets };
}

export async function excelToPdf(
  wb: ParsedWorkbook,
  selectedSheets: string[],
  opts: {
    pageSize: Exclude<PageSize, "fit">;
    orientation: Exclude<Orientation, "auto">;
    margin: MarginSize;
    showGridlines: boolean;
    accentHeader: boolean;
  },
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const htmlSections = selectedSheets
    .map((name, sIdx) => {
      const rows = wb.sheets[name] ?? [];
      const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
      if (!rows.length || maxCols === 0) {
        return `<h2>${esc(name)}</h2><p><em>Empty sheet</em></p>`;
      }

      const borderStyle = opts.showGridlines
        ? "border:1px solid #cbd5e1;"
        : "border:none;border-bottom:1px solid #e2e8f0;";

      const trHtml = rows
        .slice(0, 600)
        .map((r, rIdx) => {
          const isHeader = opts.accentHeader && rIdx === 0;
          const cells = Array.from({ length: maxCols }, (_, c) => {
            const val = esc(r[c] ?? "");
            if (isHeader) {
              return `<th style="${borderStyle}background:#0f172a;color:#ffffff;padding:6px 8px;font-size:11px;text-align:left;">${val}</th>`;
            }
            return `<td style="${borderStyle}padding:5px 8px;font-size:11px;background:${rIdx % 2 === 1 ? "#f8fafc" : "#ffffff"};">${val}</td>`;
          }).join("");
          return `<tr>${cells}</tr>`;
        })
        .join("");

      return `
        <div style="${sIdx > 0 ? "margin-top:26px;padding-top:16px;border-top:2px dashed #cbd5e1;" : ""}">
          <h3 style="margin:0 0 8px;font-size:14px;color:#0f172a;">${esc(name)}</h3>
          <table style="border-collapse:collapse;width:100%;table-layout:auto;">${trHtml}</table>
        </div>`;
    })
    .join("");

  return htmlToPdf(
    htmlSections,
    {
      pageSize: opts.pageSize,
      orientation: opts.orientation,
      margin: opts.margin,
      viewportWidthPx: opts.orientation === "landscape" ? 1120 : 794,
    },
    onProgress
  );
}

/* ─── PowerPoint (.pptx/.ppt) -> PDF ─────────────────────────────────────── */

export interface ParsedSlidePreview {
  index: number;
  dataUrl: string;
  title: string;
  textCount: number;
}

function parseSlideTextNodes(xmlDoc: Document): Array<{
  x: number;
  y: number;
  w: number;
  h: number;
  paragraphs: string[];
  fontSizePt: number;
  color: string;
}> {
  const blocks: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    paragraphs: string[];
    fontSizePt: number;
    color: string;
  }> = [];

  const spNodes = Array.from(xmlDoc.getElementsByTagName("p:sp"));
  for (const sp of spNodes) {
    const xfrm = sp.getElementsByTagName("a:xfrm")[0];
    const off = xfrm?.getElementsByTagName("a:off")[0];
    const ext = xfrm?.getElementsByTagName("a:ext")[0];
    const x = Number(off?.getAttribute("x") ?? 457200);
    const y = Number(off?.getAttribute("y") ?? 457200);
    const w = Number(ext?.getAttribute("cx") ?? 7772400);
    const h = Number(ext?.getAttribute("cy") ?? 1200000);

    const pNodes = Array.from(sp.getElementsByTagName("a:p"));
    const paragraphs: string[] = [];
    let fontSizePt = 18;
    let color = "#0f172a";

    for (const p of pNodes) {
      const runs = Array.from(p.getElementsByTagName("a:r"));
      const texts: string[] = [];
      for (const r of runs) {
        const tEl = r.getElementsByTagName("a:t")[0];
        if (tEl?.textContent) texts.push(tEl.textContent);
        const rPr = r.getElementsByTagName("a:rPr")[0];
        const sz = rPr?.getAttribute("sz");
        if (sz && Number(sz) > 0) fontSizePt = Math.round(Number(sz) / 100);
        const srgb = rPr?.getElementsByTagName("a:srgbClr")[0]?.getAttribute("val");
        if (srgb && /^[0-9a-fA-F]{6}$/.test(srgb)) color = `#${srgb}`;
      }
      const joined = texts.join("").trim();
      if (joined) paragraphs.push(joined);
    }

    if (paragraphs.length > 0) {
      blocks.push({ x, y, w, h, paragraphs, fontSizePt, color });
    }
  }
  return blocks;
}

export async function parsePptxFile(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{
  slides: ParsedSlidePreview[];
  slideWidthPt: number;
  slideHeightPt: number;
  isLegacyPpt: boolean;
}> {
  if (/\.ppt$/i.test(file.name)) {
    // Legacy .ppt fallback: render readable strings across 16:9 summary slides
    const bytes = new Uint8Array(await file.arrayBuffer());
    const matches = (new TextDecoder("latin1").decode(bytes).match(/[\x20-\x7e]{6,}/g) ?? [])
      .filter((s) => !/^(Root Entry|PowerPoint Document|Current User)/i.test(s))
      .slice(0, 60);
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText(file.name, 64, 80);
    ctx.font = "18px sans-serif";
    ctx.fillStyle = "#334155";
    matches.slice(0, 16).forEach((line, idx) => {
      ctx.fillText(line.slice(0, 88), 64, 140 + idx * 32);
    });
    onProgress?.(100);
    return {
      slides: [
        {
          index: 0,
          dataUrl: canvas.toDataURL("image/png"),
          title: "Legacy .ppt text preview",
          textCount: matches.length,
        },
      ],
      slideWidthPt: 960,
      slideHeightPt: 540,
      isLegacyPpt: true,
    };
  }

  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const parser = new DOMParser();

  // Determine slide size (EMU: 914400 EMU = 1 inch = 72 pt -> 12700 EMU = 1 pt)
  let slideCx = 12192000; // 16:9 default (13.33 in)
  let slideCy = 6858000;
  const presFile = zip.file("ppt/presentation.xml");
  if (presFile) {
    const presXml = parser.parseFromString(await presFile.async("string"), "application/xml");
    const sldSz = presXml.getElementsByTagName("p:sldSz")[0];
    if (sldSz) {
      slideCx = Number(sldSz.getAttribute("cx") ?? slideCx);
      slideCy = Number(sldSz.getAttribute("cy") ?? slideCy);
    }
  }

  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      return na - nb;
    });

  if (!slidePaths.length) {
    throw new Error("No slides found inside the PPTX archive.");
  }

  const canvasW = 1280;
  const canvasH = Math.round((canvasW * slideCy) / slideCx);
  const scaleX = canvasW / slideCx;
  const scaleY = canvasH / slideCy;

  const slides: ParsedSlidePreview[] = [];

  for (let i = 0; i < slidePaths.length; i++) {
    const path = slidePaths[i];
    const xmlStr = await zip.file(path)!.async("string");
    const xmlDoc = parser.parseFromString(xmlStr, "application/xml");

    const canvas = document.createElement("canvas");
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext("2d")!;

    // Background color if specified
    let bgColor = "#ffffff";
    const bgSrgb = xmlDoc
      .getElementsByTagName("p:bg")[0]
      ?.getElementsByTagName("a:srgbClr")[0]
      ?.getAttribute("val");
    if (bgSrgb && /^[0-9a-fA-F]{6}$/.test(bgSrgb)) {
      bgColor = `#${bgSrgb}`;
    }
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Embedded pictures via slide rels
    const slideName = path.split("/").pop()!;
    const relPath = `ppt/slides/_rels/${slideName}.rels`;
    const relMap = new Map<string, string>();
    const relFile = zip.file(relPath);
    if (relFile) {
      const relXml = parser.parseFromString(await relFile.async("string"), "application/xml");
      for (const rel of Array.from(relXml.getElementsByTagName("Relationship"))) {
        const id = rel.getAttribute("Id");
        const target = rel.getAttribute("Target");
        if (id && target) {
          const normalized = target.replace(/^\.\.\//, "ppt/");
          relMap.set(id, normalized);
        }
      }
    }

    for (const pic of Array.from(xmlDoc.getElementsByTagName("p:pic"))) {
      const blip = pic.getElementsByTagName("a:blip")[0];
      const rId = blip?.getAttribute("r:embed");
      if (!rId) continue;
      const mediaPath = relMap.get(rId);
      const mediaFile = mediaPath ? zip.file(mediaPath) : null;
      if (!mediaFile) continue;

      const xfrm = pic.getElementsByTagName("a:xfrm")[0];
      const off = xfrm?.getElementsByTagName("a:off")[0];
      const ext = xfrm?.getElementsByTagName("a:ext")[0];
      const px = Number(off?.getAttribute("x") ?? 0) * scaleX;
      const py = Number(off?.getAttribute("y") ?? 0) * scaleY;
      const pw = Number(ext?.getAttribute("cx") ?? slideCx * 0.4) * scaleX;
      const ph = Number(ext?.getAttribute("cy") ?? slideCy * 0.4) * scaleY;

      try {
        const blob = await mediaFile.async("blob");
        const url = URL.createObjectURL(blob);
        await new Promise<void>((res) => {
          const img = new Image();
          img.onload = () => {
            ctx.drawImage(img, px, py, pw, ph);
            URL.revokeObjectURL(url);
            res();
          };
          img.onerror = () => {
            URL.revokeObjectURL(url);
            res();
          };
          img.src = url;
        });
      } catch {
        // skip unsupported media formats (e.g. WMF/EMF)
      }
    }

    // Text blocks
    const blocks = parseSlideTextNodes(xmlDoc);
    let firstTitle = `Slide ${i + 1}`;
    for (const b of blocks) {
      if (firstTitle === `Slide ${i + 1}` && b.paragraphs[0]) {
        firstTitle = b.paragraphs[0].slice(0, 60);
      }
      const bx = Math.max(24, b.x * scaleX);
      const by = Math.max(24, b.y * scaleY);
      const bw = Math.max(180, Math.min(canvasW - bx - 24, b.w * scaleX));
      const pxFont = Math.max(14, Math.min(54, Math.round(b.fontSizePt * 1.35)));
      ctx.font = `${pxFont >= 26 ? "700" : "400"} ${pxFont}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillStyle = b.color;
      ctx.textBaseline = "top";

      let curY = by;
      const lineH = pxFont * 1.28;
      for (const para of b.paragraphs) {
        const words = para.split(/\s+/);
        let line = "";
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > bw && line) {
            ctx.fillText(line, bx, curY);
            curY += lineH;
            line = word;
          } else {
            line = test;
          }
        }
        if (line) {
          ctx.fillText(line, bx, curY);
          curY += lineH * 1.25;
        }
      }
    }

    // Subtle slide number badge at bottom-right
    ctx.fillStyle = "rgba(100,116,139,0.7)";
    ctx.font = "13px monospace";
    ctx.fillText(`${i + 1} / ${slidePaths.length}`, canvasW - 76, canvasH - 28);

    slides.push({
      index: i,
      dataUrl: canvas.toDataURL("image/png"),
      title: firstTitle,
      textCount: blocks.length,
    });
    onProgress?.(Math.round(((i + 1) / slidePaths.length) * 100));
  }

  return {
    slides,
    slideWidthPt: Math.round(slideCx / 12700),
    slideHeightPt: Math.round(slideCy / 12700),
    isLegacyPpt: false,
  };
}

export async function pptxSlidesToPdf(
  slides: ParsedSlidePreview[],
  slideWidthPt: number,
  slideHeightPt: number,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const doc = await PDFDocument.create();
  for (let i = 0; i < slides.length; i++) {
    const resp = await fetch(slides[i].dataUrl);
    const pngImg = await doc.embedPng(await resp.arrayBuffer());
    const page = doc.addPage([slideWidthPt, slideHeightPt]);
    page.drawImage(pngImg, {
      x: 0,
      y: 0,
      width: slideWidthPt,
      height: slideHeightPt,
    });
    onProgress?.(Math.round(((i + 1) / slides.length) * 100));
  }
  const bytes = await doc.save();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}

/* ─── PDF -> Word (.docx) ────────────────────────────────────────────────── */

export async function pdfToWord(
  file: File,
  mode: "editable-text" | "visual-pages",
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    HeadingLevel,
    ImageRun,
    PageBreak,
  } = await import("docx");

  const children: InstanceType<typeof Paragraph>[] = [];

  if (mode === "visual-pages") {
    const pagesText = await extractAllPagesText(file, (p) =>
      onProgress?.(Math.round(p * 0.25))
    );
    for (let i = 0; i < pagesText.length; i++) {
      const rendered = await renderPdfPageToDataUrl(file, i, 1.8, "image/png");
      const buf = await (await fetch(rendered.dataUrl)).arrayBuffer();
      const aspect = rendered.height / Math.max(1, rendered.width);
      const targetW = 580;
      const targetH = Math.round(targetW * aspect);
      children.push(
        new Paragraph({
          children: [
            new ImageRun({
              data: new Uint8Array(buf),
              transformation: { width: targetW, height: targetH },
              type: "png",
            }),
          ],
        })
      );
      if (i < pagesText.length - 1) {
        children.push(new Paragraph({ children: [new PageBreak()] }));
      }
      onProgress?.(25 + Math.round(((i + 1) / pagesText.length) * 70));
    }
  } else {
    const pagesText = await extractAllPagesText(file, (p) =>
      onProgress?.(Math.round(p * 0.7))
    );

    pagesText.forEach((p, idx) => {
      if (idx > 0) {
        children.push(new Paragraph({ children: [new PageBreak()] }));
      }
      const lines = p.text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (!lines.length) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `[Page ${idx + 1} — No extractable text; try OCR PDF or Visual Layout mode]`,
                italics: true,
                color: "64748b",
              }),
            ],
          })
        );
        return;
      }

      lines.forEach((line, lIdx) => {
        const looksHeading =
          lIdx === 0 && line.length < 72 && !line.endsWith(".");
        if (looksHeading) {
          children.push(
            new Paragraph({
              text: line,
              heading: HeadingLevel.HEADING_2,
              spacing: { before: 180, after: 120 },
            })
          );
        } else {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: line, size: 22 })],
              spacing: { after: 110 },
            })
          );
        }
      });
    });
  }

  const doc = new Document({
    sections: [{ children }],
  });
  onProgress?.(95);
  const blob = await Packer.toBlob(doc);
  onProgress?.(100);
  return blob;
}

/* ─── PDF -> PowerPoint (.pptx) ──────────────────────────────────────────── */

function xmlEscape(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Pure-browser OpenXML .pptx generator built with JSZip (no Node dependencies).
 */
export async function pdfToPptx(
  file: File,
  mode: "editable-text" | "visual-slides",
  aspect: "auto" | "16x9" | "4x3",
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();

  const pages = await extractAllPagesText(file, (p) =>
    onProgress?.(Math.round(p * 0.35))
  );
  if (!pages.length) throw new Error("PDF contains no pages.");

  const firstW = pages[0].width || 792;
  const firstH = pages[0].height || 612;
  let cx = 12192000; // 16:9
  let cy = 6858000;
  if (aspect === "4x3") {
    cx = 9144000;
    cy = 6858000;
  } else if (aspect === "auto") {
    const ratio = firstH / Math.max(1, firstW);
    cx = 12192000;
    cy = Math.round(cx * ratio);
  }

  const contentTypeOverrides: string[] = [
    `<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>`,
    `<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>`,
    `<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>`,
    `<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>`,
  ];

  const sldIdEntries: string[] = [];
  const presRels: string[] = [
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>`,
  ];

  for (let i = 0; i < pages.length; i++) {
    const slideNum = i + 1;
    const relId = `rId${slideNum + 1}`;
    sldIdEntries.push(`<p:sldId id="${255 + slideNum}" r:id="${relId}"/>`);
    presRels.push(
      `<Relationship Id="${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${slideNum}.xml"/>`
    );
    contentTypeOverrides.push(
      `<Override PartName="/ppt/slides/slide${slideNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    );

    const slideRelLines: string[] = [
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>`,
    ];

    let shapeXml = "";

    if (mode === "visual-slides") {
      const rendered = await renderPdfPageToDataUrl(file, i, 1.8, "image/png");
      const pngBytes = await (await fetch(rendered.dataUrl)).arrayBuffer();
      zip.file(`ppt/media/slide_${slideNum}.png`, pngBytes);
      slideRelLines.push(
        `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/slide_${slideNum}.png"/>`
      );
      shapeXml = `
        <p:pic>
          <p:nvPicPr>
            <p:cNvPr id="2" name="SlideImage${slideNum}"/>
            <p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>
            <p:nvPr/>
          </p:nvPicPr>
          <p:blipFill>
            <a:blip r:embed="rId2"/>
            <a:stretch><a:fillRect/></a:stretch>
          </p:blipFill>
          <p:spPr>
            <a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
            <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          </p:spPr>
        </p:pic>`;
    } else {
      const lines = (pages[i].text || `Slide ${slideNum}`)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const title = lines[0] ?? `Slide ${slideNum}`;
      const bodyLines = lines.slice(1);
      const bodyParas = (bodyLines.length ? bodyLines : [" "])
        .map(
          (l) =>
            `<a:p><a:r><a:rPr lang="en-US" sz="1600"/><a:t>${xmlEscape(l)}</a:t></a:r></a:p>`
        )
        .join("");

      shapeXml = `
        <p:sp>
          <p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
          <p:spPr>
            <a:xfrm><a:off x="550000" y="380000"/><a:ext cx="${cx - 1100000}" cy="900000"/></a:xfrm>
            <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          </p:spPr>
          <p:txBody>
            <a:bodyPr wrap="square"/>
            <a:lstStyle/>
            <a:p><a:r><a:rPr lang="en-US" sz="2400" b="1"/><a:t>${xmlEscape(title)}</a:t></a:r></a:p>
          </p:txBody>
        </p:sp>
        <p:sp>
          <p:nvSpPr><p:cNvPr id="3" name="Body"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
          <p:spPr>
            <a:xfrm><a:off x="550000" y="1350000"/><a:ext cx="${cx - 1100000}" cy="${cy - 1800000}"/></a:xfrm>
            <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          </p:spPr>
          <p:txBody>
            <a:bodyPr wrap="square"/>
            <a:lstStyle/>
            ${bodyParas}
          </p:txBody>
        </p:sp>`;
    }

    zip.file(
      `ppt/slides/slide${slideNum}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${shapeXml}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`
    );

    zip.file(
      `ppt/slides/_rels/slide${slideNum}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${slideRelLines.join("\n  ")}
</Relationships>`
    );

    onProgress?.(35 + Math.round(((i + 1) / pages.length) * 60));
  }

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  ${contentTypeOverrides.join("\n  ")}
</Types>`
  );

  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  zip.file(
    "ppt/presentation.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIdEntries.join("")}</p:sldIdLst>
  <p:sldSz cx="${cx}" cy="${cy}"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  zip.file(
    "ppt/_rels/presentation.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presRels.join("\n  ")}
</Relationships>`
  );

  zip.file(
    "ppt/slideMasters/slideMaster1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`
  );

  zip.file(
    "ppt/slideMasters/_rels/slideMaster1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`
  );

  zip.file(
    "ppt/slideLayouts/slideLayout1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`
  );

  zip.file(
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`
  );

  zip.file(
    "ppt/theme/theme1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="ToolkitTheme">
  <a:themeElements>
    <a:clrScheme name="Default">
      <a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1>
      <a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1E293B"/></a:dk2>
      <a:lt2><a:srgbClr val="F8FAFC"/></a:lt2>
      <a:accent1><a:srgbClr val="0088B3"/></a:accent1>
      <a:accent2><a:srgbClr val="6366F1"/></a:accent2>
      <a:accent3><a:srgbClr val="6B8F27"/></a:accent3>
      <a:accent4><a:srgbClr val="DC143C"/></a:accent4>
      <a:accent5><a:srgbClr val="9333EA"/></a:accent5>
      <a:accent6><a:srgbClr val="F59E0B"/></a:accent6>
      <a:hlink><a:srgbClr val="0284C7"/></a:hlink>
      <a:folHlink><a:srgbClr val="7C3AED"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="Default">
      <a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="Default">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`
  );

  const blob = await zip.generateAsync({
    type: "blob",
    mimeType:
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  });
  onProgress?.(100);
  return blob;
}

/* ─── PDF -> Excel (.xlsx / .csv) ────────────────────────────────────────── */

export interface ExtractedPageTable {
  pageIndex: number;
  rows: string[][];
}

export async function extractPdfTables(
  file: File,
  opts: { rowTolerancePt?: number; colGapThresholdPt?: number },
  onProgress?: (pct: number) => void
): Promise<ExtractedPageTable[]> {
  const rowTol = opts.rowTolerancePt ?? 4.5;
  const colTol = opts.colGapThresholdPt ?? 14;
  const pages = await extractAllPagesText(file, onProgress);

  return pages.map((page) => {
    const sorted = [...page.items].sort((a, b) => {
      if (Math.abs(a.pdfY - b.pdfY) > rowTol) return b.pdfY - a.pdfY;
      return a.pdfX - b.pdfX;
    });

    // Group into rows by baseline Y
    const rawRows: typeof sorted[] = [];
    for (const item of sorted) {
      const lastRow = rawRows[rawRows.length - 1];
      if (!lastRow || Math.abs(lastRow[0].pdfY - item.pdfY) > rowTol) {
        rawRows.push([item]);
      } else {
        lastRow.push(item);
      }
    }

    // Build cell strings per row split on horizontal gaps >= colTol
    const rowCells: Array<Array<{ x: number; text: string }>> = rawRows.map((row) => {
      row.sort((a, b) => a.pdfX - b.pdfX);
      const cells: Array<{ x: number; endX: number; text: string }> = [];
      for (const item of row) {
        const prev = cells[cells.length - 1];
        if (!prev || item.pdfX - prev.endX > colTol) {
          cells.push({
            x: item.pdfX,
            endX: item.pdfX + item.pdfWidth,
            text: item.str.trim(),
          });
        } else {
          const space = item.pdfX - prev.endX > 2 ? " " : "";
          prev.text += space + item.str.trim();
          prev.endX = Math.max(prev.endX, item.pdfX + item.pdfWidth);
        }
      }
      return cells.map((c) => ({ x: c.x, text: c.text }));
    });

    // Cluster column X anchors across all rows on the page
    const anchors: number[] = [];
    rowCells.flat().forEach((cell) => {
      if (!anchors.some((a) => Math.abs(a - cell.x) <= colTol)) {
        anchors.push(cell.x);
      }
    });
    anchors.sort((a, b) => a - b);

    const grid: string[][] = rowCells.map((cells) => {
      const rowArr = new Array<string>(Math.max(1, anchors.length)).fill("");
      for (const c of cells) {
        let bestIdx = 0;
        let bestDist = Infinity;
        anchors.forEach((a, idx) => {
          const d = Math.abs(a - c.x);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = idx;
          }
        });
        rowArr[bestIdx] = rowArr[bestIdx]
          ? `${rowArr[bestIdx]} ${c.text}`
          : c.text;
      }
      return rowArr;
    });

    return { pageIndex: page.pageIndex, rows: grid };
  });
}

export async function exportTablesToExcel(
  tables: ExtractedPageTable[],
  opts: { mergeSheets: boolean; format: "xlsx" | "csv" }
): Promise<Blob> {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();

  if (opts.format === "csv" || opts.mergeSheets) {
    const combined: string[][] = [];
    tables.forEach((t, idx) => {
      if (idx > 0) combined.push([]);
      combined.push(...t.rows);
    });
    const ws = XLSX.utils.aoa_to_sheet(combined.length ? combined : [["No data"]]);
    if (opts.format === "csv") {
      const csv = XLSX.utils.sheet_to_csv(ws);
      return new Blob([csv], { type: "text/csv;charset=utf-8" });
    }
    XLSX.utils.book_append_sheet(wb, ws, "Extracted_Data");
  } else {
    tables.forEach((t) => {
      const ws = XLSX.utils.aoa_to_sheet(t.rows.length ? t.rows : [["No data"]]);
      XLSX.utils.book_append_sheet(wb, ws, `Page_${t.pageIndex + 1}`);
    });
  }

  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  return new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
