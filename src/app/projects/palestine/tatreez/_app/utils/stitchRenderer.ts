import type { ClothPreset, MatrixRenderStyle } from '../types/tatreez';
import { hexToRgb } from '../data/dmcColors';

export const STITCH_SYMBOLS = ['●', '▲', '■', '◆', '★', '✚', '✕', '◐', '▼', '◈', '◉', '⬟'];

function shadeHex(hex: string, delta: number): string {
  const [r, g, b] = hexToRgb(hex);
  const nr = Math.max(0, Math.min(255, Math.round(r + delta)));
  const ng = Math.max(0, Math.min(255, Math.round(g + delta)));
  const nb = Math.max(0, Math.min(255, Math.round(b + delta)));
  return `rgb(${nr},${ng},${nb})`;
}

function isColorDark(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b < 145;
}

function isVeryDark(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b < 42;
}

export interface RenderOptions {
  cells: Uint8Array;
  rows: number;
  cols: number;
  palette: string[];
  cloth: ClothPreset;
  style: MatrixRenderStyle;
  cellSize: number;
  offsetX?: number;
  offsetY?: number;
  showGrid?: boolean;
  showMajorGrid?: boolean;
  autoMatrixGrid?: boolean;
  showRulers?: boolean;
  transparentBg?: boolean;
  maxVisibleStitches?: number;
  animationOrder?: 'row' | 'color';
  completedMask?: Uint8Array | null;
  highlightDimCompleted?: boolean;
  isolateColorIndex?: number | null;
  highlightRow?: number | null;
}

export function renderMotifToCanvas(
  ctx: CanvasRenderingContext2D,
  opts: RenderOptions,
): { gridLeft: number; gridTop: number; gridWidth: number; gridHeight: number } {
  const {
    cells,
    rows,
    cols,
    palette,
    cloth,
    style,
    cellSize,
    offsetX = 0,
    offsetY = 0,
    showGrid = false,
    showMajorGrid = false,
    autoMatrixGrid = true,
    showRulers = false,
    transparentBg = false,
    maxVisibleStitches,
    animationOrder = 'row',
    completedMask = null,
    highlightDimCompleted = true,
    isolateColorIndex = null,
    highlightRow = null,
  } = opts;

  const gridWidth = cols * cellSize;
  const gridHeight = rows * cellSize;
  const isBw = style === 'bw';

  // Background cloth fill
  if (!transparentBg) {
    ctx.fillStyle = isBw ? '#FFFFFF' : cloth.bg;
    ctx.fillRect(offsetX, offsetY, gridWidth, gridHeight);

    // Subtle woven linen/Aida texture in cross-stitch mode
    if (!isBw && style === 'cross' && cellSize >= 4) {
      ctx.fillStyle = cloth.weave;
      const thick = Math.max(0.6, cellSize * 0.12);
      for (let c = 0; c <= cols; c++) {
        ctx.fillRect(offsetX + c * cellSize - thick * 0.5, offsetY, thick, gridHeight);
      }
      for (let r = 0; r <= rows; r++) {
        ctx.fillRect(offsetX, offsetY + r * cellSize - thick * 0.5, gridWidth, thick);
      }
      if (cellSize >= 8.5) {
        ctx.fillStyle = cloth.hole;
        const holeR = Math.max(0.6, Math.min(1.8, cellSize * 0.065));
        for (let r = 0; r <= rows; r++) {
          const py = offsetY + r * cellSize;
          for (let c = 0; c <= cols; c++) {
            const px = offsetX + c * cellSize;
            ctx.fillRect(px - holeR, py - holeR, holeR * 2, holeR * 2);
          }
        }
      }
    }
  }

  // Matrix mode draws subtle graph-paper gridlines automatically so Matrix vs Stitch is unmistakable
  const drawMinorGrid = showGrid || (style === 'block' && autoMatrixGrid && cellSize >= 3.5);
  const drawMajorGrid = showMajorGrid || (style === 'block' && autoMatrixGrid && cellSize >= 4.5);

  if (drawMinorGrid && cellSize >= 3.5) {
    ctx.strokeStyle = isBw
      ? 'rgba(0,0,0,0.18)'
      : style === 'block'
        ? cloth.isDark
          ? 'rgba(247,243,236,0.14)'
          : 'rgba(27,24,21,0.12)'
        : cloth.grid;
    ctx.lineWidth = style === 'block' ? 0.75 : 1;
    ctx.beginPath();
    for (let c = 0; c <= cols; c++) {
      const x = Math.floor(offsetX + c * cellSize) + 0.5;
      ctx.moveTo(x, offsetY);
      ctx.lineTo(x, offsetY + gridHeight);
    }
    for (let r = 0; r <= rows; r++) {
      const y = Math.floor(offsetY + r * cellSize) + 0.5;
      ctx.moveTo(offsetX, y);
      ctx.lineTo(offsetX + gridWidth, y);
    }
    ctx.stroke();
  }

  if (drawMajorGrid && cellSize >= 4) {
    ctx.strokeStyle = isBw ? 'rgba(0,0,0,0.5)' : cloth.majorGrid;
    ctx.lineWidth = Math.max(0.9, Math.min(1.6, cellSize * 0.08));
    ctx.beginPath();
    for (let c = 0; c <= cols; c += 10) {
      const x = Math.floor(offsetX + c * cellSize) + 0.5;
      ctx.moveTo(x, offsetY);
      ctx.lineTo(x, offsetY + gridHeight);
    }
    for (let r = 0; r <= rows; r += 10) {
      const y = Math.floor(offsetY + r * cellSize) + 0.5;
      ctx.moveTo(offsetX, y);
      ctx.lineTo(offsetX + gridWidth, y);
    }
    ctx.stroke();
  }

  // Precompute shades for fast rendering
  const baseColors = palette.map((hex) => hex || '#A8202A');
  const darkShades = baseColors.map((hex) => shadeHex(hex, -36));
  const lightShades = baseColors.map((hex) => shadeHex(hex, 42));
  const darkFlags = baseColors.map((hex) => isColorDark(hex));
  const veryDarkFlags = baseColors.map((hex) => isVeryDark(hex));

  // Symbol font setup
  const drawSymbols = (style === 'symbol' || style === 'bw') && cellSize >= 9;
  if (drawSymbols) {
    ctx.font = `700 ${Math.max(8, Math.floor(cellSize * 0.62))}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
  }

  const limit = maxVisibleStitches === undefined ? Infinity : maxVisibleStitches;
  const useLushCross = style === 'cross' && cellSize >= 8;
  const useMicroCross = style === 'cross' && cellSize < 1.8;

  const pad = useLushCross ? cellSize * 0.1 : cellSize * 0.11;
  const lineW = useLushCross
    ? Math.max(1.2, cellSize * 0.25)
    : Math.max(0.75, cellSize * 0.27);
  const sheenW = Math.max(0.5, cellSize * 0.065);

  const drawSingleCell = (r: number, c: number, idx: number, val: number) => {
    if (baseColors.length === 0) return;
    const pi = Math.min(val - 1, baseColors.length - 1);
    if (pi < 0) return;

    const px = offsetX + c * cellSize;
    const py = offsetY + r * cellSize;
    const isDone = completedMask ? completedMask[idx] === 1 : false;
    const isIsolatedOut =
      isolateColorIndex !== null &&
      isolateColorIndex !== undefined &&
      val !== isolateColorIndex;
    const baseAlpha =
      (isDone && highlightDimCompleted ? 0.28 : 1) * (isIsolatedOut ? 0.14 : 1);

    ctx.globalAlpha = baseAlpha;

    if (style === 'block' || style === 'symbol') {
      ctx.fillStyle = baseColors[pi];
      if (style === 'block' && autoMatrixGrid && cellSize >= 4) {
        const inset = Math.min(0.8, cellSize * 0.05);
        ctx.fillRect(px + inset, py + inset, cellSize - inset * 2, cellSize - inset * 2);
        if (cloth.isDark && veryDarkFlags[pi]) {
          ctx.strokeStyle = 'rgba(255, 250, 240, 0.26)';
          ctx.lineWidth = 0.75;
          ctx.strokeRect(px + inset + 0.3, py + inset + 0.3, Math.max(0, cellSize - inset * 2 - 0.6), Math.max(0, cellSize - inset * 2 - 0.6));
        }
      } else {
        ctx.fillRect(px, py, cellSize + 0.15, cellSize + 0.15);
        if (cloth.isDark && veryDarkFlags[pi] && style === 'block' && cellSize >= 2.5) {
          ctx.strokeStyle = 'rgba(255, 250, 240, 0.2)';
          ctx.lineWidth = 0.6;
          ctx.strokeRect(px + 0.3, py + 0.3, Math.max(0, cellSize - 0.6), Math.max(0, cellSize - 0.6));
        }
      }
      if (drawSymbols && style === 'symbol') {
        ctx.fillStyle = darkFlags[pi] ? '#FFFDF9' : '#1B1815';
        ctx.fillText(STITCH_SYMBOLS[pi % STITCH_SYMBOLS.length], px + cellSize * 0.5, py + cellSize * 0.52);
      }
    } else if (style === 'bw') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px + 0.5, py + 0.5, Math.max(0, cellSize - 1), Math.max(0, cellSize - 1));
      if (cellSize < 9) {
        ctx.fillStyle = shadeHex('#222222', pi * 18);
        ctx.fillRect(px + 0.5, py + 0.5, Math.max(0, cellSize - 1), Math.max(0, cellSize - 1));
      } else {
        ctx.fillStyle = '#181818';
        ctx.fillText(STITCH_SYMBOLS[pi % STITCH_SYMBOLS.length], px + cellSize * 0.5, py + cellSize * 0.52);
      }
    } else if (useMicroCross) {
      // Ultra-dense tapestry thumbnails: inset cross-diamond marks so cloth breathes between stitches
      const inset = cellSize * 0.16;
      const cx = px + cellSize * 0.5;
      const cy = py + cellSize * 0.5;
      const rSpan = Math.max(0.45, cellSize * 0.5 - inset);
      ctx.fillStyle = cloth.isDark && veryDarkFlags[pi] ? 'rgba(220,210,196,0.38)' : darkShades[pi];
      ctx.fillRect(px + inset, py + inset, cellSize - inset * 2, cellSize - inset * 2);
      ctx.fillStyle = cloth.isDark && veryDarkFlags[pi] ? shadeHex(baseColors[pi], 40) : baseColors[pi];
      ctx.beginPath();
      ctx.moveTo(cx, cy - rSpan);
      ctx.lineTo(cx + rSpan, cy);
      ctx.lineTo(cx, cy + rSpan);
      ctx.lineTo(cx - rSpan, cy);
      ctx.closePath();
      ctx.fill();
    } else {
      // True two-stroke × cross-stitch at BOTH miniature archive scale and lush 3D detail scale!
      const x1 = px + pad;
      const y1 = py + pad;
      const x2 = px + cellSize - pad;
      const y2 = py + cellSize - pad;

      ctx.lineCap = 'round';
      // Soft drop shadow for lifted thread depth when large enough
      if (useLushCross && cellSize >= 10) {
        ctx.strokeStyle = cloth.isDark ? 'rgba(0,0,0,0.55)' : 'rgba(27,24,21,0.18)';
        ctx.lineWidth = lineW * 1.05;
        ctx.beginPath();
        ctx.moveTo(x1, y1 + 1.0);
        ctx.lineTo(x2, y2 + 1.0);
        ctx.moveTo(x2, y1 + 1.0);
        ctx.lineTo(x1, y2 + 1.0);
        ctx.stroke();
      }

      // Bottom stitch (\)
      ctx.strokeStyle = darkShades[pi];
      ctx.lineWidth = lineW;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Top stitch (/)
      ctx.strokeStyle = baseColors[pi];
      ctx.lineWidth = lineW;
      ctx.beginPath();
      ctx.moveTo(x2, y1);
      ctx.lineTo(x1, y2);
      ctx.stroke();

      // Silk highlight / dark-on-dark rim legibility
      if (useLushCross && cellSize >= 10) {
        if (cloth.isDark && veryDarkFlags[pi]) {
          ctx.strokeStyle = 'rgba(255, 250, 240, 0.24)';
          ctx.lineWidth = Math.max(0.8, cellSize * 0.085);
          ctx.globalAlpha = (isDone && highlightDimCompleted ? 0.1 : 1) * (isIsolatedOut ? 0.14 : 1);
        } else {
          ctx.strokeStyle = lightShades[pi];
          ctx.lineWidth = sheenW;
          ctx.globalAlpha = (isDone && highlightDimCompleted ? 0.12 : 0.42) * (isIsolatedOut ? 0.14 : 1);
        }
        ctx.beginPath();
        ctx.moveTo(x2 - cellSize * 0.06, y1 + cellSize * 0.06);
        ctx.lineTo(x1 + cellSize * 0.06, y2 - cellSize * 0.06);
        ctx.stroke();
      } else if (cloth.isDark && veryDarkFlags[pi]) {
        ctx.strokeStyle = 'rgba(255, 250, 240, 0.2)';
        ctx.lineWidth = Math.max(0.55, cellSize * 0.09);
        ctx.beginPath();
        ctx.moveTo(x2, y1);
        ctx.lineTo(x1, y2);
        ctx.stroke();
      }
    }

    if (isDone && highlightDimCompleted) {
      ctx.globalAlpha = isIsolatedOut ? 0.14 : 1;
      if (cellSize >= 10) {
        ctx.fillStyle = cloth.isDark ? '#8AE6A4' : '#246B3A';
        ctx.beginPath();
        ctx.arc(px + cellSize * 0.5, py + cellSize * 0.5, Math.max(1.5, cellSize * 0.13), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  };

  const drawGuideOverlays = () => {
    const validRow =
      highlightRow !== null &&
      highlightRow !== undefined &&
      highlightRow >= 0 &&
      highlightRow < rows
        ? highlightRow
        : null;

    if (validRow !== null) {
      const bandTop = offsetY + validRow * cellSize;
      const bandBottom = bandTop + cellSize;
      const dimFill = isBw
        ? 'rgba(27,24,21,0.10)'
        : cloth.isDark
          ? 'rgba(0,0,0,0.26)'
          : 'rgba(27,24,21,0.13)';

      ctx.save();
      ctx.fillStyle = dimFill;
      if (bandTop > offsetY) {
        ctx.fillRect(offsetX, offsetY, gridWidth, bandTop - offsetY);
      }
      if (bandBottom < offsetY + gridHeight) {
        ctx.fillRect(offsetX, bandBottom, gridWidth, offsetY + gridHeight - bandBottom);
      }

      // Subtle golden wash across the active row
      ctx.fillStyle = isBw
        ? 'rgba(196,146,56,0.15)'
        : cloth.isDark
          ? 'rgba(196,146,56,0.18)'
          : 'rgba(196,146,56,0.11)';
      ctx.fillRect(offsetX, bandTop, gridWidth, cellSize);

      // Crisp #C49238 top/bottom framing borders + side end caps
      ctx.strokeStyle = '#C49238';
      ctx.lineWidth = Math.max(1.25, Math.min(2.2, cellSize * 0.11));
      ctx.beginPath();
      ctx.moveTo(offsetX - 2, bandTop);
      ctx.lineTo(offsetX + gridWidth + 2, bandTop);
      ctx.moveTo(offsetX - 2, bandBottom);
      ctx.lineTo(offsetX + gridWidth + 2, bandBottom);
      ctx.stroke();

      ctx.lineWidth = Math.max(1.5, Math.min(2.5, cellSize * 0.12));
      ctx.beginPath();
      ctx.moveTo(offsetX - 1.5, bandTop);
      ctx.lineTo(offsetX - 1.5, bandBottom);
      ctx.moveTo(offsetX + gridWidth + 1.5, bandTop);
      ctx.lineTo(offsetX + gridWidth + 1.5, bandBottom);
      ctx.stroke();
      ctx.restore();
    }

    if (showRulers && cellSize >= 6) {
      const fontSize = Math.max(8, Math.min(11, Math.round(cellSize * 0.56)));
      const minorColor = isBw
        ? '#444444'
        : cloth.isDark
          ? 'rgba(247,243,236,0.68)'
          : 'rgba(92,83,73,0.82)';
      const majorColor = isBw ? '#000000' : cloth.isDark ? '#F7F3EC' : '#1B1815';
      const tickColor = isBw
        ? 'rgba(0,0,0,0.45)'
        : cloth.isDark
          ? 'rgba(247,243,236,0.4)'
          : 'rgba(92,83,73,0.45)';

      ctx.save();
      ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;

      // Top edge column indices (1-based: 1 if spaced, plus every 5 & 10)
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (let c = 0; c < cols; c++) {
        const idx1 = c + 1;
        const isTen = idx1 % 10 === 0;
        const isFive = idx1 % 5 === 0;
        const showOne = idx1 === 1 && cellSize >= 7.5;
        if (!isTen && !isFive && !showOne) continue;

        const cx = offsetX + (c + 0.5) * cellSize;
        const tickLen = isTen ? 4.5 : 3;
        ctx.strokeStyle = isTen ? majorColor : tickColor;
        ctx.lineWidth = isTen ? 1.1 : 0.85;
        ctx.beginPath();
        ctx.moveTo(cx, offsetY);
        ctx.lineTo(cx, offsetY - tickLen);
        ctx.stroke();

        ctx.font = `${isTen ? 700 : 600} ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.fillStyle = isTen ? majorColor : minorColor;
        ctx.fillText(String(idx1), cx, offsetY - tickLen - 2);
      }

      // Start (left) edge row indices (1-based: 1 if spaced, every 5 & 10, plus active row badge)
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let r = 0; r < rows; r++) {
        if (validRow === r) continue;
        const idx1 = r + 1;
        const isTen = idx1 % 10 === 0;
        const isFive = idx1 % 5 === 0;
        const showOne = idx1 === 1 && cellSize >= 7.5;
        if (!isTen && !isFive && !showOne) continue;

        // Avoid colliding with the golden active row pill when rows are tight
        if (validRow !== null && Math.abs(r - validRow) === 1 && cellSize < 12) continue;

        const cy = offsetY + (r + 0.5) * cellSize;
        const tickLen = isTen ? 4.5 : 3;
        ctx.strokeStyle = isTen ? majorColor : tickColor;
        ctx.lineWidth = isTen ? 1.1 : 0.85;
        ctx.beginPath();
        ctx.moveTo(offsetX, cy);
        ctx.lineTo(offsetX - tickLen, cy);
        ctx.stroke();

        ctx.font = `${isTen ? 700 : 600} ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.fillStyle = isTen ? majorColor : minorColor;
        ctx.fillText(String(idx1), offsetX - tickLen - 3, cy);
      }

      // Highlighted active row pill on the start ruler
      if (validRow !== null) {
        const label = String(validRow + 1);
        const cy = offsetY + (validRow + 0.5) * cellSize;
        ctx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
        const tw = ctx.measureText(label).width;
        const pillW = Math.max(fontSize + 6, tw + 8);
        const pillH = Math.max(fontSize + 4, Math.min(16, fontSize + 5));
        const pillX = offsetX - pillW - 5;
        const pillY = cy - pillH * 0.5;
        const rad = Math.min(4, pillH * 0.5);

        ctx.fillStyle = '#C49238';
        ctx.beginPath();
        ctx.moveTo(pillX + rad, pillY);
        ctx.lineTo(pillX + pillW - rad, pillY);
        ctx.quadraticCurveTo(pillX + pillW, pillY, pillX + pillW, pillY + rad);
        ctx.lineTo(pillX + pillW, pillY + pillH - rad);
        ctx.quadraticCurveTo(pillX + pillW, pillY + pillH, pillX + pillW - rad, pillY + pillH);
        ctx.lineTo(pillX + rad, pillY + pillH);
        ctx.quadraticCurveTo(pillX, pillY + pillH, pillX, pillY + pillH - rad);
        ctx.lineTo(pillX, pillY + rad);
        ctx.quadraticCurveTo(pillX, pillY, pillX + rad, pillY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, pillX + pillW * 0.5, cy + 0.5);
      }

      ctx.restore();
    }
  };

  let renderedStitches = 0;

  if (animationOrder === 'color' && Number.isFinite(limit)) {
    // Artisan color-by-color stitch order: complete one thread slot before starting the next!
    for (let slot = 1; slot <= baseColors.length; slot++) {
      for (let r = 0; r < rows; r++) {
        const base = r * cols;
        for (let c = 0; c < cols; c++) {
          const idx = base + c;
          if (cells[idx] !== slot) continue;
          renderedStitches++;
          if (renderedStitches > limit) {
            drawGuideOverlays();
            return { gridLeft: offsetX, gridTop: offsetY, gridWidth, gridHeight };
          }
          drawSingleCell(r, c, idx, slot);
        }
      }
    }
  } else {
    for (let r = 0; r < rows; r++) {
      const base = r * cols;
      for (let c = 0; c < cols; c++) {
        const idx = base + c;
        const val = cells[idx];
        if (val === 0) continue;
        renderedStitches++;
        if (renderedStitches > limit) {
          drawGuideOverlays();
          return { gridLeft: offsetX, gridTop: offsetY, gridWidth, gridHeight };
        }
        drawSingleCell(r, c, idx, val);
      }
    }
  }

  drawGuideOverlays();
  return { gridLeft: offsetX, gridTop: offsetY, gridWidth, gridHeight };
}
