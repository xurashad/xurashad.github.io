"use client";

import { memo, useMemo, useRef } from "react";
import { Trash2, RotateCw, CheckCircle2, AlertTriangle, HelpCircle, Pencil } from "lucide-react";
import { ParticleType, type DiagramState, type Selection, type Particle } from "../lib/types";
import { QUICK_SYMBOLS, PARTICLE_COLOR } from "../lib/constants";
import { checkAllVertices } from "../lib/conservation";

interface Props {
  state: DiagramState;
  selection: Selection;
  onUpdateParticle: (id: number, patch: Partial<Particle>) => void;
  onUpdateTextLabel: (id: number, text: string) => void;
  onDeleteSelection: () => void;
  onFlipSelection: () => void;
  className?: string;
}

export const PropertyInspector = memo(function PropertyInspector({
  state,
  selection,
  onUpdateParticle,
  onUpdateTextLabel,
  onDeleteSelection,
  onFlipSelection,
  className = "",
}: Props) {
  const particleLabelInputRef = useRef<HTMLInputElement>(null);
  const textLabelInputRef = useRef<HTMLInputElement>(null);

  const vertexChecks = useMemo(() => checkAllVertices(state), [state]);

  const conservationSummary = useMemo(() => {
    let conserved = 0;
    let mismatch = 0;
    let incomplete = 0;
    vertexChecks.forEach((res) => {
      if (res.status === "conserved") conserved++;
      else if (res.status === "mismatch") mismatch++;
      else incomplete++;
    });
    return { conserved, mismatch, incomplete, total: vertexChecks.size };
  }, [vertexChecks]);

  const selectedParticleId =
    selection.particles.size === 1 ? Array.from(selection.particles)[0] : null;
  const selectedParticle = selectedParticleId
    ? state.particles.find((p) => p.id === selectedParticleId)
    : null;

  const selectedTextId =
    selection.textLabels.size === 1 ? Array.from(selection.textLabels)[0] : null;
  const selectedText = selectedTextId
    ? state.textLabels.find((t) => t.id === selectedTextId)
    : null;

  const selectedVertexId =
    selection.vertices.size === 1 ? Array.from(selection.vertices)[0] : null;
  const selectedVertex = selectedVertexId
    ? state.vertices.find((v) => v.id === selectedVertexId)
    : null;
  const selectedVertexCheck = selectedVertexId
    ? vertexChecks.get(selectedVertexId)
    : undefined;

  const selectedEllipseId =
    selection.ellipses.size === 1 ? Array.from(selection.ellipses)[0] : null;
  const selectedEllipse = selectedEllipseId
    ? state.ellipses.find((e) => e.id === selectedEllipseId)
    : null;

  const selectedRectId =
    selection.rectangles.size === 1 ? Array.from(selection.rectangles)[0] : null;
  const selectedRectangle = selectedRectId
    ? state.rectangles.find((r) => r.id === selectedRectId)
    : null;

  const totalSelected =
    selection.vertices.size +
    selection.particles.size +
    selection.textLabels.size +
    selection.ellipses.size +
    selection.rectangles.size;

  if (totalSelected === 0) {
    return (
      <div
        className={`p-2.5 sm:p-3 bg-background/90 dark:bg-black/45 border-t border-foreground/10 dark:border-white/8 text-xs text-foreground/65 flex flex-wrap items-center justify-between gap-2 font-mono ${className}`}
      >
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="text-quantum font-semibold">Canvas:</span>
          <span>{state.vertices.length}V</span>
          <span className="opacity-30">•</span>
          <span>{state.particles.length}P</span>
          <span className="opacity-30">•</span>
          <span>{state.textLabels.length}L</span>

          {conservationSummary.total > 0 && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                conservationSummary.mismatch > 0
                  ? "bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400"
                  : conservationSummary.incomplete > 0
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300"
                  : "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
              }`}
              title="Vertex Q / L / B conservation status"
            >
              {conservationSummary.mismatch > 0 ? (
                <>
                  <AlertTriangle size={11} />
                  <span>{conservationSummary.mismatch} violation{conservationSummary.mismatch > 1 ? "s" : ""}</span>
                </>
              ) : conservationSummary.incomplete > 0 ? (
                <>
                  <HelpCircle size={11} />
                  <span>
                    {conservationSummary.conserved}/{conservationSummary.total} Q/L/B checked
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={11} />
                  <span>
                    {conservationSummary.conserved}/{conservationSummary.total} Q/L/B conserved
                  </span>
                </>
              )}
            </span>
          )}
        </div>
        <span className="text-[11px] text-foreground/45 hidden md:inline">
          Tap any element to inspect &amp; edit
        </span>
      </div>
    );
  }

  return (
    <div
      className={`p-2.5 sm:p-3 bg-background/95 dark:bg-black/65 border-t border-foreground/10 dark:border-white/8 backdrop-blur-xl flex flex-col gap-2 text-xs select-none ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* ── Single Particle Selected ── */}
        {selectedParticle && (
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <div className="flex items-center gap-1.5 font-mono font-semibold text-quantum">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: PARTICLE_COLOR[selectedParticle.type] }}
              />
              <span>Propagator</span>
            </div>

            {/* Type Selector */}
            <div className="flex items-center gap-1.5">
              <label className="text-foreground/55 font-mono text-[11px]">Type:</label>
              <select
                value={selectedParticle.type}
                onChange={(e) =>
                  onUpdateParticle(selectedParticle.id, {
                    type: e.target.value as ParticleType,
                  })
                }
                className="min-h-[36px] sm:min-h-0 bg-foreground/[0.05] dark:bg-black/60 border border-foreground/15 dark:border-white/12 rounded-md px-2 py-1 text-xs text-foreground focus:outline-none focus:border-quantum font-mono"
              >
                <option value={ParticleType.Fermion} className="bg-background dark:bg-[#0d0d1a] text-foreground">
                  Fermion (Matter)
                </option>
                <option value={ParticleType.Photon} className="bg-background dark:bg-[#0d0d1a] text-foreground">
                  Photon (γ)
                </option>
                <option value={ParticleType.Gluon} className="bg-background dark:bg-[#0d0d1a] text-foreground">
                  Gluon (g)
                </option>
                <option value={ParticleType.WBoson} className="bg-background dark:bg-[#0d0d1a] text-foreground">
                  W Boson (W±)
                </option>
                <option value={ParticleType.ZBoson} className="bg-background dark:bg-[#0d0d1a] text-foreground">
                  Z Boson (Z⁰)
                </option>
                <option value={ParticleType.Higgs} className="bg-background dark:bg-[#0d0d1a] text-foreground">
                  Higgs (H⁰)
                </option>
                <option value={ParticleType.Ghost} className="bg-background dark:bg-[#0d0d1a] text-foreground">
                  Ghost (c)
                </option>
                <option value={ParticleType.Scalar} className="bg-background dark:bg-[#0d0d1a] text-foreground">
                  Scalar (φ)
                </option>
              </select>
            </div>

            {/* Label Input + Tap-accessible Edit button */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => particleLabelInputRef.current?.focus()}
                className="inline-flex items-center gap-1 text-foreground/60 hover:text-quantum font-mono text-[11px] min-h-[36px] sm:min-h-0 px-1"
                title="Edit particle label"
              >
                <Pencil size={11} />
                <span>Label:</span>
              </button>
              <input
                ref={particleLabelInputRef}
                type="text"
                value={selectedParticle.label || ""}
                onChange={(e) =>
                  onUpdateParticle(selectedParticle.id, { label: e.target.value })
                }
                placeholder="e.g. e⁻, γ"
                className="w-24 min-h-[36px] sm:min-h-0 bg-foreground/[0.05] dark:bg-black/60 border border-foreground/15 dark:border-white/12 rounded-md px-2 py-1 text-xs text-foreground focus:outline-none focus:border-quantum font-mono"
              />
            </div>

            {/* Curvature / Bend Slider */}
            <div className="flex items-center gap-1.5">
              <label className="text-foreground/55 font-mono text-[11px]">Bend:</label>
              <input
                type="range"
                min="-80"
                max="80"
                step="5"
                value={selectedParticle.bend}
                onChange={(e) =>
                  onUpdateParticle(selectedParticle.id, {
                    bend: parseInt(e.target.value, 10),
                  })
                }
                className="w-20 accent-quantum"
              />
              <span className="font-mono text-[10px] text-foreground/55 w-7">
                {selectedParticle.bend}
              </span>
            </div>

            {/* Flip Arrow */}
            {(selectedParticle.type === ParticleType.Fermion ||
              selectedParticle.type === ParticleType.WBoson) && (
              <button
                type="button"
                onClick={onFlipSelection}
                className="min-h-[36px] sm:min-h-0 flex items-center gap-1 px-2.5 py-1 rounded-md bg-foreground/[0.05] dark:bg-white/6 hover:bg-foreground/10 dark:hover:bg-white/12 border border-foreground/15 dark:border-white/12 text-xs font-mono text-foreground/85 transition-all"
                title="Flip arrow / flow direction (R)"
              >
                <RotateCw size={12} />
                <span>Flip Flow</span>
              </button>
            )}
          </div>
        )}

        {/* ── Text Label Selected ── */}
        {selectedText && (
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <span className="font-mono font-semibold text-quantum">Text Label</span>
            <div className="flex items-center gap-1.5 flex-1 min-w-[200px] max-w-md">
              <button
                type="button"
                onClick={() => {
                  textLabelInputRef.current?.focus();
                  textLabelInputRef.current?.select();
                }}
                className="inline-flex items-center gap-1 px-2 py-1 min-h-[36px] sm:min-h-0 rounded-md border border-quantum/30 bg-quantum/10 text-quantum font-mono text-[11px] hover:bg-quantum/20 transition-colors"
              >
                <Pencil size={11} />
                <span>Edit Label</span>
              </button>
              <input
                ref={textLabelInputRef}
                type="text"
                value={selectedText.text}
                onChange={(e) => onUpdateTextLabel(selectedText.id, e.target.value)}
                className="flex-1 min-w-0 min-h-[36px] sm:min-h-0 bg-foreground/[0.05] dark:bg-black/60 border border-foreground/15 dark:border-white/12 rounded-md px-2.5 py-1 text-xs text-foreground focus:outline-none focus:border-quantum font-mono"
              />
            </div>
          </div>
        )}

        {/* ── Vertex Selected ── */}
        {selectedVertex && (
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <span className="font-mono font-semibold text-quantum">Vertex</span>
            <span className="font-mono text-foreground/65 text-xs">
              ({Math.round(selectedVertex.x)}, {Math.round(selectedVertex.y)})
            </span>
            {selectedVertexCheck && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-[11px] border ${
                  selectedVertexCheck.status === "conserved"
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                    : selectedVertexCheck.status === "mismatch"
                    ? "bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400"
                    : "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300"
                }`}
              >
                {selectedVertexCheck.status === "conserved" ? (
                  <CheckCircle2 size={12} />
                ) : selectedVertexCheck.status === "mismatch" ? (
                  <AlertTriangle size={12} />
                ) : (
                  <HelpCircle size={12} />
                )}
                <span>{selectedVertexCheck.details}</span>
              </span>
            )}
          </div>
        )}

        {/* ── Blob / Ellipse Selected ── */}
        {selectedEllipse && (
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <span className="font-mono font-semibold text-quantum">Blob / Hadron</span>
            <span className="font-mono text-foreground/65 text-xs">
              Center: ({Math.round(selectedEllipse.x)}, {Math.round(selectedEllipse.y)}), R: ({Math.round(selectedEllipse.rx)}, {Math.round(selectedEllipse.ry)})
            </span>
          </div>
        )}

        {/* ── Boundary Box Selected ── */}
        {selectedRectangle && (
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <span className="font-mono font-semibold text-quantum">Boundary Box</span>
            <span className="font-mono text-foreground/65 text-xs">
              {Math.round(selectedRectangle.width)} × {Math.round(selectedRectangle.height)}
            </span>
          </div>
        )}

        {/* ── Multi-selection summary ── */}
        {totalSelected > 1 && (
          <div className="flex items-center gap-2 font-mono text-xs text-foreground/75">
            <span className="text-quantum font-semibold">{totalSelected} items</span>
            <span>selected</span>
          </div>
        )}

        {/* Action buttons (Delete) */}
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={onDeleteSelection}
            className="min-h-[36px] sm:min-h-0 flex items-center gap-1.5 px-3 py-1 rounded-md bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-mono transition-colors"
            title="Delete selected item(s)"
          >
            <Trash2 size={13} />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* ── Quick Symbols Horizontal Scroll Strip (Visible on ALL viewports) ── */}
      {(selectedParticle || selectedText) && (
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 pt-1 border-t border-foreground/8 dark:border-white/6 [scrollbar-width:thin]">
          <span className="text-[10px] font-mono text-foreground/45 uppercase tracking-wider shrink-0 mr-1">
            Symbols:
          </span>
          {QUICK_SYMBOLS.map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => {
                if (selectedParticle) {
                  onUpdateParticle(selectedParticle.id, { label: sym });
                } else if (selectedText) {
                  onUpdateTextLabel(selectedText.id, `${selectedText.text}${sym}`);
                }
              }}
              className="shrink-0 min-h-[32px] min-w-[32px] px-2 py-1 rounded-md bg-foreground/[0.04] dark:bg-white/[0.06] hover:bg-quantum/20 border border-foreground/10 dark:border-white/10 hover:border-quantum/40 font-mono text-[11px] text-foreground/85 hover:text-quantum transition-colors active:scale-95"
            >
              {sym}
            </button>
          ))}
        </div>
      )}
    </div>
  );
});
