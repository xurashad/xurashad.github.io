import React, { useEffect, useMemo, useRef } from 'react';
import type { ClothPreset, DecodedMatrix, MatrixRenderStyle } from '../types/tatreez';
import { renderMotifToCanvas } from '../utils/stitchRenderer';

interface MotifCanvasProps {
  matrix: DecodedMatrix | null;
  palette?: string[];
  cloth: ClothPreset;
  style?: MatrixRenderStyle;
  showGrid?: boolean;
  showMajorGrid?: boolean;
  padding?: number;
  className?: string;
  animateStitches?: boolean;
  animationOrder?: 'row' | 'color';
  animationKey?: string | number;
  animationDurationMs?: number;
  onAnimationComplete?: () => void;
}

export const MotifCanvas: React.FC<MotifCanvasProps> = ({
  matrix,
  palette,
  cloth,
  style = 'cross',
  showGrid = false,
  showMajorGrid = false,
  padding = 10,
  className = '',
  animateStitches = false,
  animationOrder = 'row',
  animationKey = 0,
  animationDurationMs = 2600,
  onAnimationComplete,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastAnimKeyRef = useRef<string | number | null>(null);
  const animCompleteRef = useRef<boolean>(false);
  const animStartRef = useRef<number>(0);

  // Stable string key so ephemeral array references never trigger unnecessary redraws
  const paletteKey = useMemo(
    () => (palette ?? matrix?.palette ?? []).join(','),
    [palette, matrix?.palette],
  );
  const activePalette = useMemo(
    () => (paletteKey ? paletteKey.split(',') : []),
    [paletteKey],
  );

  // Track callback via ref so parent re-renders never restart animation
  const onCompleteRef = useRef(onAnimationComplete);
  useEffect(() => {
    onCompleteRef.current = onAnimationComplete;
  }, [onAnimationComplete]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || !matrix) return;

    let rafId = 0;
    let resizeObs: ResizeObserver | null = null;

    // Only restart stitch animation when animationKey genuinely changes
    const isNewAnim = animateStitches && lastAnimKeyRef.current !== animationKey;
    if (isNewAnim) {
      lastAnimKeyRef.current = animationKey;
      animCompleteRef.current = false;
      animStartRef.current = performance.now();
    } else if (!animateStitches) {
      lastAnimKeyRef.current = null;
      animCompleteRef.current = true;
    }

    const shouldAnimate = animateStitches && !animCompleteRef.current;

    let totalStitches = 0;
    if (shouldAnimate) {
      for (let i = 0; i < matrix.cells.length; i++) {
        if (matrix.cells[i] > 0) totalStitches++;
      }
    }

    let lastW = 0;
    let lastH = 0;

    const draw = (visibleLimit?: number) => {
      const width = Math.max(40, container.clientWidth);
      const height = Math.max(40, container.clientHeight);
      lastW = width;
      lastH = height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(targetW / width, targetH / height);

      ctx.fillStyle = style === 'bw' ? '#FFFFFF' : cloth.bg;
      ctx.fillRect(0, 0, width, height);

      const availW = Math.max(8, width - padding * 2);
      const availH = Math.max(8, height - padding * 2);
      const cellSize = Math.min(
        availW / Math.max(1, matrix.cols),
        availH / Math.max(1, matrix.rows),
      );
      const gridW = matrix.cols * cellSize;
      const gridH = matrix.rows * cellSize;
      const ox = (width - gridW) * 0.5;
      const oy = (height - gridH) * 0.5;

      renderMotifToCanvas(ctx, {
        cells: matrix.cells,
        rows: matrix.rows,
        cols: matrix.cols,
        palette: activePalette,
        cloth,
        style,
        cellSize,
        offsetX: ox,
        offsetY: oy,
        showGrid,
        showMajorGrid,
        animationOrder,
        maxVisibleStitches: visibleLimit,
      });

      ctx.restore();
    };

    if (shouldAnimate && totalStitches > 0) {
      const tick = (now: number) => {
        const elapsed = now - animStartRef.current;
        const progress = Math.min(1, elapsed / Math.max(400, animationDurationMs));
        const eased =
          progress < 0.5
            ? 2 * progress * progress
            : 1 - Math.pow(-2 * progress + 2, 2) / 2;
        const limit = Math.max(1, Math.round(totalStitches * eased));
        draw(limit);
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          animCompleteRef.current = true;
          onCompleteRef.current?.();
        }
      };
      rafId = requestAnimationFrame(tick);
    } else {
      draw();
    }

    resizeObs = new ResizeObserver(() => {
      if (container.clientWidth === lastW && container.clientHeight === lastH) return;
      if (animCompleteRef.current || !animateStitches) {
        draw();
      }
    });
    resizeObs.observe(container);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObs?.disconnect();
    };
  }, [
    matrix,
    activePalette,
    paletteKey,
    cloth,
    style,
    showGrid,
    showMajorGrid,
    padding,
    animateStitches,
    animationOrder,
    animationKey,
    animationDurationMs,
  ]);

  return (
    <div ref={containerRef} className={`relative h-full w-full overflow-hidden ${className}`}>
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </div>
  );
};
