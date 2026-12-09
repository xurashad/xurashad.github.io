/**
 * Shared HiDPI Canvas Rendering Pipeline + High-Res PNG & Vector SVG Export.
 */

import {
  checkDomain,
  evalExplicitAt,
  evaluateScalar,
  numericalDerivative,
  numericalIntegral,
  parseTablePoints,
  type CompiledItem,
  type WorkspaceRuntime,
} from "./analysis";
import { compileScalarExpression, evalAst, type EvalContext } from "./mathEngine";
import {
  DEFAULT_PARAMETRIC_DOMAIN,
  DEFAULT_POLAR_DOMAIN,
  formatCoordinate,
  formatPiLabel,
  getNicePiStep,
  getNiceStep,
  type GraphSettings,
  type KeyPoint,
  type LineStyle,
  type ResolvedCanvasTheme,
  type ViewBox,
} from "./types";

export interface CanvasPalette {
  bg: string;
  minorGrid: string;
  majorGrid: string;
  axis: string;
  labelText: string;
  labelHalo: string;
  pointStroke: string;
  crosshair: string;
  tooltipBg: string;
  tooltipText: string;
}

export function getCanvasPalette(theme: ResolvedCanvasTheme): CanvasPalette {
  if (theme === "light") {
    return {
      bg: "#fafcff",
      minorGrid: "rgba(15, 23, 42, 0.06)",
      majorGrid: "rgba(15, 23, 42, 0.14)",
      axis: "rgba(15, 23, 42, 0.72)",
      labelText: "rgba(15, 23, 42, 0.78)",
      labelHalo: "rgba(250, 252, 255, 0.9)",
      pointStroke: "#ffffff",
      crosshair: "rgba(15, 23, 42, 0.25)",
      tooltipBg: "rgba(255, 255, 255, 0.95)",
      tooltipText: "#0f172a",
    };
  }
  if (theme === "contrast") {
    return {
      bg: "#000000",
      minorGrid: "rgba(255, 255, 255, 0.10)",
      majorGrid: "rgba(255, 255, 255, 0.24)",
      axis: "rgba(255, 255, 255, 0.88)",
      labelText: "rgba(255, 255, 255, 0.9)",
      labelHalo: "rgba(0, 0, 0, 0.95)",
      pointStroke: "#000000",
      crosshair: "rgba(255, 255, 255, 0.4)",
      tooltipBg: "rgba(0, 0, 0, 0.95)",
      tooltipText: "#ffffff",
    };
  }
  return {
    bg: "#050510",
    minorGrid: "rgba(255, 255, 255, 0.045)",
    majorGrid: "rgba(255, 255, 255, 0.115)",
    axis: "rgba(255, 255, 255, 0.56)",
    labelText: "rgba(226, 232, 240, 0.72)",
    labelHalo: "rgba(5, 5, 16, 0.88)",
    pointStroke: "#050510",
    crosshair: "rgba(255, 255, 255, 0.24)",
    tooltipBg: "rgba(7, 9, 20, 0.92)",
    tooltipText: "#f8fafc",
  };
}

export interface RenderGraphParams {
  runtime: WorkspaceRuntime;
  viewBox: ViewBox;
  settings: GraphSettings;
  theme: ResolvedCanvasTheme;
  keyPoints: KeyPoint[];
  activeEqId: number | null;
  isInteracting?: boolean;
  transparentBg?: boolean;
  includeLegend?: boolean;
  scratchCanvas?: HTMLCanvasElement | null;
}

function getLineDash(style: LineStyle): number[] {
  if (style === "dashed") return [8, 6];
  if (style === "dotted") return [2.2, 5];
  return [];
}

function parseBoundValue(rawText: string, ctx: EvalContext, fallback: number): number {
  const { ast } = compileScalarExpression(
    rawText,
    new Set(Object.keys(ctx.functions)),
    new Set(Object.keys(ctx.sliders)),
  );
  if (!ast) return fallback;
  const val = evaluateScalar(ast, ctx);
  return Number.isFinite(val) ? val : fallback;
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  size: number,
) {
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return;
  const ux = dx / len;
  const uy = dy / len;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - ux * size - uy * size * 0.48, y - uy * size + ux * size * 0.48);
  ctx.lineTo(x - ux * size + uy * size * 0.48, y - uy * size - ux * size * 0.48);
  ctx.closePath();
  ctx.fill();
}

/** Draw Cartesian or Polar Grid + Axes + Tick Labels onto Canvas 2D context. */
function drawGridAndAxes(
  c: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewBox: ViewBox,
  settings: GraphSettings,
  palette: CanvasPalette,
) {
  const rangeX = viewBox.xMax - viewBox.xMin;
  const rangeY = viewBox.yMax - viewBox.yMin;
  if (rangeX <= 0 || rangeY <= 0) return;

  const tx = (x: number) => ((x - viewBox.xMin) / rangeX) * width;
  const ty = (y: number) => height - ((y - viewBox.yMin) / rangeY) * height;
  const x0 = tx(0);
  const y0 = ty(0);

  if (settings.gridMode === "off") return;

  const { major: stepX, minor: minorStepX } = settings.piXAxis
    ? getNicePiStep(rangeX)
    : getNiceStep(rangeX);
  const { major: stepY, minor: minorStepY } = getNiceStep(rangeY);

  if (settings.gridMode === "polar") {
    const pxPerUnit = Math.min(width / rangeX, height / rangeY);
    const maxCornerDist = Math.max(
      Math.hypot(viewBox.xMin, viewBox.yMin),
      Math.hypot(viewBox.xMax, viewBox.yMin),
      Math.hypot(viewBox.xMin, viewBox.yMax),
      Math.hypot(viewBox.xMax, viewBox.yMax),
    );
    const { major: rStep, minor: rMinor } = getNiceStep(Math.min(rangeX, rangeY));

    // Minor polar circles
    if (settings.showMinorGrid) {
      c.strokeStyle = palette.minorGrid;
      c.lineWidth = 0.75;
      for (let r = rMinor; r <= maxCornerDist + rMinor; r += rMinor) {
        const radPx = r * pxPerUnit;
        if (radPx > 4 && radPx < 4000) {
          c.beginPath();
          c.ellipse(x0, y0, (r / rangeX) * width, (r / rangeY) * height, 0, 0, Math.PI * 2);
          c.stroke();
        }
      }
    }

    // Major polar circles
    c.strokeStyle = palette.majorGrid;
    c.lineWidth = 1;
    for (let r = rStep; r <= maxCornerDist + rStep; r += rStep) {
      c.beginPath();
      c.ellipse(x0, y0, (r / rangeX) * width, (r / rangeY) * height, 0, 0, Math.PI * 2);
      c.stroke();
    }

    // Radial spokes every 15deg (minor) / 30deg (major)
    const maxRay = maxCornerDist * 1.1;
    for (let deg = 0; deg < 360; deg += 15) {
      const isMajor = deg % 30 === 0;
      if (!isMajor && !settings.showMinorGrid) continue;
      const rad = (deg * Math.PI) / 180;
      c.strokeStyle = isMajor ? palette.majorGrid : palette.minorGrid;
      c.lineWidth = isMajor ? 0.9 : 0.6;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(tx(Math.cos(rad) * maxRay), ty(Math.sin(rad) * maxRay));
      c.stroke();
    }
  } else {
    // Cartesian Grid
    if (settings.showMinorGrid) {
      c.strokeStyle = palette.minorGrid;
      c.lineWidth = 0.75;
      c.beginPath();
      const startMX = Math.floor(viewBox.xMin / minorStepX) * minorStepX;
      for (let x = startMX; x <= viewBox.xMax + minorStepX * 0.01; x += minorStepX) {
        const sx = tx(x);
        c.moveTo(sx, 0);
        c.lineTo(sx, height);
      }
      const startMY = Math.floor(viewBox.yMin / minorStepY) * minorStepY;
      for (let y = startMY; y <= viewBox.yMax + minorStepY * 0.01; y += minorStepY) {
        const sy = ty(y);
        c.moveTo(0, sy);
        c.lineTo(width, sy);
      }
      c.stroke();
    }

    c.strokeStyle = palette.majorGrid;
    c.lineWidth = 1;
    c.beginPath();
    const startX = Math.floor(viewBox.xMin / stepX) * stepX;
    for (let x = startX; x <= viewBox.xMax + stepX * 0.01; x += stepX) {
      if (Math.abs(x) < stepX * 0.001) continue;
      const sx = tx(x);
      c.moveTo(sx, 0);
      c.lineTo(sx, height);
    }
    const startY = Math.floor(viewBox.yMin / stepY) * stepY;
    for (let y = startY; y <= viewBox.yMax + stepY * 0.01; y += stepY) {
      if (Math.abs(y) < stepY * 0.001) continue;
      const sy = ty(y);
      c.moveTo(0, sy);
      c.lineTo(width, sy);
    }
    c.stroke();
  }

  // Primary X & Y Axes
  c.strokeStyle = palette.axis;
  c.fillStyle = palette.axis;
  c.lineWidth = 1.6;
  if (y0 >= -2 && y0 <= height + 2) {
    c.beginPath();
    c.moveTo(0, y0);
    c.lineTo(width, y0);
    c.stroke();
    if (settings.showAxisArrows) {
      drawArrowHead(c, width - 2, y0, 1, 0, 7);
    }
  }
  if (x0 >= -2 && x0 <= width + 2) {
    c.beginPath();
    c.moveTo(x0, height);
    c.lineTo(x0, 0);
    c.stroke();
    if (settings.showAxisArrows) {
      drawArrowHead(c, x0, 2, 0, -1, 7);
    }
  }

  // Axis Numbers
  if (settings.showAxisNumbers) {
    c.font = "500 10.5px var(--font-jetbrains), ui-monospace, monospace";
    const stickyY = Math.max(16, Math.min(height - 8, y0 + 14));
    const stickyX = Math.max(8, Math.min(width - 42, x0 + 7));

    const drawOutlinedLabel = (text: string, lx: number, ly: number, align: CanvasTextAlign) => {
      c.textAlign = align;
      c.lineWidth = 3;
      c.strokeStyle = palette.labelHalo;
      c.strokeText(text, lx, ly);
      c.fillStyle = palette.labelText;
      c.fillText(text, lx, ly);
    };

    const startX = Math.floor(viewBox.xMin / stepX) * stepX;
    for (let x = startX; x <= viewBox.xMax + stepX * 0.01; x += stepX) {
      if (Math.abs(x) < stepX * 0.001) continue;
      const sx = tx(x);
      if (sx < 18 || sx > width - 18) continue;
      const label = settings.piXAxis ? formatPiLabel(x) : formatCoordinate(x);
      drawOutlinedLabel(label, sx, stickyY, "center");
    }

    const startY = Math.floor(viewBox.yMin / stepY) * stepY;
    for (let y = startY; y <= viewBox.yMax + stepY * 0.01; y += stepY) {
      if (Math.abs(y) < stepY * 0.001) continue;
      const sy = ty(y);
      if (sy < 14 || sy > height - 10) continue;
      drawOutlinedLabel(formatCoordinate(y), stickyX, sy - 4, "left");
    }

    if (x0 >= 12 && x0 <= width - 12 && y0 >= 14 && y0 <= height - 10) {
      drawOutlinedLabel("0", x0 - 6, y0 + 14, "right");
    }

    // Polar Angle Labels around rim when polar mode is active
    if (settings.gridMode === "polar") {
      const degAngles = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330];
      const radLabels: Record<number, string> = {
        0: "0",
        30: "π/6",
        45: "π/4",
        60: "π/3",
        90: "π/2",
        120: "2π/3",
        135: "3π/4",
        150: "5π/6",
        180: "π",
        210: "7π/6",
        225: "5π/4",
        240: "4π/3",
        270: "3π/2",
        300: "5π/3",
        315: "7π/4",
        330: "11π/6",
      };
      const ringRadius = Math.min(width, height) * 0.44;
      for (const deg of degAngles) {
        const rad = (deg * Math.PI) / 180;
        const lx = x0 + Math.cos(rad) * ringRadius;
        const ly = y0 - Math.sin(rad) * ringRadius;
        if (lx > 22 && lx < width - 22 && ly > 18 && ly < height - 14) {
          const text = settings.angleMode === "deg" ? `${deg}°` : radLabels[deg];
          drawOutlinedLabel(text, lx, ly + 3, "center");
        }
      }
    }
  }
}

function getScratchCanvas(
  width: number,
  height: number,
  provided?: HTMLCanvasElement | null,
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const sc = provided ?? document.createElement("canvas");
  if (sc.width !== width) sc.width = width;
  if (sc.height !== height) sc.height = height;
  return sc;
}

/** Render 2D Implicit Inequality via Marching Squares into scratch canvas to eliminate seam lines. */
function drawImplicitInequality(
  mainCtx: CanvasRenderingContext2D,
  item: CompiledItem,
  ctx: EvalContext,
  viewBox: ViewBox,
  width: number,
  height: number,
  isInteracting: boolean,
  scratchCanvas?: HTMLCanvasElement | null,
) {
  const { equation, compiled } = item;
  if (!compiled.ast) return;

  const rangeX = viewBox.xMax - viewBox.xMin;
  const rangeY = viewBox.yMax - viewBox.yMin;
  const tx = (x: number) => ((x - viewBox.xMin) / rangeX) * width;
  const ty = (y: number) => height - ((y - viewBox.yMin) / rangeY) * height;

  const res = isInteracting ? 96 : Math.min(168, Math.max(100, Math.floor(width / 5)));
  const stepX = rangeX / res;
  const stepY = rangeY / res;

  const evalField = (x: number, y: number): number => {
    const localCtx = { ...ctx, x, y };
    if (compiled.domainConditions && !checkDomain(compiled.domainConditions, localCtx)) {
      return -1; // outside domain restriction -> unshaded
    }
    try {
      return evalAst(compiled.ast!, localCtx);
    } catch {
      return NaN;
    }
  };

  const v: number[][] = Array.from({ length: res + 1 }, (_, i) =>
    Array.from({ length: res + 1 }, (__, j) =>
      evalField(viewBox.xMin + i * stepX, viewBox.yMin + j * stepY),
    ),
  );

  const safeInterp = (a: number, b: number) => {
    const diff = a - b;
    if (Math.abs(diff) < 1e-12) return 0.5;
    return Math.max(0, Math.min(1, a / diff));
  };

  const sc = getScratchCanvas(width, height, scratchCanvas);
  const targetCtx = sc ? sc.getContext("2d") : mainCtx;
  if (!targetCtx) return;

  if (sc) {
    targetCtx.clearRect(0, 0, width, height);
    targetCtx.fillStyle = equation.color;
    targetCtx.globalAlpha = 1;
  } else {
    targetCtx.save();
    targetCtx.fillStyle = equation.color;
    targetCtx.globalAlpha = equation.fillOpacity;
  }

  const boundarySegments: [number, number, number, number][] = [];

  for (let i = 0; i < res; i += 1) {
    const x0c = viewBox.xMin + i * stepX;
    for (let j = 0; j < res; j += 1) {
      const c0 = v[i][j]; // bottom-left
      const c1 = v[i + 1][j]; // bottom-right
      const c2 = v[i + 1][j + 1]; // top-right
      const c3 = v[i][j + 1]; // top-left
      if (
        !Number.isFinite(c0) ||
        !Number.isFinite(c1) ||
        !Number.isFinite(c2) ||
        !Number.isFinite(c3)
      ) {
        continue;
      }

      let idx = 0;
      if (c0 >= 0) idx |= 1;
      if (c1 >= 0) idx |= 2;
      if (c2 >= 0) idx |= 4;
      if (c3 >= 0) idx |= 8;

      if (idx === 0) continue;

      const y0c = viewBox.yMin + j * stepY;
      const sx0 = tx(x0c);
      const sx1 = tx(x0c + stepX);
      const sy0 = ty(y0c);
      const sy1 = ty(y0c + stepY);

      if (idx === 15) {
        // Fill full cell with +0.5px bleed in scratch canvas (eliminates subpixel cracks)
        targetCtx.fillRect(sx0 - 0.35, sy1 - 0.35, sx1 - sx0 + 0.7, sy0 - sy1 + 0.7);
        continue;
      }

      const bl = { x: sx0, y: sy0 };
      const br = { x: sx1, y: sy0 };
      const tr = { x: sx1, y: sy1 };
      const tl = { x: sx0, y: sy1 };

      // Interpolated edge midpoints: e0 bottom, e1 right, e2 top, e3 left
      const e0 = { x: tx(x0c + stepX * safeInterp(c0, c1)), y: sy0 };
      const e1 = { x: sx1, y: ty(y0c + stepY * safeInterp(c1, c2)) };
      const e2 = { x: tx(x0c + stepX * (1 - safeInterp(c2, c3))), y: sy1 };
      const e3 = { x: sx0, y: ty(y0c + stepY * safeInterp(c0, c3)) };

      const fillPoly = (pts: { x: number; y: number }[]) => {
        targetCtx.beginPath();
        targetCtx.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k += 1) {
          targetCtx.lineTo(pts[k].x, pts[k].y);
        }
        targetCtx.closePath();
        targetCtx.fill();
      };

      switch (idx) {
        case 1:
          fillPoly([bl, e0, e3]);
          boundarySegments.push([e3.x, e3.y, e0.x, e0.y]);
          break;
        case 2:
          fillPoly([e0, br, e1]);
          boundarySegments.push([e0.x, e0.y, e1.x, e1.y]);
          break;
        case 3:
          fillPoly([bl, br, e1, e3]);
          boundarySegments.push([e3.x, e3.y, e1.x, e1.y]);
          break;
        case 4:
          fillPoly([e1, tr, e2]);
          boundarySegments.push([e1.x, e1.y, e2.x, e2.y]);
          break;
        case 5: {
          const vc = evalField(x0c + stepX * 0.5, y0c + stepY * 0.5);
          if (Number.isFinite(vc) && vc >= 0) {
            fillPoly([bl, e0, e1, tr, e2, e3]);
            boundarySegments.push([e0.x, e0.y, e1.x, e1.y], [e3.x, e3.y, e2.x, e2.y]);
          } else {
            fillPoly([bl, e0, e3]);
            fillPoly([e1, tr, e2]);
            boundarySegments.push([e3.x, e3.y, e0.x, e0.y], [e1.x, e1.y, e2.x, e2.y]);
          }
          break;
        }
        case 6:
          fillPoly([e0, br, tr, e2]);
          boundarySegments.push([e0.x, e0.y, e2.x, e2.y]);
          break;
        case 7:
          fillPoly([bl, br, tr, e2, e3]);
          boundarySegments.push([e3.x, e3.y, e2.x, e2.y]);
          break;
        case 8:
          fillPoly([e3, e2, tl]);
          boundarySegments.push([e3.x, e3.y, e2.x, e2.y]);
          break;
        case 9:
          fillPoly([bl, e0, e2, tl]);
          boundarySegments.push([e0.x, e0.y, e2.x, e2.y]);
          break;
        case 10: {
          const vc = evalField(x0c + stepX * 0.5, y0c + stepY * 0.5);
          if (Number.isFinite(vc) && vc >= 0) {
            fillPoly([e0, br, tr, e2, tl, e3]);
            boundarySegments.push([e3.x, e3.y, e0.x, e0.y], [e1.x, e1.y, e2.x, e2.y]);
          } else {
            fillPoly([e0, br, e1]);
            fillPoly([e3, e2, tl]);
            boundarySegments.push([e0.x, e0.y, e1.x, e1.y], [e3.x, e3.y, e2.x, e2.y]);
          }
          break;
        }
        case 11:
          fillPoly([bl, br, e1, e2, tl]);
          boundarySegments.push([e1.x, e1.y, e2.x, e2.y]);
          break;
        case 12:
          fillPoly([e3, e1, tr, tl]);
          boundarySegments.push([e3.x, e3.y, e1.x, e1.y]);
          break;
        case 13:
          fillPoly([bl, e0, e1, tr, tl]);
          boundarySegments.push([e0.x, e0.y, e1.x, e1.y]);
          break;
        case 14:
          fillPoly([e0, br, tr, tl, e3]);
          boundarySegments.push([e3.x, e3.y, e0.x, e0.y]);
          break;
      }
    }
  }

  if (sc) {
    mainCtx.save();
    mainCtx.globalAlpha = equation.fillOpacity;
    mainCtx.drawImage(sc, 0, 0);
    mainCtx.restore();
  } else {
    targetCtx.restore();
  }

  // Draw crisp boundary curve
  mainCtx.save();
  mainCtx.strokeStyle = equation.color;
  mainCtx.lineWidth = equation.lineWidth;
  mainCtx.lineCap = "round";
  mainCtx.lineJoin = "round";
  mainCtx.setLineDash(compiled.isStrict ? [7, 5] : getLineDash(equation.lineStyle));
  mainCtx.beginPath();
  for (const [x1, y1, x2, y2] of boundarySegments) {
    mainCtx.moveTo(x1, y1);
    mainCtx.lineTo(x2, y2);
  }
  mainCtx.stroke();
  mainCtx.restore();
}

/** Main Canvas2D rendering routine used by both interactive GraphCanvas and PNG Export. */
export function renderGraphToCanvas(
  c: CanvasRenderingContext2D,
  width: number,
  height: number,
  params: RenderGraphParams,
): void {
  const {
    runtime,
    viewBox,
    settings,
    theme,
    keyPoints,
    activeEqId,
    isInteracting = false,
    transparentBg = false,
    includeLegend = false,
    scratchCanvas,
  } = params;

  const palette = getCanvasPalette(theme);
  const rangeX = viewBox.xMax - viewBox.xMin;
  const rangeY = viewBox.yMax - viewBox.yMin;
  if (width <= 0 || height <= 0 || rangeX <= 0 || rangeY <= 0) return;

  const tx = (x: number) => ((x - viewBox.xMin) / rangeX) * width;
  const ty = (y: number) => height - ((y - viewBox.yMin) / rangeY) * height;

  // 1. Background
  c.clearRect(0, 0, width, height);
  if (!transparentBg) {
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, width, height);
  }

  // 2. Grid & Axes
  drawGridAndAxes(c, width, height, viewBox, settings, palette);

  // 3. Curves, Inequalities, Integrals, Tables & Regressions
  const { items, ctx, regressions } = runtime;

  for (const item of items) {
    const { equation, compiled } = item;
    if (!equation.visible || compiled.error || compiled.missingParams.length > 0) continue;

    // 3A. Data Table & Regression
    if (equation.itemKind === "table" && equation.tableRows) {
      const pts = parseTablePoints(equation.tableRows);
      if (equation.tableConnectLines && pts.length > 1) {
        c.save();
        c.strokeStyle = equation.color;
        c.lineWidth = Math.max(1.5, equation.lineWidth * 0.8);
        c.setLineDash(getLineDash(equation.lineStyle));
        c.beginPath();
        pts.forEach((p, idx) => {
          const sx = tx(p.x);
          const sy = ty(p.y);
          if (idx === 0) c.moveTo(sx, sy);
          else c.lineTo(sx, sy);
        });
        c.stroke();
        c.restore();
      }

      const reg = regressions.get(equation.id);
      if (reg) {
        c.save();
        c.strokeStyle = equation.color;
        c.lineWidth = equation.lineWidth;
        c.setLineDash([7, 4]);
        c.beginPath();
        let started = false;
        const steps = Math.max(300, Math.min(1600, Math.floor(width * 1.5)));
        for (let i = 0; i <= steps; i += 1) {
          const x = viewBox.xMin + (i / steps) * rangeX;
          const y = reg.fn(x);
          if (!Number.isFinite(y)) {
            started = false;
            continue;
          }
          const sy = ty(y);
          if (sy < -height || sy > height * 2) {
            started = false;
            continue;
          }
          const sx = tx(x);
          if (!started) {
            c.moveTo(sx, sy);
            started = true;
          } else {
            c.lineTo(sx, sy);
          }
        }
        c.stroke();
        c.restore();
      }

      // Draw table points
      for (const p of pts) {
        const sx = tx(p.x);
        const sy = ty(p.y);
        if (sx < -12 || sx > width + 12 || sy < -12 || sy > height + 12) continue;
        c.save();
        c.fillStyle = equation.color;
        c.globalAlpha = 0.25;
        c.beginPath();
        c.arc(sx, sy, 8, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
        c.beginPath();
        c.arc(sx, sy, 4.2, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = palette.pointStroke;
        c.lineWidth = 1.5;
        c.stroke();
        c.restore();
      }
      continue;
    }

    // 3B. Vertical line x = c
    if (compiled.type === "vertical" && compiled.ast) {
      const xVal = evaluateScalar(compiled.ast, ctx);
      if (Number.isFinite(xVal)) {
        const sx = tx(xVal);
        c.save();
        c.strokeStyle = equation.color;
        c.lineWidth = equation.id === activeEqId ? equation.lineWidth + 0.6 : equation.lineWidth;
        c.setLineDash(getLineDash(equation.lineStyle));
        c.beginPath();
        c.moveTo(sx, 0);
        c.lineTo(sx, height);
        c.stroke();
        c.restore();
      }
      continue;
    }

    // 3C. 2D Implicit Inequality
    if (compiled.type === "implicit-inequality" && compiled.ast) {
      drawImplicitInequality(c, item, ctx, viewBox, width, height, isInteracting, scratchCanvas);
      continue;
    }

    // 3D. 2D Implicit Equation F(x, y) = 0
    if (compiled.type === "implicit" && compiled.ast) {
      const res = isInteracting ? 96 : Math.min(168, Math.max(100, Math.floor(width / 5)));
      const stepX = rangeX / res;
      const stepY = rangeY / res;
      const v: number[][] = Array.from({ length: res + 1 }, (_, i) =>
        Array.from({ length: res + 1 }, (__, j) => {
          const x = viewBox.xMin + i * stepX;
          const y = viewBox.yMin + j * stepY;
          const localCtx = { ...ctx, x, y };
          if (compiled.domainConditions && !checkDomain(compiled.domainConditions, localCtx)) {
            return NaN;
          }
          try {
            return evalAst(compiled.ast!, localCtx);
          } catch {
            return NaN;
          }
        }),
      );

      const safeInterp = (a: number, b: number) => {
        const diff = a - b;
        if (Math.abs(diff) < 1e-12) return 0.5;
        return Math.max(0, Math.min(1, a / diff));
      };

      c.save();
      c.strokeStyle = equation.color;
      c.lineWidth = equation.id === activeEqId ? equation.lineWidth + 0.6 : equation.lineWidth;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.setLineDash(getLineDash(equation.lineStyle));
      c.beginPath();

      for (let i = 0; i < res; i += 1) {
        const x0c = viewBox.xMin + i * stepX;
        for (let j = 0; j < res; j += 1) {
          const c0 = v[i][j];
          const c1 = v[i + 1][j];
          const c2 = v[i + 1][j + 1];
          const c3 = v[i][j + 1];
          if (
            !Number.isFinite(c0) ||
            !Number.isFinite(c1) ||
            !Number.isFinite(c2) ||
            !Number.isFinite(c3)
          ) {
            continue;
          }

          // Pole / asymptote guard (avoids false lines across huge jumps)
          const maxCell = Math.max(Math.abs(c0), Math.abs(c1), Math.abs(c2), Math.abs(c3));
          const minCell = Math.min(Math.abs(c0), Math.abs(c1), Math.abs(c2), Math.abs(c3));
          if (maxCell > 1e4 && minCell < 1) continue;

          let idx = 0;
          if (c0 > 0) idx |= 1;
          if (c1 > 0) idx |= 2;
          if (c2 > 0) idx |= 4;
          if (c3 > 0) idx |= 8;
          if (idx === 0 || idx === 15) continue;

          const y0c = viewBox.yMin + j * stepY;
          const p0 = { x: tx(x0c + stepX * safeInterp(c0, c1)), y: ty(y0c) };
          const p1 = { x: tx(x0c + stepX), y: ty(y0c + stepY * safeInterp(c1, c2)) };
          const p2 = { x: tx(x0c + stepX * (1 - safeInterp(c2, c3))), y: ty(y0c + stepY) };
          const p3 = { x: tx(x0c), y: ty(y0c + stepY * safeInterp(c0, c3)) };

          const seg = (a: { x: number; y: number }, b: { x: number; y: number }) => {
            c.moveTo(a.x, a.y);
            c.lineTo(b.x, b.y);
          };

          switch (idx) {
            case 1:
            case 14:
              seg(p3, p0);
              break;
            case 2:
            case 13:
              seg(p0, p1);
              break;
            case 3:
            case 12:
              seg(p3, p1);
              break;
            case 4:
            case 11:
              seg(p1, p2);
              break;
            case 5:
              seg(p3, p0);
              seg(p1, p2);
              break;
            case 6:
            case 9:
              seg(p0, p2);
              break;
            case 7:
            case 8:
              seg(p3, p2);
              break;
            case 10:
              seg(p0, p1);
              seg(p3, p2);
              break;
          }
        }
      }
      c.stroke();
      c.restore();
      continue;
    }

    // 3E. Explicit y = f(x), Function f(x), Horizontal, or Inequality y <op> f(x)
    if (
      (compiled.type === "explicit" ||
        compiled.type === "function" ||
        compiled.type === "horizontal" ||
        compiled.type === "inequality") &&
      compiled.ast
    ) {
      const ast = compiled.ast;
      const dom = compiled.domainConditions;
      const fn = (x: number) => evalExplicitAt(ast, ctx, x, dom);

      const sampleCount = Math.max(400, Math.min(2400, Math.floor(width * 1.8)));
      const segments: { sx: number; sy: number }[][] = [];
      let currentSeg: { sx: number; sy: number }[] = [];
      let prevY = NaN;

      for (let i = 0; i <= sampleCount; i += 1) {
        const x = viewBox.xMin + (i / sampleCount) * rangeX;
        const y = fn(x);
        if (!Number.isFinite(y)) {
          if (currentSeg.length > 0) {
            segments.push(currentSeg);
            currentSeg = [];
          }
          prevY = NaN;
          continue;
        }

        let isJump = false;
        if (Number.isFinite(prevY) && Math.abs(y - prevY) > rangeY * 0.45) {
          const midX = x - (0.5 / sampleCount) * rangeX;
          const midY = fn(midX);
          if (!Number.isFinite(midY) || Math.abs(midY - prevY) > rangeY * 0.55) {
            isJump = true;
          }
        }

        if (isJump && currentSeg.length > 0) {
          segments.push(currentSeg);
          currentSeg = [];
        }

        const sy = ty(y);
        if (sy >= -height * 2.5 && sy <= height * 3.5) {
          currentSeg.push({ sx: tx(x), sy });
        } else if (currentSeg.length > 0) {
          segments.push(currentSeg);
          currentSeg = [];
        }
        prevY = y;
      }
      if (currentSeg.length > 0) segments.push(currentSeg);

      // Inequality Shading
      if (compiled.type === "inequality") {
        const isLess = compiled.inequalityOp === "<" || compiled.inequalityOp === "<=";
        const baselineY = isLess ? height : 0;
        c.save();
        c.fillStyle = equation.color;
        c.globalAlpha = equation.fillOpacity;
        for (const seg of segments) {
          if (seg.length < 2) continue;
          c.beginPath();
          c.moveTo(seg[0].sx, baselineY);
          for (const pt of seg) c.lineTo(pt.sx, pt.sy);
          c.lineTo(seg[seg.length - 1].sx, baselineY);
          c.closePath();
          c.fill();
        }
        c.restore();
      }

      // Definite Integral Shading [a, b]
      if (equation.integral?.enabled) {
        const aVal = parseBoundValue(equation.integral.aText, ctx, 0);
        const bVal = parseBoundValue(equation.integral.bText, ctx, 2);
        if (Number.isFinite(aVal) && Number.isFinite(bVal) && Math.abs(bVal - aVal) > 1e-9) {
          const lo = Math.min(aVal, bVal);
          const hi = Math.max(aVal, bVal);
          const yZeroPx = Math.max(0, Math.min(height, ty(0)));
          const steps = 180;
          c.save();
          c.fillStyle = equation.color;
          c.globalAlpha = Math.max(0.14, equation.fillOpacity + 0.08);
          c.beginPath();
          let started = false;
          let firstSx = tx(lo);
          let lastSx = tx(hi);
          for (let i = 0; i <= steps; i += 1) {
            const x = lo + (i / steps) * (hi - lo);
            const y = fn(x);
            if (!Number.isFinite(y)) continue;
            const sx = tx(x);
            const sy = ty(y);
            if (!started) {
              firstSx = sx;
              c.moveTo(sx, yZeroPx);
              c.lineTo(sx, sy);
              started = true;
            } else {
              c.lineTo(sx, sy);
            }
            lastSx = sx;
          }
          if (started) {
            c.lineTo(lastSx, yZeroPx);
            c.lineTo(firstSx, yZeroPx);
            c.closePath();
            c.fill();
          }
          c.restore();

          // Vertical bound guides + area badge
          const area = numericalIntegral(fn, aVal, bVal, 16);
          c.save();
          c.strokeStyle = equation.color;
          c.lineWidth = 1.4;
          c.setLineDash([4, 4]);
          for (const boundX of [aVal, bVal]) {
            const bx = tx(boundX);
            const by = fn(boundX);
            if (Number.isFinite(by)) {
              c.beginPath();
              c.moveTo(bx, yZeroPx);
              c.lineTo(bx, ty(by));
              c.stroke();
            }
          }
          if (Number.isFinite(area)) {
            const midX = tx((aVal + bVal) / 2);
            const midY = Math.max(24, Math.min(height - 20, ty(0) - 18));
            const label = `∫ = ${formatCoordinate(area, 4)}`;
            c.font = "600 11px var(--font-jetbrains), monospace";
            const tw = c.measureText(label).width + 14;
            c.fillStyle = palette.tooltipBg;
            c.strokeStyle = equation.color;
            c.setLineDash([]);
            c.lineWidth = 1.2;
            c.beginPath();
            c.roundRect(midX - tw / 2, midY - 11, tw, 22, 6);
            c.fill();
            c.stroke();
            c.fillStyle = palette.tooltipText;
            c.textAlign = "center";
            c.textBaseline = "middle";
            c.fillText(label, midX, midY);
          }
          c.restore();
        }
      }

      // Main Curve Stroke
      c.save();
      c.strokeStyle = equation.color;
      c.lineWidth = equation.id === activeEqId ? equation.lineWidth + 0.6 : equation.lineWidth;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.setLineDash(compiled.isStrict ? [7, 5] : getLineDash(equation.lineStyle));
      for (const seg of segments) {
        if (seg.length < 2) continue;
        c.beginPath();
        c.moveTo(seg[0].sx, seg[0].sy);
        for (let i = 1; i < seg.length; i += 1) c.lineTo(seg[i].sx, seg[i].sy);
        c.stroke();
      }
      c.restore();

      // Companion Derivative f'(x) overlay
      if (equation.showDerivative) {
        c.save();
        c.strokeStyle = equation.color;
        c.globalAlpha = 0.65;
        c.lineWidth = Math.max(1.4, equation.lineWidth * 0.72);
        c.setLineDash([5, 5]);
        c.beginPath();
        let started = false;
        let prevDy = NaN;
        const dSteps = Math.max(250, Math.min(900, Math.floor(width * 0.9)));
        for (let i = 0; i <= dSteps; i += 1) {
          const x = viewBox.xMin + (i / dSteps) * rangeX;
          const dy = numericalDerivative(fn, x);
          if (!Number.isFinite(dy)) {
            started = false;
            prevDy = NaN;
            continue;
          }
          if (Number.isFinite(prevDy) && Math.abs(dy - prevDy) > rangeY * 0.5) {
            started = false;
          }
          const sy = ty(dy);
          if (sy < -height || sy > height * 2) {
            started = false;
            prevDy = dy;
            continue;
          }
          const sx = tx(x);
          if (!started) {
            c.moveTo(sx, sy);
            started = true;
          } else {
            c.lineTo(sx, sy);
          }
          prevDy = dy;
        }
        c.stroke();
        c.restore();
      }
      continue;
    }

    // 3F. Inverse Explicit x = f(y) & Inequality x <op> f(y)
    if (
      (compiled.type === "explicit-y" || compiled.type === "inequality-y") &&
      compiled.ast
    ) {
      const ast = compiled.ast;
      const dom = compiled.domainConditions;
      const fnY = (y: number) => {
        const localCtx = { ...ctx, y };
        if (dom && !checkDomain(dom, localCtx)) return NaN;
        return evalAst(ast, localCtx);
      };
      const sampleCount = Math.max(360, Math.min(2000, Math.floor(height * 1.8)));
      const segments: { sx: number; sy: number }[][] = [];
      let currentSeg: { sx: number; sy: number }[] = [];
      let prevX = NaN;

      for (let i = 0; i <= sampleCount; i += 1) {
        const y = viewBox.yMin + (i / sampleCount) * rangeY;
        const x = fnY(y);
        if (!Number.isFinite(x)) {
          if (currentSeg.length > 0) {
            segments.push(currentSeg);
            currentSeg = [];
          }
          prevX = NaN;
          continue;
        }
        if (Number.isFinite(prevX) && Math.abs(x - prevX) > rangeX * 0.45 && currentSeg.length > 0) {
          segments.push(currentSeg);
          currentSeg = [];
        }
        const sx = tx(x);
        if (sx >= -width * 2 && sx <= width * 3) {
          currentSeg.push({ sx, sy: ty(y) });
        } else if (currentSeg.length > 0) {
          segments.push(currentSeg);
          currentSeg = [];
        }
        prevX = x;
      }
      if (currentSeg.length > 0) segments.push(currentSeg);

      if (compiled.type === "inequality-y") {
        const isLess = compiled.inequalityOp === "<" || compiled.inequalityOp === "<=";
        const baseX = isLess ? 0 : width;
        c.save();
        c.fillStyle = equation.color;
        c.globalAlpha = equation.fillOpacity;
        for (const seg of segments) {
          if (seg.length < 2) continue;
          c.beginPath();
          c.moveTo(baseX, seg[0].sy);
          for (const pt of seg) c.lineTo(pt.sx, pt.sy);
          c.lineTo(baseX, seg[seg.length - 1].sy);
          c.closePath();
          c.fill();
        }
        c.restore();
      }

      c.save();
      c.strokeStyle = equation.color;
      c.lineWidth = equation.id === activeEqId ? equation.lineWidth + 0.6 : equation.lineWidth;
      c.setLineDash(compiled.isStrict ? [7, 5] : getLineDash(equation.lineStyle));
      for (const seg of segments) {
        if (seg.length < 2) continue;
        c.beginPath();
        c.moveTo(seg[0].sx, seg[0].sy);
        for (let i = 1; i < seg.length; i += 1) c.lineTo(seg[i].sx, seg[i].sy);
        c.stroke();
      }
      c.restore();
      continue;
    }

    // 3G. Polar r = f(theta)
    if (compiled.type === "polar" && compiled.ast) {
      const dom = equation.domain ?? DEFAULT_POLAR_DOMAIN;
      const thMin = parseBoundValue(dom.minText, ctx, dom.min);
      const thMax = parseBoundValue(dom.maxText, ctx, dom.max);
      const steps = 960;
      const degFactor = settings.angleMode === "deg" ? Math.PI / 180 : 1;

      c.save();
      c.strokeStyle = equation.color;
      c.lineWidth = equation.id === activeEqId ? equation.lineWidth + 0.6 : equation.lineWidth;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.setLineDash(getLineDash(equation.lineStyle));
      c.beginPath();
      let started = false;

      for (let i = 0; i <= steps; i += 1) {
        const theta = thMin + (i / steps) * (thMax - thMin);
        const r = evalAst(compiled.ast, { ...ctx, theta });
        if (!Number.isFinite(r)) {
          started = false;
          continue;
        }
        const radAngle = theta * degFactor;
        const x = r * Math.cos(radAngle);
        const y = r * Math.sin(radAngle);
        if (compiled.domainConditions && !checkDomain(compiled.domainConditions, { ...ctx, x, y, theta })) {
          started = false;
          continue;
        }
        const sx = tx(x);
        const sy = ty(y);
        if (sx < -width * 2 || sx > width * 3 || sy < -height * 2 || sy > height * 3) {
          started = false;
          continue;
        }
        if (!started) {
          c.moveTo(sx, sy);
          started = true;
        } else {
          c.lineTo(sx, sy);
        }
      }
      c.stroke();
      c.restore();
      continue;
    }

    // 3H. Parametric (x(t), y(t))
    if (compiled.type === "parametric" && compiled.astX && compiled.astY) {
      const dom = equation.domain ?? DEFAULT_PARAMETRIC_DOMAIN;
      const tMin = parseBoundValue(dom.minText, ctx, dom.min);
      const tMax = parseBoundValue(dom.maxText, ctx, dom.max);
      const steps = 960;

      const pts: { sx: number; sy: number }[] = [];
      c.save();
      c.strokeStyle = equation.color;
      c.lineWidth = equation.id === activeEqId ? equation.lineWidth + 0.6 : equation.lineWidth;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.setLineDash(getLineDash(equation.lineStyle));
      c.beginPath();
      let started = false;

      for (let i = 0; i <= steps; i += 1) {
        const tVal = tMin + (i / steps) * (tMax - tMin);
        const localCtx = { ...ctx, t: tVal };
        const x = evalAst(compiled.astX, localCtx);
        const y = evalAst(compiled.astY, localCtx);
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          started = false;
          continue;
        }
        if (compiled.domainConditions && !checkDomain(compiled.domainConditions, { ...localCtx, x, y })) {
          started = false;
          continue;
        }
        const sx = tx(x);
        const sy = ty(y);
        pts.push({ sx, sy });
        if (!started) {
          c.moveTo(sx, sy);
          started = true;
        } else {
          c.lineTo(sx, sy);
        }
      }
      c.stroke();

      // Subtle midpoint direction chevron
      if (pts.length > 20) {
        const mid = Math.floor(pts.length * 0.5);
        const a = pts[mid - 1];
        const b = pts[mid + 1];
        if (a && b) {
          c.fillStyle = equation.color;
          c.setLineDash([]);
          drawArrowHead(c, b.sx, b.sy, b.sx - a.sx, b.sy - a.sy, 7);
        }
      }
      c.restore();
    }
  }

  // 4. Key Points & Curve-Curve Intersections
  if (settings.showKeyPoints) {
    for (const kp of keyPoints) {
      const sx = tx(kp.x);
      const sy = ty(kp.y);
      if (sx < -10 || sx > width + 10 || sy < -10 || sy > height + 10) continue;

      c.save();
      if (kp.type === "intersection") {
        c.fillStyle = theme === "light" ? "#475569" : "#e2e8f0";
        c.strokeStyle = palette.pointStroke;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(sx, sy, 4.2, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      } else if (kp.type === "point") {
        c.fillStyle = kp.color;
        c.globalAlpha = 0.25;
        c.beginPath();
        c.arc(sx, sy, 9, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
        c.beginPath();
        c.arc(sx, sy, 4.8, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = palette.pointStroke;
        c.lineWidth = 1.6;
        c.stroke();

        // Point label
        c.font = "600 10.5px var(--font-jetbrains), monospace";
        c.textAlign = "left";
        c.lineWidth = 3;
        c.strokeStyle = palette.labelHalo;
        c.strokeText(kp.label, sx + 9, sy - 6);
        c.fillStyle = kp.color;
        c.fillText(kp.label, sx + 9, sy - 6);
      } else {
        c.fillStyle = kp.color;
        c.globalAlpha = 0.25;
        c.beginPath();
        c.arc(sx, sy, 5.5, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
        c.beginPath();
        c.arc(sx, sy, 3.2, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = palette.pointStroke;
        c.lineWidth = 1.2;
        c.stroke();
      }
      c.restore();
    }
  }

  // 5. Optional Legend Overlay (mainly for high-res PNG exports)
  if (includeLegend) {
    const visibleExprs = items.filter(
      ({ equation, compiled }) =>
        equation.visible &&
        !compiled.error &&
        equation.itemKind === "expression" &&
        equation.text.trim() &&
        compiled.type !== "slider",
    );
    if (visibleExprs.length > 0) {
      const boxW = Math.min(280, width * 0.36);
      const shown = visibleExprs.slice(0, 8);
      const boxH = 16 + shown.length * 20;
      const bx = width - boxW - 14;
      const by = 14;
      c.save();
      c.fillStyle = palette.tooltipBg;
      c.strokeStyle = palette.majorGrid;
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(bx, by, boxW, boxH, 10);
      c.fill();
      c.stroke();

      c.font = "500 11px var(--font-jetbrains), monospace";
      c.textBaseline = "middle";
      shown.forEach(({ equation }, idx) => {
        const ry = by + 18 + idx * 20;
        c.fillStyle = equation.color;
        c.beginPath();
        c.roundRect(bx + 12, ry - 2, 14, 4, 2);
        c.fill();
        c.fillStyle = palette.tooltipText;
        const maxChars = Math.floor((boxW - 42) / 6.7);
        const txt =
          equation.text.length > maxChars
            ? `${equation.text.slice(0, maxChars - 1)}…`
            : equation.text;
        c.fillText(txt, bx + 34, ry);
      });
      c.restore();
    }
  }
}

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Build a clean, self-contained Vector SVG string matching the active workspace. */
export function buildGraphSvgString(
  width: number,
  height: number,
  params: RenderGraphParams,
): string {
  const { runtime, viewBox, settings, theme, keyPoints, includeLegend = true } = params;
  const palette = getCanvasPalette(theme);
  const rangeX = viewBox.xMax - viewBox.xMin;
  const rangeY = viewBox.yMax - viewBox.yMin;
  const tx = (x: number) => ((x - viewBox.xMin) / rangeX) * width;
  const ty = (y: number) => height - ((y - viewBox.yMin) / rangeY) * height;
  const fmt = (n: number) => n.toFixed(2);

  const lines: string[] = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
  );
  if (!params.transparentBg) {
    lines.push(`<rect width="${width}" height="${height}" fill="${palette.bg}"/>`);
  }

  // Grid lines
  if (settings.gridMode === "cartesian") {
    const { major: stepX, minor: minorX } = settings.piXAxis
      ? getNicePiStep(rangeX)
      : getNiceStep(rangeX);
    const { major: stepY, minor: minorY } = getNiceStep(rangeY);

    if (settings.showMinorGrid) {
      const mPaths: string[] = [];
      for (let x = Math.floor(viewBox.xMin / minorX) * minorX; x <= viewBox.xMax; x += minorX) {
        mPaths.push(`M ${fmt(tx(x))} 0 V ${height}`);
      }
      for (let y = Math.floor(viewBox.yMin / minorY) * minorY; y <= viewBox.yMax; y += minorY) {
        mPaths.push(`M 0 ${fmt(ty(y))} H ${width}`);
      }
      lines.push(`<path d="${mPaths.join(" ")}" stroke="${palette.minorGrid}" stroke-width="0.75" fill="none"/>`);
    }

    const MPaths: string[] = [];
    for (let x = Math.floor(viewBox.xMin / stepX) * stepX; x <= viewBox.xMax; x += stepX) {
      if (Math.abs(x) < stepX * 0.001) continue;
      MPaths.push(`M ${fmt(tx(x))} 0 V ${height}`);
    }
    for (let y = Math.floor(viewBox.yMin / stepY) * stepY; y <= viewBox.yMax; y += stepY) {
      if (Math.abs(y) < stepY * 0.001) continue;
      MPaths.push(`M 0 ${fmt(ty(y))} H ${width}`);
    }
    lines.push(`<path d="${MPaths.join(" ")}" stroke="${palette.majorGrid}" stroke-width="1" fill="none"/>`);
  }

  // Axes
  const x0 = tx(0);
  const y0 = ty(0);
  if (y0 >= 0 && y0 <= height) {
    lines.push(`<line x1="0" y1="${fmt(y0)}" x2="${width}" y2="${fmt(y0)}" stroke="${palette.axis}" stroke-width="1.6"/>`);
  }
  if (x0 >= 0 && x0 <= width) {
    lines.push(`<line x1="${fmt(x0)}" y1="0" x2="${fmt(x0)}" y2="${height}" stroke="${palette.axis}" stroke-width="1.6"/>`);
  }

  // Curves
  const { items, ctx, regressions } = runtime;
  for (const { equation, compiled } of items) {
    if (!equation.visible || compiled.error || compiled.missingParams.length > 0) continue;
    const dashAttr =
      compiled.isStrict
        ? ` stroke-dasharray="7 5"`
        : equation.lineStyle === "dashed"
          ? ` stroke-dasharray="8 6"`
          : equation.lineStyle === "dotted"
            ? ` stroke-dasharray="2.2 5"`
            : "";

    if (compiled.type === "vertical" && compiled.ast) {
      const xv = evaluateScalar(compiled.ast, ctx);
      if (Number.isFinite(xv)) {
        lines.push(
          `<line x1="${fmt(tx(xv))}" y1="0" x2="${fmt(tx(xv))}" y2="${height}" stroke="${equation.color}" stroke-width="${equation.lineWidth}"${dashAttr}/>`,
        );
      }
      continue;
    }

    if (
      (compiled.type === "explicit" ||
        compiled.type === "function" ||
        compiled.type === "horizontal" ||
        compiled.type === "inequality") &&
      compiled.ast
    ) {
      const ast = compiled.ast;
      const dom = compiled.domainConditions;
      const fn = (x: number) => evalExplicitAt(ast, ctx, x, dom);
      const pts: string[] = [];
      let cont = false;
      let prevY = NaN;
      const steps = Math.max(400, width);
      for (let i = 0; i <= steps; i += 1) {
        const x = viewBox.xMin + (i / steps) * rangeX;
        const y = fn(x);
        if (!Number.isFinite(y) || (Number.isFinite(prevY) && Math.abs(y - prevY) > rangeY * 0.45)) {
          cont = false;
          prevY = y;
          continue;
        }
        const sy = ty(y);
        if (sy >= -height && sy <= height * 2) {
          pts.push(`${cont ? "L" : "M"} ${fmt(tx(x))} ${fmt(sy)}`);
          cont = true;
        } else {
          cont = false;
        }
        prevY = y;
      }
      if (pts.length > 0) {
        lines.push(
          `<path d="${pts.join(" ")}" fill="none" stroke="${equation.color}" stroke-width="${equation.lineWidth}" stroke-linecap="round" stroke-linejoin="round"${dashAttr}/>`,
        );
      }
      continue;
    }

    if (compiled.type === "polar" && compiled.ast) {
      const dom = equation.domain ?? DEFAULT_POLAR_DOMAIN;
      const thMin = parseBoundValue(dom.minText, ctx, dom.min);
      const thMax = parseBoundValue(dom.maxText, ctx, dom.max);
      const degFactor = settings.angleMode === "deg" ? Math.PI / 180 : 1;
      const pts: string[] = [];
      let cont = false;
      for (let i = 0; i <= 720; i += 1) {
        const theta = thMin + (i / 720) * (thMax - thMin);
        const r = evalAst(compiled.ast, { ...ctx, theta });
        if (!Number.isFinite(r)) {
          cont = false;
          continue;
        }
        const a = theta * degFactor;
        const sx = tx(r * Math.cos(a));
        const sy = ty(r * Math.sin(a));
        pts.push(`${cont ? "L" : "M"} ${fmt(sx)} ${fmt(sy)}`);
        cont = true;
      }
      if (pts.length > 0) {
        lines.push(`<path d="${pts.join(" ")}" fill="none" stroke="${equation.color}" stroke-width="${equation.lineWidth}"${dashAttr}/>`);
      }
      continue;
    }

    if (compiled.type === "parametric" && compiled.astX && compiled.astY) {
      const dom = equation.domain ?? DEFAULT_PARAMETRIC_DOMAIN;
      const tMin = parseBoundValue(dom.minText, ctx, dom.min);
      const tMax = parseBoundValue(dom.maxText, ctx, dom.max);
      const pts: string[] = [];
      let cont = false;
      for (let i = 0; i <= 720; i += 1) {
        const tVal = tMin + (i / 720) * (tMax - tMin);
        const x = evalAst(compiled.astX, { ...ctx, t: tVal });
        const y = evalAst(compiled.astY, { ...ctx, t: tVal });
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          cont = false;
          continue;
        }
        pts.push(`${cont ? "L" : "M"} ${fmt(tx(x))} ${fmt(ty(y))}`);
        cont = true;
      }
      if (pts.length > 0) {
        lines.push(`<path d="${pts.join(" ")}" fill="none" stroke="${equation.color}" stroke-width="${equation.lineWidth}"${dashAttr}/>`);
      }
      continue;
    }

    if ((compiled.type === "implicit" || compiled.type === "implicit-inequality") && compiled.ast) {
      const res = 130;
      const stepX = rangeX / res;
      const stepY = rangeY / res;
      const v: number[][] = Array.from({ length: res + 1 }, (_, i) =>
        Array.from({ length: res + 1 }, (__, j) => {
          try {
            return evalAst(compiled.ast!, {
              ...ctx,
              x: viewBox.xMin + i * stepX,
              y: viewBox.yMin + j * stepY,
            });
          } catch {
            return NaN;
          }
        }),
      );
      const safeInterp = (a: number, b: number) => {
        const diff = a - b;
        return Math.abs(diff) < 1e-12 ? 0.5 : Math.max(0, Math.min(1, a / diff));
      };
      const segs: string[] = [];
      for (let i = 0; i < res; i += 1) {
        for (let j = 0; j < res; j += 1) {
          const c0 = v[i][j];
          const c1 = v[i + 1][j];
          const c2 = v[i + 1][j + 1];
          const c3 = v[i][j + 1];
          if (!Number.isFinite(c0) || !Number.isFinite(c1) || !Number.isFinite(c2) || !Number.isFinite(c3)) continue;
          let idx = 0;
          if (c0 > 0) idx |= 1;
          if (c1 > 0) idx |= 2;
          if (c2 > 0) idx |= 4;
          if (c3 > 0) idx |= 8;
          if (idx === 0 || idx === 15) continue;
          const x0c = viewBox.xMin + i * stepX;
          const y0c = viewBox.yMin + j * stepY;
          const p0 = { x: tx(x0c + stepX * safeInterp(c0, c1)), y: ty(y0c) };
          const p1 = { x: tx(x0c + stepX), y: ty(y0c + stepY * safeInterp(c1, c2)) };
          const p2 = { x: tx(x0c + stepX * (1 - safeInterp(c2, c3))), y: ty(y0c + stepY) };
          const p3 = { x: tx(x0c), y: ty(y0c + stepY * safeInterp(c0, c3)) };
          const addS = (a: { x: number; y: number }, b: { x: number; y: number }) =>
            segs.push(`M ${fmt(a.x)} ${fmt(a.y)} L ${fmt(b.x)} ${fmt(b.y)}`);
          switch (idx) {
            case 1: case 14: addS(p3, p0); break;
            case 2: case 13: addS(p0, p1); break;
            case 3: case 12: addS(p3, p1); break;
            case 4: case 11: addS(p1, p2); break;
            case 5: addS(p3, p0); addS(p1, p2); break;
            case 6: case 9: addS(p0, p2); break;
            case 7: case 8: addS(p3, p2); break;
            case 10: addS(p0, p1); addS(p3, p2); break;
          }
        }
      }
      if (segs.length > 0) {
        lines.push(`<path d="${segs.join(" ")}" fill="none" stroke="${equation.color}" stroke-width="${equation.lineWidth}" stroke-linecap="round"${dashAttr}/>`);
      }
    }

    if (equation.itemKind === "table" && equation.tableRows) {
      const pts = parseTablePoints(equation.tableRows);
      const reg = regressions.get(equation.id);
      if (reg) {
        const regPts: string[] = [];
        let cont = false;
        for (let i = 0; i <= 320; i += 1) {
          const x = viewBox.xMin + (i / 320) * rangeX;
          const y = reg.fn(x);
          if (!Number.isFinite(y)) {
            cont = false;
            continue;
          }
          regPts.push(`${cont ? "L" : "M"} ${fmt(tx(x))} ${fmt(ty(y))}`);
          cont = true;
        }
        if (regPts.length > 0) {
          lines.push(`<path d="${regPts.join(" ")}" fill="none" stroke="${equation.color}" stroke-width="${equation.lineWidth}" stroke-dasharray="7 4"/>`);
        }
      }
      for (const p of pts) {
        lines.push(`<circle cx="${fmt(tx(p.x))}" cy="${fmt(ty(p.y))}" r="4" fill="${equation.color}" stroke="${palette.pointStroke}" stroke-width="1.4"/>`);
      }
    }
  }

  // Key points
  if (settings.showKeyPoints) {
    for (const kp of keyPoints) {
      const sx = tx(kp.x);
      const sy = ty(kp.y);
      if (sx < 0 || sx > width || sy < 0 || sy > height) continue;
      lines.push(
        `<circle cx="${fmt(sx)}" cy="${fmt(sy)}" r="3.4" fill="${kp.color}" stroke="${palette.pointStroke}" stroke-width="1.2"/>`,
      );
    }
  }

  // Optional legend
  if (includeLegend) {
    const visibleExprs = items.filter(
      ({ equation, compiled }) =>
        equation.visible && !compiled.error && equation.itemKind === "expression" && equation.text.trim() && compiled.type !== "slider",
    );
    if (visibleExprs.length > 0) {
      const shown = visibleExprs.slice(0, 8);
      const boxW = 240;
      const boxH = 14 + shown.length * 20;
      const bx = width - boxW - 14;
      const by = 14;
      lines.push(`<rect x="${bx}" y="${by}" width="${boxW}" height="${boxH}" rx="10" fill="${palette.tooltipBg}" stroke="${palette.majorGrid}"/>`);
      shown.forEach(({ equation }, idx) => {
        const ry = by + 18 + idx * 20;
        lines.push(`<rect x="${bx + 12}" y="${ry - 2}" width="14" height="4" rx="2" fill="${equation.color}"/>`);
        lines.push(`<text x="${bx + 34}" y="${ry + 3}" font-family="monospace" font-size="11" fill="${palette.tooltipText}">${escXml(equation.text.slice(0, 28))}</text>`);
      });
    }
  }

  lines.push("</svg>");
  return lines.join("\n");
}

export function exportGraphPng(
  width: number,
  height: number,
  scale: 1 | 2 | 4,
  params: RenderGraphParams,
  filename = "graphing-studio.png",
): void {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);
  renderGraphToCanvas(ctx, width, height, { ...params, isInteracting: false });

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportGraphSvg(
  width: number,
  height: number,
  params: RenderGraphParams,
  filename = "graphing-studio.svg",
): void {
  const svgStr = buildGraphSvgString(width, height, params);
  const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
