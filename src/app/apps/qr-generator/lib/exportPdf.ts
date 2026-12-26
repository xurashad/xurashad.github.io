/** Lazy vector PDF export powered by @cantoo/pdf-lib. */

import { computeQRGeometry, buildEyePaths } from "../QRCodeRenderer";
import type { QRConfig } from "./types";

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) / 255,
      parseInt(clean[1] + clean[1], 16) / 255,
      parseInt(clean[2] + clean[2], 16) / 255,
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255,
    ];
  }
  return [0, 0, 0];
}

export async function exportQRVectorPDF(config: QRConfig): Promise<void> {
  const geometry = computeQRGeometry(config);
  if (!geometry) {
    throw new Error("Cannot export empty or invalid QR code.");
  }

  const { PDFDocument, rgb, StandardFonts } = await import("@cantoo/pdf-lib");
  const pdfDoc = await PDFDocument.create();
  const pageW = 420;
  const { totalW, totalH, qrX, qrY, textH, bodyPath, eyePositions } = geometry;
  const scale = pageW / totalW;
  const pageH = totalH * scale;
  const page = pdfDoc.addPage([pageW, pageH]);

  const toColor = (hex: string) => {
    const [r, g, b] = parseHexToRgb(hex);
    return rgb(r, g, b);
  };

  const isPolaroid = config.frameStyle === "polaroid";

  // Background / Polaroid outer frame
  if (isPolaroid) {
    page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: toColor(config.frameColor) });
    if (!config.transparentBg) {
      page.drawRectangle({
        x: 1.5 * scale,
        y: textH * scale,
        width: (totalW - 3) * scale,
        height: (totalH - textH - 1.5) * scale,
        color: toColor(config.bgColor),
      });
    }
  } else if (!config.transparentBg) {
    page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: toColor(config.bgColor) });
  }

  // Frames (non-polaroid)
  if (config.frameStyle === "simple" || config.frameStyle === "rounded") {
    page.drawRectangle({
      x: 0.5 * scale,
      y: 0.5 * scale,
      width: (totalW - 1) * scale,
      height: (totalH - 1) * scale,
      borderColor: toColor(config.frameColor),
      borderWidth: Math.max(1, scale * 0.9),
    });
  } else if (config.frameStyle === "banner-bottom") {
    page.drawRectangle({
      x: totalW * 0.08 * scale,
      y: 0.8 * scale,
      width: totalW * 0.84 * scale,
      height: (textH - 0.8) * scale,
      color: toColor(config.frameColor),
    });
  } else if (config.frameStyle === "banner-top") {
    page.drawRectangle({
      x: totalW * 0.08 * scale,
      y: (totalH - textH) * scale,
      width: totalW * 0.84 * scale,
      height: (textH - 0.8) * scale,
      color: toColor(config.frameColor),
    });
  }

  // Frame text label
  if (["banner-bottom", "banner-top", "polaroid"].includes(config.frameStyle) && config.frameText) {
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontSize = (isPolaroid ? 3.2 : 2.8) * scale;
    const textW = font.widthOfTextAtSize(config.frameText, fontSize);
    const baselineY =
      config.frameStyle === "banner-top"
        ? (totalH - textH / 2 - 0.6) * scale
        : (textH / 2 - 0.6) * scale;
    page.drawText(config.frameText, {
      x: (pageW - textW) / 2,
      y: baselineY,
      size: fontSize,
      font,
      color: toColor(config.frameTextColor),
    });
  }

  // Draw QR body & finder eyes as crisp PDF vector SVG paths
  // pdf-lib drawSvgPath uses top-left relative coordinates flipped downward from (x, y)
  const originX = qrX * scale;
  const originY = pageH - qrY * scale;

  const fgHex = config.useGradient ? config.gradientStart : config.fgColor;
  const bodyColor = toColor(fgHex);
  const outerEyeColor = toColor(config.markerBorderColor || fgHex);
  const innerEyeColor = toColor(config.markerCenterColor || fgHex);

  if (bodyPath) {
    page.drawSvgPath(bodyPath, { x: originX, y: originY, scale, color: bodyColor });
  }
  for (const [ex, ey] of eyePositions) {
    const { outer, inner } = buildEyePaths(ey, ex, config.markerStyle, config.markerInnerShape);
    page.drawSvgPath(outer, { x: originX, y: originY, scale, color: outerEyeColor });
    page.drawSvgPath(inner, { x: originX, y: originY, scale, color: innerEyeColor });
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength) as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `qrcode-${config.type.toLowerCase()}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
