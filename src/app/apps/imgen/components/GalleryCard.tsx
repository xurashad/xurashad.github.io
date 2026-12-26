"use client";

import React, { useEffect, useState } from "react";
import {
  Copy,
  Download,
  Heart,
  Maximize2,
  RotateCcw,
  Sparkles,
  Trash2,
  Columns2,
} from "lucide-react";
import type { ImageEntry } from "./types";

function ElapsedTimer({ startTs }: { startTs: number }) {
  const [elapsed, setElapsed] = useState(() =>
    Math.max(0, (Date.now() - startTs) / 1000)
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsed(Math.max(0, (Date.now() - startTs) / 1000));
    }, 100);
    return () => window.clearInterval(id);
  }, [startTs]);

  return <span className="af-timer-pill">{elapsed.toFixed(1)}s</span>;
}

interface GalleryCardProps {
  img: ImageEntry;
  index: number;
  isFavorite: boolean;
  isCompareSelected: boolean;
  onOpenModal: (img: ImageEntry) => void;
  onDownload: (url: string, seed: number) => void;
  onCopyPrompt: (text: string) => void;
  onDelete: (id: string, e?: React.MouseEvent) => void;
  onToggleFavorite: (id: string, e?: React.MouseEvent) => void;
  onRetry: (img: ImageEntry) => void;
  onVariation: (img: ImageEntry) => void;
  onToggleCompare: (id: string, e?: React.MouseEvent) => void;
}

export const GalleryCard = React.memo(function GalleryCard({
  img,
  index,
  isFavorite,
  isCompareSelected,
  onOpenModal,
  onDownload,
  onCopyPrompt,
  onDelete,
  onToggleFavorite,
  onRetry,
  onVariation,
  onToggleCompare,
}: GalleryCardProps) {
  return (
    <div
      className={`af-card ${isCompareSelected ? "af-card-compare-active" : ""}`}
      style={{ animationDelay: `${Math.min(index * 0.04, 0.28)}s` }}
    >
      <div
        className="af-card-img-wrap"
        style={{ aspectRatio: `${img.w}/${img.h}` }}
        onClick={() => !img.loading && !img.error && onOpenModal(img)}
      >
        {!img.loading && !img.error && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            className="af-card-img"
            src={img.url}
            alt={img.prompt}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        )}

        {/* Top corner badges */}
        {!img.loading && !img.error && (
          <div className="af-card-corner-btns">
            <button
              type="button"
              className={`af-corner-btn ${isFavorite ? "is-fav" : ""}`}
              onClick={(e) => onToggleFavorite(img.id, e)}
              title={isFavorite ? "Remove from favorites" : "Add to favorites"}
              aria-label={
                isFavorite ? "Remove from favorites" : "Add to favorites"
              }
            >
              <Heart size={14} fill={isFavorite ? "currentColor" : "none"} />
            </button>
            <button
              type="button"
              className={`af-corner-btn ${
                isCompareSelected ? "is-compare" : ""
              }`}
              onClick={(e) => onToggleCompare(img.id, e)}
              title="Select for A/B compare"
              aria-label="Select for A/B compare"
            >
              <Columns2 size={14} />
            </button>
          </div>
        )}

        {img.loading && (
          <div className="af-card-loading">
            <div className="af-loading-ring" />
            <span className="af-loading-text">Painting pixels…</span>
            <ElapsedTimer startTs={img.timestamp} />
          </div>
        )}

        {img.error && (
          <div className="af-card-loading af-card-error-state">
            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#ef4444"
              strokeWidth="1.5"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M15 9l-6 6M9 9l6 6" />
            </svg>
            <span className="af-loading-text" style={{ color: "#ef4444" }}>
              Synthesis Failed
            </span>
            <div className="flex items-center gap-2 mt-1">
              <button
                type="button"
                className="af-action-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onRetry(img);
                }}
              >
                <RotateCcw size={13} />
                <span>Retry</span>
              </button>
              <button
                type="button"
                className="af-action-btn hover:text-red-400"
                onClick={(e) => onDelete(img.id, e)}
              >
                <Trash2 size={13} />
                <span>Remove</span>
              </button>
            </div>
          </div>
        )}

        {!img.loading && !img.error && (
          <div className="af-card-overlay hidden sm:flex">
            <div className="af-card-actions">
              <button
                type="button"
                className="af-card-action"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenModal(img);
                }}
                title="Open Lightbox"
                aria-label="Preview image"
              >
                <Maximize2 size={15} />
              </button>
              <button
                type="button"
                className="af-card-action"
                onClick={(e) => {
                  e.stopPropagation();
                  onVariation(img);
                }}
                title="Generate Variation (seed+1)"
                aria-label="Generate variation"
              >
                <Sparkles size={15} />
              </button>
              <button
                type="button"
                className="af-card-action"
                onClick={(e) => {
                  e.stopPropagation();
                  onDownload(img.url, img.seed);
                }}
                title="Download High-Res"
                aria-label="Download image"
              >
                <Download size={15} />
              </button>
              <button
                type="button"
                className="af-card-action hover:bg-red-500/80"
                onClick={(e) => onDelete(img.id, e)}
                title="Delete from Gallery"
                aria-label="Delete image"
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="af-card-info">
        <p className="af-card-prompt">
          {img.loading ? "Generating artwork…" : img.prompt}
        </p>

        <div className="af-card-meta">
          <span className="af-card-badge">{img.model}</span>
          <span className="af-card-dims">
            {img.w}×{img.h}
          </span>
          <span className="af-card-seed">#{img.seed}</span>
        </div>

        {/* Always-accessible action bar on mobile touch screens */}
        {!img.loading && !img.error && (
          <div className="af-card-mobile-actions sm:hidden">
            <button
              type="button"
              className="af-mobile-btn"
              onClick={() => onOpenModal(img)}
            >
              <Maximize2 size={13} />
              <span>View</span>
            </button>
            <button
              type="button"
              className="af-mobile-btn"
              onClick={() => onVariation(img)}
            >
              <Sparkles size={13} />
              <span>Var</span>
            </button>
            <button
              type="button"
              className="af-mobile-btn"
              onClick={() => onDownload(img.url, img.seed)}
            >
              <Download size={13} />
              <span>Save</span>
            </button>
            <button
              type="button"
              className="af-mobile-btn"
              onClick={() => onCopyPrompt(img.prompt)}
            >
              <Copy size={13} />
            </button>
            <button
              type="button"
              className="af-mobile-btn text-red-400"
              onClick={(e) => onDelete(img.id, e)}
              aria-label="Delete image"
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
