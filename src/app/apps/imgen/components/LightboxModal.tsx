"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Heart,
  Info,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
  Columns2,
} from "lucide-react";
import type { ImageEntry } from "./types";

interface LightboxModalProps {
  items: ImageEntry[];
  activeId: string;
  isFavorite: boolean;
  onSelectId: (id: string) => void;
  onClose: () => void;
  onDownload: (url: string, seed: number) => void;
  onCopyPrompt: (text: string) => void;
  onReuseSettings: (item: ImageEntry) => void;
  onVariation: (item: ImageEntry) => void;
  onToggleFavorite: (id: string) => void;
  onDelete: (id: string) => void;
  onCompare: (id: string) => void;
  onToast: (msg: string, type?: "af-success" | "af-error" | "af-info") => void;
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

/**
 * Extracts up to 5 dominant colors using bucket quantization on a small offscreen canvas.
 * Gracefully falls back if remote image host blocks CORS canvas reads.
 */
function extractPaletteFromUrl(url: string): Promise<{
  colors: string[];
  corsBlocked: boolean;
}> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";

    const cleanup = () => {
      img.onload = null;
      img.onerror = null;
    };

    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve({ colors: [], corsBlocked: true });
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        const buckets = new Map<
          string,
          { count: number; r: number; g: number; b: number }
        >();

        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          // Quantize into 24-step buckets for clean dominant clustering
          const kr = Math.round(r / 28);
          const kg = Math.round(g / 28);
          const kb = Math.round(b / 28);
          const key = `${kr},${kg},${kb}`;
          const existing = buckets.get(key);
          if (existing) {
            existing.count++;
            existing.r += r;
            existing.g += g;
            existing.b += b;
          } else {
            buckets.set(key, { count: 1, r, g, b });
          }
        }

        const sorted = [...buckets.values()].sort((a, b) => b.count - a.count);
        const chosen: Array<{ r: number; g: number; b: number }> = [];

        for (const b of sorted) {
          const avg = {
            r: b.r / b.count,
            g: b.g / b.count,
            b: b.b / b.count,
          };
          const tooClose = chosen.some(
            (c) =>
              Math.hypot(c.r - avg.r, c.g - avg.g, c.b - avg.b) < 42
          );
          if (!tooClose) {
            chosen.push(avg);
          }
          if (chosen.length >= 5) break;
        }

        resolve({
          colors: chosen.map((c) => rgbToHex(c.r, c.g, c.b)),
          corsBlocked: false,
        });
      } catch {
        resolve({ colors: [], corsBlocked: true });
      } finally {
        cleanup();
      }
    };

    img.onerror = () => {
      cleanup();
      resolve({ colors: [], corsBlocked: true });
    };

    img.src = url;
  });
}

export function LightboxModal({
  items,
  activeId,
  isFavorite,
  onSelectId,
  onClose,
  onDownload,
  onCopyPrompt,
  onReuseSettings,
  onVariation,
  onToggleFavorite,
  onDelete,
  onCompare,
  onToast,
}: LightboxModalProps) {
  const currentIndex = items.findIndex((i) => i.id === activeId);
  const active = currentIndex >= 0 ? items[currentIndex] : items[0];

  const [zoomed, setZoomed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteResult, setPaletteResult] = useState<{
    url: string;
    colors: string[];
    corsBlocked: boolean;
  } | null>(null);

  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < items.length - 1;

  const goPrev = () => {
    if (hasPrev) {
      setZoomed(false);
      onSelectId(items[currentIndex - 1].id);
    }
  };

  const goNext = () => {
    if (hasNext) {
      setZoomed(false);
      onSelectId(items[currentIndex + 1].id);
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && currentIndex > 0) {
        setZoomed(false);
        onSelectId(items[currentIndex - 1].id);
      } else if (e.key === "ArrowRight" && currentIndex < items.length - 1) {
        setZoomed(false);
        onSelectId(items[currentIndex + 1].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentIndex, items, onClose, onSelectId]);

  // Extract dominant color palette for the active image
  useEffect(() => {
    if (!active?.url) return;
    let cancelled = false;
    extractPaletteFromUrl(active.url).then((res) => {
      if (!cancelled) {
        setPaletteResult({
          url: active.url,
          colors: res.colors,
          corsBlocked: res.corsBlocked,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [active?.url]);

  if (!active) return null;

  const paletteReady = paletteResult && paletteResult.url === active.url;
  const palette = paletteReady ? paletteResult.colors : [];
  const paletteCorsBlocked = paletteReady ? paletteResult.corsBlocked : false;
  const paletteLoading = !paletteReady;

  const megapixels = ((active.w * active.h) / 1e6).toFixed(2);

  return (
    <div
      className="af-modal af-active"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Image Lightbox"
    >
      <div className="af-lightbox-topbar">
        <span className="af-lightbox-counter">
          {currentIndex + 1} / {items.length}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="af-lb-top-btn"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? "Zoom out" : "Zoom in"}
            title={zoomed ? "Reset zoom" : "Zoom in"}
          >
            {zoomed ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
          </button>
          <button
            type="button"
            className={`af-lb-top-btn ${drawerOpen ? "is-active" : ""}`}
            onClick={() => setDrawerOpen((d) => !d)}
            aria-label="Toggle metadata drawer"
            title="Metadata & Palette"
          >
            <Info size={18} />
          </button>
          <button
            type="button"
            className={`af-lb-top-btn ${isFavorite ? "is-fav" : ""}`}
            onClick={() => onToggleFavorite(active.id)}
            aria-label={isFavorite ? "Unfavorite" : "Favorite"}
            title={isFavorite ? "Remove favorite" : "Add to favorites"}
          >
            <Heart size={18} fill={isFavorite ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            className="af-lb-top-btn af-lb-close"
            onClick={onClose}
            aria-label="Close lightbox"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="af-modal-content">
        <div
          className={`af-modal-img-container ${zoomed ? "is-zoomed" : ""}`}
          onTouchStart={(e) => {
            if (zoomed) return;
            const t = e.touches[0];
            touchStartXRef.current = t.clientX;
            touchStartYRef.current = t.clientY;
          }}
          onTouchEnd={(e) => {
            if (zoomed || touchStartXRef.current === null) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - touchStartXRef.current;
            const dy = t.clientY - (touchStartYRef.current ?? t.clientY);
            touchStartXRef.current = null;
            touchStartYRef.current = null;
            if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) {
              if (dx > 0) goPrev();
              else goNext();
            }
          }}
        >
          {hasPrev && (
            <button
              type="button"
              className="af-lb-nav af-lb-prev"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              aria-label="Previous image"
            >
              <ChevronLeft size={22} />
            </button>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={`af-modal-img ${zoomed ? "is-zoomed" : ""}`}
            src={active.url}
            alt={active.prompt}
            referrerPolicy="no-referrer"
            onClick={() => setZoomed((z) => !z)}
          />

          {hasNext && (
            <button
              type="button"
              className="af-lb-nav af-lb-next"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              aria-label="Next image"
            >
              <ChevronRight size={22} />
            </button>
          )}
        </div>

        <div className="af-modal-info">
          <div className="af-modal-prompt-wrap">
            <p className="af-modal-prompt font-medium">{active.prompt}</p>
            <div className="flex flex-wrap gap-2 mt-2 text-xs font-mono">
              <span className="af-card-badge">{active.model}</span>
              <span className="af-meta-pill">
                {active.w} × {active.h} ({megapixels} MP)
              </span>
              <span className="af-meta-pill">Seed: {active.seed}</span>
            </div>
          </div>

          {/* Dominant Color Palette */}
          <div className="af-palette-section">
            <span className="af-palette-label">Dominant Palette</span>
            {paletteLoading ? (
              <span className="af-palette-note">Sampling pixels…</span>
            ) : paletteCorsBlocked || palette.length === 0 ? (
              <span className="af-palette-note">
                Palette unavailable (host CORS policy blocks canvas read)
              </span>
            ) : (
              <div className="af-palette-swatches">
                {palette.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className="af-swatch"
                    onClick={() => {
                      navigator.clipboard?.writeText(hex);
                      onToast(`Copied ${hex}`, "af-success");
                    }}
                    title={`Copy ${hex}`}
                  >
                    <span
                      className="af-swatch-color"
                      style={{ backgroundColor: hex }}
                    />
                    <span className="af-swatch-hex">{hex}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Collapsible Full Metadata Drawer */}
          {drawerOpen && (
            <div className="af-meta-drawer">
              <div className="af-meta-row">
                <span className="af-meta-key">Full Prompt</span>
                <span className="af-meta-val">{active.fullPrompt}</span>
              </div>
              <div className="af-meta-row">
                <span className="af-meta-key">Style</span>
                <span className="af-meta-val">{active.style || "None"}</span>
              </div>
              {active.negativePrompt && (
                <div className="af-meta-row">
                  <span className="af-meta-key">Negative</span>
                  <span className="af-meta-val">{active.negativePrompt}</span>
                </div>
              )}
              <div className="af-meta-row">
                <span className="af-meta-key">Created</span>
                <span className="af-meta-val">
                  {new Date(active.timestamp).toLocaleString()}
                </span>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="af-modal-actions">
            <button
              type="button"
              className="af-modal-action af-modal-primary"
              onClick={() => onDownload(active.url, active.seed)}
            >
              <Download size={15} />
              <span>Download</span>
            </button>
            <button
              type="button"
              className="af-modal-action"
              onClick={() => onVariation(active)}
            >
              <Sparkles size={15} />
              <span>Variation (seed+1)</span>
            </button>
            <button
              type="button"
              className="af-modal-action"
              onClick={() => onReuseSettings(active)}
            >
              <RefreshCw size={15} />
              <span>Reuse All</span>
            </button>
            <button
              type="button"
              className="af-modal-action"
              onClick={() => onCopyPrompt(active.prompt)}
            >
              <Copy size={15} />
              <span>Copy Prompt</span>
            </button>
            <button
              type="button"
              className="af-modal-action"
              onClick={() => onCompare(active.id)}
            >
              <Columns2 size={15} />
              <span>Compare</span>
            </button>
            <button
              type="button"
              className="af-modal-action hover:text-red-400"
              onClick={() => onDelete(active.id)}
            >
              <Trash2 size={15} />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
