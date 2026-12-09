"use client";

import { useState } from "react";
import { RotateCcw, Maximize2 } from "lucide-react";
import {
  formatCoordinate,
  type AngleMode,
  type CanvasThemeMode,
  type GraphSettings,
  type GridMode,
  type ViewBox,
} from "./lib/types";

interface Props {
  isOpen: boolean;
  settings: GraphSettings;
  viewBox: ViewBox;
  onUpdateSettings: (patch: Partial<GraphSettings>) => void;
  onApplyViewBox: (vb: ViewBox) => void;
  onResetOrigin: () => void;
  onZoomToFit: () => void;
}

export function GraphSettingsPopover({
  isOpen,
  settings,
  viewBox,
  onUpdateSettings,
  onApplyViewBox,
  onResetOrigin,
  onZoomToFit,
}: Props) {
  const [xMinStr, setXMinStr] = useState(formatCoordinate(viewBox.xMin, 4));
  const [xMaxStr, setXMaxStr] = useState(formatCoordinate(viewBox.xMax, 4));
  const [yMinStr, setYMinStr] = useState(formatCoordinate(viewBox.yMin, 4));
  const [yMaxStr, setYMaxStr] = useState(formatCoordinate(viewBox.yMax, 4));
  const [lastSyncedVb, setLastSyncedVb] = useState(viewBox);

  if (lastSyncedVb !== viewBox) {
    setLastSyncedVb(viewBox);
    setXMinStr(formatCoordinate(viewBox.xMin, 4));
    setXMaxStr(formatCoordinate(viewBox.xMax, 4));
    setYMinStr(formatCoordinate(viewBox.yMin, 4));
    setYMaxStr(formatCoordinate(viewBox.yMax, 4));
  }

  if (!isOpen) return null;

  const handleApplyBounds = (e: React.FormEvent) => {
    e.preventDefault();
    const xMin = Number(xMinStr);
    const xMax = Number(xMaxStr);
    const yMin = Number(yMinStr);
    const yMax = Number(yMaxStr);
    if (
      Number.isFinite(xMin) &&
      Number.isFinite(xMax) &&
      Number.isFinite(yMin) &&
      Number.isFinite(yMax) &&
      xMax > xMin &&
      yMax > yMin
    ) {
      onApplyViewBox({ xMin, xMax, yMin, yMax });
    }
  };

  return (
    <div
      className="gc-glass absolute top-12 right-3 z-50 w-80 max-w-[calc(100vw-24px)] rounded-2xl p-3.5 space-y-3.5 text-xs"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Grid Mode */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono uppercase tracking-wider opacity-60">
          Coordinate Grid
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(["cartesian", "polar", "off"] as GridMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onUpdateSettings({ gridMode: mode })}
              className={`py-1.5 rounded-lg border font-mono capitalize cursor-pointer ${
                settings.gridMode === mode
                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-400 font-semibold"
                  : "opacity-70 hover:opacity-100"
              }`}
              style={{
                borderColor:
                  settings.gridMode === mode ? undefined : "var(--gc-border)",
              }}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Angle Mode & Theme */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider opacity-60">
            Angle Units
          </div>
          <div className="grid grid-cols-2 gap-1">
            {(["rad", "deg"] as AngleMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onUpdateSettings({ angleMode: m })}
                className={`py-1 rounded-lg border font-mono uppercase cursor-pointer ${
                  settings.angleMode === m
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-400 font-semibold"
                    : "opacity-70"
                }`}
                style={{
                  borderColor: settings.angleMode === m ? undefined : "var(--gc-border)",
                }}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider opacity-60">
            Canvas Theme
          </div>
          <select
            value={settings.canvasTheme}
            onChange={(e) =>
              onUpdateSettings({ canvasTheme: e.target.value as CanvasThemeMode })
            }
            className="w-full px-2 py-1 rounded-lg border font-mono text-[11px] bg-transparent cursor-pointer focus:outline-none"
            style={{
              borderColor: "var(--gc-border)",
              background: "var(--gc-sidebar-bg)",
            }}
          >
            <option value="auto">Auto</option>
            <option value="dark">Cosmic Dark</option>
            <option value="light">Paper Light</option>
            <option value="contrast">High Contrast</option>
          </select>
        </div>
      </div>

      {/* Feature Toggles */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-0.5">
        {(
          [
            ["showMinorGrid", "Minor Grid"],
            ["showAxisNumbers", "Axis Labels"],
            ["showAxisArrows", "Axis Arrows"],
            ["piXAxis", "π X-Axis"],
            ["squareAspect", "1:1 Aspect Lock"],
            ["showKeyPoints", "Key Points & Ix"],
            ["showTangentOnTrace", "Tangent on Trace"],
            ["showLegend", "Canvas Legend"],
          ] as [keyof GraphSettings, string][]
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex items-center gap-2 cursor-pointer text-[11px] opacity-85 hover:opacity-100"
          >
            <input
              type="checkbox"
              checked={Boolean(settings[key])}
              onChange={(e) => onUpdateSettings({ [key]: e.target.checked })}
              className="accent-cyan-400"
            />
            <span>{label}</span>
          </label>
        ))}
      </div>

      {/* Viewport Window Bounds */}
      <form
        onSubmit={handleApplyBounds}
        className="pt-2 border-t space-y-2"
        style={{ borderColor: "var(--gc-border)" }}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider opacity-60">
            Viewport Bounds
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onZoomToFit}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-mono opacity-80 hover:opacity-100 cursor-pointer"
              style={{ borderColor: "var(--gc-border)" }}
            >
              <Maximize2 size={10} />
              Fit
            </button>
            <button
              type="button"
              onClick={onResetOrigin}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-mono opacity-80 hover:opacity-100 cursor-pointer"
              style={{ borderColor: "var(--gc-border)" }}
            >
              <RotateCcw size={10} />
              Origin
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
          <label className="flex items-center gap-1">
            <span className="opacity-55 w-9">xMin</span>
            <input
              type="text"
              value={xMinStr}
              onChange={(e) => setXMinStr(e.target.value)}
              className="w-full px-1.5 py-1 rounded border bg-transparent focus:outline-none"
              style={{ borderColor: "var(--gc-border)" }}
            />
          </label>
          <label className="flex items-center gap-1">
            <span className="opacity-55 w-9">xMax</span>
            <input
              type="text"
              value={xMaxStr}
              onChange={(e) => setXMaxStr(e.target.value)}
              className="w-full px-1.5 py-1 rounded border bg-transparent focus:outline-none"
              style={{ borderColor: "var(--gc-border)" }}
            />
          </label>
          <label className="flex items-center gap-1">
            <span className="opacity-55 w-9">yMin</span>
            <input
              type="text"
              value={yMinStr}
              onChange={(e) => setYMinStr(e.target.value)}
              className="w-full px-1.5 py-1 rounded border bg-transparent focus:outline-none"
              style={{ borderColor: "var(--gc-border)" }}
            />
          </label>
          <label className="flex items-center gap-1">
            <span className="opacity-55 w-9">yMax</span>
            <input
              type="text"
              value={yMaxStr}
              onChange={(e) => setYMaxStr(e.target.value)}
              className="w-full px-1.5 py-1 rounded border bg-transparent focus:outline-none"
              style={{ borderColor: "var(--gc-border)" }}
            />
          </label>
        </div>

        <button
          type="submit"
          className="w-full py-1.5 rounded-lg bg-cyan-500/20 text-cyan-400 border border-cyan-400/35 font-mono font-semibold hover:bg-cyan-500/30 cursor-pointer"
        >
          Apply Window Bounds
        </button>
      </form>
    </div>
  );
}
