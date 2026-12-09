/**
 * Client-side document scan image enhancement filters for Scan to PDF.
 */

export type ScanFilterPreset =
  | "original"
  | "auto"
  | "magic-color"
  | "bw"
  | "grayscale";

export async function renderEnhancedScanDataUrl(
  src: string,
  opts: {
    filter: ScanFilterPreset;
    brightness: number; // -50..50
    contrast: number;   // -50..50
    rotation: number;   // 0, 90, 180, 270
  }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const swap = opts.rotation % 180 !== 0;
      const w = swap ? img.naturalHeight : img.naturalWidth;
      const h = swap ? img.naturalWidth : img.naturalHeight;

      // Cap huge mobile camera shots at 2000px longest side for responsive browser performance
      const maxDim = 2000;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      const outW = Math.max(1, Math.round(w * scale));
      const outH = Math.max(1, Math.round(h * scale));

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas unavailable"));

      ctx.translate(outW / 2, outH / 2);
      ctx.rotate((opts.rotation * Math.PI) / 180);
      ctx.drawImage(
        img,
        -(img.naturalWidth * scale) / 2,
        -(img.naturalHeight * scale) / 2,
        img.naturalWidth * scale,
        img.naturalHeight * scale
      );
      ctx.setTransform(1, 0, 0, 1, 0, 0);

      if (
        opts.filter !== "original" ||
        opts.brightness !== 0 ||
        opts.contrast !== 0
      ) {
        const imgData = ctx.getImageData(0, 0, outW, outH);
        const d = imgData.data;

        const cBase =
          opts.filter === "auto"
            ? 22
            : opts.filter === "magic-color"
              ? 30
              : opts.filter === "bw"
                ? 48
                : 0;
        const bBase = opts.filter === "auto" || opts.filter === "magic-color" ? 12 : 0;

        const bShift = (opts.brightness + bBase) * 2.1;
        const cTotal = Math.max(-95, Math.min(95, opts.contrast + cBase));
        const cFactor = (259 * (cTotal + 255)) / (255 * (259 - cTotal));

        const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

        for (let i = 0; i < d.length; i += 4) {
          let r = clamp(cFactor * (d[i] + bShift - 128) + 128);
          let g = clamp(cFactor * (d[i + 1] + bShift - 128) + 128);
          let b = clamp(cFactor * (d[i + 2] + bShift - 128) + 128);

          if (opts.filter === "grayscale") {
            const lum = Math.round(r * 0.299 + g * 0.587 + b * 0.114);
            r = g = b = lum;
          } else if (opts.filter === "bw") {
            const lum = r * 0.299 + g * 0.587 + b * 0.114;
            const val = lum > 142 ? 255 : lum < 96 ? 12 : Math.round((lum - 96) * 5.2);
            r = g = b = clamp(val);
          } else if (opts.filter === "magic-color") {
            // Boost white paper background & color saturation slightly
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            if (minC > 185 && maxC - minC < 28) {
              r = g = b = 255;
            }
          }

          d[i] = r;
          d[i + 1] = g;
          d[i + 2] = b;
        }

        ctx.putImageData(imgData, 0, 0);
      }

      resolve(canvas.toDataURL("image/jpeg", 0.9));
    };
    img.onerror = reject;
    img.src = src;
  });
}
