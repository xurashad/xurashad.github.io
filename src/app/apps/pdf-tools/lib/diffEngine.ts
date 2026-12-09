/**
 * Visual pixel diff & semantic word diff engine for Compare PDF.
 */

import type { DiffPageResult, DiffWordSegment } from "./types";

export function computeVisualDiff(
  canvasA: HTMLCanvasElement,
  canvasB: HTMLCanvasElement,
  threshold = 24
): { diffDataUrl: string; diffPercent: number } {
  const width = Math.max(canvasA.width, canvasB.width);
  const height = Math.max(canvasA.height, canvasB.height);

  const normA = document.createElement("canvas");
  normA.width = width;
  normA.height = height;
  const ctxA = normA.getContext("2d")!;
  ctxA.fillStyle = "#ffffff";
  ctxA.fillRect(0, 0, width, height);
  ctxA.drawImage(canvasA, 0, 0);

  const normB = document.createElement("canvas");
  normB.width = width;
  normB.height = height;
  const ctxB = normB.getContext("2d")!;
  ctxB.fillStyle = "#ffffff";
  ctxB.fillRect(0, 0, width, height);
  ctxB.drawImage(canvasB, 0, 0);

  const imgA = ctxA.getImageData(0, 0, width, height).data;
  const imgB = ctxB.getImageData(0, 0, width, height).data;

  const outCanvas = document.createElement("canvas");
  outCanvas.width = width;
  outCanvas.height = height;
  const outCtx = outCanvas.getContext("2d")!;
  const outImg = outCtx.createImageData(width, height);
  const dst = outImg.data;

  let changedPixels = 0;
  const totalPixels = width * height;

  for (let i = 0; i < imgA.length; i += 4) {
    const dr = Math.abs(imgA[i] - imgB[i]);
    const dg = Math.abs(imgA[i + 1] - imgB[i + 1]);
    const db = Math.abs(imgA[i + 2] - imgB[i + 2]);
    const diff = (dr + dg + db) / 3;

    if (diff > threshold) {
      changedPixels++;
      const lumA = (imgA[i] + imgA[i + 1] + imgA[i + 2]) / 3;
      const lumB = (imgB[i] + imgB[i + 1] + imgB[i + 2]) / 3;
      if (lumA < lumB - 10) {
        // Content present in A (removed in B) -> crimson highlight
        dst[i] = 220;
        dst[i + 1] = 38;
        dst[i + 2] = 68;
        dst[i + 3] = 235;
      } else {
        // Content added/changed in B -> cyan highlight
        dst[i] = 0;
        dst[i + 1] = 195;
        dst[i + 2] = 245;
        dst[i + 3] = 235;
      }
    } else {
      // Dimmed neutral background
      const gray = Math.round(
        255 - (255 - (imgB[i] * 0.299 + imgB[i + 1] * 0.587 + imgB[i + 2] * 0.114)) * 0.28
      );
      dst[i] = gray;
      dst[i + 1] = gray;
      dst[i + 2] = gray;
      dst[i + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const diffPercent = totalPixels
    ? Number(((changedPixels / totalPixels) * 100).toFixed(2))
    : 0;

  return {
    diffDataUrl: outCanvas.toDataURL("image/png"),
    diffPercent,
  };
}

/**
 * Computes word-level LCS diff (falls back to line-level LCS for very long pages).
 */
export function computeWordDiff(
  textA: string,
  textB: string
): { segments: DiffWordSegment[]; addedWords: number; removedWords: number } {
  const tokenize = (s: string) =>
    s
      .trim()
      .split(/\s+/)
      .filter(Boolean);

  const rawA = tokenize(textA);
  const rawB = tokenize(textB);

  const tokensA = rawA.length > 1600 ? textA.split(/\r?\n/) : rawA;
  const tokensB = rawB.length > 1600 ? textB.split(/\r?\n/) : rawB;
  const joiner = rawA.length > 1600 ? "\n" : " ";

  const n = tokensA.length;
  const m = tokensB.length;

  // DP LCS table
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    const row = dp[i];
    const nextRow = dp[i + 1];
    for (let j = m - 1; j >= 0; j--) {
      if (tokensA[i] === tokensB[j]) {
        row[j] = nextRow[j + 1] + 1;
      } else {
        row[j] = nextRow[j] >= row[j + 1] ? nextRow[j] : row[j + 1];
      }
    }
  }

  const segments: DiffWordSegment[] = [];
  const pushSeg = (type: DiffWordSegment["type"], token: string) => {
    const last = segments[segments.length - 1];
    if (last && last.type === type) {
      last.value += joiner + token;
    } else {
      segments.push({ type, value: token });
    }
  };

  let i = 0;
  let j = 0;
  let addedWords = 0;
  let removedWords = 0;

  while (i < n && j < m) {
    if (tokensA[i] === tokensB[j]) {
      pushSeg("equal", tokensA[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      pushSeg("removed", tokensA[i]);
      removedWords++;
      i++;
    } else {
      pushSeg("added", tokensB[j]);
      addedWords++;
      j++;
    }
  }

  while (i < n) {
    pushSeg("removed", tokensA[i++]);
    removedWords++;
  }
  while (j < m) {
    pushSeg("added", tokensB[j++]);
    addedWords++;
  }

  return { segments, addedWords, removedWords };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function exportComparisonReportHtml(
  results: DiffPageResult[],
  nameA: string,
  nameB: string
): Blob {
  const changedPages = results.filter(
    (r) => r.diffPercent > 0.05 || r.addedWords > 0 || r.removedWords > 0
  ).length;

  const sections = results
    .map((r) => {
      const diffHtml = r.segments
        .map((seg) => {
          const text = escapeHtml(seg.value);
          if (seg.type === "added") {
            return `<ins style="background:#dcfce7;color:#166534;padding:1px 3px;border-radius:3px;text-decoration:none;">${text}</ins>`;
          }
          if (seg.type === "removed") {
            return `<del style="background:#fee2e2;color:#991b1b;padding:1px 3px;border-radius:3px;">${text}</del>`;
          }
          return `<span>${text}</span>`;
        })
        .join(" ");

      return `
        <section style="border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:20px;background:#fff;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;border-bottom:1px solid #f1f5f9;padding-bottom:8px;">
            <strong>Page ${r.pageIndex + 1}</strong>
            <span style="font-size:12px;color:#475569;">
              Visual diff: ${r.diffPercent}% · +${r.addedWords} added · -${r.removedWords} removed
            </span>
          </div>
          <div style="font-size:13px;line-height:1.6;color:#1e293b;">${diffHtml || "<em>No extractable text on this page.</em>"}</div>
        </section>`;
    })
    .join("\n");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>PDF Comparison Report</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;max-width:960px;margin:32px auto;padding:0 20px;background:#f8fafc;color:#0f172a;">
  <h1 style="margin:0 0 8px;">PDF Comparison Report</h1>
  <p style="margin:0 0 20px;color:#475569;font-size:14px;">
    <strong>Original (A):</strong> ${escapeHtml(nameA)} &nbsp;vs&nbsp;
    <strong>Revised (B):</strong> ${escapeHtml(nameB)} ·
    <strong>${changedPages}</strong> of <strong>${results.length}</strong> page(s) modified
  </p>
  ${sections}
</body>
</html>`;

  return new Blob([html], { type: "text/html;charset=utf-8" });
}
