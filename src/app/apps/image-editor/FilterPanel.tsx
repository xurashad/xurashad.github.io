"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import {
  FILTER_PRESETS, ADJUSTMENT_META,
  type FilterType, type AdjustmentValues, type AdjustmentType,
} from "./types";

// ── Real-time RGB & Luminance Histogram ──────────────────────────────────────
function Histogram({
  getPreviewCanvas,
  hasImage,
  currentFilter,
  currentAdjustments,
  baseKey,
}: {
  getPreviewCanvas: () => HTMLCanvasElement | null;
  hasImage: boolean;
  currentFilter: FilterType;
  currentAdjustments: AdjustmentValues;
  baseKey: string;
}) {
  const histCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!hasImage) return;

    let cancelled = false;
    // Run after the main editor's RAF renders the latest preview frame
    const raf1 = requestAnimationFrame(() => {
      const raf2 = requestAnimationFrame(() => {
        if (cancelled) return;
        const canvas = histCanvasRef.current;
        const src = getPreviewCanvas();
        if (!canvas || !src || src.width === 0 || src.height === 0) return;

        // Downsample source into tiny scratch canvas for fast histogram calculation
        const sw = Math.min(200, src.width);
        const sh = Math.max(1, Math.round((src.height / src.width) * sw));
        const sample = document.createElement("canvas");
        sample.width = sw;
        sample.height = sh;
        const sctx = sample.getContext("2d", { willReadFrequently: true });
        if (!sctx) return;
        sctx.drawImage(src, 0, 0, sw, sh);
        const data = sctx.getImageData(0, 0, sw, sh).data;

        const rBins = new Uint32Array(256);
        const gBins = new Uint32Array(256);
        const bBins = new Uint32Array(256);
        const lBins = new Uint32Array(256);

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const l = Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b));
          rBins[r]++;
          gBins[g]++;
          bBins[b]++;
          lBins[l]++;
        }

        // Ignore extreme black/white spikes when scaling Y axis slightly
        let maxVal = 1;
        for (let i = 1; i < 255; i++) {
          if (rBins[i] > maxVal) maxVal = rBins[i];
          if (gBins[i] > maxVal) maxVal = gBins[i];
          if (bBins[i] > maxVal) maxVal = bBins[i];
          if (lBins[i] > maxVal) maxVal = lBins[i];
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = canvas.clientWidth || 240;
        const cssH = canvas.clientHeight || 68;
        const tw = Math.round(cssW * dpr);
        const th = Math.round(cssH * dpr);
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cssW, cssH);

        // Subtle gridlines
        ctx.strokeStyle = "rgba(148,163,184,0.18)";
        ctx.lineWidth = 0.75;
        for (let q = 1; q <= 3; q++) {
          const gx = (cssW * q) / 4;
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, cssH);
          ctx.stroke();
        }

        const drawChannel = (bins: Uint32Array, stroke: string, fill: string) => {
          ctx.beginPath();
          ctx.moveTo(0, cssH);
          for (let i = 0; i < 256; i++) {
            const x = (i / 255) * cssW;
            const norm = Math.min(1, bins[i] / maxVal);
            const y = cssH - norm * (cssH - 4);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(cssW, cssH);
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1;
          ctx.stroke();
        };

        drawChannel(rBins, "rgba(248,113,113,0.7)", "rgba(248,113,113,0.18)");
        drawChannel(gBins, "rgba(74,222,128,0.7)", "rgba(74,222,128,0.18)");
        drawChannel(bBins, "rgba(96,165,250,0.75)", "rgba(96,165,250,0.18)");
        drawChannel(lBins, "rgba(148,163,184,0.9)", "rgba(148,163,184,0.12)");
      });
      if (cancelled) cancelAnimationFrame(raf2);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
    };
  }, [hasImage, getPreviewCanvas, currentFilter, currentAdjustments, baseKey]);

  return (
    <div className="rounded-xl border border-foreground/10 dark:border-white/8 bg-foreground/[0.03] dark:bg-black/30 p-2.5">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-mono uppercase tracking-wider text-foreground/60 dark:text-foreground/45 font-medium">
          RGB / Luma Histogram
        </span>
        <div className="flex items-center gap-1.5 text-[9px] font-mono">
          <span className="text-red-500 dark:text-red-400">R</span>
          <span className="text-emerald-600 dark:text-emerald-400">G</span>
          <span className="text-blue-600 dark:text-blue-400">B</span>
          <span className="text-foreground/55">L</span>
        </div>
      </div>
      <canvas
        ref={histCanvasRef}
        className="w-full h-[68px] block rounded-md bg-background/60 dark:bg-black/35"
        aria-label="RGB and luminance histogram"
      />
    </div>
  );
}

// ── Filter thumbnail generator ───────────────────────────────────────────────
function useFilterThumbnails(
  getBaseCanvas: () => HTMLCanvasElement | null,
  hasImage: boolean,
  baseKey: string
) {
  const [thumbs, setThumbs] = useState<Partial<Record<FilterType, string>>>({});

  useEffect(() => {
    if (!hasImage) {
      const clearTimer = setTimeout(() => setThumbs({}), 0);
      return () => clearTimeout(clearTimer);
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      const baseCanvas = getBaseCanvas();
      if (!baseCanvas) return;

      const thumbSize = 64;
      const aspect = baseCanvas.width / baseCanvas.height;
      const tw = aspect >= 1 ? thumbSize : Math.round(thumbSize * aspect);
      const th = aspect >= 1 ? Math.round(thumbSize / aspect) : thumbSize;
      const next: Partial<Record<FilterType, string>> = {};

      for (const { type } of FILTER_PRESETS) {
        const tc = document.createElement("canvas");
        tc.width = tw;
        tc.height = th;
        const tctx = tc.getContext("2d")!;
        tctx.drawImage(baseCanvas, 0, 0, tw, th);

        if (type !== "none") {
          const cssFilter = getFilterCSS(type);
          if (cssFilter) {
            const tc2 = document.createElement("canvas");
            tc2.width = tw;
            tc2.height = th;
            const tctx2 = tc2.getContext("2d")!;
            tctx2.filter = cssFilter;
            tctx2.drawImage(tc, 0, 0);
            next[type] = tc2.toDataURL("image/jpeg", 0.6);
            continue;
          }
        }

        next[type] = tc.toDataURL("image/jpeg", 0.6);
      }

      if (!cancelled) setThumbs(next);
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hasImage, getBaseCanvas, baseKey]);

  return thumbs;
}

function getFilterCSS(filter: FilterType): string | null {
  switch (filter) {
    case "vivid": return "saturate(1.5) contrast(1.15)";
    case "warm": return "sepia(0.15) saturate(1.2) brightness(1.05)";
    case "cool": return "saturate(0.9) brightness(1.05) hue-rotate(10deg)";
    case "noir": return "grayscale(1) contrast(1.4)";
    case "sepia": return "sepia(0.8) contrast(1.05)";
    case "vintage": return "sepia(0.3) contrast(0.9) brightness(1.1)";
    case "dramatic": return "contrast(1.5) brightness(0.9)";
    case "fade": return "contrast(0.85) brightness(1.15) saturate(0.8)";
    case "cyberpunk": return "saturate(1.4) contrast(1.2) hue-rotate(330deg)";
    case "film": return "sepia(0.1) contrast(0.95) brightness(1.05)";
    case "sunset": return "sepia(0.2) saturate(1.4) brightness(1.05) hue-rotate(-10deg)";
    default: return null;
  }
}

// ── Slider component ─────────────────────────────────────────────────────────
function AdjustSlider({
  label,
  value,
  min,
  max,
  defaultValue = 0,
  onChange,
  onReset,
  onInteractStart,
  onInteractEnd,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  onChange: (v: number) => void;
  onReset: () => void;
  onInteractStart?: () => void;
  onInteractEnd?: () => void;
}) {
  const isModified = value !== defaultValue;
  return (
    <div className="py-0.5">
      <div className="flex items-center justify-between mb-1.5">
        <span className={`text-[11px] font-medium transition-colors ${
          isModified ? "text-foreground/90 dark:text-foreground/85" : "text-foreground/60 dark:text-foreground/50"
        }`}>
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          <span className={`text-[10px] font-mono ${
            isModified ? "text-quantum font-semibold" : "text-foreground/45 dark:text-foreground/35"
          }`}>
            {value > 0 ? `+${value}` : value}
          </span>
          {isModified && (
            <button
              type="button"
              onClick={onReset}
              className="p-0.5 rounded text-foreground/55 hover:text-quantum hover:bg-quantum/10 transition-colors"
              title={`Reset ${label}`}
              aria-label={`Reset ${label}`}
            >
              <RotateCcw size={11} />
            </button>
          )}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onPointerDown={onInteractStart}
        onPointerUp={onInteractEnd}
        onPointerCancel={onInteractEnd}
        onBlur={onInteractEnd}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
        className="w-full h-1.5 bg-foreground/15 dark:bg-white/10 rounded-full appearance-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-quantum [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(0,195,245,0.4)]
          [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:transition-all
          [&::-webkit-slider-thumb]:hover:shadow-[0_0_14px_rgba(0,195,245,0.6)]
          [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full
          [&::-moz-range-thumb]:bg-quantum [&::-moz-range-thumb]:border-0"
      />
    </div>
  );
}

// ── Main FilterPanel ─────────────────────────────────────────────────────────
interface FilterPanelProps {
  mode: "filters" | "adjust";
  currentFilter: FilterType;
  currentAdjustments: AdjustmentValues;
  onSetFilter: (f: FilterType) => void;
  onApplyFilter: () => void;
  onSetAdjustment: (key: AdjustmentType, value: number) => void;
  onResetAdjustments: () => void;
  onApplyAdjustments: () => void;
  onSetInteracting?: (active: boolean) => void;
  getBaseCanvas: () => HTMLCanvasElement | null;
  getPreviewCanvas: () => HTMLCanvasElement | null;
  baseKey: string;
  hasImage: boolean;
}

export const FilterPanel = React.memo(function FilterPanel({
  mode,
  currentFilter,
  currentAdjustments,
  onSetFilter,
  onApplyFilter,
  onSetAdjustment,
  onResetAdjustments,
  onApplyAdjustments,
  onSetInteracting,
  getBaseCanvas,
  getPreviewCanvas,
  baseKey,
  hasImage,
}: FilterPanelProps) {
  const thumbnails = useFilterThumbnails(getBaseCanvas, hasImage, baseKey);

  if (mode === "filters") {
    return (
      <div className="space-y-4">
        <Histogram
          getPreviewCanvas={getPreviewCanvas}
          hasImage={hasImage}
          currentFilter={currentFilter}
          currentAdjustments={currentAdjustments}
          baseKey={baseKey}
        />

        <div className="grid grid-cols-3 gap-2">
          {FILTER_PRESETS.map(({ type, label }) => {
            const isActive = currentFilter === type;
            const thumb = thumbnails[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => onSetFilter(type)}
                className={`flex flex-col items-center gap-1.5 p-1.5 rounded-xl border transition-all ${
                  isActive
                    ? "border-quantum/50 bg-quantum/10 shadow-[0_0_10px_rgba(0,195,245,0.12)]"
                    : "border-foreground/10 dark:border-white/8 hover:border-foreground/25 dark:hover:border-white/20 bg-foreground/[0.03] dark:bg-white/2"
                }`}
              >
                <div className="w-full aspect-square rounded-lg overflow-hidden bg-foreground/[0.06] dark:bg-white/5">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumb}
                      alt={label}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-foreground/[0.05] to-transparent dark:from-white/5 dark:to-white/2" />
                  )}
                </div>
                <span className={`text-[10px] font-medium ${
                  isActive ? "text-quantum font-semibold" : "text-foreground/65 dark:text-foreground/50"
                }`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        {currentFilter !== "none" && (
          <button
            type="button"
            onClick={onApplyFilter}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl
              bg-quantum/15 border border-quantum/35 text-quantum text-sm font-semibold
              hover:bg-quantum/25 hover:border-quantum/50 transition-all"
          >
            <Check size={14} />
            Apply Filter
          </button>
        )}
      </div>
    );
  }

  // Adjustments mode
  const hasAdjustments = Object.values(currentAdjustments).some((v) => v !== 0);

  return (
    <div className="space-y-3">
      <Histogram
        getPreviewCanvas={getPreviewCanvas}
        hasImage={hasImage}
        currentFilter={currentFilter}
        currentAdjustments={currentAdjustments}
        baseKey={baseKey}
      />

      {ADJUSTMENT_META.map(({ key, label, min, max }) => (
        <AdjustSlider
          key={key}
          label={label}
          value={currentAdjustments[key]}
          min={min}
          max={max}
          onChange={(v) => onSetAdjustment(key, v)}
          onReset={() => onSetAdjustment(key, 0)}
          onInteractStart={() => onSetInteracting?.(true)}
          onInteractEnd={() => onSetInteracting?.(false)}
        />
      ))}

      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onResetAdjustments}
          disabled={!hasAdjustments}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl
            border border-foreground/12 dark:border-white/10 text-foreground/65 dark:text-foreground/50 text-xs font-medium
            hover:border-foreground/25 dark:hover:border-white/20 hover:text-foreground/85 transition-all
            disabled:opacity-35 disabled:cursor-not-allowed"
        >
          <RotateCcw size={12} />
          Reset All
        </button>
        <button
          type="button"
          onClick={onApplyAdjustments}
          disabled={!hasAdjustments}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl
            bg-quantum/15 border border-quantum/35 text-quantum text-xs font-semibold
            hover:bg-quantum/25 hover:border-quantum/50 transition-all
            disabled:opacity-35 disabled:cursor-not-allowed"
        >
          <Check size={12} />
          Apply
        </button>
      </div>
    </div>
  );
});
