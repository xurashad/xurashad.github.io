"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  evalExplicitAt,
  numericalDerivative,
  numericalSecondDerivative,
  parseTablePoints,
  type WorkspaceRuntime,
} from "./lib/analysis";
import { getCanvasPalette, renderGraphToCanvas } from "./lib/exportGraph";
import { compileScalarExpression, evalAst } from "./lib/mathEngine";
import {
  DEFAULT_PARAMETRIC_DOMAIN,
  DEFAULT_POLAR_DOMAIN,
  formatCoordinate,
  type GraphSettings,
  type KeyPoint,
  type ResolvedCanvasTheme,
  type ToolMode,
  type ViewBox,
} from "./lib/types";

interface SnapTarget {
  x: number;
  y: number;
  sx: number;
  sy: number;
  color: string;
  eqId: number;
  label: string;
  slope?: number;
  curvature?: number;
}

interface Props {
  runtime: WorkspaceRuntime;
  viewBox: ViewBox;
  settings: GraphSettings;
  resolvedTheme: ResolvedCanvasTheme;
  keyPoints: KeyPoint[];
  pinnedPointIds: string[];
  onTogglePinPoint: (kp: KeyPoint) => void;
  tool: ToolMode;
  activeEqId: number | null;
  width: number;
  height: number;
  isMobile?: boolean;
  onViewBoxChange: (next: ViewBox) => void;
  onCursorWorldChange: (pt: { x: number; y: number } | null) => void;
}

export function GraphCanvas({
  runtime,
  viewBox,
  settings,
  resolvedTheme,
  keyPoints,
  pinnedPointIds,
  onTogglePinPoint,
  tool,
  activeEqId,
  width,
  height,
  isMobile = false,
  onViewBoxChange,
  onCursorWorldChange,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewBoxRef = useRef(viewBox);
  useEffect(() => {
    viewBoxRef.current = viewBox;
  }, [viewBox]);

  const isPanningRef = useRef(false);
  const didDragRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0 });
  const pinchRef = useRef<{ dist: number; cx: number; cy: number } | null>(null);
  const touchStartCoordRef = useRef<{ x: number; y: number } | null>(null);
  const didTouchDragRef = useRef(false);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const touchBoxZoomRef = useRef(false);
  const touchTangentRef = useRef(false);
  const interactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isInteracting, setIsInteracting] = useState(false);
  const [snapTarget, setSnapTarget] = useState<SnapTarget | null>(null);
  const [hoverKeyPoint, setHoverKeyPoint] = useState<KeyPoint | null>(null);
  const [boxZoomRect, setBoxZoomRect] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  const rangeX = viewBox.xMax - viewBox.xMin;
  const rangeY = viewBox.yMax - viewBox.yMin;

  const tx = useCallback(
    (x: number) => ((x - viewBox.xMin) / rangeX) * width,
    [viewBox.xMin, rangeX, width],
  );
  const ty = useCallback(
    (y: number) => height - ((y - viewBox.yMin) / rangeY) * height,
    [viewBox.yMin, rangeY, height],
  );

  const markInteracting = useCallback(() => {
    setIsInteracting(true);
    if (interactionTimerRef.current) clearTimeout(interactionTimerRef.current);
    interactionTimerRef.current = setTimeout(() => {
      setIsInteracting(false);
    }, 150);
  }, []);

  useEffect(() => {
    return () => {
      if (interactionTimerRef.current) clearTimeout(interactionTimerRef.current);
    };
  }, []);

  const zoomAt = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const canvas = canvasRef.current;
      const v = viewBoxRef.current;
      let wx = (v.xMin + v.xMax) / 2;
      let wy = (v.yMin + v.yMax) / 2;
      if (canvas && clientX !== undefined && clientY !== undefined) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          wx = v.xMin + ((clientX - rect.left) / rect.width) * (v.xMax - v.xMin);
          wy = v.yMin + (1 - (clientY - rect.top) / rect.height) * (v.yMax - v.yMin);
        }
      }
      const nextXRange = (v.xMax - v.xMin) * factor;
      const nextYRange = (v.yMax - v.yMin) * factor;
      if (nextXRange < 1e-8 || nextXRange > 1e8 || nextYRange < 1e-8 || nextYRange > 1e8) {
        return;
      }
      markInteracting();
      onViewBoxChange({
        xMin: wx - (wx - v.xMin) * factor,
        xMax: wx + (v.xMax - wx) * factor,
        yMin: wy - (wy - v.yMin) * factor,
        yMax: wy + (v.yMax - wy) * factor,
      });
    },
    [markInteracting, onViewBoxChange],
  );

  // Native non-passive wheel listener for smooth pointer-centered zoom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const clampedDelta = Math.max(-120, Math.min(120, e.deltaY));
      const factor = Math.pow(1.0018, clampedDelta);
      zoomAt(factor, e.clientX, e.clientY);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // Draw HiDPI canvas frame whenever state updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;

    const c = canvas.getContext("2d");
    if (!c) return;

    if (!scratchCanvasRef.current && typeof document !== "undefined") {
      scratchCanvasRef.current = document.createElement("canvas");
    }

    c.save();
    c.scale(dpr, dpr);

    renderGraphToCanvas(c, width, height, {
      runtime,
      viewBox,
      settings,
      theme: resolvedTheme,
      keyPoints,
      activeEqId,
      isInteracting,
      scratchCanvas: scratchCanvasRef.current,
    });

    const palette = getCanvasPalette(resolvedTheme);

    // Draw Live Tangent Line + Snap Probe
    if (snapTarget) {
      c.save();
      c.strokeStyle = palette.crosshair;
      c.lineWidth = 1;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(snapTarget.sx, 0);
      c.lineTo(snapTarget.sx, height);
      c.moveTo(0, snapTarget.sy);
      c.lineTo(width, snapTarget.sy);
      c.stroke();
      c.setLineDash([]);

      // Tangent Line if slope exists & tangent display active
      if (
        (tool === "tangent" || settings.showTangentOnTrace) &&
        snapTarget.slope !== undefined &&
        Number.isFinite(snapTarget.slope)
      ) {
        const m = snapTarget.slope;
        const x1 = viewBox.xMin;
        const x2 = viewBox.xMax;
        const y1 = snapTarget.y + m * (x1 - snapTarget.x);
        const y2 = snapTarget.y + m * (x2 - snapTarget.x);
        c.strokeStyle = snapTarget.color;
        c.globalAlpha = 0.88;
        c.lineWidth = 1.8;
        c.setLineDash([6, 4]);
        c.beginPath();
        c.moveTo(tx(x1), ty(y1));
        c.lineTo(tx(x2), ty(y2));
        c.stroke();
        c.setLineDash([]);
        c.globalAlpha = 1;
      }

      // Snap Dot
      c.fillStyle = snapTarget.color;
      c.beginPath();
      c.arc(snapTarget.sx, snapTarget.sy, 6.2, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#ffffff";
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }

    c.restore();
  }, [
    runtime,
    viewBox,
    settings,
    resolvedTheme,
    keyPoints,
    activeEqId,
    isInteracting,
    width,
    height,
    snapTarget,
    tool,
    tx,
    ty,
  ]);

  // Smart Multi-Curve Snap Search + Key Point Hit-Test
  const updateHoverProbe = useCallback(
    (clientX: number, clientY: number, isTouch = false) => {
      const canvas = canvasRef.current;
      if (!canvas || width <= 0 || height <= 0) return;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const wx = viewBox.xMin + (sx / width) * rangeX;
      const wy = viewBox.yMin + (1 - sy / height) * rangeY;
      onCursorWorldChange({ x: wx, y: wy });

      // 1. Key point hit-test
      if (settings.showKeyPoints) {
        let bestKp: KeyPoint | null = null;
        let bestDist = isTouch ? 22 : 13;
        for (const kp of keyPoints) {
          const d = Math.hypot(tx(kp.x) - sx, ty(kp.y) - sy);
          if (d < bestDist) {
            bestDist = d;
            bestKp = kp;
          }
        }
        setHoverKeyPoint(bestKp);
        if (bestKp) {
          setSnapTarget(null);
          return;
        }
      } else {
        setHoverKeyPoint(null);
      }

      // 2. Snap to closest visible curve
      let bestSnap: SnapTarget | null = null;
      let bestPxDist = isTouch ? 30 : 26;
      const { items, ctx } = runtime;

      for (const { equation, compiled } of items) {
        if (!equation.visible || compiled.error || compiled.missingParams.length > 0) continue;

        const priorityBias = equation.id === activeEqId ? -3 : 0;

        // Explicit / Function / Inequality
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
          const cy = fn(wx);
          if (Number.isFinite(cy)) {
            const csy = ty(cy);
            const dist = Math.abs(csy - sy) + priorityBias;
            if (dist < bestPxDist && csy >= -4 && csy <= height + 4) {
              bestPxDist = dist;
              const slope =
                tool === "tangent" || settings.showTangentOnTrace
                  ? numericalDerivative(fn, wx)
                  : undefined;
              const curvature =
                tool === "tangent" || settings.showTangentOnTrace
                  ? numericalSecondDerivative(fn, wx)
                  : undefined;
              bestSnap = {
                x: wx,
                y: cy,
                sx,
                sy: csy,
                color: equation.color,
                eqId: equation.id,
                label: `(${formatCoordinate(wx)}, ${formatCoordinate(cy)})`,
                slope,
                curvature,
              };
            }
          }
          continue;
        }

        // Inverse Explicit x = f(y)
        if ((compiled.type === "explicit-y" || compiled.type === "inequality-y") && compiled.ast) {
          const cx = evalAst(compiled.ast, { ...ctx, y: wy });
          if (Number.isFinite(cx)) {
            const csx = tx(cx);
            const dist = Math.abs(csx - sx) + priorityBias;
            if (dist < bestPxDist && csx >= -4 && csx <= width + 4) {
              bestPxDist = dist;
              bestSnap = {
                x: cx,
                y: wy,
                sx: csx,
                sy,
                color: equation.color,
                eqId: equation.id,
                label: `(${formatCoordinate(cx)}, ${formatCoordinate(wy)})`,
              };
            }
          }
          continue;
        }

        // Polar r = f(theta)
        if (compiled.type === "polar" && compiled.ast) {
          const dom = equation.domain ?? DEFAULT_POLAR_DOMAIN;
          const fnNames = new Set(Object.keys(ctx.functions));
          const sliderNames = new Set(Object.keys(ctx.sliders));
          const minAst = compileScalarExpression(dom.minText, fnNames, sliderNames).ast;
          const maxAst = compileScalarExpression(dom.maxText, fnNames, sliderNames).ast;
          const thMin = minAst ? evalAst(minAst, ctx) : dom.min;
          const thMax = maxAst ? evalAst(maxAst, ctx) : dom.max;
          const degFactor = settings.angleMode === "deg" ? Math.PI / 180 : 1;

          for (let i = 0; i <= 180; i += 1) {
            const theta = thMin + (i / 180) * (thMax - thMin);
            const r = evalAst(compiled.ast, { ...ctx, theta });
            if (!Number.isFinite(r)) continue;
            const a = theta * degFactor;
            const px = r * Math.cos(a);
            const py = r * Math.sin(a);
            const psx = tx(px);
            const psy = ty(py);
            const dist = Math.hypot(psx - sx, psy - sy) + priorityBias;
            if (dist < bestPxDist) {
              bestPxDist = dist;
              bestSnap = {
                x: px,
                y: py,
                sx: psx,
                sy: psy,
                color: equation.color,
                eqId: equation.id,
                label: `(${formatCoordinate(px)}, ${formatCoordinate(py)})`,
              };
            }
          }
          continue;
        }

        // Parametric (x(t), y(t))
        if (compiled.type === "parametric" && compiled.astX && compiled.astY) {
          const dom = equation.domain ?? DEFAULT_PARAMETRIC_DOMAIN;
          const fnNames = new Set(Object.keys(ctx.functions));
          const sliderNames = new Set(Object.keys(ctx.sliders));
          const minAst = compileScalarExpression(dom.minText, fnNames, sliderNames).ast;
          const maxAst = compileScalarExpression(dom.maxText, fnNames, sliderNames).ast;
          const tMin = minAst ? evalAst(minAst, ctx) : dom.min;
          const tMax = maxAst ? evalAst(maxAst, ctx) : dom.max;

          for (let i = 0; i <= 180; i += 1) {
            const tVal = tMin + (i / 180) * (tMax - tMin);
            const px = evalAst(compiled.astX, { ...ctx, t: tVal });
            const py = evalAst(compiled.astY, { ...ctx, t: tVal });
            if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
            const psx = tx(px);
            const psy = ty(py);
            const dist = Math.hypot(psx - sx, psy - sy) + priorityBias;
            if (dist < bestPxDist) {
              bestPxDist = dist;
              bestSnap = {
                x: px,
                y: py,
                sx: psx,
                sy: psy,
                color: equation.color,
                eqId: equation.id,
                label: `t=${formatCoordinate(tVal, 2)} → (${formatCoordinate(px)}, ${formatCoordinate(py)})`,
              };
            }
          }
          continue;
        }

        // Table points
        if (equation.itemKind === "table" && equation.tableRows) {
          for (const p of parseTablePoints(equation.tableRows)) {
            const psx = tx(p.x);
            const psy = ty(p.y);
            const dist = Math.hypot(psx - sx, psy - sy) + priorityBias;
            if (dist < bestPxDist) {
              bestPxDist = dist;
              bestSnap = {
                x: p.x,
                y: p.y,
                sx: psx,
                sy: psy,
                color: equation.color,
                eqId: equation.id,
                label: `(${formatCoordinate(p.x)}, ${formatCoordinate(p.y)})`,
              };
            }
          }
        }
      }

      setSnapTarget(bestSnap);
    },
    [
      width,
      height,
      viewBox.xMin,
      viewBox.yMin,
      rangeX,
      rangeY,
      onCursorWorldChange,
      settings.showKeyPoints,
      settings.showTangentOnTrace,
      settings.angleMode,
      keyPoints,
      tx,
      ty,
      runtime,
      activeEqId,
      tool,
    ],
  );

  // Mouse handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    didDragRef.current = false;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (tool === "box-zoom" || e.shiftKey) {
      setBoxZoomRect({ x1: sx, y1: sy, x2: sx, y2: sy });
      return;
    }

    isPanningRef.current = true;
    panStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    if (boxZoomRect) {
      const sx = Math.max(0, Math.min(width, e.clientX - rect.left));
      const sy = Math.max(0, Math.min(height, e.clientY - rect.top));
      setBoxZoomRect((prev) => (prev ? { ...prev, x2: sx, y2: sy } : null));
      didDragRef.current = true;
      return;
    }

    if (isPanningRef.current && width > 0 && height > 0) {
      const dxPx = e.clientX - panStartRef.current.x;
      const dyPx = e.clientY - panStartRef.current.y;
      if (Math.hypot(dxPx, dyPx) > 2) didDragRef.current = true;
      panStartRef.current = { x: e.clientX, y: e.clientY };
      const v = viewBoxRef.current;
      const dx = (dxPx / width) * (v.xMax - v.xMin);
      const dy = (dyPx / height) * (v.yMax - v.yMin);
      markInteracting();
      onViewBoxChange({
        xMin: v.xMin - dx,
        xMax: v.xMax - dx,
        yMin: v.yMin + dy,
        yMax: v.yMax + dy,
      });
      return;
    }

    updateHoverProbe(e.clientX, e.clientY);
  };

  const applyBoxZoomRect = useCallback(
    (rectBox: { x1: number; y1: number; x2: number; y2: number }) => {
      const left = Math.min(rectBox.x1, rectBox.x2);
      const right = Math.max(rectBox.x1, rectBox.x2);
      const top = Math.min(rectBox.y1, rectBox.y2);
      const bottom = Math.max(rectBox.y1, rectBox.y2);

      if (right - left > 12 && bottom - top > 12 && width > 0 && height > 0) {
        const v = viewBoxRef.current;
        const rx = v.xMax - v.xMin;
        const ry = v.yMax - v.yMin;
        let nxMin = v.xMin + (left / width) * rx;
        let nxMax = v.xMin + (right / width) * rx;
        let nyMax = v.yMax - (top / height) * ry;
        let nyMin = v.yMax - (bottom / height) * ry;

        if (settings.squareAspect) {
          const targetRatio = width / height;
          const cx = (nxMin + nxMax) / 2;
          const cy = (nyMin + nyMax) / 2;
          const boxW = nxMax - nxMin;
          const boxH = nyMax - nyMin;
          if (boxW / boxH > targetRatio) {
            const adjH = boxW / targetRatio;
            nyMin = cy - adjH / 2;
            nyMax = cy + adjH / 2;
          } else {
            const adjW = boxH * targetRatio;
            nxMin = cx - adjW / 2;
            nxMax = cx + adjW / 2;
          }
        }
        onViewBoxChange({ xMin: nxMin, xMax: nxMax, yMin: nyMin, yMax: nyMax });
      }
    },
    [width, height, settings.squareAspect, onViewBoxChange],
  );

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (boxZoomRect) {
      applyBoxZoomRect(boxZoomRect);
      setBoxZoomRect(null);
      return;
    }

    isPanningRef.current = false;

    if (!didDragRef.current && settings.showKeyPoints) {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        for (const kp of keyPoints) {
          if (Math.hypot(tx(kp.x) - sx, ty(kp.y) - sy) < 13) {
            onTogglePinPoint(kp);
            break;
          }
        }
      }
    }
  };

  const handleMouseLeave = () => {
    isPanningRef.current = false;
    setBoxZoomRect(null);
    setSnapTarget(null);
    setHoverKeyPoint(null);
    onCursorWorldChange(null);
  };

  // Touch handlers (1-finger pan/tap/box-zoom/tangent-scrub, 2-finger simultaneous pinch + pan)
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (e.touches.length === 1) {
      const t = e.touches[0];
      didTouchDragRef.current = false;
      touchStartCoordRef.current = { x: t.clientX, y: t.clientY };
      pinchRef.current = null;
      touchBoxZoomRef.current = false;
      touchTangentRef.current = false;

      if (tool === "box-zoom" && rect) {
        touchBoxZoomRef.current = true;
        const sx = Math.max(0, Math.min(width, t.clientX - rect.left));
        const sy = Math.max(0, Math.min(height, t.clientY - rect.top));
        setBoxZoomRect({ x1: sx, y1: sy, x2: sx, y2: sy });
        return;
      }

      if (tool === "tangent") {
        touchTangentRef.current = true;
        updateHoverProbe(t.clientX, t.clientY, true);
        return;
      }

      isPanningRef.current = true;
      panStartRef.current = { x: t.clientX, y: t.clientY };
    } else if (e.touches.length === 2) {
      isPanningRef.current = false;
      touchBoxZoomRef.current = false;
      touchTangentRef.current = false;
      setBoxZoomRect(null);
      didTouchDragRef.current = true;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = {
        dist: Math.hypot(dx, dy),
        cx: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        cy: (e.touches[0].clientY + e.touches[1].clientY) / 2,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      if (touchStartCoordRef.current) {
        if (
          Math.hypot(
            t.clientX - touchStartCoordRef.current.x,
            t.clientY - touchStartCoordRef.current.y,
          ) > 8
        ) {
          didTouchDragRef.current = true;
        }
      }

      if (touchBoxZoomRef.current) {
        const rect = canvasRef.current?.getBoundingClientRect();
        if (rect) {
          const sx = Math.max(0, Math.min(width, t.clientX - rect.left));
          const sy = Math.max(0, Math.min(height, t.clientY - rect.top));
          setBoxZoomRect((prev) => (prev ? { ...prev, x2: sx, y2: sy } : null));
        }
        return;
      }

      if (touchTangentRef.current) {
        updateHoverProbe(t.clientX, t.clientY, true);
        return;
      }

      if (isPanningRef.current && width > 0 && height > 0) {
        const dxPx = t.clientX - panStartRef.current.x;
        const dyPx = t.clientY - panStartRef.current.y;
        panStartRef.current = { x: t.clientX, y: t.clientY };
        const v = viewBoxRef.current;
        const dx = (dxPx / width) * (v.xMax - v.xMin);
        const dy = (dyPx / height) * (v.yMax - v.yMin);
        markInteracting();
        onViewBoxChange({
          xMin: v.xMin - dx,
          xMax: v.xMax - dx,
          yMin: v.yMin + dy,
          yMax: v.yMax + dy,
        });
      }
    } else if (e.touches.length === 2 && pinchRef.current && width > 0 && height > 0) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const newDist = Math.hypot(dx, dy);
      const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const canvas = canvasRef.current;
      if (newDist > 10 && canvas) {
        const rect = canvas.getBoundingClientRect();
        const factor = pinchRef.current.dist / newDist;
        const shiftPxX = mx - pinchRef.current.cx;
        const shiftPxY = my - pinchRef.current.cy;
        pinchRef.current = { dist: newDist, cx: mx, cy: my };

        const v = viewBoxRef.current;
        const rx = v.xMax - v.xMin;
        const ry = v.yMax - v.yMin;
        const shiftWX = (shiftPxX / rect.width) * rx;
        const shiftWY = (shiftPxY / rect.height) * ry;
        const panned = {
          xMin: v.xMin - shiftWX,
          xMax: v.xMax - shiftWX,
          yMin: v.yMin + shiftWY,
          yMax: v.yMax + shiftWY,
        };
        const wx = panned.xMin + ((mx - rect.left) / rect.width) * rx;
        const wy = panned.yMin + (1 - (my - rect.top) / rect.height) * ry;
        const nextXR = rx * factor;
        const nextYR = ry * factor;
        if (nextXR >= 1e-8 && nextXR <= 1e8 && nextYR >= 1e-8 && nextYR <= 1e8) {
          markInteracting();
          onViewBoxChange({
            xMin: wx - (wx - panned.xMin) * factor,
            xMax: wx + (panned.xMax - wx) * factor,
            yMin: wy - (wy - panned.yMin) * factor,
            yMax: wy + (panned.yMax - wy) * factor,
          });
        }
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (touchBoxZoomRef.current && boxZoomRect) {
      applyBoxZoomRect(boxZoomRect);
      setBoxZoomRect(null);
      touchBoxZoomRef.current = false;
      return;
    }

    if (
      e.touches.length === 0 &&
      !didTouchDragRef.current &&
      touchStartCoordRef.current &&
      tool === "pan"
    ) {
      const { x: cx, y: cy } = touchStartCoordRef.current;
      const now = Date.now();
      const prevTap = lastTapRef.current;

      if (
        prevTap &&
        now - prevTap.time < 280 &&
        Math.hypot(cx - prevTap.x, cy - prevTap.y) < 28
      ) {
        lastTapRef.current = null;
        zoomAt(0.6, cx, cy);
      } else {
        lastTapRef.current = { time: now, x: cx, y: cy };
        const rect = canvasRef.current?.getBoundingClientRect();
        let pinnedHit = false;
        if (rect && settings.showKeyPoints) {
          const sx = cx - rect.left;
          const sy = cy - rect.top;
          for (const kp of keyPoints) {
            if (Math.hypot(tx(kp.x) - sx, ty(kp.y) - sy) < 22) {
              onTogglePinPoint(kp);
              pinnedHit = true;
              break;
            }
          }
        }
        if (!pinnedHit) {
          updateHoverProbe(cx, cy, true);
        }
      }
    }

    if (e.touches.length === 0) {
      isPanningRef.current = false;
      pinchRef.current = null;
      touchStartCoordRef.current = null;
      touchTangentRef.current = false;
    }
  };

  // Compute pinned key points + active hover key point badges
  const visibleBadges = useMemo(() => {
    const map = new Map<string, { kp: KeyPoint; pinned: boolean }>();
    for (const kp of keyPoints) {
      if (pinnedPointIds.includes(kp.id)) {
        map.set(kp.id, { kp, pinned: true });
      }
    }
    if (hoverKeyPoint && !map.has(hoverKeyPoint.id)) {
      map.set(hoverKeyPoint.id, { kp: hoverKeyPoint, pinned: false });
    }
    return Array.from(map.values());
  }, [keyPoints, pinnedPointIds, hoverKeyPoint]);

  const visibleLegendItems = useMemo(
    () =>
      runtime.items.filter(
        ({ equation, compiled }) =>
          equation.visible &&
          !compiled.error &&
          equation.itemKind === "expression" &&
          equation.text.trim() &&
          compiled.type !== "slider",
      ),
    [runtime.items],
  );

  const cursorClass =
    tool === "box-zoom"
      ? "cursor-zoom-in"
      : hoverKeyPoint
        ? "cursor-pointer"
        : "cursor-crosshair";

  return (
    <div className="relative w-full h-full select-none overflow-hidden">
      <canvas
        ref={canvasRef}
        className={`w-full h-full block touch-none ${cursorClass}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onDoubleClick={(e) => {
          if (tool === "pan") zoomAt(0.6, e.clientX, e.clientY);
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      />

      {/* Box-Zoom Selection Overlay */}
      {boxZoomRect && (
        <div
          className="absolute pointer-events-none border-2 border-cyan-400 bg-cyan-400/15 rounded-sm z-10"
          style={{
            left: Math.min(boxZoomRect.x1, boxZoomRect.x2),
            top: Math.min(boxZoomRect.y1, boxZoomRect.y2),
            width: Math.abs(boxZoomRect.x2 - boxZoomRect.x1),
            height: Math.abs(boxZoomRect.y2 - boxZoomRect.y1),
          }}
        />
      )}

      {/* Key Point & Intersection Tooltips (Pinned + Hover) */}
      {visibleBadges.map(({ kp, pinned }) => {
        const sx = tx(kp.x);
        const sy = ty(kp.y);
        if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) return null;
        return (
          <button
            key={kp.id}
            type="button"
            onClick={() => onTogglePinPoint(kp)}
            title={pinned ? "Click to unpin coordinate" : "Click to pin coordinate"}
            className="gc-glass absolute z-10 -translate-x-1/2 -translate-y-full px-2 py-0.5 rounded-md text-[11px] font-mono whitespace-nowrap flex items-center gap-1.5 transition-transform hover:scale-105 cursor-pointer max-w-[calc(100vw-24px)]"
            style={{
              left: Math.max(isMobile ? 70 : 54, Math.min(width - (isMobile ? 70 : 54), sx)),
              top: sy < 34 ? sy + 28 : sy - 10,
              borderColor: pinned ? kp.color : undefined,
            }}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: kp.color }}
            />
            <span>{kp.label}</span>
          </button>
        );
      })}

      {/* Snap Probe Coordinate & Calculus Card */}
      {snapTarget && (
        <div
          className="gc-glass absolute z-10 pointer-events-none -translate-x-1/2 px-2.5 py-1 rounded-lg text-[11px] font-mono whitespace-nowrap max-w-[calc(100vw-24px)]"
          style={{
            left: Math.max(isMobile ? 86 : 76, Math.min(width - (isMobile ? 86 : 76), snapTarget.sx)),
            top: snapTarget.sy < 58 ? snapTarget.sy + 14 : snapTarget.sy - 36,
            borderColor: snapTarget.color,
          }}
        >
          <div className="font-semibold flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full inline-block"
              style={{ backgroundColor: snapTarget.color }}
            />
            <span>{snapTarget.label}</span>
          </div>
          {snapTarget.slope !== undefined && Number.isFinite(snapTarget.slope) && (
            <div className="text-[10px] opacity-80 mt-0.5 flex items-center gap-2">
              <span>f&apos;(x) = {formatCoordinate(snapTarget.slope, 4)}</span>
              {snapTarget.curvature !== undefined && Number.isFinite(snapTarget.curvature) && (
                <span>f&apos;&apos;(x) = {formatCoordinate(snapTarget.curvature, 3)}</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Floating Legend Top-Right */}
      {settings.showLegend && visibleLegendItems.length > 0 && (
        <div className="gc-glass absolute top-3 right-3 max-w-[230px] pointer-events-none hidden sm:flex flex-col gap-1 p-2 rounded-xl z-10">
          {visibleLegendItems.slice(0, 6).map(({ equation }) => (
            <div key={equation.id} className="flex items-center gap-2 overflow-hidden">
              <span
                className="w-3 h-1 rounded-full shrink-0"
                style={{ backgroundColor: equation.color }}
              />
              <span className="text-[11px] font-mono truncate opacity-85">
                {equation.text}
              </span>
            </div>
          ))}
          {visibleLegendItems.length > 6 && (
            <span className="text-[9px] font-mono opacity-50">
              +{visibleLegendItems.length - 6} more
            </span>
          )}
        </div>
      )}
    </div>
  );
}
