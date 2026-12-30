import type { CompactMatrix, DecodedMatrix } from '../types/tatreez';

const RLE_ALPHABET = 'abcdefghijklmnop';

export function decodeRleMatrix(compact: CompactMatrix): DecodedMatrix {
  const { r: rows, c: cols, p: palette, d } = compact;
  const cells = new Uint8Array(rows * cols);
  let pos = 0;
  let num = 0;
  for (let i = 0; i < d.length; i++) {
    const code = d.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      num = num * 10 + (code - 48);
    } else {
      const val = code - 97; // 'a' = 0, 'b' = 1, ...
      const count = num > 0 ? num : 1;
      num = 0;
      if (val > 0 && val <= 15) {
        const end = Math.min(pos + count, cells.length);
        cells.fill(val, pos, end);
      }
      pos += count;
    }
  }
  return { rows, cols, palette: [...palette], cells };
}

export function encodeRleMatrix(
  cells: Uint8Array,
  rows: number,
  cols: number,
  palette: string[],
): CompactMatrix {
  const parts: string[] = [];
  if (cells.length > 0) {
    let prev = cells[0];
    let run = 1;
    for (let i = 1; i < cells.length; i++) {
      const v = cells[i];
      if (v === prev) {
        run++;
      } else {
        const ch = RLE_ALPHABET[prev] ?? 'a';
        parts.push(run > 1 ? `${run}${ch}` : ch);
        prev = v;
        run = 1;
      }
    }
    const ch = RLE_ALPHABET[prev] ?? 'a';
    parts.push(run > 1 ? `${run}${ch}` : ch);
  }
  return { r: rows, c: cols, p: [...palette], d: parts.join('') };
}

export function cellsTo2DArray(cells: Uint8Array, rows: number, cols: number): number[][] {
  const out: number[][] = new Array(rows);
  for (let r = 0; r < rows; r++) {
    const rowArr = new Array<number>(cols);
    const base = r * cols;
    for (let c = 0; c < cols; c++) {
      rowArr[c] = cells[base + c] ?? 0;
    }
    out[r] = rowArr;
  }
  return out;
}

export function countStitches(cells: Uint8Array): number {
  let count = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] > 0) count++;
  }
  return count;
}

export function countPerColor(cells: Uint8Array, paletteLen: number): number[] {
  const counts = new Array<number>(paletteLen).fill(0);
  for (let i = 0; i < cells.length; i++) {
    const v = cells[i];
    if (v >= 1 && v <= paletteLen) {
      counts[v - 1]++;
    }
  }
  return counts;
}

export function trimMatrix(mat: DecodedMatrix): DecodedMatrix {
  let minR = mat.rows;
  let maxR = -1;
  let minC = mat.cols;
  let maxC = -1;
  for (let r = 0; r < mat.rows; r++) {
    const base = r * mat.cols;
    for (let c = 0; c < mat.cols; c++) {
      if (mat.cells[base + c] > 0) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }
  if (maxR < 0) return mat;
  const newRows = maxR - minR + 1;
  const newCols = maxC - minC + 1;
  const out = new Uint8Array(newRows * newCols);
  for (let r = 0; r < newRows; r++) {
    const srcBase = (r + minR) * mat.cols + minC;
    out.set(mat.cells.subarray(srcBase, srcBase + newCols), r * newCols);
  }
  return { rows: newRows, cols: newCols, palette: [...mat.palette], cells: out };
}

export function flipHorizontal(mat: DecodedMatrix): DecodedMatrix {
  const out = new Uint8Array(mat.cells.length);
  for (let r = 0; r < mat.rows; r++) {
    const base = r * mat.cols;
    for (let c = 0; c < mat.cols; c++) {
      out[base + (mat.cols - 1 - c)] = mat.cells[base + c];
    }
  }
  return { rows: mat.rows, cols: mat.cols, palette: [...mat.palette], cells: out };
}

export function flipVertical(mat: DecodedMatrix): DecodedMatrix {
  const out = new Uint8Array(mat.cells.length);
  for (let r = 0; r < mat.rows; r++) {
    const srcBase = r * mat.cols;
    const dstBase = (mat.rows - 1 - r) * mat.cols;
    out.set(mat.cells.subarray(srcBase, srcBase + mat.cols), dstBase);
  }
  return { rows: mat.rows, cols: mat.cols, palette: [...mat.palette], cells: out };
}

export function rotate90CW(mat: DecodedMatrix): DecodedMatrix {
  const newRows = mat.cols;
  const newCols = mat.rows;
  const out = new Uint8Array(newRows * newCols);
  for (let r = 0; r < mat.rows; r++) {
    for (let c = 0; c < mat.cols; c++) {
      const val = mat.cells[r * mat.cols + c];
      const nr = c;
      const nc = mat.rows - 1 - r;
      out[nr * newCols + nc] = val;
    }
  }
  return { rows: newRows, cols: newCols, palette: [...mat.palette], cells: out };
}

export function tileMatrix(
  mat: DecodedMatrix,
  repeatX: number,
  repeatY: number,
  gapX = 0,
  gapY = 0,
): DecodedMatrix {
  if (repeatX <= 1 && repeatY <= 1) return mat;
  const safeGapX = Math.max(0, Math.floor(gapX));
  const safeGapY = Math.max(0, Math.floor(gapY));
  const totalCols = mat.cols * repeatX + safeGapX * (repeatX - 1);
  const totalRows = mat.rows * repeatY + safeGapY * (repeatY - 1);
  const out = new Uint8Array(totalRows * totalCols);
  for (let ry = 0; ry < repeatY; ry++) {
    const oy = ry * (mat.rows + safeGapY);
    for (let rx = 0; rx < repeatX; rx++) {
      const ox = rx * (mat.cols + safeGapX);
      for (let r = 0; r < mat.rows; r++) {
        const srcBase = r * mat.cols;
        const dstBase = (oy + r) * totalCols + ox;
        out.set(mat.cells.subarray(srcBase, srcBase + mat.cols), dstBase);
      }
    }
  }
  return { rows: totalRows, cols: totalCols, palette: [...mat.palette], cells: out };
}

export function resizeMatrix(
  cells: Uint8Array,
  oldRows: number,
  oldCols: number,
  newRows: number,
  newCols: number,
  center = true,
): Uint8Array {
  const out = new Uint8Array(newRows * newCols);
  const oy = center ? Math.floor((newRows - oldRows) / 2) : 0;
  const ox = center ? Math.floor((newCols - oldCols) / 2) : 0;
  for (let r = 0; r < oldRows; r++) {
    const nr = r + oy;
    if (nr < 0 || nr >= newRows) continue;
    for (let c = 0; c < oldCols; c++) {
      const nc = c + ox;
      if (nc < 0 || nc >= newCols) continue;
      out[nr * newCols + nc] = cells[r * oldCols + c];
    }
  }
  return out;
}

export function shiftMatrix(
  cells: Uint8Array,
  rows: number,
  cols: number,
  dr: number,
  dc: number,
  wrap = true,
): Uint8Array {
  if (rows <= 0 || cols <= 0) return cells;
  const out = new Uint8Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    let nr = r + dr;
    if (wrap) nr = ((nr % rows) + rows) % rows;
    else if (nr < 0 || nr >= rows) continue;
    for (let c = 0; c < cols; c++) {
      let nc = c + dc;
      if (wrap) nc = ((nc % cols) + cols) % cols;
      else if (nc < 0 || nc >= cols) continue;
      out[nr * cols + nc] = cells[r * cols + c];
    }
  }
  return out;
}

export function centerMatrixContent(cells: Uint8Array, rows: number, cols: number): Uint8Array {
  let minR = rows, maxR = -1, minC = cols, maxC = -1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (cells[r * cols + c] > 0) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }
  if (maxR < 0) return cells;
  const bh = maxR - minR + 1;
  const bw = maxC - minC + 1;
  const targetR = Math.floor((rows - bh) / 2);
  const targetC = Math.floor((cols - bw) / 2);
  return shiftMatrix(cells, rows, cols, targetR - minR, targetC - minC, false);
}
