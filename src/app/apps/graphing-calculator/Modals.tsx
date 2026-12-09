"use client";

import { useState } from "react";
import { Download, FileCode2, FileJson, Sparkles, Upload, X } from "lucide-react";
import type { WorkspaceRuntime } from "./lib/analysis";
import {
  exportGraphPng,
  exportGraphSvg,
  type RenderGraphParams,
} from "./lib/exportGraph";
import { parseWorkspaceJson, serializeWorkspaceJson } from "./lib/persistence";
import { PRESET_CATEGORIES, SHOWCASE_SCENES, type ShowcaseScene } from "./lib/presets";
import type {
  GraphSettings,
  KeyPoint,
  ResolvedCanvasTheme,
  ViewBox,
  WorkspaceSnapshot,
} from "./lib/types";

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  width: number;
  height: number;
  runtime: WorkspaceRuntime;
  viewBox: ViewBox;
  settings: GraphSettings;
  resolvedTheme: ResolvedCanvasTheme;
  keyPoints: KeyPoint[];
  activeEqId: number | null;
  snapshot: WorkspaceSnapshot;
  onImportSnapshot: (snap: WorkspaceSnapshot) => void;
}

export function ExportModal({
  isOpen,
  onClose,
  width,
  height,
  runtime,
  viewBox,
  settings,
  resolvedTheme,
  keyPoints,
  activeEqId,
  snapshot,
  onImportSnapshot,
}: ExportModalProps) {
  const [scale, setScale] = useState<1 | 2 | 4>(2);
  const [bgMode, setBgMode] = useState<"match" | "dark" | "light" | "transparent">("match");
  const [includeLegend, setIncludeLegend] = useState(true);
  const [importError, setImportError] = useState<string | null>(null);

  if (!isOpen) return null;

  const exportW = Math.max(800, width || 1280);
  const exportH = Math.max(500, height || 720);
  const targetTheme: ResolvedCanvasTheme =
    bgMode === "dark"
      ? "dark"
      : bgMode === "light"
        ? "light"
        : resolvedTheme;

  const renderParams: RenderGraphParams = {
    runtime,
    viewBox,
    settings,
    theme: targetTheme,
    keyPoints,
    activeEqId,
    transparentBg: bgMode === "transparent",
    includeLegend,
  };

  const handleDownloadJson = () => {
    const json = serializeWorkspaceJson(snapshot);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "graphing-studio-workspace.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseWorkspaceJson(String(reader.result ?? ""));
      if (!parsed) {
        setImportError("Invalid Graphing Studio JSON file.");
        return;
      }
      setImportError(null);
      onImportSnapshot(parsed);
      onClose();
    };
    reader.readAsText(file);
  };

  return (
    <div className="gc-modal-backdrop items-end sm:items-center p-0 sm:p-4" onClick={onClose}>
      <div
        className="gc-glass w-full max-w-md max-h-[88dvh] overflow-y-auto gc-scroll rounded-t-2xl sm:rounded-2xl p-4 sm:p-5 gc-safe-bottom space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-serif font-bold">Export & Workspace</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg opacity-65 hover:opacity-100 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase opacity-60">PNG Resolution</div>
            <div className="grid grid-cols-3 gap-1.5 font-mono">
              {([1, 2, 4] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScale(s)}
                  className={`py-2 px-1 rounded-lg border flex flex-col items-center leading-tight cursor-pointer ${
                    scale === s ? "font-semibold" : "opacity-75"
                  }`}
                  style={{
                    borderColor: scale === s ? "var(--gc-accent-border)" : "var(--gc-border)",
                    background: scale === s ? "var(--gc-accent-bg)" : undefined,
                    color: scale === s ? "var(--gc-accent)" : undefined,
                  }}
                >
                  <span>{s}×</span>
                  <span className="text-[9.5px] opacity-70 mt-0.5">
                    {exportW * s}×{exportH * s}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase opacity-60">Background</div>
            <div className="grid grid-cols-4 gap-1.5 font-mono">
              {(
                [
                  ["match", "Match"],
                  ["dark", "Dark"],
                  ["light", "Light"],
                  ["transparent", "Clear"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setBgMode(val)}
                  className={`py-1.5 rounded-lg border cursor-pointer ${
                    bgMode === val ? "font-semibold" : "opacity-75"
                  }`}
                  style={{
                    borderColor:
                      bgMode === val ? "var(--gc-accent-border)" : "var(--gc-border)",
                    background: bgMode === val ? "var(--gc-accent-bg)" : undefined,
                    color: bgMode === val ? "var(--gc-accent)" : undefined,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer opacity-85">
            <input
              type="checkbox"
              checked={includeLegend}
              onChange={(e) => setIncludeLegend(e.target.checked)}
              className="accent-cyan-400"
            />
            <span>Include expression legend box</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              exportGraphPng(exportW, exportH, scale, renderParams);
              onClose();
            }}
            className="flex items-center justify-center gap-2 py-2 rounded-xl bg-cyan-500 text-black font-semibold text-xs hover:bg-cyan-400 cursor-pointer"
          >
            <Download size={14} />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportGraphSvg(exportW, exportH, renderParams);
              onClose();
            }}
            className="flex items-center justify-center gap-2 py-2 rounded-xl border font-semibold text-xs hover:border-cyan-400/60 cursor-pointer"
            style={{ borderColor: "var(--gc-border)" }}
          >
            <FileCode2 size={14} />
            <span>Vector SVG</span>
          </button>
        </div>

        <div
          className="pt-3 border-t space-y-2 text-xs"
          style={{ borderColor: "var(--gc-border)" }}
        >
          <div className="text-[10px] font-mono uppercase opacity-60">Workspace JSON</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl border font-mono text-xs cursor-pointer"
              style={{ borderColor: "var(--gc-border)" }}
            >
              <FileJson size={13} />
              <span>Save JSON</span>
            </button>
            <label
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl border font-mono text-xs cursor-pointer"
              style={{ borderColor: "var(--gc-border)" }}
            >
              <Upload size={13} />
              <span>Import JSON</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleJsonUpload}
                className="hidden"
              />
            </label>
          </div>
          {importError && <p className="text-rose-400 font-mono text-[11px]">{importError}</p>}
        </div>
      </div>
    </div>
  );
}

interface PresetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadScene: (scene: ShowcaseScene) => void;
  onAddSnippet: (equation: string) => void;
}

export function PresetsModal({
  isOpen,
  onClose,
  onLoadScene,
  onAddSnippet,
}: PresetsModalProps) {
  const [tab, setTab] = useState<"scenes" | "snippets">("scenes");
  if (!isOpen) return null;

  return (
    <div className="gc-modal-backdrop items-end sm:items-center p-0 sm:p-4" onClick={onClose}>
      <div
        className="gc-glass w-full max-w-3xl max-h-[88dvh] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden gc-safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 sm:px-5 py-3 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
          style={{ borderColor: "var(--gc-border)" }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles size={16} style={{ color: "var(--gc-accent)" }} className="shrink-0" />
              <h2 className="text-sm sm:text-base font-serif font-bold truncate">
                Showcase Scenes & Gallery
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="sm:hidden p-1.5 rounded-lg opacity-65 hover:opacity-100 cursor-pointer shrink-0"
              aria-label="Close scenes"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setTab("scenes")}
                className={`px-3 py-1 rounded-lg text-xs font-mono cursor-pointer border ${
                  tab === "scenes" ? "font-semibold" : "opacity-70"
                }`}
                style={{
                  borderColor: tab === "scenes" ? "var(--gc-accent-border)" : "var(--gc-border)",
                  background: tab === "scenes" ? "var(--gc-accent-bg)" : undefined,
                  color: tab === "scenes" ? "var(--gc-accent)" : undefined,
                }}
              >
                Scenes ({SHOWCASE_SCENES.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("snippets")}
                className={`px-3 py-1 rounded-lg text-xs font-mono cursor-pointer border ${
                  tab === "snippets" ? "font-semibold" : "opacity-70"
                }`}
                style={{
                  borderColor:
                    tab === "snippets" ? "var(--gc-accent-border)" : "var(--gc-border)",
                  background: tab === "snippets" ? "var(--gc-accent-bg)" : undefined,
                  color: tab === "snippets" ? "var(--gc-accent)" : undefined,
                }}
              >
                Snippets
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex p-1.5 rounded-lg opacity-65 hover:opacity-100 cursor-pointer"
              aria-label="Close scenes"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 gc-scroll">
          {tab === "scenes" ? (
            <div className="grid sm:grid-cols-2 gap-3">
              {SHOWCASE_SCENES.map((scene) => (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => {
                    onLoadScene(scene);
                    onClose();
                  }}
                  className="text-left p-3.5 sm:p-4 rounded-xl border transition-all hover:border-cyan-400/50 cursor-pointer space-y-1.5"
                  style={{
                    background: "var(--gc-card-bg)",
                    borderColor: "var(--gc-border)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{scene.title}</span>
                    <span
                      className="text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0"
                      style={{
                        background: "var(--gc-accent-bg)",
                        color: "var(--gc-accent)",
                        borderColor: "var(--gc-accent-border)",
                      }}
                    >
                      {scene.badge}
                    </span>
                  </div>
                  <p className="text-xs opacity-70 leading-relaxed">{scene.description}</p>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {PRESET_CATEGORIES.map((cat) => (
                <div
                  key={cat.category}
                  className="p-3.5 rounded-xl border space-y-2"
                  style={{
                    background: "var(--gc-card-bg)",
                    borderColor: "var(--gc-border)",
                  }}
                >
                  <div
                    className="text-[11px] font-mono uppercase tracking-wider font-semibold"
                    style={{ color: "var(--gc-accent)" }}
                  >
                    {cat.category}
                  </div>
                  <div className="space-y-1">
                    {cat.items.map((item) => (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => {
                          onAddSnippet(item.equation);
                          onClose();
                        }}
                        className="w-full text-left px-2.5 py-2 sm:py-1.5 rounded-lg border flex items-center justify-between gap-2 hover:border-cyan-400/50 cursor-pointer"
                        style={{ borderColor: "var(--gc-border)" }}
                      >
                        <span className="text-xs font-medium shrink-0">{item.name}</span>
                        <span className="text-[10px] font-mono opacity-60 truncate max-w-[170px]">
                          {item.equation}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function HelpModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  if (!isOpen) return null;

  const sections = [
    {
      title: "Functions & Relations",
      items: [
        "y = 2x + 1, y = sin(x)",
        "x = sin(y)  (inverse curve)",
        "x^2 + y^2 = 25  (implicit)",
        "x^2 + y^2 <= 16  (2D shaded region)",
        "-2 <= x <= 2  (chained inequality)",
      ],
    },
    {
      title: "Polar, Parametric & Domains",
      items: [
        "r = 5*cos(5*theta)  (polar)",
        "(6*sin(3t), 6*sin(2t))  (parametric)",
        "y = x^2 {-2 <= x <= 2}  (domain)",
        "P = (a, f(a))  (dynamic point)",
      ],
    },
    {
      title: "Calculus & Series",
      items: [
        "f(x) = x^3 - 3x  (named function)",
        "y = f'(x)  or  d/dx(sin(x))",
        "integral(e^(-t^2), 0, x)",
        "sum(k, 1, 10, sin(k*x)/k)",
        "prod(k, 1, 5, (x - k))",
      ],
    },
    {
      title: "Keyboard Shortcuts",
      items: [
        "Ctrl+Z / Ctrl+Y — Undo / Redo",
        "+ / - — Zoom in / out",
        "0 — Reset view to origin",
        "G / K / T / B — Grid / Keypad / Tangent / Box-Zoom",
        "F / ? — Fullscreen / Help",
      ],
    },
  ];

  return (
    <div className="gc-modal-backdrop items-end sm:items-center p-0 sm:p-4" onClick={onClose}>
      <div
        className="gc-glass w-full max-w-2xl max-h-[88dvh] rounded-t-2xl sm:rounded-2xl p-4 sm:p-5 gc-safe-bottom flex flex-col gap-4 overflow-y-auto gc-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-serif font-bold">
            Graphing Studio — Syntax & Shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg opacity-65 hover:opacity-100 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {sections.map((sec) => (
            <div
              key={sec.title}
              className="p-3.5 rounded-xl border space-y-1.5"
              style={{
                background: "var(--gc-card-bg)",
                borderColor: "var(--gc-border)",
              }}
            >
              <div
                className="text-[10.5px] font-mono uppercase tracking-wider font-semibold"
                style={{ color: "var(--gc-accent)" }}
              >
                {sec.title}
              </div>
              {sec.items.map((item) => (
                <p key={item} className="text-xs font-mono opacity-80">
                  {item}
                </p>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
