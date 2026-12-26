import type { ScanReport } from "./scanner";

/**
 * Replaces characters outside WinAnsi (ASCII printable + basic Latin-1)
 * so standard pdf-lib fonts never throw encoding errors.
 */
function toSafeWinAnsi(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\s+/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?")
    .trim();
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = toSafeWinAnsi(text).split(" ").filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (candidate.length > maxChars && line) {
      lines.push(line);
      line = w.length > maxChars ? w.slice(0, maxChars - 1) + "-" : w;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Dynamically imports `@cantoo/pdf-lib` and generates a clean structured
 * plagiarism/diff audit report PDF download.
 */
export async function exportStructuredPdfReport(report: ScanReport): Promise<void> {
  const { PDFDocument, StandardFonts, rgb } = await import("@cantoo/pdf-lib");

  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 595.28; // A4 pt
  const pageH = 841.89;
  const margin = 44;
  const usableW = pageW - margin * 2;

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - margin;
    }
  };

  // Header band
  page.drawRectangle({
    x: margin,
    y: y - 58,
    width: usableW,
    height: 58,
    color: rgb(0.05, 0.11, 0.18),
  });
  page.drawText(
    report.mode === "local"
      ? "Local Document Diff Report"
      : "Plagiarism Verification Report",
    { x: margin + 16, y: y - 28, size: 17, font: fontBold, color: rgb(0.95, 0.98, 1) }
  );
  page.drawText(
    `Generated: ${new Date(report.scannedAt).toLocaleString("en-US")} | Client-side audit`,
    { x: margin + 16, y: y - 46, size: 9, font: fontRegular, color: rgb(0.65, 0.78, 0.88) }
  );
  y -= 78;

  // Score summary cards
  const plagPct = report.plagiarizedPercent;
  const origPct = 100 - plagPct;
  const exactCount = report.matches.filter((m) => m.isExact).length;
  const paraCount = report.matches.filter((m) => !m.isExact).length;

  const summaryItems = [
    {
      label: "SIMILARITY",
      val: `${plagPct}%`,
      color: plagPct > 40 ? rgb(0.86, 0.08, 0.24) : plagPct > 10 ? rgb(0.85, 0.55, 0.05) : rgb(0.32, 0.55, 0.12),
    },
    { label: "ORIGINAL", val: `${origPct}%`, color: rgb(0.12, 0.45, 0.6) },
    { label: "EXACT MATCHES", val: `${exactCount}`, color: rgb(0.86, 0.08, 0.24) },
    { label: "PARAPHRASED", val: `${paraCount}`, color: rgb(0.42, 0.56, 0.15) },
  ];

  const cardW = (usableW - 24) / 4;
  summaryItems.forEach((item, idx) => {
    const cx = margin + idx * (cardW + 8);
    page.drawRectangle({
      x: cx,
      y: y - 48,
      width: cardW,
      height: 48,
      borderColor: rgb(0.84, 0.87, 0.9),
      borderWidth: 1,
      color: rgb(0.97, 0.98, 0.99),
    });
    page.drawText(item.val, {
      x: cx + 12,
      y: y - 24,
      size: 16,
      font: fontBold,
      color: item.color,
    });
    page.drawText(item.label, {
      x: cx + 12,
      y: y - 39,
      size: 7.5,
      font: fontBold,
      color: rgb(0.42, 0.46, 0.52),
    });
  });
  y -= 68;

  // Source-type breakdown
  const typeTotals = new Map<string, { count: number; maxSim: number }>();
  for (const m of report.matches) {
    for (const s of m.sources) {
      const prev = typeTotals.get(s.sourceType) ?? { count: 0, maxSim: 0 };
      typeTotals.set(s.sourceType, {
        count: prev.count + 1,
        maxSim: Math.max(prev.maxSim, s.similarity),
      });
    }
  }

  if (typeTotals.size > 0) {
    ensureSpace(32 + typeTotals.size * 18);
    page.drawText("SOURCE-TYPE BREAKDOWN", {
      x: margin,
      y,
      size: 10,
      font: fontBold,
      color: rgb(0.15, 0.2, 0.28),
    });
    y -= 16;

    for (const [type, info] of typeTotals.entries()) {
      const pct = Math.round(info.maxSim * 100);
      page.drawText(toSafeWinAnsi(type), {
        x: margin,
        y,
        size: 9,
        font: fontRegular,
        color: rgb(0.25, 0.3, 0.36),
      });
      const barX = margin + 125;
      const barMaxW = 240;
      page.drawRectangle({
        x: barX,
        y: y - 2,
        width: barMaxW,
        height: 9,
        color: rgb(0.9, 0.92, 0.94),
      });
      page.drawRectangle({
        x: barX,
        y: y - 2,
        width: Math.max(6, (pct / 100) * barMaxW),
        height: 9,
        color: rgb(0, 0.58, 0.8),
      });
      page.drawText(`${pct}% peak (${info.count} hits)`, {
        x: barX + barMaxW + 10,
        y,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.35, 0.4, 0.45),
      });
      y -= 18;
    }
    y -= 12;
  }

  // Detailed matches section
  ensureSpace(28);
  page.drawText("FLAGGED SENTENCES & SOURCES", {
    x: margin,
    y,
    size: 10,
    font: fontBold,
    color: rgb(0.15, 0.2, 0.28),
  });
  y -= 16;

  if (report.matches.length === 0) {
    page.drawText("No matches detected — 100% original content.", {
      x: margin,
      y,
      size: 10,
      font: fontRegular,
      color: rgb(0.2, 0.52, 0.15),
    });
  } else {
    for (let idx = 0; idx < report.matches.length; idx++) {
      const m = report.matches[idx];
      const sentLines = wrapLines(`${idx + 1}. "${m.sentence}"`, 86);
      const estH = 22 + sentLines.length * 12 + Math.min(3, m.sources.length) * 14;
      ensureSpace(Math.min(estH, 180));

      const badgeText = m.isExact ? "EXACT MATCH" : "PARAPHRASED";
      page.drawText(badgeText, {
        x: margin,
        y,
        size: 7.5,
        font: fontBold,
        color: m.isExact ? rgb(0.86, 0.08, 0.24) : rgb(0.42, 0.56, 0.15),
      });
      y -= 13;

      for (const line of sentLines) {
        ensureSpace(14);
        page.drawText(line, {
          x: margin,
          y,
          size: 9.5,
          font: fontRegular,
          color: rgb(0.12, 0.15, 0.2),
        });
        y -= 12;
      }

      const shownSources = m.sources.slice(0, 4);
      for (const src of shownSources) {
        const srcLine = `- [${src.sourceType}] ${src.title} (${Math.round(src.similarity * 100)}%) ${src.url.startsWith("http") ? src.url : ""}`;
        const wrappedSrc = wrapLines(srcLine, 92);
        for (const sl of wrappedSrc) {
          ensureSpace(13);
          page.drawText(sl, {
            x: margin + 10,
            y,
            size: 8,
            font: fontRegular,
            color: rgb(0.32, 0.38, 0.45),
          });
          y -= 11;
        }
      }

      y -= 10;
      ensureSpace(6);
      page.drawLine({
        start: { x: margin, y: y + 4 },
        end: { x: pageW - margin, y: y + 4 },
        thickness: 0.5,
        color: rgb(0.86, 0.88, 0.91),
      });
      y -= 8;
    }
  }

  // Footer page numbers
  const pages = doc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(
      `Page ${idx + 1} of ${pages.length} · xurashad.github.io/apps/plagiarism`,
      { x: margin, y: 22, size: 8, font: fontRegular, color: rgb(0.55, 0.6, 0.66) }
    );
  });

  const pdfBytes = await doc.save();
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `plagiarism-report-${Date.now()}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
