import type { ClothPreset, DecodedMatrix, MatrixRenderStyle, MotifMeta } from '../types/tatreez';
import { cellsTo2DArray, countPerColor, countStitches } from './rle';
import { computePhysicalCm, estimateHours, estimateSkeinMeters, estimateSkeins, findClosestDmc, hexToRgb } from '../data/dmcColors';
import { renderMotifToCanvas, STITCH_SYMBOLS } from './stitchRenderer';

function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeHex6(hex: string): string {
  const clean = String(hex ?? '').replace(/[^0-9a-fA-F]/g, '');
  if (clean.length === 3) {
    return clean.split('').map((ch) => ch + ch).join('').toUpperCase();
  }
  if (clean.length >= 6) return clean.slice(0, 6).toUpperCase();
  return clean.padEnd(6, '0').toUpperCase();
}

function isDarkHex(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b < 145;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function safeName(title: string): string {
  return (title || 'tatreez-motif')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'tatreez-motif';
}

function resolveAttribution(meta?: Partial<MotifMeta>): string {
  if (meta?.sourceCollection === 'heritage-books') {
    return (
      meta.attributionNote ||
      meta.sourceCitation ||
      'Scholarly Palestinian Tatreez Heritage Chart'
    );
  }
  if (!meta) return 'Created in Tiraz Palestinian Tatreez Atelier';
  return 'Illustration from Tirazain (www.tirazain.com)';
}

export function exportMatrixJSON(
  titleEn: string,
  titleAr: string,
  decoded: DecodedMatrix,
  palette: string[],
  meta?: Partial<MotifMeta>,
): void {
  const counts = countPerColor(decoded.cells, palette.length);
  const total = countStitches(decoded.cells);
  const payload = {
    titleEn,
    titleAr,
    rows: decoded.rows,
    cols: decoded.cols,
    stitchCount: total,
    origins: meta?.origins ?? [],
    themes: meta?.themes ?? [],
    palette: palette.map((hex, i) => {
      const dmc = findClosestDmc(hex);
      return {
        index: i + 1,
        hex,
        dmc: dmc.code,
        dmcName: dmc.name,
        count: counts[i] ?? 0,
      };
    }),
    grid: cellsTo2DArray(decoded.cells, decoded.rows, decoded.cols),
    sourceUrl: meta?.sourceUrl ?? '',
    attribution: resolveAttribution(meta),
  };
  triggerDownload(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    `${safeName(titleEn)}-matrix.json`,
  );
}

export function exportMatrixCSV(titleEn: string, decoded: DecodedMatrix): void {
  const rows = cellsTo2DArray(decoded.cells, decoded.rows, decoded.cols);
  const csv = rows.map((r) => r.join(',')).join('\n');
  triggerDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    `${safeName(titleEn)}-matrix.csv`,
  );
}

export function exportCanvasPNG(
  titleEn: string,
  decoded: DecodedMatrix,
  palette: string[],
  cloth: ClothPreset,
  style: MatrixRenderStyle,
  transparentBg = false,
): void {
  const targetMax = 1800;
  const maxDim = Math.max(decoded.rows, decoded.cols, 1);
  const cellSize = Math.max(12, Math.min(42, Math.floor(targetMax / maxDim)));
  const pad = transparentBg ? 12 : cellSize * 2;
  const canvas = document.createElement('canvas');
  canvas.width = decoded.cols * cellSize + pad * 2;
  canvas.height = decoded.rows * cellSize + pad * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (!transparentBg) {
    ctx.fillStyle = style === 'bw' ? '#FFFFFF' : cloth.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  renderMotifToCanvas(ctx, {
    cells: decoded.cells,
    rows: decoded.rows,
    cols: decoded.cols,
    palette,
    cloth,
    style,
    cellSize,
    offsetX: pad,
    offsetY: pad,
    showGrid: style === 'symbol' || style === 'bw',
    showMajorGrid: style === 'symbol' || style === 'bw',
    transparentBg,
  });

  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, `${safeName(titleEn)}-${style}.png`);
  }, 'image/png');
}

export function exportPatternSVG(
  titleEn: string,
  decoded: DecodedMatrix,
  palette: string[],
  cloth: ClothPreset,
  style: MatrixRenderStyle,
  meta?: Partial<MotifMeta>,
): void {
  const cell = 16;
  const pad = 20;
  const w = decoded.cols * cell + pad * 2;
  const h = decoded.rows * cell + pad * 2;
  const bg = style === 'bw' ? '#FFFFFF' : cloth.bg;
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`,
    `<rect width="${w}" height="${h}" fill="${bg}"/>`,
  ];

  for (let r = 0; r < decoded.rows; r++) {
    for (let c = 0; c < decoded.cols; c++) {
      const val = decoded.cells[r * decoded.cols + c];
      if (val === 0) continue;
      const color = `#${normalizeHex6(palette[val - 1] ?? '#A8202A')}`;
      const x = pad + c * cell;
      const y = pad + r * cell;
      if (style === 'cross') {
        const p = 1.8;
        parts.push(
          `<g stroke="${color}" stroke-width="3.2" stroke-linecap="round">` +
            `<line x1="${x + p}" y1="${y + p}" x2="${x + cell - p}" y2="${y + cell - p}"/>` +
            `<line x1="${x + cell - p}" y1="${y + p}" x2="${x + p}" y2="${y + cell - p}"/>` +
            `</g>`,
        );
      } else if (style === 'symbol') {
        const sym = escapeHtml(STITCH_SYMBOLS[(val - 1) % STITCH_SYMBOLS.length]);
        const textFill = isDarkHex(color) ? '#FFFDF9' : '#1B1815';
        parts.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${color}" stroke="rgba(0,0,0,0.22)" stroke-width="0.4"/>` +
            `<text x="${x + cell / 2}" y="${y + cell * 0.68}" font-size="10" font-weight="700" text-anchor="middle" fill="${textFill}">${sym}</text>`,
        );
      } else if (style === 'bw') {
        const sym = escapeHtml(STITCH_SYMBOLS[(val - 1) % STITCH_SYMBOLS.length]);
        parts.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#fff" stroke="#ccc" stroke-width="0.5"/>` +
            `<text x="${x + cell / 2}" y="${y + cell * 0.68}" font-size="10" text-anchor="middle" fill="#111">${sym}</text>`,
        );
      } else {
        parts.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${color}"/>`);
      }
    }
  }

  parts.push(
    `<text x="${pad}" y="${h - 6}" font-family="sans-serif" font-size="8" fill="${cloth.isDark && style !== 'bw' ? '#ddd' : '#666'}">${escapeHtml(resolveAttribution(meta))} — ${escapeHtml(titleEn)}</text>`,
    `</svg>`,
  );

  triggerDownload(
    new Blob([parts.join('\n')], { type: 'image/svg+xml;charset=utf-8' }),
    `${safeName(titleEn)}.svg`,
  );
}

export function exportPatternOXS(
  titleEn: string,
  decoded: DecodedMatrix,
  palette: string[],
  meta?: Partial<MotifMeta>,
): void {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<chart>',
    '  <format comments01="Created with Tiraz Palestinian Tatreez Atelier"/>',
    `  <properties oxsversion="1.0" software="Tiraz" chartheight="${decoded.rows}" chartwidth="${decoded.cols}" charttitle="${esc(titleEn)}" copyright="${esc(resolveAttribution(meta))}" instructions="${esc(meta?.originText || '')}"/>`,
    '  <palette>',
    '    <palette_item index="0" number="cloth" name="cloth" color="F7F3EC"/>',
  ];

  palette.forEach((hex, i) => {
    const dmc = findClosestDmc(hex);
    lines.push(
      `    <palette_item index="${i + 1}" number="DMC ${esc(dmc.code)}" name="${esc(dmc.name)}" color="${normalizeHex6(hex)}" strands="2" symbol="${esc(STITCH_SYMBOLS[i % STITCH_SYMBOLS.length])}"/>`,
    );
  });
  lines.push('  </palette>', '  <fullstitches>');

  for (let r = 0; r < decoded.rows; r++) {
    for (let c = 0; c < decoded.cols; c++) {
      const val = decoded.cells[r * decoded.cols + c];
      if (val > 0) {
        lines.push(`    <stitch x="${c}" y="${r}" palindex="${val}"/>`);
      }
    }
  }
  lines.push('  </fullstitches>', '</chart>');

  triggerDownload(
    new Blob([lines.join('\n')], { type: 'application/xml;charset=utf-8' }),
    `${safeName(titleEn)}.oxs`,
  );
}

export function openPrintableChart(
  titleEn: string,
  titleAr: string,
  decoded: DecodedMatrix,
  palette: string[],
  aidaCount = 14,
  meta?: Partial<MotifMeta>,
): boolean {
  const cell = Math.max(9, Math.min(18, Math.floor(680 / Math.max(decoded.cols, decoded.rows, 1))));
  const canvas = document.createElement('canvas');
  canvas.width = decoded.cols * cell + 2;
  canvas.height = decoded.rows * cell + 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  renderMotifToCanvas(ctx, {
    cells: decoded.cells,
    rows: decoded.rows,
    cols: decoded.cols,
    palette,
    cloth: {
      id: 'print',
      nameEn: 'White',
      nameAr: 'أبيض',
      shortEn: 'White',
      shortAr: 'أبيض',
      bg: '#FFFFFF',
      weave: '#F4F4F4',
      hole: '#DDD',
      grid: 'rgba(0,0,0,0.2)',
      majorGrid: 'rgba(0,0,0,0.65)',
      isDark: false,
    },
    style: 'symbol',
    cellSize: cell,
    offsetX: 1,
    offsetY: 1,
    showGrid: true,
    showMajorGrid: true,
  });

  const dataUrl = canvas.toDataURL('image/png');
  const counts = countPerColor(decoded.cells, palette.length);
  const total = countStitches(decoded.cells);
  const phys = computePhysicalCm(decoded.cols, decoded.rows, aidaCount);
  const hours = estimateHours(total);
  const safeTitleEn = escapeHtml(titleEn);
  const safeTitleAr = escapeHtml(titleAr);
  const safeAttribution = escapeHtml(resolveAttribution(meta));

  const rowsHtml = palette
    .map((hex, i) => ({ hex, i, cnt: counts[i] ?? 0 }))
    .filter((entry) => entry.cnt > 0)
    .map(({ hex, i, cnt }) => {
      const safeHex = `#${normalizeHex6(hex)}`;
      const dmc = findClosestDmc(safeHex);
      const meters = estimateSkeinMeters(cnt, aidaCount);
      const skeins = estimateSkeins(cnt, aidaCount, 2);
      const sym = escapeHtml(STITCH_SYMBOLS[i % STITCH_SYMBOLS.length]);
      return `<tr>
        <td style="text-align:center;font-weight:700">${sym}</td>
        <td><span style="display:inline-block;width:16px;height:16px;background:${safeHex};border:1px solid #333;vertical-align:middle;margin-right:6px"></span>${safeHex}</td>
        <td>DMC ${escapeHtml(dmc.code)} — ${escapeHtml(dmc.name)}</td>
        <td style="text-align:right">${cnt.toLocaleString()}</td>
        <td style="text-align:right">${meters.toFixed(1)} m (${skeins} sk.)</td>
      </tr>`;
    })
    .join('');

  const win = window.open('', '_blank');
  if (!win) return false;
  win.opener = null;
  win.document.write(`<!doctype html><html><head><title>${safeTitleEn} — Tatreez Chart</title>
  <style>
    body{font-family:system-ui,sans-serif;color:#1b1815;max-width:860px;margin:24px auto;padding:0 20px}
    h1{margin:0;font-family:Georgia,serif;font-size:26px}
    .ar{font-size:20px;color:#85161f;margin-top:2px}
    .meta{display:flex;gap:20px;flex-wrap:wrap;margin:14px 0;padding:10px 14px;background:#f7f3ec;border:1px solid #e6ddd0;font-size:13px}
    img{max-width:100%;height:auto;border:1px solid #1b1815;margin:16px 0}
    table{width:100%;border-collapse:collapse;font-size:13px;margin-top:12px}
    th,td{border:1px solid #d6cbb9;padding:6px 10px;text-align:left}
    th{background:#efe8dc}
    .foot{margin-top:20px;font-size:11px;color:#6c6257;border-top:1px solid #e6ddd0;padding-top:10px}
    @media print{.noprint{display:none}}
  </style></head><body>
  <div style="display:flex;justify-content:space-between;align-items:start">
    <div><h1>${safeTitleEn}</h1><div class="ar">${safeTitleAr}</div></div>
    <button class="noprint" onclick="window.print()" style="padding:8px 16px;background:#a8202a;color:#fff;border:none;border-radius:6px;cursor:pointer">Print Chart</button>
  </div>
  <div class="meta">
    <span><strong>Grid:</strong> ${decoded.cols} × ${decoded.rows} stitches</span>
    <span><strong>Total Stitches:</strong> ${total.toLocaleString()}</span>
    <span><strong>Size (${aidaCount}ct):</strong> ${phys.wCm} × ${phys.hCm} cm (${phys.wIn} × ${phys.hIn} in)</span>
    <span><strong>Est. Time:</strong> ~${hours} hrs</span>
  </div>
  <div style="text-align:center"><img src="${dataUrl}" alt="${safeTitleEn}" /></div>
  <h3>DMC Thread Key (2 strands per 8 m 6-strand skein ≈ 24 m working thread)</h3>
  <table><thead><tr><th>Symbol</th><th>Color</th><th>Closest DMC Floss</th><th style="text-align:right">Stitches</th><th style="text-align:right">Est. Thread</th></tr></thead><tbody>${rowsHtml}</tbody></table>
  <div class="foot">${safeAttribution} • Printed via Tiraz Palestinian Tatreez Atelier</div>
  </body></html>`);
  win.document.close();
  return true;
}
