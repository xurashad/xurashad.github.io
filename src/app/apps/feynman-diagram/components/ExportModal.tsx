"use client";

import { Code2, Copy, Check, X, Download, Image as ImageIcon, FileJson } from "lucide-react";
import { useState, useCallback, useEffect } from "react";
import type { DiagramState } from "../lib/types";

interface Props {
  latex: string;
  state: DiagramState;
  onClose: () => void;
  svgElementId: string;
}

type ExportBg = "transparent" | "white" | "dark";

export function ExportModal({ latex, state, onClose, svgElementId }: Props) {
  const [copied, setCopied] = useState(false);
  const [svgCopied, setSvgCopied] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [exportBg, setExportBg] = useState<ExportBg>(() => {
    if (typeof document !== "undefined" && !document.documentElement.classList.contains("dark")) {
      return "white";
    }
    return "dark";
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleCopyLatex = () => {
    navigator.clipboard.writeText(latex).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // Compute tight bounding box of all diagram components
  const computeBoundingBox = useCallback(() => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    state.vertices.forEach((v) => {
      minX = Math.min(minX, v.x - 18);
      minY = Math.min(minY, v.y - 18);
      maxX = Math.max(maxX, v.x + 18);
      maxY = Math.max(maxY, v.y + 18);
    });

    state.particles.forEach((p) => {
      const bendExtra = Math.abs(p.bend) + 28;
      minX = Math.min(minX, p.startX - bendExtra, p.endX - bendExtra);
      minY = Math.min(minY, p.startY - bendExtra, p.endY - bendExtra);
      maxX = Math.max(maxX, p.startX + bendExtra, p.endX + bendExtra);
      maxY = Math.max(maxY, p.startY + bendExtra, p.endY + bendExtra);
    });

    state.textLabels.forEach((t) => {
      minX = Math.min(minX, t.x - 80);
      minY = Math.min(minY, t.y - 30);
      maxX = Math.max(maxX, t.x + 80);
      maxY = Math.max(maxY, t.y + 30);
    });

    state.ellipses.forEach((e) => {
      minX = Math.min(minX, e.x - e.rx - 10);
      minY = Math.min(minY, e.y - e.ry - 10);
      maxX = Math.max(maxX, e.x + e.rx + 10);
      maxY = Math.max(maxY, e.y + e.ry + 10);
    });

    state.rectangles.forEach((r) => {
      minX = Math.min(minX, r.x - r.width / 2 - 10);
      minY = Math.min(minY, r.y - r.height / 2 - 10);
      maxX = Math.max(maxX, r.x + r.width / 2 + 10);
      maxY = Math.max(maxY, r.y + r.height / 2 + 10);
    });

    if (!isFinite(minX) || !isFinite(minY)) {
      return { x: 0, y: 0, width: 800, height: 600 };
    }

    const padding = 35;
    const x = Math.floor(minX - padding);
    const y = Math.floor(minY - padding);
    const width = Math.ceil(maxX - minX + padding * 2);
    const height = Math.ceil(maxY - minY + padding * 2);

    return { x, y, width, height };
  }, [state]);

  const extractAndCleanSVG = useCallback(() => {
    const el = document.getElementById(svgElementId);
    if (!el) return "";

    const clone = el.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.removeAttribute("class");
    clone.removeAttribute("style");

    const bb = computeBoundingBox();
    clone.setAttribute("viewBox", `${bb.x} ${bb.y} ${bb.width} ${bb.height}`);
    clone.setAttribute("width", `${bb.width}`);
    clone.setAttribute("height", `${bb.height}`);

    // Remove background grid rects, UI handles, badges, snap markers, and foreignObjects
    clone
      .querySelectorAll(
        '[data-ui="true"], [data-bg="true"], [data-handle], foreignObject, rect[stroke-dasharray="4 3"], defs'
      )
      .forEach((n) => n.remove());

    // Adapt text ink and momentum arrows for chosen export background
    const isLightExport = exportBg === "white";
    const textInk = isLightExport ? "#0f172a" : "#f8f9fa";
    const textHalo = isLightExport ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.6)";

    if (exportBg !== "transparent") {
      const bgRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      bgRect.setAttribute("x", String(bb.x));
      bgRect.setAttribute("y", String(bb.y));
      bgRect.setAttribute("width", String(bb.width));
      bgRect.setAttribute("height", String(bb.height));
      bgRect.setAttribute("fill", exportBg === "white" ? "#ffffff" : "#0d0d1a");
      clone.insertBefore(bgRect, clone.firstChild);
    }

    clone.querySelectorAll("text").forEach((t) => {
      t.setAttribute("fill", textInk);
      t.style.filter = `drop-shadow(0 1px 2px ${textHalo})`;
    });
    clone.querySelectorAll('[data-momentum="true"] line').forEach((l) => {
      l.setAttribute("stroke", textInk);
    });
    clone.querySelectorAll('[data-momentum="true"] path').forEach((p) => {
      p.setAttribute("fill", textInk);
    });

    // Darken vertex fill slightly on white paper for crisp print contrast
    if (isLightExport) {
      clone.querySelectorAll("circle[r]").forEach((c) => {
        if (c.getAttribute("fill") === "#22d3ee") {
          c.setAttribute("fill", "#0891b2");
        }
      });
    }

    return new XMLSerializer().serializeToString(clone);
  }, [computeBoundingBox, exportBg, svgElementId]);

  const handleDownloadSVG = () => {
    const svgString = extractAndCleanSVG();
    if (!svgString) return;

    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `feynman-diagram-${exportBg}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopySVG = () => {
    const svgString = extractAndCleanSVG();
    if (!svgString) return;
    navigator.clipboard.writeText(svgString).then(() => {
      setSvgCopied(true);
      setTimeout(() => setSvgCopied(false), 2000);
    });
  };

  const handleDownloadPNG = () => {
    const svgString = extractAndCleanSVG();
    if (!svgString) return;

    setIsExportingPng(true);
    const bb = computeBoundingBox();
    const scale = 2; // 2x retina crispness

    const canvas = document.createElement("canvas");
    canvas.width = bb.width * scale;
    canvas.height = bb.height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setIsExportingPng(false);
      return;
    }

    const img = new Image();
    const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      if (exportBg !== "transparent") {
        ctx.fillStyle = exportBg === "white" ? "#ffffff" : "#0d0d1a";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);

      canvas.toBlob((blob) => {
        if (!blob) {
          setIsExportingPng(false);
          return;
        }
        const pngUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = pngUrl;
        link.download = `feynman-diagram-${exportBg}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(pngUrl);
        setIsExportingPng(false);
      }, "image/png");
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      setIsExportingPng(false);
    };

    img.src = url;
  };

  const handleDownloadJSON = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "feynman-diagram.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const bgOptions: { id: ExportBg; label: string; swatch: string }[] = [
    {
      id: "transparent",
      label: "Transparent",
      swatch:
        "bg-[conic-gradient(#cbd5e1_90deg,#f8fafc_90deg_180deg,#cbd5e1_180deg_270deg,#f8fafc_270deg)] bg-[length:10px_10px]",
    },
    { id: "white", label: "White Paper", swatch: "bg-white border-slate-300" },
    { id: "dark", label: "Dark Cosmic", swatch: "bg-[#0d0d1a] border-slate-600" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-2xl bg-background dark:bg-[#0d0d1a] border border-foreground/15 dark:border-white/12 rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-foreground/10 dark:border-white/8 bg-foreground/[0.02] dark:bg-white/[0.02]">
          <h2 className="text-base sm:text-lg font-semibold flex items-center gap-2 text-foreground">
            <Code2 size={18} className="text-cyan-600 dark:text-[#22d3ee]" />
            <span>Export Feynman Diagram</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center hover:bg-foreground/10 dark:hover:bg-white/10 rounded-lg transition-colors text-foreground/60 hover:text-foreground"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-6">
          {/* LaTeX Section */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h3 className="text-xs sm:text-sm font-semibold font-mono text-quantum">
                1. LaTeX TikZ Code (tikz-feynman)
              </h3>
              <button
                type="button"
                onClick={handleCopyLatex}
                className="min-h-[36px] px-3 py-1 bg-quantum/15 hover:bg-quantum/25 text-quantum border border-quantum/30 rounded-md text-xs font-mono font-medium transition-colors flex items-center gap-1.5"
              >
                {copied ? (
                  <Check size={13} className="text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy size={13} />
                )}
                <span>{copied ? "Copied!" : "Copy TikZ Code"}</span>
              </button>
            </div>
            <p className="text-xs text-foreground/60 mb-2">
              Requires the{" "}
              <code className="text-cyan-700 dark:text-[#22d3ee] bg-quantum/10 px-1 py-0.5 rounded font-mono">
                tikz-feynman
              </code>{" "}
              package. Compile with LuaLaTeX or pdfLaTeX.
            </p>
            <pre className="p-3.5 bg-foreground/[0.04] dark:bg-black/60 border border-foreground/10 dark:border-white/10 rounded-xl overflow-x-auto text-xs font-mono text-foreground/85 leading-relaxed selection:bg-quantum/30 max-h-48">
              <code>{latex}</code>
            </pre>
          </div>

          {/* Graphics Section */}
          <div className="pt-4 border-t border-foreground/10 dark:border-white/8">
            <h3 className="text-xs sm:text-sm font-semibold font-mono text-quantum mb-1">
              2. Vector, Raster &amp; Project Export
            </h3>
            <p className="text-xs text-foreground/60 mb-3">
              Diagrams are tightly cropped with zero wasted canvas margins.
            </p>

            {/* Export Background Picker */}
            <div className="mb-4">
              <span className="block text-[11px] font-mono text-foreground/55 mb-2">
                Export Background (SVG / PNG):
              </span>
              <div className="grid grid-cols-3 gap-2">
                {bgOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setExportBg(opt.id)}
                    className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-mono flex items-center justify-center gap-2 transition-all ${
                      exportBg === opt.id
                        ? "border-quantum bg-quantum/15 text-foreground font-semibold ring-1 ring-quantum/40"
                        : "border-foreground/12 dark:border-white/10 bg-foreground/[0.03] dark:bg-white/[0.03] text-foreground/70 hover:border-foreground/25"
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded border shrink-0 ${opt.swatch}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleDownloadSVG}
                className="flex-1 min-w-[130px] min-h-[42px] px-3.5 py-2.5 text-xs font-mono font-semibold bg-[#22d3ee] text-black hover:bg-[#1bb8d0] rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/15"
              >
                <Download size={14} />
                <span>Download .svg</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPNG}
                disabled={isExportingPng}
                className="flex-1 min-w-[130px] min-h-[42px] px-3.5 py-2.5 text-xs font-mono font-semibold bg-foreground/[0.08] dark:bg-white/10 hover:bg-foreground/12 dark:hover:bg-white/15 text-foreground border border-foreground/15 dark:border-white/15 rounded-xl transition-all flex items-center justify-center gap-2"
              >
                <ImageIcon size={14} />
                <span>{isExportingPng ? "Rendering..." : "Download .png (2×)"}</span>
              </button>

              <button
                type="button"
                onClick={handleCopySVG}
                className="min-h-[42px] px-3.5 py-2.5 text-xs font-mono font-medium bg-foreground/[0.05] dark:bg-white/5 hover:bg-foreground/10 dark:hover:bg-white/10 border border-foreground/12 dark:border-white/12 text-foreground/85 rounded-xl transition-colors flex items-center justify-center gap-1.5"
              >
                {svgCopied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                <span>{svgCopied ? "Copied!" : "Copy SVG"}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadJSON}
                className="min-h-[42px] px-3.5 py-2.5 text-xs font-mono font-medium bg-foreground/[0.05] dark:bg-white/5 hover:bg-foreground/10 dark:hover:bg-white/10 border border-foreground/12 dark:border-white/12 text-foreground/85 rounded-xl transition-colors flex items-center justify-center gap-1.5"
              >
                <FileJson size={14} />
                <span>Save .json</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
