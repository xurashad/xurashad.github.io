import type { DecodedMatrix } from '../types/tatreez';
import { trimMatrix } from './rle';

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

export async function convertImageFileToMatrix(
  file: File,
  targetWidth: number,
  maxColors: number,
  bgThreshold = 235,
): Promise<DecodedMatrix> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image'));
      el.src = url;
    });

    const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
    let cols = Math.max(8, Math.min(120, Math.round(targetWidth)));
    let rows = Math.round(cols * aspect);
    if (rows > 120) {
      rows = 120;
      cols = Math.max(8, Math.round(rows / Math.max(0.01, aspect)));
    } else if (rows < 8) {
      rows = 8;
      cols = Math.max(8, Math.min(120, Math.round(rows / Math.max(0.01, aspect))));
    }

    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, cols, rows);

    const data = ctx.getImageData(0, 0, cols, rows).data;
    const fgPixels: Array<[number, number, number]> = [];
    const fgIndices: number[] = [];

    for (let i = 0; i < cols * rows; i++) {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const a = data[i * 4 + 3];
      if (a < 128) continue;
      if (r >= bgThreshold && g >= bgThreshold && b >= bgThreshold) continue;
      fgPixels.push([r, g, b]);
      fgIndices.push(i);
    }

    if (fgPixels.length === 0) {
      return { rows, cols, palette: ['#A8202A'], cells: new Uint8Array(rows * cols) };
    }

    const k = Math.max(1, Math.min(10, maxColors, fgPixels.length));
    // K-means++ initialization
    const centers: Array<[number, number, number]> = [fgPixels[Math.floor(fgPixels.length / 2)]];
    while (centers.length < k) {
      let bestIdx = 0;
      let bestDist = -1;
      for (let i = 0; i < fgPixels.length; i++) {
        const p = fgPixels[i];
        let minD = Infinity;
        for (const c of centers) {
          const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
          if (d < minD) minD = d;
        }
        if (minD > bestDist) {
          bestDist = minD;
          bestIdx = i;
        }
      }
      if (bestDist < 1) break;
      centers.push([...fgPixels[bestIdx]]);
    }

    const assign = new Int32Array(fgPixels.length);
    for (let iter = 0; iter < 12; iter++) {
      let changed = false;
      for (let i = 0; i < fgPixels.length; i++) {
        const p = fgPixels[i];
        let bestC = 0;
        let bestD = Infinity;
        for (let ci = 0; ci < centers.length; ci++) {
          const c = centers[ci];
          const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
          if (d < bestD) {
            bestD = d;
            bestC = ci;
          }
        }
        if (assign[i] !== bestC) {
          assign[i] = bestC;
          changed = true;
        }
      }
      if (!changed) break;
      const sums = centers.map(() => [0, 0, 0, 0]);
      for (let i = 0; i < fgPixels.length; i++) {
        const ci = assign[i];
        sums[ci][0] += fgPixels[i][0];
        sums[ci][1] += fgPixels[i][1];
        sums[ci][2] += fgPixels[i][2];
        sums[ci][3]++;
      }
      for (let ci = 0; ci < centers.length; ci++) {
        if (sums[ci][3] > 0) {
          centers[ci] = [
            sums[ci][0] / sums[ci][3],
            sums[ci][1] / sums[ci][3],
            sums[ci][2] / sums[ci][3],
          ];
        }
      }
    }

    // Sort clusters by count descending
    const counts = new Array(centers.length).fill(0);
    for (let i = 0; i < assign.length; i++) counts[assign[i]]++;
    const order = centers
      .map((_, i) => i)
      .filter((i) => counts[i] > 0)
      .sort((a, b) => counts[b] - counts[a]);

    const remap = new Map<number, number>();
    const palette: string[] = [];
    order.forEach((oldIdx, idx) => {
      remap.set(oldIdx, idx + 1);
      palette.push(rgbToHex(centers[oldIdx][0], centers[oldIdx][1], centers[oldIdx][2]));
    });

    const cells = new Uint8Array(rows * cols);
    for (let i = 0; i < fgIndices.length; i++) {
      cells[fgIndices[i]] = remap.get(assign[i]) ?? 1;
    }

    return trimMatrix({ rows, cols, palette, cells });
  } finally {
    URL.revokeObjectURL(url);
  }
}
