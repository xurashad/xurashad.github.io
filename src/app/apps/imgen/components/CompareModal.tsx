"use client";

import { useEffect, useRef, useState } from "react";
import { Columns2, X } from "lucide-react";
import type { ImageEntry } from "./types";

interface CompareModalProps {
  items: ImageEntry[];
  leftId: string;
  rightId: string;
  onChangeLeft: (id: string) => void;
  onChangeRight: (id: string) => void;
  onClose: () => void;
}

export function CompareModal({
  items,
  leftId,
  rightId,
  onChangeLeft,
  onChangeRight,
  onClose,
}: CompareModalProps) {
  const [split, setSplit] = useState(50);
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const left = items.find((i) => i.id === leftId) || items[0];
  const right =
    items.find((i) => i.id === rightId) || items[1] || items[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const updateSplitFromClientX = (clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(0, Math.min(100, pct)));
  };

  if (!left || !right) return null;

  return (
    <div
      className="af-modal af-active"
      role="dialog"
      aria-modal="true"
      aria-label="A/B Image Comparison"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="af-compare-dialog">
        <div className="af-compare-header">
          <div className="flex items-center gap-2 font-semibold">
            <Columns2 size={18} className="text-purple-400" />
            <span>A / B Comparison Slider</span>
          </div>
          <button
            type="button"
            className="af-lb-top-btn"
            onClick={onClose}
            aria-label="Close comparison"
          >
            <X size={20} />
          </button>
        </div>

        <div className="af-compare-pickers">
          <label className="af-compare-picker">
            <span>A (Left)</span>
            <select
              className="af-select"
              value={left.id}
              onChange={(e) => onChangeLeft(e.target.value)}
            >
              {items.map((it) => (
                <option key={it.id} value={it.id}>
                  #{it.seed} · {it.model} — {it.prompt.slice(0, 32)}
                </option>
              ))}
            </select>
          </label>
          <label className="af-compare-picker">
            <span>B (Right)</span>
            <select
              className="af-select"
              value={right.id}
              onChange={(e) => onChangeRight(e.target.value)}
            >
              {items.map((it) => (
                <option key={it.id} value={it.id}>
                  #{it.seed} · {it.model} — {it.prompt.slice(0, 32)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          ref={stageRef}
          className="af-compare-stage touch-none"
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateSplitFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateSplitFromClientX(e.clientX);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
        >
          {/* Base Right Image (B) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={right.url}
            alt={`B: ${right.prompt}`}
            className="af-compare-img"
            draggable={false}
            referrerPolicy="no-referrer"
          />

          {/* Clipped Left Image (A) */}
          <div
            className="af-compare-clip"
            style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={left.url}
              alt={`A: ${left.prompt}`}
              className="af-compare-img"
              draggable={false}
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Handle line */}
          <div className="af-compare-handle" style={{ left: `${split}%` }}>
            <div className="af-compare-knob">↔</div>
          </div>

          {/* Labels */}
          <div className="af-compare-badge af-badge-a">
            A · #{left.seed} · {left.model}
          </div>
          <div className="af-compare-badge af-badge-b">
            B · #{right.seed} · {right.model}
          </div>
        </div>

        <div className="af-compare-slider-row">
          <span className="text-xs font-mono opacity-75">A</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(split)}
            onChange={(e) => setSplit(Number(e.target.value))}
            className="af-compare-range"
            aria-label="Comparison wipe position"
          />
          <span className="text-xs font-mono opacity-75">B</span>
        </div>
      </div>
    </div>
  );
}
